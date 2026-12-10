/**
 * Lógica de negocio del Modo En Vivo (tipo Kahoot):
 * - Interruptor de modo: 'libre' (actual) vs 'envivo' (sincronizado con el presentador)
 * - Secuencia armada de 6 preguntas (1 por atributo) + salto libre a cualquiera de las 18
 * - Misma orden mezclada de opciones A/B/C/D entre la TV (/envivo) y todos los teléfonos (/encuesta)
 * - Validación estricta en servidor sin enviar nunca opcion_correcta al público
 * - Actualización en vivo de los 2 personajes y métricas con cada voto
 */
const crypto = require('crypto');
const { ATTRIBUTE_KEYS } = require('../config/attributes');
const preguntasRepo = require('../repositories/preguntasRepo');
const sesionesRepo = require('../repositories/sesionesRepo');
const envivoRepo = require('../repositories/envivoRepo');
const presentacionService = require('./presentacionService');
const sseService = require('./sseService');
const { shuffleArray, pickRandomItem } = require('../utils/shuffle');
const { VALID_OPTION_KEYS, validateParticipantInput } = require('../utils/validators');

function buildSixQuestionSequence() {
  const active = preguntasRepo.findActiveAll();
  if (active.length === 0) return [];

  const byAttr = new Map(ATTRIBUTE_KEYS.map((k) => [k, []]));
  for (const q of active) {
    if (byAttr.has(q.atributo)) byAttr.get(q.atributo).push(q);
  }

  const chosen = [];
  const chosenIds = new Set();

  for (const attr of ATTRIBUTE_KEYS) {
    const pool = byAttr.get(attr);
    if (pool && pool.length > 0) {
      const picked = pickRandomItem(pool);
      chosen.push(picked);
      chosenIds.add(picked.id);
    }
  }

  if (chosen.length < 6) {
    const extras = shuffleArray(active.filter((q) => !chosenIds.has(q.id)));
    for (const q of extras) {
      if (chosen.length >= 6) break;
      chosen.push(q);
      chosenIds.add(q.id);
    }
  }

  return chosen.map((q) => q.id);
}

function ensureSequence() {
  const cfg = envivoRepo.getConfig();
  const validExisting = cfg.secuenciaIds.filter((id) => Boolean(preguntasRepo.findById(id)));
  if (validExisting.length > 0) {
    return cfg;
  }
  const freshIds = buildSixQuestionSequence();
  return envivoRepo.updateConfig({ secuenciaIds: freshIds });
}

function formatPublicQuestion(question, opcionesOrden) {
  if (!question) return null;
  const optionMap = {
    a: question.opcion_a,
    b: question.opcion_b,
    c: question.opcion_c,
    d: question.opcion_d,
  };

  return {
    preguntaId: question.id,
    atributo: question.atributo,
    texto: question.texto,
    opciones: opcionesOrden.map((key, idx) => ({
      indice: idx,
      texto: optionMap[key],
    })),
  };
}

function broadcastAllChannels() {
  const presentationSummary = presentacionService.getPresentationSummary();
  sseService.broadcastUpdate(presentationSummary);
  sseService.broadcastLiveUpdate(getTvLiveState(presentationSummary));
}

function getMode() {
  return envivoRepo.getConfig().modo;
}

function setMode(modo) {
  if (modo !== 'libre' && modo !== 'envivo') {
    const err = new Error('Modo inválido. Debe ser "libre" o "envivo".');
    err.status = 400;
    err.expose = true;
    throw err;
  }

  let cfg = envivoRepo.getConfig();
  let secuenciaIds = cfg.secuenciaIds;
  if (modo === 'envivo' && secuenciaIds.length === 0) {
    secuenciaIds = buildSixQuestionSequence();
  }

  cfg = envivoRepo.updateConfig({
    modo,
    secuenciaIds,
    // Si vuelve a modo libre, pausar cualquier pregunta activa en vivo
    ...(modo === 'libre' ? { estado: 'esperando', pregunta_actual_id: null, indice_actual: -1 } : {}),
  });

  broadcastAllChannels();
  return getAdminLiveState();
}

function regenerateSequence() {
  const freshIds = buildSixQuestionSequence();
  envivoRepo.updateConfig({
    secuenciaIds: freshIds,
    estado: 'esperando',
    indice_actual: -1,
    pregunta_actual_id: null,
  });
  broadcastAllChannels();
  return getAdminLiveState();
}

