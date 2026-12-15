const { getValidation } = require('../config/loadValidation');
const { httpError } = require('../lib/httpError');
const users = require('../data/users');

const ACCOUNTS = Object.freeze({
  doctor: Object.freeze({ name: 'Врач', role: 'doctor' }),
  admin: Object.freeze({ name: 'Администратор', role: 'admin' }),
});
const GUEST = Object.freeze({ name: 'Не авторизован', role: 'guest' });
const CLEAR_COOKIE = 'mc_auth=; Path=/; HttpOnly; Max-Age=0; SameSite=Lax';

function authCookie(key) {
  return `mc_auth=${key}; Path=/; HttpOnly; SameSite=Lax`;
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

function userFromCookie(value) {
  if (value === 'doctor' || value === 'admin') return { ...ACCOUNTS[value] };
  if (typeof value === 'string' && value.startsWith('s.')) {
    const patient = users.findBySession(value.slice(2));
    if (patient) return { name: patient.email, email: patient.email, role: 'patient', id: patient.id };
  }
  return null;
}

function attachUser(req, res, next) {
  const queryAuth = req.query && typeof req.query.auth === 'string' ? req.query.auth : '';
  if (queryAuth === 'doctor' || queryAuth === 'admin') {
    const previous = readCookie(req, 'mc_auth');
    if (previous && previous.startsWith('s.')) users.clearSession(previous.slice(2));
    res.setHeader('Set-Cookie', authCookie(queryAuth));
    req.user = { ...ACCOUNTS[queryAuth] };
  } else {
    req.user = userFromCookie(readCookie(req, 'mc_auth')) || { ...GUEST };
  }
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
  return next(httpError(401, 'Нужна авторизация. Войдите через POST /api/auth/login или cookie врача и администратора.'));
}

function login(req, res) {
  const role = req.body && req.body.role;
  if (role === 'admin' || role === 'doctor') {
    const previous = readCookie(req, 'mc_auth');
    if (previous && previous.startsWith('s.')) users.clearSession(previous.slice(2));
    res.setHeader('Set-Cookie', authCookie(role));
    return res.redirect('/');
  }
  return res.redirect('/login');
}

function logout(req, res) {
  const cookie = readCookie(req, 'mc_auth');
  if (cookie && cookie.startsWith('s.')) users.clearSession(cookie.slice(2));
  res.setHeader('Set-Cookie', CLEAR_COOKIE);
  res.redirect('/');
}

function openApiSession(req, res, next) {
  if (!isLoggedIn(req)) {
    return next(httpError(401, 'Нужна авторизация. Войдите как врач, администратор или пациент.'));
  }
  res.json({
    data: {
      name: req.user.name,
      role: req.user.role,
      email: req.user.email || null,
    },
  });
}

function closeApiSession(req, res) {
  const cookie = readCookie(req, 'mc_auth');
  if (cookie && cookie.startsWith('s.')) users.clearSession(cookie.slice(2));
  res.setHeader('Set-Cookie', CLEAR_COOKIE);
  res.status(204).end();
}

module.exports = {
  authCookie,
  attachUser,
  requireAuth,
  requireLogin,
  requireAdmin,
  requireApiAuth,
  login,
  logout,
  openApiSession,
  closeApiSession,
};
