/**
 * Definición del esquema de base de datos SQLite.
 * Tablas requeridas: preguntas, sesiones, sesion_preguntas, respuestas.
 */
const { getDb } = require('./connection');

function initSchema() {
  const db = getDb();

  db.exec(`
    CREATE TABLE IF NOT EXISTS preguntas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      atributo TEXT NOT NULL CHECK(atributo IN (
        'Energía', 'Fuerza', 'Velocidad', 'Resistencia', 'Recuperación', 'Concentración'
      )),
      texto TEXT NOT NULL,
      opcion_a TEXT NOT NULL,
      opcion_b TEXT NOT NULL,
      opcion_c TEXT NOT NULL,
      opcion_d TEXT NOT NULL,
      opcion_correcta TEXT NOT NULL CHECK(opcion_correcta IN ('a', 'b', 'c', 'd')),
      peso REAL NOT NULL DEFAULT 16.67,
      activa INTEGER NOT NULL DEFAULT 1 CHECK(activa IN (0, 1)),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS sesiones (
      id TEXT PRIMARY KEY,
      nombre TEXT NOT NULL,
      tipo TEXT NOT NULL CHECK(tipo IN ('padre', 'jugador')),
      device_token TEXT NOT NULL,
      ip_hash TEXT,
      completada INTEGER NOT NULL DEFAULT 0 CHECK(completada IN (0, 1)),
      puntaje INTEGER NOT NULL DEFAULT 0,
      total_preguntas INTEGER NOT NULL DEFAULT 6,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      completed_at DATETIME
    );

    CREATE TABLE IF NOT EXISTS sesion_preguntas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sesion_id TEXT NOT NULL,
      pregunta_id INTEGER NOT NULL,
      orden INTEGER NOT NULL,
      opciones_orden TEXT NOT NULL,
      FOREIGN KEY (sesion_id) REFERENCES sesiones(id) ON DELETE CASCADE,
      FOREIGN KEY (pregunta_id) REFERENCES preguntas(id) ON DELETE CASCADE,
      UNIQUE(sesion_id, pregunta_id),
      UNIQUE(sesion_id, orden)
    );

    CREATE TABLE IF NOT EXISTS respuestas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sesion_id TEXT NOT NULL,
      pregunta_id INTEGER NOT NULL,
      opcion_elegida TEXT NOT NULL CHECK(opcion_elegida IN ('a', 'b', 'c', 'd')),
      es_correcta INTEGER NOT NULL CHECK(es_correcta IN (0, 1)),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (sesion_id) REFERENCES sesiones(id) ON DELETE CASCADE,
      FOREIGN KEY (pregunta_id) REFERENCES preguntas(id) ON DELETE CASCADE,
      UNIQUE(sesion_id, pregunta_id)
    );

    CREATE TABLE IF NOT EXISTS config_envivo (
      id INTEGER PRIMARY KEY CHECK(id = 1),
      modo TEXT NOT NULL DEFAULT 'libre' CHECK(modo IN ('libre', 'envivo')),
      estado TEXT NOT NULL DEFAULT 'esperando' CHECK(estado IN ('esperando', 'pregunta_activa', 'finalizada')),
      secuencia_ids TEXT NOT NULL DEFAULT '[]',
      indice_actual INTEGER NOT NULL DEFAULT -1,
      pregunta_actual_id INTEGER,
      opciones_orden TEXT NOT NULL DEFAULT '["a","b","c","d"]',
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (pregunta_actual_id) REFERENCES preguntas(id) ON DELETE SET NULL
    );

    INSERT OR IGNORE INTO config_envivo (id, modo, estado, secuencia_ids, indice_actual, pregunta_actual_id, opciones_orden)
    VALUES (1, 'libre', 'esperando', '[]', -1, NULL, '["a","b","c","d"]');

    CREATE INDEX IF NOT EXISTS idx_preguntas_atributo_activa ON preguntas(atributo, activa);
    CREATE INDEX IF NOT EXISTS idx_sesiones_device_completada ON sesiones(device_token, completada);
    CREATE INDEX IF NOT EXISTS idx_sesiones_completada ON sesiones(completada);
    CREATE INDEX IF NOT EXISTS idx_sesion_preguntas_sesion ON sesion_preguntas(sesion_id);
    CREATE INDEX IF NOT EXISTS idx_respuestas_sesion ON respuestas(sesion_id);
    CREATE INDEX IF NOT EXISTS idx_respuestas_pregunta ON respuestas(pregunta_id);
  `);

  // Migración segura: agregar columna `modo` a `sesiones` para separar sesiones de modo libre vs en vivo
  const cols = db.prepare('PRAGMA table_info(sesiones)').all();
  if (!cols.some((c) => c.name === 'modo')) {
    db.exec(`ALTER TABLE sesiones ADD COLUMN modo TEXT NOT NULL DEFAULT 'libre'`);
  }
}

module.exports = {
  initSchema,
};
