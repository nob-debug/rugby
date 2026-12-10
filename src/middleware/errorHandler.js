/**
 * Manejo centralizado de errores y rutas inexistentes.
 */

function notFoundHandler(req, res) {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'Endpoint no encontrado.' });
  }
  return res.status(404).send('Página no encontrada. Rutas disponibles: /encuesta, /admin, /presentacion');
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const status = err.status || 500;
  if (status >= 500) {
    console.error('[ERROR]', err);
  }
  const message = err.expose ? err.message : 'Ocurrió un error interno en el servidor.';

  if (req.path.startsWith('/api/')) {
    return res.status(status).json({ error: message });
  }
  return res.status(status).send(message);
}

module.exports = {
  notFoundHandler,
  errorHandler,
};
