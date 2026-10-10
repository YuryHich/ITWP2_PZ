const { getValidation } = require('../config/loadValidation');
const { httpError } = require('../lib/httpError');

const AUTH_COOKIE = 'mc_auth=1; Path=/; HttpOnly; SameSite=Lax';
const CLEAR_COOKIE = 'mc_auth=; Path=/; HttpOnly; Max-Age=0; SameSite=Lax';

function safeDecode(value) {
  try { return decodeURIComponent(value); } catch (err) { return null; }
}

function readCookie(req, name) {
  const header = req.headers.cookie;
  if (!header || typeof header !== 'string') return null;
  if (header.length > getValidation().COOKIE_MAX) return null;
  for (const part of header.split(';')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const eq = trimmed.indexOf('=');
    const key = eq === -1 ? trimmed : trimmed.slice(0, eq);
    const raw = eq === -1 ? '' : trimmed.slice(eq + 1);
    if (key === name) {
      const decoded = safeDecode(raw);
      return decoded == null ? raw : decoded;
    }
  }
  return null;
}

function attachUser(req, res, next) {
  const byQuery = req.query && req.query.auth === '1';
  const byCookie = readCookie(req, 'mc_auth') === '1';
  if (byQuery) res.setHeader('Set-Cookie', AUTH_COOKIE);
  req.user = byQuery || byCookie
    ? { name: 'Анна Соколова', role: 'patient' }
    : { name: 'Гость', role: 'guest' };
  res.locals.user = req.user;
  res.locals.path = req.path;
  res.locals.notices = [];
  next();
}

function requireAuth(req, res, next) {
  if (req.user && req.user.role !== 'guest') return next();
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return next(httpError(401, 'Добавлять карточки может только вошедший пользователь.'));
  }
  return res.redirect('/login?reason=auth');
}

function requireApiAuth(req, res, next) {
  if (req.user && req.user.role !== 'guest') return next();
  return next(httpError(401, 'Нужна авторизация. Войдите через POST /login или cookie mc_auth=1 / ?auth=1.'));
}

function login(req, res) {
  res.setHeader('Set-Cookie', AUTH_COOKIE);
  res.redirect('/');
}

function logout(req, res) {
  res.setHeader('Set-Cookie', CLEAR_COOKIE);
  res.redirect('/');
}

function openApiSession(req, res) {
  res.setHeader('Set-Cookie', AUTH_COOKIE);
  res.json({ data: { ok: true } });
}

function closeApiSession(req, res) {
  res.setHeader('Set-Cookie', CLEAR_COOKIE);
  res.status(204).end();
}

module.exports = {
  attachUser,
  requireAuth,
  requireApiAuth,
  login,
  logout,
  openApiSession,
  closeApiSession,
};
