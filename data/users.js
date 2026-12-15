const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { httpError } = require('../lib/httpError');
const { writeError } = require('../lib/fileLog');
const { credentialHash } = require('../lib/credentialHash');

function usersFile() {
  return process.env.USERS_PATH || path.join(__dirname, 'users.json');
}
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function assertEmail(email) {
  if (!email || email.length > 120 || !EMAIL_RE.test(email)) {
    throw httpError(400, 'Укажите почту в виде имени@домен.');
  }
}

function assertPassword(password) {
  const value = String(password || '');
  if (value.length < 8 || value.length > 80 || !/[A-Za-zА-Яа-яЁё]/.test(value) || !/\d/.test(value)) {
    throw httpError(400, 'Пароль: от 8 символов, хотя бы одна буква и одна цифра.');
  }
}

function load() {
  const file = usersFile();
  if (!fs.existsSync(file)) return [];
  let raw;
  try {
    raw = fs.readFileSync(file, 'utf8');
  } catch (err) {
    writeError('[users] Не удалось прочитать файл пользователей.');
    throw httpError(500, 'Не удалось прочитать файл пользователей');
  }
  let data;
  try {
    data = JSON.parse(raw);
  } catch (err) {
    writeError('[users] Файл пользователей повреждён.');
    throw httpError(500, 'Некорректный файл пользователей');
  }
  if (!Array.isArray(data)) {
    writeError('[users] Файл пользователей повреждён.');
    throw httpError(500, 'Некорректный файл пользователей');
  }
  return data.filter((item) => item && typeof item.email === 'string' && typeof item.credentialHash === 'string');
}

function save(list) {
  const file = usersFile();
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(list, null, 2)}\n`, 'utf8');
  try {
    fs.renameSync(tmp, file);
  } catch (err) {
    fs.copyFileSync(tmp, file);
    try { fs.unlinkSync(tmp); } catch (ignore) { /* ignore */ }
  }
}

function publicUser(user) {
  return { id: user.id, email: user.email, role: 'patient', name: user.email };
}

function register(emailRaw, password) {
  const email = normalizeEmail(emailRaw);
  assertEmail(email);
  assertPassword(password);
  const list = load();
  if (list.some((item) => item.email === email)) {
    throw httpError(409, 'Такая почта уже зарегистрирована.');
  }
  const user = {
    id: list.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0) + 1,
    email,
    credentialHash: credentialHash(email, password),
    sessionToken: null,
  };
  list.push(user);
  save(list);
  return publicUser(user);
}

function hashesMatch(expected, actual) {
  const left = Buffer.from(String(expected));
  const right = Buffer.from(String(actual));
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

function login(emailRaw, password) {
  const email = normalizeEmail(emailRaw);
  assertEmail(email);
  const list = load();
  const user = list.find((item) => item.email === email);
  const actual = credentialHash(email, password || '');
  const expected = user ? user.credentialHash : actual;
  const same = hashesMatch(expected, actual);
  if (!user || !same) throw httpError(401, 'Почта или пароль не подходят.');
  user.sessionToken = crypto.randomBytes(24).toString('hex');
  save(list);
  return { ...publicUser(user), sessionToken: user.sessionToken };
}

function findBySession(token) {
  if (!token || typeof token !== 'string') return null;
  const user = load().find((item) => item.sessionToken && item.sessionToken === token);
  return user ? publicUser(user) : null;
}

function clearSession(token) {
  if (!token) return;
  const list = load();
  const user = list.find((item) => item.sessionToken === token);
  if (!user) return;
  user.sessionToken = null;
  save(list);
}

module.exports = {
  register,
  login,
  findBySession,
  clearSession,
  usersFile,
};
