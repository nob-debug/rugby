/**
 * Configuración centralizada de variables de entorno.
 * Mantiene los secretos (contraseña de admin, firma de cookies) fuera del código fuente.
 */
const path = require('path');
require('dotenv').config();

const ROOT_DIR = path.resolve(__dirname, '..', '..');

const rawPort = process.env.PORT;
const parsedPort = rawPort ? Number(rawPort) : 3000;

const env = {
  HOST: process.env.HOST || '0.0.0.0',
  HAS_EXPLICIT_HOST: Boolean(process.env.HOST),
  // Soporta puerto numérico y también Unix socket / named pipe (usado por Passenger/LiteSpeed en Hostinger)
  PORT: Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : rawPort || 3000,
  NODE_ENV: process.env.NODE_ENV || 'development',
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || 'Tosco2026',
  SESSION_SECRET: process.env.SESSION_SECRET || 'dev-rugby-nutricion-secret-cambiar-en-prod',
  DB_PATH: path.resolve(ROOT_DIR, process.env.DB_PATH || './data/nutricion_rugby.db'),
  IS_PROD: process.env.NODE_ENV === 'production',
};

if (!process.env.ADMIN_PASSWORD) {
  console.warn(
    '[ADVERTENCIA] ADMIN_PASSWORD no está configurada en .env. Se usará la contraseña por defecto solo para desarrollo.'
  );
}

module.exports = env;
