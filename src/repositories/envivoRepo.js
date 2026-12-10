/**
 * Repositorio para el estado de la sala interactiva En Vivo (tipo Kahoot)
 * y el registro incremental de participantes y votos por pregunta.
 */
const { getDb } = require('../db/connection');

function getConfig() {
  const db = getDb();
  let row = db.prepare('SELECT * FROM config_envivo WHERE id = 1').get();
  if (!row) {
    db.prepare(`
      INSERT OR IGNORE INTO config_envivo (id, modo, estado, secuencia_ids, indice_actual, pregunta_actual_id, opciones_orden)
      VALUES (1, 'libre', 'esperando', '[]', -1, NULL, '["a","b","c","d"]')
    `).run();
    row = db.prepare('SELECT * FROM config_envivo WHERE id = 1').get();
  }
  return {
    ...row,
    secuenciaIds: safeJsonArray(row.secuencia_ids),
    opcionesOrden: safeJsonArray(row.opciones_orden, ['a', 'b', 'c', 'd']),
  };
}

function safeJsonArray(str, fallback = []) {
  try {
    const parsed = JSON.parse(str);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function updateConfig(fields) {
  const db = getDb();
  const current = getConfig();

  const next = {
    modo: fields.modo ?? current.modo,
    estado: fields.estado ?? current.estado,
    secuencia_ids: JSON.stringify(fields.secuenciaIds ?? current.secuenciaIds),
    indice_actual: fields.indice_actual ?? current.indice_actual,
    pregunta_actual_id:
      fields.pregunta_actual_id !== undefined
        ? fields.pregunta_actual_id
        : current.pregunta_actual_id,
    opciones_orden: JSON.stringify(fields.opcionesOrden ?? current.opcionesOrden),
  };

  db.prepare(`
    UPDATE config_envivo
    SET
      modo = @modo,
      estado = @estado,
      secuencia_ids = @secuencia_ids,
      indice_actual = @indice_actual,
      pregunta_actual_id = @pregunta_actual_id,
      opciones_orden = @opciones_orden,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = 1
  `).run(next);

  return getConfig();
}

function findLatestSessionByDevice(deviceToken) {
  const db = getDb();
  return db
    .prepare(`
      SELECT *
      FROM sesiones
      WHERE device_token = ? AND modo = 'envivo'
      ORDER BY created_at DESC
      LIMIT 1
    `)
    .get(deviceToken);
}

function createLiveSession({ sessionId, nombre, tipo, deviceToken, ipHash }) {
  const db = getDb();
  db.prepare(`
    INSERT INTO sesiones (id, nombre, tipo, device_token, ip_hash, modo, completada, puntaje, total_preguntas)
    VALUES (?, ?, ?, ?, ?, 'envivo', 0, 0, 0)
  `).run(sessionId, nombre, tipo, deviceToken, ipHash);

  return db.prepare('SELECT * FROM sesiones WHERE id = ?').get(sessionId);
}

function hasAnsweredQuestion(sessionId, preguntaId) {
  const db = getDb();
  const row = db
    .prepare('SELECT id FROM respuestas WHERE sesion_id = ? AND pregunta_id = ? LIMIT 1')
    .get(sessionId, preguntaId);
  return Boolean(row);
}

function recordLiveAnswer({ sessionId, preguntaId, opcionesOrden, opcionElegida, esCorrecta }) {
  const db = getDb();

  const tx = db.transaction(() => {
    const existing = db
      .prepare('SELECT id FROM respuestas WHERE sesion_id = ? AND pregunta_id = ?')
      .get(sessionId, preguntaId);
    if (existing) {
      return false;
    }

    // Registrar en sesion_preguntas si aún no figura, preservando el orden en que la recibió
    const existingSp = db
      .prepare('SELECT id FROM sesion_preguntas WHERE sesion_id = ? AND pregunta_id = ?')
      .get(sessionId, preguntaId);

    if (!existingSp) {
      const nextOrderRow = db
        .prepare('SELECT COALESCE(MAX(orden), 0) + 1 AS next_orden FROM sesion_preguntas WHERE sesion_id = ?')
        .get(sessionId);
      db.prepare(`
        INSERT INTO sesion_preguntas (sesion_id, pregunta_id, orden, opciones_orden)
        VALUES (?, ?, ?, ?)
      `).run(sessionId, preguntaId, nextOrderRow.next_orden, JSON.stringify(opcionesOrden));
    }

    db.prepare(`
      INSERT INTO respuestas (sesion_id, pregunta_id, opcion_elegida, es_correcta)
      VALUES (?, ?, ?, ?)
    `).run(sessionId, preguntaId, opcionElegida, esCorrecta ? 1 : 0);

    // Recalcular puntaje acumulado y marcar completada = 1 para que sume en tiempo real
    const totals = db
      .prepare(`
        SELECT COUNT(*) AS total, COALESCE(SUM(es_correcta), 0) AS aciertos
        FROM respuestas
        WHERE sesion_id = ?
      `)
      .get(sessionId);

    db.prepare(`
      UPDATE sesiones
      SET completada = 1, puntaje = ?, total_preguntas = ?, completed_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(totals.aciertos, totals.total, sessionId);

    return true;
  });

  return tx();
}

function getLiveRoomCounts(preguntaActualId) {
  const db = getDb();
  const connected = db
    .prepare(`SELECT COUNT(*) AS total FROM sesiones WHERE modo = 'envivo'`)
    .get();

  let respondedCurrent = 0;
  if (preguntaActualId) {
    const row = db
      .prepare(`
        SELECT COUNT(*) AS total
        FROM respuestas r
        INNER JOIN sesiones s ON s.id = r.sesion_id
        WHERE r.pregunta_id = ? AND s.modo = 'envivo'
      `)
      .get(preguntaActualId);
    respondedCurrent = Number(row?.total || 0);
  }

  return {
    conectados: Number(connected?.total || 0),
    respondieronActual: respondedCurrent,
  };
}

function resetLiveProgress() {
  return updateConfig({
    estado: 'esperando',
    indice_actual: -1,
    pregunta_actual_id: null,
    opcionesOrden: ['a', 'b', 'c', 'd'],
  });
}

module.exports = {
  getConfig,
  updateConfig,
  findLatestSessionByDevice,
  createLiveSession,
  hasAnsweredQuestion,
  recordLiveAnswer,
  getLiveRoomCounts,
  resetLiveProgress,
};