function saveCustomSequence(ids) {
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > 18) {
    const err = new Error('La secuencia debe incluir entre 1 y 18 preguntas válidas.');
    err.status = 400;
    err.expose = true;
    throw err;
  }

  const uniqueCleanIds = [];
  const seen = new Set();
  for (const raw of ids) {
    const id = Number(raw);
    if (!Number.isInteger(id) || seen.has(id)) continue;
    const exists = preguntasRepo.findById(id);
    if (exists) {
      seen.add(id);
      uniqueCleanIds.push(id);
    }
  }

  if (uniqueCleanIds.length === 0) {
    const err = new Error('No se encontraron preguntas válidas para la secuencia.');
    err.status = 400;
    err.expose = true;
    throw err;
  }

  envivoRepo.updateConfig({
    secuenciaIds: uniqueCleanIds,
    indice_actual: -1,
    estado: 'esperando',
    pregunta_actual_id: null,
  });

  broadcastAllChannels();
  return getAdminLiveState();
}

function launchByQuestionId(questionId, sequenceIndex = -1) {
  const q = preguntasRepo.findById(questionId);
  if (!q) {
    const err = new Error('La pregunta seleccionada no existe.');
    err.status = 404;
    err.expose = true;
    throw err;
  }

  const opcionesOrden = shuffleArray(VALID_OPTION_KEYS);
  envivoRepo.updateConfig({
    modo: 'envivo',
    estado: 'pregunta_activa',
    indice_actual: sequenceIndex,
    pregunta_actual_id: q.id,
    opcionesOrden,
  });

  broadcastAllChannels();
  return getAdminLiveState();
}

function controlLive({ accion, preguntaId, indice }) {
  const cfg = ensureSequence();
  const seq = cfg.secuenciaIds;

  if (accion === 'iniciar') {
    if (seq.length === 0) {
      const err = new Error('No hay preguntas activas para iniciar la secuencia.');
      err.status = 400;
      err.expose = true;
      throw err;
    }
    return launchByQuestionId(seq[0], 0);
  }

  if (accion === 'siguiente') {
    if (seq.length === 0) {
      const err = new Error('No hay secuencia armada.');
      err.status = 400;
      err.expose = true;
      throw err;
    }
    const nextIdx = cfg.indice_actual + 1;
    if (nextIdx >= seq.length) {
      envivoRepo.updateConfig({
        estado: 'finalizada',
        indice_actual: seq.length,
        pregunta_actual_id: null,
      });
      broadcastAllChannels();
      return getAdminLiveState();
    }
    return launchByQuestionId(seq[nextIdx], nextIdx);
  }

  if (accion === 'anterior') {
    if (seq.length === 0) {
      const err = new Error('No hay secuencia armada.');
      err.status = 400;
      err.expose = true;
      throw err;
    }
    const prevIdx = Math.max(0, cfg.indice_actual - 1);
    return launchByQuestionId(seq[prevIdx], prevIdx);
  }

  if (accion === 'saltar') {
    if (indice !== undefined && indice !== null && Number.isInteger(Number(indice))) {
      const idx = Number(indice);
      if (idx >= 0 && idx < seq.length) {
        return launchByQuestionId(seq[idx], idx);
      }
    }
    const qId = Number(preguntaId);
    if (!Number.isInteger(qId) || qId <= 0) {
      const err = new Error('Indicá una pregunta válida para lanzar.');
      err.status = 400;
      err.expose = true;
      throw err;
    }
    const idxInSeq = seq.indexOf(qId);
    return launchByQuestionId(qId, idxInSeq >= 0 ? idxInSeq : cfg.indice_actual);
  }

  if (accion === 'pausar') {
    envivoRepo.updateConfig({
      estado: 'esperando',
      pregunta_actual_id: null,
    });
    broadcastAllChannels();
    return getAdminLiveState();
  }

  if (accion === 'finalizar') {
    envivoRepo.updateConfig({
      estado: 'finalizada',
      pregunta_actual_id: null,
    });
    broadcastAllChannels();
    return getAdminLiveState();
  }

  const err = new Error('Acción de control en vivo desconocida.');
  err.status = 400;
  err.expose = true;
  throw err;
}

