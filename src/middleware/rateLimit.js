/**
 * Limitador liviano de solicitudes en memoria para proteger endpoints sensibles (login y envío).
 */

function createRateLimiter({ windowMs = 60_000, max = 30, message = 'Demasiadas solicitudes, intentá en unos segundos.' } = {}) {
  const hits = new Map();

  // Limpieza periódica para evitar acumulación en memoria
  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits.entries()) {
      if (now > entry.resetAt) {
        hits.delete(key);
      }
    }
  }, windowMs);
  cleanup.unref();

  return (req, res, next) => {
    const ip =
      (req.headers['x-forwarded-for'] || '').toString().split(',')[0].trim() ||
      req.socket?.remoteAddress ||
      'unknown';

    const now = Date.now();
    const entry = hits.get(ip);

    if (!entry || now > entry.resetAt) {
      hits.set(ip, { count: 1, resetAt: now + windowMs });
      return next();
    }

    entry.count += 1;
    if (entry.count > max) {
      return res.status(429).json({ error: message });
    }
    return next();
  };
}

module.exports = {
  createRateLimiter,
};
