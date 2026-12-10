/**
 * Repositorio de consultas agregadas y listado de participantes con sus respuestas.
 */
const { getDb } = require('../db/connection');

function getCompletedParticipants({ search = '', tipo = '' } = {}) {
  const db = getDb();
  const conditions = ['s.completada = 1'];
  const params = [];

  if (search && search.trim()) {
    conditions.push('LOWER(s.nombre) LIKE ?');
    params.push(`%${search.trim().toLowerCase()}%`);
  }

  if (tipo === 'padre' || tipo === 'jugador') {
    conditions.push('s.tipo = ?');
    params.push(tipo);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  const sessions = db
    .prepare(`
      SELECT
        s.id,
        s.nombre,
        s.tipo,
        s.puntaje,
        s.total_preguntas,
        s.created_at,
        s.completed_at
      FROM sesiones s
      ${whereClause}
      ORDER BY s.completed_at DESC, s.created_at DESC
    `)
    .all(...params);

  if (sessions.length === 0) {
    return [];
  }

  const sessionIds = sessions.map((s) => s.id);
  const placeholders = sessionIds.map(() => '?').join(',');

  const details = db
    .prepare(`
      SELECT
        sp.sesion_id,
        sp.orden,
        p.id AS pregunta_id,
        p.atributo,
        p.texto,
        p.opcion_a,
        p.opcion_b,
        p.opcion_c,
        p.opcion_d,
        p.opcion_correcta,
        r.opcion_elegida,
        r.es_correcta
      FROM sesion_preguntas sp
      INNER JOIN preguntas p ON p.id = sp.pregunta_id
      LEFT JOIN respuestas r ON r.sesion_id = sp.sesion_id AND r.pregunta_id = sp.pregunta_id
      WHERE sp.sesion_id IN (${placeholders})
      ORDER BY sp.sesion_id, sp.orden ASC
    `)
    .all(...sessionIds);

  const detailsBySession = new Map();
  for (const row of details) {
    if (!detailsBySession.has(row.sesion_id)) {
      detailsBySession.set(row.sesion_id, []);
    }
    const optionMap = {
      a: row.opcion_a,
      b: row.opcion_b,
      c: row.opcion_c,
      d: row.opcion_d,
    };
    detailsBySession.get(row.sesion_id).push({
      orden: row.orden,
      preguntaId: row.pregunta_id,
      atributo: row.atributo,
      texto: row.texto,
      opcionElegida: row.opcion_elegida,
      textoElegido: optionMap[row.opcion_elegida] || '',
      opcionCorrecta: row.opcion_correcta,
      textoCorrecto: optionMap[row.opcion_correcta] || '',
      esCorrecta: Boolean(row.es_correcta),
    });
  }

  return sessions.map((s) => ({
    ...s,
    porcentaje: s.total_preguntas > 0 ? Math.round((s.puntaje / s.total_preguntas) * 100) : 0,
    respuestas: detailsBySession.get(s.id) || [],
  }));
}

function getPresentationAggregates() {
  const db = getDb();

  const participantStats = db
    .prepare(`
      SELECT
        COUNT(*) AS total_participantes,
        SUM(CASE WHEN tipo = 'padre' THEN 1 ELSE 0 END) AS total_padres,
        SUM(CASE WHEN tipo = 'jugador' THEN 1 ELSE 0 END) AS total_jugadores,
        MAX(completed_at) AS ultima_respuesta
      FROM sesiones
      WHERE completada = 1
    `)
    .get();

  const cleanAttributeStats = db
    .prepare(`
      SELECT
        p.atributo,
        COUNT(r.id) AS total_respuestas,
        COALESCE(SUM(r.es_correcta), 0) AS aciertos
      FROM respuestas r
      INNER JOIN sesiones s ON s.id = r.sesion_id AND s.completada = 1
      INNER JOIN preguntas p ON p.id = r.pregunta_id
      GROUP BY p.atributo
    `)
    .all();

  const questionStats = db
    .prepare(`
      SELECT
        p.id,
        p.atributo,
        p.texto,
        p.peso,
        p.activa,
        COUNT(r.id) AS total_respuestas,
        COALESCE(SUM(r.es_correcta), 0) AS aciertos
      FROM preguntas p
      LEFT JOIN (
        SELECT r.pregunta_id, r.id, r.es_correcta
        FROM respuestas r
        INNER JOIN sesiones s ON s.id = r.sesion_id
        WHERE s.completada = 1
      ) r ON r.pregunta_id = p.id
      WHERE p.activa = 1
      GROUP BY p.id
      ORDER BY p.atributo ASC, p.id ASC
    `)
    .all();

  return {
    participantStats,
    attributeStats: cleanAttributeStats,
    questionStats,
  };
}

module.exports = {
  getCompletedParticipants,
  getPresentationAggregates,
};
