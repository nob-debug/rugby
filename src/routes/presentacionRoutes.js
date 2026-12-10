/**
 * Rutas API de solo lectura y 100% anónimas para la ventana /presentacion.
 * Soporta tanto polling cada 5 segundos como SSE (Server-Sent Events) en vivo.
 */
const express = require('express');
const presentacionService = require('../services/presentacionService');
const sseService = require('../services/sseService');

const router = express.Router();

// Endpoint de resumen agregado (usado en carga inicial y polling cada 5s)
router.get('/resumen', (req, res, next) => {
  try {
    res.setHeader('Cache-Control', 'no-store');
    res.json(presentacionService.getPresentationSummary());
  } catch (err) {
    next(err);
  }
});

// Stream SSE para actualización instantánea ante nuevas respuestas o ediciones del admin
router.get('/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  // Enviar snapshot inicial inmediatamente
  const initialData = presentacionService.getPresentationSummary();
  res.write(`event: update\ndata: ${JSON.stringify(initialData)}\n\n`);

  sseService.addClient(res);

  // Heartbeat cada 25 segundos para mantener viva la conexión en proxies/hosting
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

module.exports = router;
