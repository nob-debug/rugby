/**
 * Rutas API protegidas para la ventana /admin.
 */
const express = require('express');
const env = require('../config/env');
const { ATTRIBUTES } = require('../config/attributes');
const adminService = require('../services/adminService');
const envivoService = require('../services/envivoService');
const {
  ADMIN_COOKIE,
  isHttpsRequest,
  verifyAdminPassword,
  createAdminToken,
  isAdminAuthenticated,
  requireAdmin,
} = require('../middleware/auth');
const { createRateLimiter } = require('../middleware/rateLimit');

const router = express.Router();

const loginLimiter = createRateLimiter({
  windowMs: 5 * 60_000,
  max: 15,
  message: 'Demasiados intentos de ingreso. Esperá unos minutos.',
});

router.get('/sesion', (req, res) => {
  res.json({
    autenticado: isAdminAuthenticated(req),
    atributos: ATTRIBUTES.map(({ key, slug, label, color, shortDesc }) => ({
      key,
      slug,
      label,
      color,
      shortDesc,
    })),
  });
});

router.post('/login', loginLimiter, (req, res) => {
  const { password } = req.body || {};
  if (!verifyAdminPassword(password)) {
    return res.status(401).json({ error: 'Contraseña incorrecta.' });
  }

  const token = createAdminToken();
  res.cookie(ADMIN_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.IS_PROD && isHttpsRequest(req),
    maxAge: 12 * 60 * 60 * 1000,
  });

  return res.json({ ok: true, autenticado: true });
});

router.post('/logout', (req, res) => {
  res.clearCookie(ADMIN_COOKIE);
  res.json({ ok: true });
});

// --- Endpoints protegidos ---
router.get('/preguntas', requireAdmin, (req, res, next) => {
  try {
    res.json(adminService.getQuestionsDashboard());
  } catch (err) {
    next(err);
  }
});

router.post('/preguntas', requireAdmin, (req, res, next) => {
  try {
    const created = adminService.createQuestion(req.body || {});
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.put('/preguntas/:id', requireAdmin, (req, res, next) => {
  try {
    const updated = adminService.updateQuestion(req.params.id, req.body || {});
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.patch('/preguntas/:id/activa', requireAdmin, (req, res, next) => {
  try {
    const { activa } = req.body || {};
    const updated = adminService.toggleQuestionActive(req.params.id, activa);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.get('/participantes', requireAdmin, (req, res, next) => {
  try {
    const search = typeof req.query.q === 'string' ? req.query.q : '';
    const tipo = typeof req.query.tipo === 'string' ? req.query.tipo : '';
    res.json(adminService.getParticipants({ search, tipo }));
  } catch (err) {
    next(err);
  }
});

router.get('/exportar-csv', requireAdmin, (req, res, next) => {
  try {
    const search = typeof req.query.q === 'string' ? req.query.q : '';
    const tipo = typeof req.query.tipo === 'string' ? req.query.tipo : '';
    const csvContent = adminService.exportParticipantsCsv({ search, tipo });

    const dateStamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="encuesta-nutricion-rugby-${dateStamp}.csv"`
    );
    res.send(csvContent);
  } catch (err) {
    next(err);
  }
});

router.post('/reiniciar', requireAdmin, (req, res, next) => {
  try {
    const result = adminService.resetData(req.body || {});
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// --- Control de Modo En Vivo (tipo Kahoot) ---
router.get('/envivo', requireAdmin, (req, res, next) => {
  try {
    res.json(envivoService.getAdminLiveState());
  } catch (err) {
    next(err);
  }
});

router.put('/envivo/modo', requireAdmin, (req, res, next) => {
  try {
    const { modo } = req.body || {};
    res.json(envivoService.setMode(modo));
  } catch (err) {
    next(err);
  }
});

router.post('/envivo/secuencia', requireAdmin, (req, res, next) => {
  try {
    const { accion, preguntaIds } = req.body || {};
    if (accion === 'sortear') {
      return res.json(envivoService.regenerateSequence());
    }
    return res.json(envivoService.saveCustomSequence(preguntaIds));
  } catch (err) {
    return next(err);
  }
});

router.post('/envivo/control', requireAdmin, (req, res, next) => {
  try {
    const { accion, preguntaId, indice } = req.body || {};
    res.json(envivoService.controlLive({ accion, preguntaId, indice }));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
