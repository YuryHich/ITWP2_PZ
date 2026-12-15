const { getValidation } = require('../config/loadValidation');
const { httpError } = require('../lib/httpError');
const users = require('../data/users');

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

async function userFromCookie(value) {
  if (typeof value === 'string' && value.startsWith('s.')) {
    const user = await users.findBySession(value.slice(2));
    if (user) return { name: user.email, email: user.email, role: user.role, id: user.id };
  }
  return null;
}

async function attachUser(req, res, next) {
  req.user = (await userFromCookie(readCookie(req, 'mc_auth'))) || { ...GUEST };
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
  return next(httpError(401, 'Нужна авторизация. Войдите почтой и паролем.'));
}

async function login(req, res) {
  try {
    const user = await users.login(req.body && req.body.email, req.body && req.body.password);
    const previous = readCookie(req, 'mc_auth');
    if (previous && previous.startsWith('s.') && previous.slice(2) !== user.sessionToken) {
      await users.clearSession(previous.slice(2));
    }
    res.setHeader('Set-Cookie', authCookie(`s.${user.sessionToken}`));
    return res.redirect('/');
  } catch (err) {
    return res.redirect('/login?reason=credentials');
  }
}

async function logout(req, res) {
  const cookie = readCookie(req, 'mc_auth');
  if (cookie && cookie.startsWith('s.')) await users.clearSession(cookie.slice(2));
  res.setHeader('Set-Cookie', CLEAR_COOKIE);
  res.redirect('/');
}

function openApiSession(req, res, next) {
  if (!isLoggedIn(req)) {
    return next(httpError(401, 'Нужна авторизация. Войдите как врач, администратор или пациент.'));
  }
  res.json({
    data: {
      id: req.user.id,
      name: req.user.name,
      role: req.user.role,
      email: req.user.email || null,
    },
  });
}

async function closeApiSession(req, res) {
  const cookie = readCookie(req, 'mc_auth');
  if (cookie && cookie.startsWith('s.')) await users.clearSession(cookie.slice(2));
  res.setHeader('Set-Cookie', CLEAR_COOKIE);
  res.status(204).end();
}

module.exports = {
  authCookie,
  readCookie,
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
