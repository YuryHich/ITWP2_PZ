const crypto = require('crypto');
const { User, Consultation } = require('../models');
const { httpError } = require('../lib/httpError');
const { writeError } = require('../lib/fileLog');
const { credentialHash } = require('../lib/credentialHash');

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

const DEMO_ACCOUNTS = Object.freeze([
  Object.freeze({ role: 'patient', email: 'patient@medconnect.by', password: 'Patient123!', label: 'Пациент' }),
  Object.freeze({ role: 'doctor', email: 'doctor@medconnect.by', password: 'Doctor123!', label: 'Врач' }),
  Object.freeze({ role: 'admin', email: 'admin@medconnect.by', password: 'Admin123!', label: 'Администратор' }),
]);

function publicUser(user) {
  const role = user.role === 'admin' || user.role === 'doctor' ? user.role : 'patient';
  return { id: user.id, email: user.email, role, name: user.email };
}

function hashesMatch(expected, actual) {
  const left = Buffer.from(String(expected));
  const right = Buffer.from(String(actual));
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

function storageFailed() {
  writeError('[users] Не удалось прочитать пользователей.');
  throw httpError(500, 'Не удалось прочитать пользователей');
}

async function register(emailRaw, password) {
  const email = normalizeEmail(emailRaw);
  assertEmail(email);
  assertPassword(password);
  let existing;
  try {
    existing = await User.findOne({ where: { email } });
  } catch (err) {
    storageFailed();
  }
  if (existing) throw httpError(409, 'Такая почта уже зарегистрирована.');
  try {
    const row = await User.create({
      email,
      credentialHash: credentialHash(email, password),
      role: 'patient',
      sessionToken: null,
    });
    return publicUser(row);
  } catch (err) {
    if (err && err.name === 'SequelizeUniqueConstraintError') {
      throw httpError(409, 'Такая почта уже зарегистрирована.');
    }
    storageFailed();
  }
  return null;
}

async function login(emailRaw, password) {
  const email = normalizeEmail(emailRaw);
  assertEmail(email);
  let user;
  try {
    user = await User.findOne({ where: { email } });
  } catch (err) {
    storageFailed();
  }
  const actual = credentialHash(email, password || '');
  const expected = user ? user.credentialHash : actual;
  const same = hashesMatch(expected, actual);
  if (!user || !same) throw httpError(401, 'Почта или пароль не подходят.');
  user.sessionToken = crypto.randomBytes(24).toString('hex');
  try {
    await user.save();
  } catch (err) {
    storageFailed();
  }
  return { ...publicUser(user), sessionToken: user.sessionToken };
}

async function findBySession(token) {
  if (!token || typeof token !== 'string') return null;
  try {
    const user = await User.findOne({ where: { sessionToken: token } });
    return user ? publicUser(user) : null;
  } catch (err) {
    storageFailed();
  }
  return null;
}

async function clearSession(token) {
  if (!token) return;
  try {
    await User.update({ sessionToken: null }, { where: { sessionToken: token } });
  } catch (err) {
    writeError('[users] Не удалось закрыть сессию.');
  }
}

async function ensureDemoUsers() {
  let patientId = null;
  for (const demo of DEMO_ACCOUNTS) {
    const email = normalizeEmail(demo.email);
    const hash = credentialHash(email, demo.password);
    let row;
    try {
      row = await User.findOne({ where: { email } });
      if (!row) {
        row = await User.create({
          email,
          credentialHash: hash,
          role: demo.role,
          sessionToken: null,
        });
      } else if (row.role !== demo.role || row.credentialHash !== hash) {
        row.role = demo.role;
        row.credentialHash = hash;
        await row.save();
      }
    } catch (err) {
      storageFailed();
    }
    if (demo.role === 'patient' && row) patientId = row.id;
  }
  if (patientId) {
    try {
      await Consultation.update({ userId: patientId }, { where: { userId: null } });
    } catch (err) {
      storageFailed();
    }
  }
}

module.exports = {
  DEMO_ACCOUNTS,
  register,
  login,
  findBySession,
  clearSession,
  ensureDemoUsers,
};
