/**
 * Lógica de negocio de la encuesta (/encuesta):
 * - Sorteo de 6 preguntas (1 por atributo entre las activas; si falta algún atributo, completa con disponibles)
 * - Mezcla del orden de preguntas y de sus 4 opciones sin enviar nunca la respuesta correcta
 * - Validación de respuestas estrictamente en servidor
 * - Control anti-duplicado del lado del servidor
 */
const crypto = require('crypto');
const { ATTRIBUTE_KEYS } = require('../config/attributes');
const preguntasRepo = require('../repositories/preguntasRepo');
const sesionesRepo = require('../repositories/sesionesRepo');
const { shuffleArray, pickRandomItem } = require('../utils/shuffle');
const { VALID_OPTION_KEYS, validateParticipantInput } = require('../utils/validators');
const presentacionService = require('./presentacionService');
const envivoRepo = require('../repositories/envivoRepo');
const sseService = require('./sseService');

function formatSessionQuestionsForClient(sessionQuestions) {
  return sessionQuestions.map((row) => {
    const opcionesOrden = JSON.parse(row.opciones_orden);
    const optionMap = {
      a: row.opcion_a,
      b: row.opcion_b,
      c: row.opcion_c,
      d: row.opcion_d,
    };

    // Enviamos solo índices posicionales (0..3) y texto; jamás enviamos opcion_correcta ni la clave original
    return {
      preguntaId: row.pregunta_id,
      orden: row.orden,
      atributo: row.atributo,
      texto: row.texto,
      opciones: opcionesOrden.map((key, idx) => ({
        indice: idx,
        texto: optionMap[key],
      })),
    };
  });
}

function drawQuestionsForSession() {
  const activeQuestions = preguntasRepo.findActiveAll();
  if (activeQuestions.length === 0) {
    const err = new Error('No hay preguntas activas configuradas en el sistema.');
    err.status = 503;
    err.expose = true;
    throw err;
  }

  const byAttribute = new Map();
  for (const attr of ATTRIBUTE_KEYS) {
    byAttribute.set(attr, []);
  }
  for (const q of activeQuestions) {
    if (byAttribute.has(q.atributo)) {
      byAttribute.get(q.atributo).push(q);
    }
  }

  const chosen = [];
  const chosenIds = new Set();

  // 1) Elegir exactamente 1 pregunta al azar por cada atributo que tenga activas
  for (const attr of ATTRIBUTE_KEYS) {
    const pool = byAttribute.get(attr);
    if (pool && pool.length > 0) {
      const picked = pickRandomItem(pool);
      chosen.push(picked);
      chosenIds.add(picked.id);
    }
  }

  // 2) Si algún atributo no tenía preguntas activas, completar hasta 6 con otras activas disponibles
  if (chosen.length < 6) {
    const remainingPool = shuffleArray(activeQuestions.filter((q) => !chosenIds.has(q.id)));
    for (const q of remainingPool) {
      if (chosen.length >= 6) break;
      chosen.push(q);
      chosenIds.add(q.id);
    }
  }

  // 3) Mezclar el orden de las preguntas y el orden de las 4 opciones de cada una
  return shuffleArray(chosen).map((pregunta) => ({
    pregunta,
    opcionesOrden: shuffleArray(VALID_OPTION_KEYS),
  }));
}

function getDeviceStatus(deviceToken, activeSessionId) {
  const modo = envivoRepo.getConfig().modo;
  if (modo === 'envivo') {
    return {
      modo: 'envivo',
      yaRespondio: false,
      sesionActiva: null,
    };
  }

  const completed = sesionesRepo.findCompletedByDeviceToken(deviceToken);
  if (completed) {
    return {
      modo: 'libre',
      yaRespondio: true,
      sesionActiva: null,
    };
  }

  // Si tiene una sesión en curso (cookie HttpOnly) todavía no completada, permitir retomarla
  if (activeSessionId) {
    const session = sesionesRepo.findById(activeSessionId);
    if (session && session.device_token === deviceToken && session.completada === 0) {
      const questions = sesionesRepo.getSessionQuestions(session.id);
      if (questions.length > 0) {
        return {
          modo: 'libre',
          yaRespondio: false,
          sesionActiva: {
            sesionId: session.id,
            nombre: session.nombre,
            tipo: session.tipo,
            totalPreguntas: questions.length,
            preguntas: formatSessionQuestionsForClient(questions),
          },
        };
      }
    }
  }

  return {
    modo: 'libre',
    yaRespondio: false,
    sesionActiva: null,
  };
}

