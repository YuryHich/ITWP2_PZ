const { getValidation } = require('../config/loadValidation');
const { httpError } = require('../lib/httpError');

const ACCOUNTS = Object.freeze({
  1: Object.freeze({ name: 'Анна Соколова', role: 'patient' }),
  admin: Object.freeze({ name: 'Администратор', role: 'admin' }),
});
const GUEST = Object.freeze({ name: 'Не авторизован', role: 'guest' });
const CLEAR_COOKIE = 'mc_auth=; Path=/; HttpOnly; Max-Age=0; SameSite=Lax';

function authCookie(key) {
  return `mc_auth=${key}; Path=/; HttpOnly; SameSite=Lax`;
}

function accountKey(value) {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(ACCOUNTS, value) ? value : null;
}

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
  const byQuery = accountKey(req.query && req.query.auth);
  const byCookie = accountKey(readCookie(req, 'mc_auth'));
  if (byQuery) res.setHeader('Set-Cookie', authCookie(byQuery));
  const key = byQuery || byCookie;
  req.user = key ? { ...ACCOUNTS[key] } : { ...GUEST };
  res.locals.user = req.user;
  res.locals.path = req.path;
  res.locals.notices = [];
  next();
}

function isLoggedIn(req) {
  return Boolean(req.user && req.user.role !== 'guest');
}

function requireAuth(req, res, next) {
  if (isLoggedIn(req)) return next();
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return next(httpError(401, 'Это действие доступно только вошедшему пользователю.'));
  }
  return res.redirect('/login?reason=auth');
}

function requireLogin(message) {
  return function loginGate(req, res, next) {
    if (isLoggedIn(req)) return next();
    return next(httpError(401, message));
  };
}

function requireAdmin(req, res, next) {
  if (req.user && req.user.role === 'admin') return next();
  if (!isLoggedIn(req)) {
    if (req.method === 'GET' || req.method === 'HEAD') return res.redirect('/login?reason=admin');
    return next(httpError(401, 'Это действие доступно только администратору. Войдите как администратор и повторите действие.'));
  }
  return next(httpError(403, 'Добавлять, изменять и удалять карточки врачей, консультации и отзывы может только администратор.'));
}

function requireApiAuth(req, res, next) {
  if (isLoggedIn(req)) return next();
  return next(httpError(401, 'Нужна авторизация. Войдите через POST /login или cookie mc_auth=1 / ?auth=1.'));
}

function login(req, res) {
  const asAdmin = req.body && req.body.role === 'admin';
  res.setHeader('Set-Cookie', authCookie(asAdmin ? 'admin' : '1'));
  res.redirect('/');
}

function logout(req, res) {
  res.setHeader('Set-Cookie', CLEAR_COOKIE);
  res.redirect('/');
}

module.exports = {
  attachUser,
  requireAuth,
  requireLogin,
  requireAdmin,
  requireApiAuth,
  login,
  logout,
};
