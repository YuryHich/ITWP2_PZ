/**
 * Имитация входа.
 * Признак сессии — cookie mc_auth=1. Cookie ставится, если в запросе есть ?auth=1
 * или если отправлена форма /login. Без признака пользователь остаётся гостем.
 * Защищённые маршруты дополнительно пропускают через requireAuth.
 */

const { HttpError } = require('./httpError');
const { getValidation } = require('../config/loadValidation');

const AUTH_COOKIE = 'mc_auth=1; Path=/; HttpOnly; SameSite=Lax';
const CLEAR_COOKIE = 'mc_auth=; Path=/; HttpOnly; Max-Age=0; SameSite=Lax';

function safeDecode(value) {
  try {
    return decodeURIComponent(value);
  } catch (err) {
    return null;
  }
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

function isExactAuthFlag(value) {
  return value === '1';
}

function attachUser(req, res, next) {
  const queryAuth = req.query && req.query.auth;
  const byQuery = isExactAuthFlag(queryAuth);
  const byCookie = isExactAuthFlag(readCookie(req, 'mc_auth'));

  if (byQuery) {
    res.setHeader('Set-Cookie', AUTH_COOKIE);
  }

  req.user = byQuery || byCookie
    ? { name: 'Анна Соколова', role: 'patient' }
    : { name: 'Гость', role: 'guest' };

  res.locals.user = req.user;
  res.locals.path = req.path;
  res.locals.notices = [];
  next();
}

function requireAuth(req, res, next) {
  if (req.user && req.user.role !== 'guest') {
    return next();
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return next(HttpError.unauthorized(
      'Добавлять карточки может только вошедший пользователь. Войдите и отправьте форму снова.',
    ));
  }

  return res.redirect('/login?reason=auth');
}

function login(req, res) {
  res.setHeader('Set-Cookie', AUTH_COOKIE);
  res.redirect('/');
}

function logout(req, res) {
  res.setHeader('Set-Cookie', CLEAR_COOKIE);
  res.redirect('/');
}

module.exports = { attachUser, requireAuth, login, logout };
