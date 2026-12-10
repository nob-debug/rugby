/**
 * Rutas API para el Modo En Vivo (tipo Kahoot):
 * - /api/envivo/tv: estado anónimo para la pantalla /envivo
 * - /api/envivo/estado: estado sincronizado para teléfonos en /encuesta
 * - /api/envivo/stream: SSE en tiempo real para /envivo, /encuesta y /admin
 * - /api/envivo/unirse: registro de participante en sala en vivo
 * - /api/envivo/responder: voto por pregunta activa (validación en servidor)
 */
const express = require('express');
const envivoService = require('../services/envivoService');
const sseService = require('../services/sseService');
const {
  getOrAssignDeviceToken,
  setActiveSurveyCookie,
  getActiveSurveyCookie,
  hashClientIp,
} = require('../middleware/auth');
const { createRateLimiter } = require('../middleware/rateLimit');

const router = express.Router();

const liveActionLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 60,
  message: 'Esperá unos segundos antes de intentar nuevamente.',
});

// Estado 100% anónimo para la pantalla TV /envivo
router.get('/tv', (req, res, next) => {
  try {
    res.setHeader('Cache-Control', 'no-store');
    res.json(envivoService.getTvLiveState());
  } catch (err) {
    next(err);
  }
});

// Estado sincronizado del teléfono del participante en /encuesta
router.get('/estado', (req, res, next) => {
  try {
    res.setHeader('Cache-Control', 'no-store');
    const deviceToken = getOrAssignDeviceToken(req, res);
    const activeSessionId = getActiveSurveyCookie(req);
    res.json(envivoService.getPublicParticipantState(deviceToken, activeSessionId));
  } catch (err) {
    next(err);
  }
});

// Stream SSE del canal 'envivo'
router.get('/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const snapshot = envivoService.getTvLiveState();
  res.write(`event: live-update\ndata: ${JSON.stringify(snapshot)}\n\n`);

  sseService.addClient(res, 'envivo');

  const heartbeat = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(heartbeat);
    }
  }, 25_000);

  req.on('close', () => {
    clearInterval(heartbeat);
  });
});

// Unirse a la sala en vivo (pide solo nombre y perfil, 1 sola vez)
router.post('/unirse', liveActionLimiter, (req, res, next) => {
  try {
    const deviceToken = getOrAssignDeviceToken(req, res);
    const activeSessionId = getActiveSurveyCookie(req);
    const ipHash = hashClientIp(req);
    const { nombre, tipo } = req.body || {};

    const result = envivoService.joinLiveRoom({
      nombre,
      tipo,
      deviceToken,
      ipHash,
      activeSessionId,
    });

    setActiveSurveyCookie(res, result.sesionId, req);
    res.status(201).json(result.estadoPublico);
  } catch (err) {
    next(err);
  }
});

// Responder la pregunta activa del presentador
router.post('/responder', liveActionLimiter, (req, res, next) => {
  try {
    const deviceToken = getOrAssignDeviceToken(req, res);
    const activeSessionId = getActiveSurveyCookie(req);
    const { sesionId, preguntaId, indice } = req.body || {};

    const result = envivoService.submitLiveAnswer({
      sessionId: sesionId || activeSessionId,
      deviceToken,
      preguntaId,
      indice,
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
