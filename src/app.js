/**
 * Configuración principal de la aplicación Express.
 */
const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');

const pagesRoutes = require('./routes/pagesRoutes');
const encuestaRoutes = require('./routes/encuestaRoutes');
const adminRoutes = require('./routes/adminRoutes');
const presentacionRoutes = require('./routes/presentacionRoutes');
const envivoRoutes = require('./routes/envivoRoutes');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

function createApp() {
  const app = express();

  // Confía en el primer proxy (útil en Render, Railway, Nginx, cPanel)
  app.set('trust proxy', 1);

  // Cabeceras básicas de seguridad sin dependencias pesadas
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  // Archivos estáticos (CSS, JS, imágenes)
  const publicDir = path.resolve(__dirname, '..', 'public');
  app.use(express.static(publicDir, { extensions: false }));

  // Salud del servidor (útil para hosting / monitoreo)
  app.get('/api/health', (req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  // Rutas API modulares
  app.use('/api/encuesta', encuestaRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/presentacion', presentacionRoutes);
  app.use('/api/envivo', envivoRoutes);

  // Rutas de vistas HTML (/encuesta, /admin, /presentacion)
  app.use('/', pagesRoutes);

  // Manejo de 404 y errores
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = {
  createApp,
};
