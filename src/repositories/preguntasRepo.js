/**
 * Repositorio para la tabla `preguntas` y sus estadísticas de uso y acierto.
 */
const { getDb } = require('../db/connection');

function findAllWithStats() {
  const db = getDb();
  return db
    .prepare(`
      SELECT
        p.id,
        p.atributo,
        p.texto,
        p.opcion_a,
        p.opcion_b,
        p.opcion_c,
        p.opcion_d,
        p.opcion_correcta,
        p.peso,
        p.activa,
        p.updated_at,
        COALESCE(sp_stats.veces_sorteada, 0) AS veces_sorteada,
        COALESCE(r_stats.total_respuestas, 0) AS total_respuestas,
        COALESCE(r_stats.aciertos, 0) AS aciertos
      FROM preguntas p
      LEFT JOIN (
        SELECT sp.pregunta_id, COUNT(*) AS veces_sorteada
        FROM sesion_preguntas sp
        INNER JOIN sesiones s ON s.id = sp.sesion_id
        WHERE s.completada = 1
        GROUP BY sp.pregunta_id
      ) sp_stats ON sp_stats.pregunta_id = p.id
      LEFT JOIN (
        SELECT r.pregunta_id, COUNT(*) AS total_respuestas, SUM(r.es_correcta) AS aciertos
        FROM respuestas r
        INNER JOIN sesiones s ON s.id = r.sesion_id
        WHERE s.completada = 1
        GROUP BY r.pregunta_id
      ) r_stats ON r_stats.pregunta_id = p.id
      ORDER BY p.atributo ASC, p.id ASC
    `)
    .all();
}

function findActiveAll() {
  const db = getDb();
  return db
    .prepare(`
      SELECT id, atributo, texto, opcion_a, opcion_b, opcion_c, opcion_d, opcion_correcta, peso, activa
      FROM preguntas
      WHERE activa = 1
      ORDER BY id ASC
    `)
    .all();
}

function findById(id) {
  const db = getDb();
  return db.prepare('SELECT * FROM preguntas WHERE id = ?').get(id);
}

function createQuestion(data) {
  const db = getDb();
  const result = db
    .prepare(`
      INSERT INTO preguntas (
        atributo, texto, opcion_a, opcion_b, opcion_c, opcion_d, opcion_correcta, peso, activa
      ) VALUES (
        @atributo, @texto, @opcion_a, @opcion_b, @opcion_c, @opcion_d, @opcion_correcta, @peso, @activa
      )
    `)
    .run(data);
  return findById(result.lastInsertRowid);
}

function updateQuestion(id, data) {
  const db = getDb();
  const result = db
    .prepare(`
      UPDATE preguntas
      SET
        atributo = @atributo,
        texto = @texto,
        opcion_a = @opcion_a,
        opcion_b = @opcion_b,
        opcion_c = @opcion_c,
        opcion_d = @opcion_d,
        opcion_correcta = @opcion_correcta,
        peso = @peso,
        activa = @activa,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = @id
    `)
    .run({ ...data, id });

  if (result.changes === 0) return null;
  return findById(id);
}

function toggleActive(id, activa) {
  const db = getDb();
  const result = db
    .prepare(`
      UPDATE preguntas
      SET activa = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `)
    .run(activa ? 1 : 0, id);
  if (result.changes === 0) return null;
  return findById(id);
}

function getAttributeWeights() {
  const db = getDb();
  // Peso promedio de las preguntas activas por atributo (fallback a todas si no hay activas)
  return db
    .prepare(`
      SELECT
        atributo,
        SUM(CASE WHEN activa = 1 THEN 1 ELSE 0 END) AS activas_count,
        COUNT(*) AS total_count,
        COALESCE(
          AVG(CASE WHEN activa = 1 THEN peso END),
          AVG(peso),
          16.67
        ) AS peso_promedio
      FROM preguntas
      GROUP BY atributo
    `)
    .all();
}

module.exports = {
  findAllWithStats,
  findActiveAll,
  findById,
  createQuestion,
  updateQuestion,
  toggleActive,
  getAttributeWeights,
};