function getTvLiveState(precomputedSummary = null) {
  const cfg = ensureSequence();
  const activeQuestion =
    cfg.estado === 'pregunta_activa' && cfg.pregunta_actual_id
      ? preguntasRepo.findById(cfg.pregunta_actual_id)
      : null;

  const counts = envivoRepo.getLiveRoomCounts(activeQuestion?.id || null);
  const resumen = precomputedSummary || presentacionService.getPresentationSummary();

  return {
    modo: cfg.modo,
    estado: cfg.estado,
    indiceActual: cfg.indice_actual,
    totalSecuencia: cfg.secuenciaIds.length,
    numeroPregunta:
      cfg.indice_actual >= 0 && cfg.indice_actual < cfg.secuenciaIds.length
        ? cfg.indice_actual + 1
        : null,
    preguntaActual: formatPublicQuestion(activeQuestion, cfg.opcionesOrden),
    sala: counts,
    resumen,
    actualizadoEn: new Date().toISOString(),
  };
}

function getPublicParticipantState(deviceToken, activeSessionId) {
  const cfg = ensureSequence();
  const activeQuestion =
    cfg.estado === 'pregunta_activa' && cfg.pregunta_actual_id
      ? preguntasRepo.findById(cfg.pregunta_actual_id)
      : null;

  let session = null;
  if (activeSessionId) {
    const found = sesionesRepo.findById(activeSessionId);
    if (found && found.device_token === deviceToken && found.modo === 'envivo') {
      session = found;
    }
  }
  if (!session) {
    session = envivoRepo.findLatestSessionByDevice(deviceToken);
  }

  const yaRespondioActual =
    session && activeQuestion
      ? envivoRepo.hasAnsweredQuestion(session.id, activeQuestion.id)
      : false;

  const counts = envivoRepo.getLiveRoomCounts(activeQuestion?.id || null);

  return {
    modo: cfg.modo,
    estado: cfg.estado,
    indiceActual: cfg.indice_actual,
    totalSecuencia: cfg.secuenciaIds.length,
    numeroPregunta:
      cfg.indice_actual >= 0 && cfg.indice_actual < cfg.secuenciaIds.length
        ? cfg.indice_actual + 1
        : null,
    preguntaActual: formatPublicQuestion(activeQuestion, cfg.opcionesOrden),
    sala: counts,
    sesion: session
      ? {
          sesionId: session.id,
          nombre: session.nombre,
          tipo: session.tipo,
        }
      : null,
    yaRespondioActual,
  };
}

function getAdminLiveState() {
  const cfg = ensureSequence();
  const allQuestions = preguntasRepo.findAllWithStats();
  const byId = new Map(allQuestions.map((q) => [q.id, q]));

  const secuencia = cfg.secuenciaIds
    .map((id, idx) => {
      const q = byId.get(id);
      if (!q) return null;
      return {
        indice: idx,
        id: q.id,
        atributo: q.atributo,
        texto: q.texto,
        activa: Boolean(q.activa),
        peso: q.peso,
        esActual: cfg.estado === 'pregunta_activa' && cfg.pregunta_actual_id === q.id,
      };
    })
    .filter(Boolean);

  const preguntaActual =
    cfg.estado === 'pregunta_activa' && cfg.pregunta_actual_id
      ? byId.get(cfg.pregunta_actual_id) || null
      : null;

  const counts = envivoRepo.getLiveRoomCounts(preguntaActual?.id || null);

  return {
    modo: cfg.modo,
    estado: cfg.estado,
    indiceActual: cfg.indice_actual,
    totalSecuencia: secuencia.length,
    preguntaActualId: cfg.pregunta_actual_id,
    preguntaActual: preguntaActual
      ? {
          id: preguntaActual.id,
          atributo: preguntaActual.atributo,
          texto: preguntaActual.texto,
        }
      : null,
    sala: counts,
    secuencia,
    bancoPreguntas: allQuestions.map((q) => ({
      id: q.id,
      atributo: q.atributo,
      texto: q.texto,
      activa: Boolean(q.activa),
      esActual: cfg.estado === 'pregunta_activa' && cfg.pregunta_actual_id === q.id,
    })),
  };
}

