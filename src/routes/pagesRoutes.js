/**
 * Rutas de páginas HTML para las 3 ventanas independientes:
 * - /encuesta
 * - /admin
 * - /presentacion
 */
const path = require('path');
const express = require('express');

const router = express.Router();
const VIEWS_DIR = path.resolve(__dirname, '..', '..', 'public', 'views');

router.get('/', (req, res) => {
  res.redirect('/encuesta');
});

router.get('/encuesta', (req, res) => {
  res.sendFile(path.join(VIEWS_DIR, 'encuesta.html'));
});

router.get('/admin', (req, res) => {
  res.sendFile(path.join(VIEWS_DIR, 'admin.html'));
});

router.get('/presentacion', (req, res) => {
  res.sendFile(path.join(VIEWS_DIR, 'presentacion.html'));
});

router.get('/envivo', (req, res) => {
  res.sendFile(path.join(VIEWS_DIR, 'envivo.html'));
});

router.get('/julio', (req, res) => {
  res.sendFile(path.join(VIEWS_DIR, 'julio.html'));
});

module.exports = router;
