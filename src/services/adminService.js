/**
 * Lógica de negocio del panel de administración (/admin):
 * - Banco de 18+ preguntas agrupadas por atributo con alertas si algún atributo tiene < 1 activa
 * - Estadísticas de veces sorteada y % de acierto por pregunta
 * - Listado de participantes con filtros, búsqueda y detalle de las 6 preguntas recibidas
 * - Exportación CSV y reinicio con doble confirmación
 */
const { ATTRIBUTES } = require('../config/attributes');
const preguntasRepo = require('../repositories/preguntasRepo');
const sesionesRepo = require('../repositories/sesionesRepo');
const respuestasRepo = require('../repositories/respuestasRepo');
const { validateQuestionPayload } = require('../utils/validators');
const { toCsv } = require('../utils/csv');
const presentacionService = require('./presentacionService');
const envivoService = require('./envivoService');
const sseService = require('./sseService');

function getQuestionsDashboard() {
  const rows = preguntasRepo.findAllWithStats();

  const grouped = ATTRIBUTES.map((attr) => {
    const items = rows
      .filter((r) => r.atributo === attr.key)
      .map((r) => {
        const totalResp = Number(r.total_respuestas || 0);
        const aciertos = Number(r.aciertos || 0);
        return {
          ...r,
          activa: Boolean(r.activa),
          veces_sorteada: Number(r.veces_sorteada || 0),
          total_respuestas: totalResp,
          aciertos,
          porcentaje_acierto: totalResp > 0 ? Math.round((aciertos / totalResp) * 100) : null,
        };
      });

    const activasCount = items.filter((q) => q.activa).length;
    const pesoPromedio =
      activasCount > 0
        ? Math.round(
            (items.filter((q) => q.activa).reduce((sum, q) => sum + Number(q.peso), 0) /
              activasCount) *
              100
          ) / 100
        : 0;

    return {
      atributo: attr.key,
      slug: attr.slug,
      color: attr.color,
      colorLight: attr.colorLight,
      shortDesc: attr.shortDesc,
      activasCount,
      totalCount: items.length,
      pesoPromedio,
      alertaSinActivas: activasCount < 1,
      preguntas: items,
    };
  });

  const alertas = grouped
    .filter((g) => g.alertaSinActivas)
    .map((g) => ({
      atributo: g.atributo,
      mensaje: `El atributo "${g.atributo}" no tiene preguntas activas. El sorteo usará las preguntas disponibles de otros atributos.`,
    }));

  const sumaPesosAtributos =
    Math.round(grouped.reduce((sum, g) => sum + g.pesoPromedio, 0) * 100) / 100;

  return {
    grupos: grouped,
    alertas,
    resumen: {
      totalPreguntas: rows.length,
      totalActivas: rows.filter((r) => r.activa === 1).length,
      sumaPesosAtributos,
    },
  };
}

function createQuestion(body) {
  const validation = validateQuestionPayload(body);
  if (!validation.ok) {
    const err = new Error(validation.error);
    err.status = 400;
    err.expose = true;
    throw err;
  }

  const created = preguntasRepo.createQuestion(validation.data);
  envivoService.broadcastAllChannels();
  return created;
}

function updateQuestion(id, body) {
  const questionId = Number(id);
  if (!Number.isInteger(questionId) || questionId <= 0) {
    const err = new Error('ID de pregunta inválido.');
    err.status = 400;
    err.expose = true;
    throw err;
  }

  const validation = validateQuestionPayload(body);
  if (!validation.ok) {
    const err = new Error(validation.error);
    err.status = 400;
    err.expose = true;
    throw err;
  }

  const updated = preguntasRepo.updateQuestion(questionId, validation.data);
  if (!updated) {
    const err = new Error('Pregunta no encontrada.');
    err.status = 404;
    err.expose = true;
    throw err;
  }

  envivoService.broadcastAllChannels();
  return updated;
}

function toggleQuestionActive(id, activa) {
  const questionId = Number(id);
  if (!Number.isInteger(questionId) || questionId <= 0) {
    const err = new Error('ID de pregunta inválido.');
    err.status = 400;
    err.expose = true;
    throw err;
  }

  const updated = preguntasRepo.toggleActive(questionId, Boolean(activa));
  if (!updated) {
    const err = new Error('Pregunta no encontrada.');
    err.status = 404;
    err.expose = true;
    throw err;
  }

  envivoService.broadcastAllChannels();
  return updated;
}

function getParticipants({ search = '', tipo = '' } = {}) {
  const list = respuestasRepo.getCompletedParticipants({ search, tipo });
  const total = list.length;
  const promedioPuntaje =
    total > 0
      ? Math.round((list.reduce((sum, p) => sum + p.porcentaje, 0) / total) * 10) / 10
      : 0;

  return {
    participantes: list,
    resumen: {
      total,
      padres: list.filter((p) => p.tipo === 'padre').length,
      jugadores: list.filter((p) => p.tipo === 'jugador').length,
      promedioPorcentaje: promedioPuntaje,
    },
  };
}

function exportParticipantsCsv({ search = '', tipo = '' } = {}) {
  const list = respuestasRepo.getCompletedParticipants({ search, tipo });

  const headers = [
    'Fecha',
    'Nombre',
    'Tipo',
    'Puntaje',
    'Total Preguntas',
    'Porcentaje %',
    'Pregunta 1',
    'Respuesta 1',
    'Pregunta 2',
    'Respuesta 2',
    'Pregunta 3',
    'Respuesta 3',
    'Pregunta 4',
    'Respuesta 4',
    'Pregunta 5',
    'Respuesta 5',
    'Pregunta 6',
    'Respuesta 6',
  ];

  const rows = list.map((p) => {
    const base = [
      p.completed_at || p.created_at,
      p.nombre,
      p.tipo === 'padre' ? 'Padre/Madre' : 'Jugador/a',
      p.puntaje,
      p.total_preguntas,
      p.porcentaje,
    ];

    for (let i = 0; i < 6; i += 1) {
      const r = p.respuestas[i];
      if (r) {
        base.push(`[${r.atributo}] ${r.texto}`);
        base.push(`${r.textoElegido} (${r.esCorrecta ? 'Correcta' : 'Incorrecta'})`);
      } else {
        base.push('');
        base.push('');
      }
    }

    return base;
  });

  return toCsv(headers, rows);
}

function resetData({ confirmacion }) {
  if (confirmacion !== 'REINICIAR') {
    const err = new Error('Confirmación inválida. Debés escribir REINICIAR para continuar.');
    err.status = 400;
    err.expose = true;
    throw err;
  }

  sesionesRepo.resetAllSessionsAndAnswers();
  envivoService.resetLiveOnDataClear();
  sseService.broadcastUpdate(presentacionService.getPresentationSummary());
  return { ok: true, mensaje: 'Todos los datos de participantes y respuestas fueron reiniciados.' };
}

module.exports = {
  getQuestionsDashboard,
  createQuestion,
  updateQuestion,
  toggleQuestionActive,
  getParticipants,
  exportParticipantsCsv,
  resetData,
};
