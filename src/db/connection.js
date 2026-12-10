/**
 * Conexión singleton a SQLite usando `sql.js` (100% WebAssembly / JavaScript puro).
 * No requiere compilación C++ ni GLIBC 2.29+, por lo que funciona en Hostinger y cualquier hosting Linux/macOS/Windows.
 * Expone la misma API síncrona (`exec`, `pragma`, `prepare().get/all/run`, `transaction`)
 * y persiste cada cambio de forma atómica en el archivo SQLite `env.DB_PATH`.
 */
const fs = require('fs');
const path = require('path');
const initSqlJs = require('sql.js');
const env = require('../config/env');

let SQL = null;
let dbWrapper = null;

function isPlainObject(val) {
  return val !== null && typeof val === 'object' && !Array.isArray(val) && !(val instanceof Uint8Array);
}

function normalizeSqlValue(val) {
  if (val === undefined) return null;
  if (typeof val === 'boolean') return val ? 1 : 0;
  return val;
}

function buildBindParams(sql, args) {
  if (!args || args.length === 0) return null;

  if (args.length === 1 && isPlainObject(args[0])) {
    const source = args[0];
    const bound = {};
    // Detectar únicamente los parámetros nombrados presentes en la consulta (@param, :param, $param)
    const matches = sql.match(/[@:$][A-Za-z_][A-Za-z0-9_]*/g) || [];
    for (const token of matches) {
      const key = token.slice(1);
      if (Object.prototype.hasOwnProperty.call(source, key)) {
        bound[token] = normalizeSqlValue(source[key]);
      } else if (Object.prototype.hasOwnProperty.call(source, token)) {
        bound[token] = normalizeSqlValue(source[token]);
      }
    }
    return bound;
  }

  return args.map(normalizeSqlValue);
}

function createWrapper(rawDb, dbPath) {
  let txDepth = 0;

  function persist() {
    const dbDir = path.dirname(dbPath);
    if (!fs.existsSync(dbDir)) {
      fs.mkdirSync(dbDir, { recursive: true });
    }
    const data = Buffer.from(rawDb.export());
    const tmpPath = `${dbPath}.tmp`;
    fs.writeFileSync(tmpPath, data);
    fs.renameSync(tmpPath, dbPath);
  }

  function getLastInsertRowid() {
    const stmt = rawDb.prepare('SELECT last_insert_rowid() AS id');
    try {
      return stmt.step() ? Number(stmt.getAsObject().id || 0) : 0;
    } finally {
      stmt.free();
    }
  }

  return {
    exec(sql) {
      rawDb.exec(sql);
      if (txDepth === 0) {
        persist();
      }
    },

    pragma(expr) {
      // WAL y busy_timeout no aplican a WASM en memoria; foreign_keys sí se ejecuta
      const lower = String(expr || '').toLowerCase();
      if (lower.includes('journal_mode') || lower.includes('busy_timeout')) {
        return;
      }
      rawDb.exec(`PRAGMA ${expr}`);
    },

    prepare(sql) {
      return {
        get(...args) {
          const stmt = rawDb.prepare(sql);
          try {
            const params = buildBindParams(sql, args);
            if (params) stmt.bind(params);
            if (!stmt.step()) return undefined;
            return stmt.getAsObject();
          } finally {
            stmt.free();
          }
        },

        all(...args) {
          const stmt = rawDb.prepare(sql);
          try {
            const params = buildBindParams(sql, args);
            if (params) stmt.bind(params);
            const rows = [];
            while (stmt.step()) {
              rows.push(stmt.getAsObject());
            }
            return rows;
          } finally {
            stmt.free();
          }
        },

        run(...args) {
          const stmt = rawDb.prepare(sql);
          try {
            const params = buildBindParams(sql, args);
            if (params) stmt.bind(params);
            stmt.step();
          } finally {
            stmt.free();
          }
          const changes = rawDb.getRowsModified();
          const lastInsertRowid = getLastInsertRowid();
          if (txDepth === 0) {
            persist();
          }
          return { changes, lastInsertRowid };
        },
      };
    },

    transaction(fn) {
      return (...args) => {
        const isOuter = txDepth === 0;
        if (isOuter) rawDb.exec('BEGIN');
        txDepth += 1;
        try {
          const result = fn(...args);
          txDepth -= 1;
          if (isOuter) {
            rawDb.exec('COMMIT');
            persist();
          }
          return result;
        } catch (err) {
          txDepth -= 1;
          if (isOuter) {
            try {
              rawDb.exec('ROLLBACK');
            } catch {
              // Ignorar si ya fue revertida
            }
          }
          throw err;
        }
      };
    },

    close() {
      try {
        persist();
      } catch {
        // Ignorar si ya se cerró
      }
      rawDb.close();
    },
  };
}

async function initDb() {
  if (dbWrapper) return dbWrapper;

  if (!SQL) {
    const wasmPath = require.resolve('sql.js/dist/sql-wasm.wasm');
    SQL = await initSqlJs({
      locateFile: () => wasmPath,
    });
  }

  const dbPath = env.DB_PATH;
  const dbDir = path.dirname(dbPath);
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }

  let rawDb;
  if (fs.existsSync(dbPath)) {
    const fileBuffer = fs.readFileSync(dbPath);
    rawDb = new SQL.Database(fileBuffer);
  } else {
    rawDb = new SQL.Database();
  }

  rawDb.exec('PRAGMA foreign_keys = ON');
  dbWrapper = createWrapper(rawDb, dbPath);
  return dbWrapper;
}

function getDb() {
  if (!dbWrapper) {
    throw new Error('Base de datos no inicializada. Llamá a await initDb() al iniciar el servidor.');
  }
  return dbWrapper;
}

function closeDb() {
  if (dbWrapper) {
    dbWrapper.close();
    dbWrapper = null;
  }
}

module.exports = {
  initDb,
  getDb,
  closeDb,
};
