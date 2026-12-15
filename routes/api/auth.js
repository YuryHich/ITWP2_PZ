const express = require('express');
const users = require('../../data/users');
const { authCookie } = require('../../middleware/auth');
const { neverCrash } = require('../../lib/httpError');

const router = express.Router();

router.post('/register', neverCrash((req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const user = users.register(body.email, body.password);
  res.status(201).json({ data: user });
}));

router.post('/login', neverCrash((req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const user = users.login(body.email, body.password);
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
