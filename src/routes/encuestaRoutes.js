/**
 * Rutas API para la ventana /encuesta.
 */
const express = require('express');
const encuestaService = require('../services/encuestaService');
const {
  getOrAssignDeviceToken,
  setActiveSurveyCookie,
  getActiveSurveyCookie,
  clearActiveSurveyCookie,
  hashClientIp,
} = require('../middleware/auth');
const { createRateLimiter } = require('../middleware/rateLimit');

const router = express.Router();

const surveyLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 40,
  message: 'Esperá unos segundos antes de intentar nuevamente.',
});

// Verifica en servidor si este dispositivo ya completó la encuesta o tiene una en curso
router.get('/estado', (req, res, next) => {
  try {
    const deviceToken = getOrAssignDeviceToken(req, res);
    const activeSessionId = getActiveSurveyCookie(req);
    const status = encuestaService.getDeviceStatus(deviceToken, activeSessionId);
    res.json(status);
  } catch (err) {
    next(err);
  }
});

// Inicia una sesión, sortea 6 preguntas (1 por atributo) y las envía mezcladas sin respuesta correcta
router.post('/iniciar', surveyLimiter, (req, res, next) => {
  try {
    const deviceToken = getOrAssignDeviceToken(req, res);
    const ipHash = hashClientIp(req);
    const { nombre, tipo } = req.body || {};

    const sessionPayload = encuestaService.startSurvey({
      nombre,
      tipo,
      deviceToken,
      ipHash,
    });

    setActiveSurveyCookie(res, sessionPayload.sesionId, req);
    res.status(201).json(sessionPayload);
  } catch (err) {
    next(err);
  }
});

// Recibe las respuestas, las valida en servidor y devuelve solo agradecimiento (sin puntaje ni errores)
router.post('/responder', surveyLimiter, (req, res, next) => {
  try {
    const deviceToken = getOrAssignDeviceToken(req, res);
    const { sesionId, respuestas } = req.body || {};

    const result = encuestaService.submitSurvey({
      sessionId: sesionId,
      deviceToken,
      respuestas,
    });

    clearActiveSurveyCookie(res);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
