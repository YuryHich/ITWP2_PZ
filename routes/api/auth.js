const express = require('express');
const users = require('../../data/users');
const { authCookie, readCookie } = require('../../middleware/auth');
const { neverCrash } = require('../../lib/httpError');

const router = express.Router();

router.post('/register', neverCrash(async (req, res) => {
  const body = req.body || {};
  const user = await users.register(body.email, body.password);
  res.status(201).json({ data: user });
}));

router.post('/login', neverCrash(async (req, res) => {
  const body = req.body || {};
  const user = await users.login(body.email, body.password);
  const previous = readCookie(req, 'mc_auth');
  if (previous && previous.startsWith('s.') && previous.slice(2) !== user.sessionToken) {
    await users.clearSession(previous.slice(2));
  }
  res.setHeader('Set-Cookie', authCookie(`s.${user.sessionToken}`));
  res.json({
    data: {
      id: user.id,
      email: user.email,
      role: user.role,
      name: user.email,
    },
  });
}));

module.exports = router;
