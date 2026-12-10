/**
 * Middleware de autenticación del panel /admin y manejo de tokens firmados en cookies HttpOnly.
 * Todo el estado de sesión y control anti-duplicado se valida del lado del servidor.
 */
const crypto = require('crypto');
const env = require('../config/env');

const ADMIN_COOKIE = 'rugby_admin_session';
const DEVICE_COOKIE = 'rugby_device_token';
const ACTIVE_SURVEY_COOKIE = 'rugby_active_survey';

function signValue(value) {
  const hmac = crypto.createHmac('sha256', env.SESSION_SECRET).update(value).digest('hex');
  return `${value}.${hmac}`;
}

function verifySignedValue(signed) {
  if (typeof signed !== 'string' || !signed.includes('.')) return null;
  const lastDot = signed.lastIndexOf('.');
  const value = signed.slice(0, lastDot);
  const sig = signed.slice(lastDot + 1);

  const expectedSig = crypto
    .createHmac('sha256', env.SESSION_SECRET)
    .update(value)
    .digest('hex');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return null;

  return crypto.timingSafeEqual(sigBuf, expectedBuf) ? value : null;
}

function verifyAdminPassword(candidate) {
  if (typeof candidate !== 'string') return false;
  const a = crypto.createHash('sha256').update(candidate).digest();
  const b = crypto.createHash('sha256').update(env.ADMIN_PASSWORD).digest();
  return crypto.timingSafeEqual(a, b);
}

function createAdminToken() {
  const expiresAt = Date.now() + 12 * 60 * 60 * 1000; // 12 horas
  const payload = `admin:${expiresAt}`;
  return signValue(payload);
}

function isAdminAuthenticated(req) {
  const raw = req.cookies?.[ADMIN_COOKIE];
  const verified = verifySignedValue(raw);
  if (!verified || !verified.startsWith('admin:')) return false;

  const expiresAt = Number(verified.split(':')[1]);
  return Number.isFinite(expiresAt) && Date.now() < expiresAt;
}

function requireAdmin(req, res, next) {
  if (!isAdminAuthenticated(req)) {
    return res.status(401).json({ error: 'Sesión de administrador requerida.' });
  }
  return next();
}

function isHttpsRequest(req) {
  if (!req) return env.IS_PROD;
  const proto = (req.headers?.['x-forwarded-proto'] || '').toString().split(',')[0].trim();
  return Boolean(req.secure || proto === 'https');
}

function getOrAssignDeviceToken(req, res) {
  const existing = verifySignedValue(req.cookies?.[DEVICE_COOKIE]);
  if (existing) {
    return existing;
  }

  const newToken = crypto.randomUUID();
  res.cookie(DEVICE_COOKIE, signValue(newToken), {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.IS_PROD && isHttpsRequest(req),
    maxAge: 365 * 24 * 60 * 60 * 1000, // 1 año
  });
  return newToken;
}

function setActiveSurveyCookie(res, sessionId, req = null) {
  res.cookie(ACTIVE_SURVEY_COOKIE, signValue(sessionId), {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.IS_PROD && isHttpsRequest(req),
    maxAge: 2 * 60 * 60 * 1000, // 2 horas
  });
}

function getActiveSurveyCookie(req) {
  return verifySignedValue(req.cookies?.[ACTIVE_SURVEY_COOKIE]);
}

function clearActiveSurveyCookie(res) {
  res.clearCookie(ACTIVE_SURVEY_COOKIE);
}

function hashClientIp(req) {
  const rawIp =
    (req.headers['x-forwarded-for'] || '').toString().split(',')[0].trim() ||
    req.socket?.remoteAddress ||
    'unknown';
  return crypto.createHash('sha256').update(`${rawIp}:${env.SESSION_SECRET}`).digest('hex').slice(0, 24);
}

module.exports = {
  ADMIN_COOKIE,
  isHttpsRequest,
  verifyAdminPassword,
  createAdminToken,
  isAdminAuthenticated,
  requireAdmin,
  getOrAssignDeviceToken,
  setActiveSurveyCookie,
  getActiveSurveyCookie,
  clearActiveSurveyCookie,
  hashClientIp,
};
