/**
 * Имитация входа.
 * Признак сессии — cookie mc_auth=1. Cookie ставится, если в запросе есть ?auth=1
 * или если отправлена форма /login. Без признака пользователь остаётся гостем.
 * Защищённые маршруты дополнительно пропускают через requireAuth.
 */

function readCookie(req, name) {
  const header = req.headers.cookie || '';
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

const AUTH_COOKIE = 'mc_auth=1; Path=/; HttpOnly; SameSite=Lax';
const CLEAR_COOKIE = 'mc_auth=; Path=/; HttpOnly; Max-Age=0; SameSite=Lax';

function attachUser(req, res, next) {
  const byQuery = req.query.auth === '1';
  const byCookie = readCookie(req, 'mc_auth') === '1';

  if (byQuery) {
    res.setHeader('Set-Cookie', AUTH_COOKIE);
  }

  req.user = byQuery || byCookie
    ? { name: 'Анна Соколова', role: 'patient' }
    : { name: 'Гость', role: 'guest' };

  res.locals.user = req.user;
  res.locals.path = req.path;
  next();
}

function requireAuth(req, res, next) {
  if (!req.user || req.user.role === 'guest') {
    return res.redirect('/login');
  }
  next();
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
