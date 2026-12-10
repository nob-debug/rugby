/**
 * Conexión singleton a SQLite con modo WAL y claves foráneas activas.
 */
const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const env = require('../config/env');

let dbInstance = null;

function getDb() {
  if (!dbInstance) {
    const dbDir = path.dirname(env.DB_PATH);
    if (!fs.existsSync(dbDir)) {
      fs.mkdirSync(dbDir, { recursive: true });
    }

    dbInstance = new Database(env.DB_PATH);
    try {
      dbInstance.pragma('journal_mode = WAL');
    } catch {
      // En algunos hostings compartidos (NFS), WAL no está soportado; usar modo estándar DELETE
      dbInstance.pragma('journal_mode = DELETE');
    }
    dbInstance.pragma('foreign_keys = ON');
    dbInstance.pragma('busy_timeout = 5000');
  }
  return dbInstance;
}

function closeDb() {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

module.exports = {
  getDb,
  closeDb,
};
