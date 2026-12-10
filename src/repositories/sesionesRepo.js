/**
 * Repositorio para `sesiones` y `sesion_preguntas`.
 */
const { getDb } = require('../db/connection');

function findCompletedByDeviceToken(deviceToken) {
  const db = getDb();
  return db
    .prepare(`
      SELECT id, nombre, tipo, completada, created_at, completed_at
      FROM sesiones
      WHERE device_token = ? AND completada = 1
      ORDER BY completed_at DESC
      LIMIT 1
    `)
    .get(deviceToken);
}

function findRecentDuplicateByIdentity(nombreNormalizado, tipo, ipHash) {
  const db = getDb();
  return db
    .prepare(`
      SELECT id
      FROM sesiones
      WHERE LOWER(TRIM(nombre)) = ?
        AND tipo = ?
        AND ip_hash = ?
        AND completada = 1
        AND completed_at >= datetime('now', '-5 minutes')
      LIMIT 1
    `)
    .get(nombreNormalizado, tipo, ipHash);
}

function findById(sessionId) {
  const db = getDb();
  return db.prepare('SELECT * FROM sesiones WHERE id = ?').get(sessionId);
}

function createSessionWithQuestions({ sessionId, nombre, tipo, deviceToken, ipHash, drawnQuestions }) {
  const db = getDb();

  const insertSession = db.prepare(`
    INSERT INTO sesiones (id, nombre, tipo, device_token, ip_hash, completada, puntaje, total_preguntas)
    VALUES (?, ?, ?, ?, ?, 0, 0, ?)
  `);

  const insertSessionQuestion = db.prepare(`
    INSERT INTO sesion_preguntas (sesion_id, pregunta_id, orden, opciones_orden)
    VALUES (?, ?, ?, ?)
  `);

  const tx = db.transaction(() => {
    insertSession.run(sessionId, nombre, tipo, deviceToken, ipHash, drawnQuestions.length);
    drawnQuestions.forEach((item, index) => {
      insertSessionQuestion.run(
        sessionId,
        item.pregunta.id,
        index + 1,
        JSON.stringify(item.opcionesOrden)
      );
    });
  });

  tx();
  return findById(sessionId);
}

function getSessionQuestions(sessionId) {
  const db = getDb();
  return db
    .prepare(`
      SELECT
        sp.id AS sesion_pregunta_id,
        sp.orden,
        sp.opciones_orden,
        p.id AS pregunta_id,
        p.atributo,
        p.texto,
        p.opcion_a,
        p.opcion_b,
        p.opcion_c,
        p.opcion_d,
        p.opcion_correcta,
        p.peso
      FROM sesion_preguntas sp
      INNER JOIN preguntas p ON p.id = sp.pregunta_id
      WHERE sp.sesion_id = ?
      ORDER BY sp.orden ASC
    `)
    .all(sessionId);
}

function completeSessionWithAnswers(sessionId, validatedAnswers, totalCorrect) {
  const db = getDb();

  const insertAnswer = db.prepare(`
    INSERT INTO respuestas (sesion_id, pregunta_id, opcion_elegida, es_correcta)
    VALUES (?, ?, ?, ?)
  `);

  const markCompleted = db.prepare(`
    UPDATE sesiones
    SET completada = 1, puntaje = ?, completed_at = CURRENT_TIMESTAMP
    WHERE id = ? AND completada = 0
  `);

  const tx = db.transaction(() => {
    const updateRes = markCompleted.run(totalCorrect, sessionId);
    if (updateRes.changes === 0) {
      return false;
    }
    for (const ans of validatedAnswers) {
      insertAnswer.run(sessionId, ans.preguntaId, ans.opcionElegida, ans.esCorrecta ? 1 : 0);
    }
    return true;
  });

  return tx();
}

function resetAllSessionsAndAnswers() {
  const db = getDb();
  const tx = db.transaction(() => {
    db.prepare('DELETE FROM respuestas').run();
    db.prepare('DELETE FROM sesion_preguntas').run();
    db.prepare('DELETE FROM sesiones').run();
  });
  tx();
}

module.exports = {
  findCompletedByDeviceToken,
  findRecentDuplicateByIdentity,
  findById,
  createSessionWithQuestions,
  getSessionQuestions,
  completeSessionWithAnswers,
  resetAllSessionsAndAnswers,
};