function startSurvey({ nombre, tipo, deviceToken, ipHash }) {
  if (envivoRepo.getConfig().modo === 'envivo') {
    const err = new Error('La charla en vivo está activa. Te conectamos a la sala sincronizada.');
    err.status = 409;
    err.expose = true;
    throw err;
  }

  // Control del lado del servidor: evitar doble participación desde el mismo dispositivo
  const existingCompleted = sesionesRepo.findCompletedByDeviceToken(deviceToken);
  if (existingCompleted) {
    const err = new Error('Ya participaste desde este dispositivo. ¡Mirá la pantalla de presentación!');
    err.status = 409;
    err.expose = true;
    throw err;
  }

  const validation = validateParticipantInput({ nombre, tipo });
  if (!validation.ok) {
    const err = new Error(validation.error);
    err.status = 400;
    err.expose = true;
    throw err;
  }

  // Barrera extra contra envío duplicado consecutivo con mismo nombre/rol/IP en 5 minutos
  const duplicateRecent = sesionesRepo.findRecentDuplicateByIdentity(
    validation.data.nombre.toLowerCase(),
    validation.data.tipo,
    ipHash
  );
  if (duplicateRecent) {
    const err = new Error('Ya registramos una participación reciente con esos datos. ¡Gracias por sumarte!');
    err.status = 409;
    err.expose = true;
    throw err;
  }

  const drawnQuestions = drawQuestionsForSession();
  const sessionId = crypto.randomUUID();

  sesionesRepo.createSessionWithQuestions({
    sessionId,
    nombre: validation.data.nombre,
    tipo: validation.data.tipo,
    deviceToken,
    ipHash,
    drawnQuestions,
  });

  const savedQuestions = sesionesRepo.getSessionQuestions(sessionId);

  return {
    sesionId: sessionId,
    nombre: validation.data.nombre,
    tipo: validation.data.tipo,
    totalPreguntas: savedQuestions.length,
    preguntas: formatSessionQuestionsForClient(savedQuestions),
  };
}

function submitSurvey({ sessionId, deviceToken, respuestas }) {
  if (!sessionId || typeof sessionId !== 'string') {
    const err = new Error('Sesión inválida.');
    err.status = 400;
    err.expose = true;
    throw err;
  }

  const session = sesionesRepo.findById(sessionId);
  if (!session || session.device_token !== deviceToken) {
    const err = new Error('No se encontró una sesión válida para este dispositivo.');
    err.status = 404;
    err.expose = true;
    throw err;
  }

  if (session.completada === 1) {
    const err = new Error('Esta encuesta ya fue enviada anteriormente.');
    err.status = 409;
    err.expose = true;
    throw err;
  }

  // Verificación adicional: que el dispositivo no haya completado otra sesión en paralelo
  const alreadyCompletedDevice = sesionesRepo.findCompletedByDeviceToken(deviceToken);
  if (alreadyCompletedDevice) {
    const err = new Error('Ya participaste desde este dispositivo.');
    err.status = 409;
    err.expose = true;
    throw err;
  }

  if (!Array.isArray(respuestas)) {
    const err = new Error('Formato de respuestas inválido.');
    err.status = 400;
    err.expose = true;
    throw err;
  }

  const sessionQuestions = sesionesRepo.getSessionQuestions(sessionId);
  if (respuestas.length !== sessionQuestions.length) {
    const err = new Error('Debés responder todas las preguntas antes de finalizar.');
    err.status = 400;
    err.expose = true;
    throw err;
  }

  const answerByQuestionId = new Map();
  for (const item of respuestas) {
    const preguntaId = Number(item?.preguntaId);
    const indice = Number(item?.indice);
    if (!Number.isInteger(preguntaId) || !Number.isInteger(indice) || indice < 0 || indice > 3) {
      const err = new Error('Una de las respuestas enviadas no es válida.');
      err.status = 400;
      err.expose = true;
      throw err;
    }
    answerByQuestionId.set(preguntaId, indice);
  }

  // Validación 100% en el servidor mapeando el índice mezclado a la clave real (a/b/c/d)
  const validatedAnswers = [];
  let totalCorrect = 0;

  for (const sq of sessionQuestions) {
    if (!answerByQuestionId.has(sq.pregunta_id)) {
      const err = new Error('Faltan respuestas de preguntas sorteadas para esta sesión.');
      err.status = 400;
      err.expose = true;
      throw err;
    }
    const chosenIndex = answerByQuestionId.get(sq.pregunta_id);
    const opcionesOrden = JSON.parse(sq.opciones_orden);
    const opcionElegida = opcionesOrden[chosenIndex];

    if (!VALID_OPTION_KEYS.includes(opcionElegida)) {
      const err = new Error('Opción seleccionada fuera de rango.');
      err.status = 400;
      err.expose = true;
      throw err;
    }

    const esCorrecta = opcionElegida === sq.opcion_correcta;
    if (esCorrecta) totalCorrect += 1;

    validatedAnswers.push({
      preguntaId: sq.pregunta_id,
      opcionElegida,
      esCorrecta,
    });
  }

  const saved = sesionesRepo.completeSessionWithAnswers(sessionId, validatedAnswers, totalCorrect);
  if (!saved) {
    const err = new Error('Esta encuesta ya fue enviada anteriormente.');
    err.status = 409;
    err.expose = true;
    throw err;
  }

  // Notificar en tiempo real a las pantallas de presentación conectadas por SSE
  sseService.broadcastUpdate(presentacionService.getPresentationSummary());

  // Jamás devolvemos puntaje individual ni errores al usuario final
  return {
    ok: true,
    nombre: session.nombre,
    mensaje: '¡Try convertido! Tus respuestas ya están potenciando al equipo en la pantalla principal.',
  };
}

module.exports = {
  getDeviceStatus,
  startSurvey,
  submitSurvey,
};