function joinLiveRoom({ nombre, tipo, deviceToken, ipHash, activeSessionId }) {
  const cfg = envivoRepo.getConfig();
  if (cfg.modo !== 'envivo') {
    const err = new Error('El modo en vivo no está activo en este momento.');
    err.status = 409;
    err.expose = true;
    throw err;
  }

  // Si ya estaba unido en modo en vivo desde este dispositivo, reconectar a la misma sesión
  const existingByCookie = activeSessionId ? sesionesRepo.findById(activeSessionId) : null;
  const existing =
    (existingByCookie && existingByCookie.modo === 'envivo' ? existingByCookie : null) ||
    envivoRepo.findLatestSessionByDevice(deviceToken);
  if (existing && existing.device_token === deviceToken && existing.modo === 'envivo') {
    return {
      sesionId: existing.id,
      estadoPublico: getPublicParticipantState(deviceToken, existing.id),
    };
  }

  const validation = validateParticipantInput({ nombre, tipo });
  if (!validation.ok) {
    const err = new Error(validation.error);
    err.status = 400;
    err.expose = true;
    throw err;
  }

  const sessionId = crypto.randomUUID();
  envivoRepo.createLiveSession({
    sessionId,
    nombre: validation.data.nombre,
    tipo: validation.data.tipo,
    deviceToken,
    ipHash,
  });

  broadcastAllChannels();

  return {
    sesionId: sessionId,
    estadoPublico: getPublicParticipantState(deviceToken, sessionId),
  };
}

function submitLiveAnswer({ sessionId, deviceToken, preguntaId, indice }) {
  const cfg = envivoRepo.getConfig();
  if (cfg.modo !== 'envivo' || cfg.estado !== 'pregunta_activa' || !cfg.pregunta_actual_id) {
    const err = new Error('No hay una pregunta activa para responder en este momento.');
    err.status = 409;
    err.expose = true;
    throw err;
  }

  const qId = Number(preguntaId);
  const chosenIdx = Number(indice);
  if (!Number.isInteger(qId) || qId !== cfg.pregunta_actual_id) {
    const err = new Error('El presentador ya pasó a otra pregunta. Esperá la actualización.');
    err.status = 409;
    err.expose = true;
    throw err;
  }
  if (!Number.isInteger(chosenIdx) || chosenIdx < 0 || chosenIdx > 3) {
    const err = new Error('Opción seleccionada inválida.');
    err.status = 400;
    err.expose = true;
    throw err;
  }

  const byCookie = sessionId ? sesionesRepo.findById(sessionId) : null;
  const session =
    (byCookie && byCookie.modo === 'envivo' ? byCookie : null) ||
    envivoRepo.findLatestSessionByDevice(deviceToken);
  if (!session || session.device_token !== deviceToken || session.modo !== 'envivo') {
    const err = new Error('Ingresá tu nombre y perfil para unirte a la sala en vivo.');
    err.status = 401;
    err.expose = true;
    throw err;
  }

  const question = preguntasRepo.findById(qId);
  if (!question) {
    const err = new Error('Pregunta no encontrada.');
    err.status = 404;
    err.expose = true;
    throw err;
  }

  const opcionElegida = cfg.opcionesOrden[chosenIdx];
  if (!VALID_OPTION_KEYS.includes(opcionElegida)) {
    const err = new Error('Opción fuera de rango.');
    err.status = 400;
    err.expose = true;
    throw err;
  }

  const esCorrecta = opcionElegida === question.opcion_correcta;
  const recorded = envivoRepo.recordLiveAnswer({
    sessionId: session.id,
    preguntaId: qId,
    opcionesOrden: cfg.opcionesOrden,
    opcionElegida,
    esCorrecta,
  });

  if (!recorded) {
    const err = new Error('Ya enviaste tu respuesta para esta pregunta.');
    err.status = 409;
    err.expose = true;
    throw err;
  }

  // Actualizar en tiempo real los 2 personajes en /envivo (y /presentacion)
  broadcastAllChannels();

  // Nunca revelar al participante si acertó o erró
  return {
    ok: true,
    mensaje: '¡Jugada registrada! Mirá cómo reaccionan los personajes en la pantalla.',
  };
}

function resetLiveOnDataClear() {
  envivoRepo.resetLiveProgress();
  broadcastAllChannels();
}

module.exports = {
  getMode,
  setMode,
  regenerateSequence,
  saveCustomSequence,
  controlLive,
  getTvLiveState,
  getPublicParticipantState,
  getAdminLiveState,
  joinLiveRoom,
  submitLiveAnswer,
  resetLiveOnDataClear,
  broadcastAllChannels,
};
