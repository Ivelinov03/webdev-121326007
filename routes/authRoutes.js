const express = require('express');
const path = require('path');
const crypto = require('crypto');
const authService = require('../services/authService');

const router = express.Router();

const { getToken: getCsrfToken, verify: verifyCsrf } = require('./csrf');

router.get('/api/csrf-token', (req, res) => {
  const csrfToken = getCsrfToken(req);
  req.session.save((err) => {
    if (err) {
      return res.status(500).json({ error: 'Internal server error' });
    }
    res.json({ csrfToken });
  });
});

router.get('/', (req, res) => {
  if (req.session && req.session.user) {
    return res.redirect('/labs');
  }
  res.redirect('/login');
});

router.get('/login', (req, res) => {
  if (req.session && req.session.user) {
    return res.redirect('/labs');
  }
  getCsrfToken(req);
  res.sendFile(path.join(__dirname, '../views/login.html'));
});

router.get('/labs', (req, res) => {
  if (!req.session || !req.session.user) {
    return res.redirect('/login');
  }
  getCsrfToken(req);
  res.sendFile(path.join(__dirname, '../views/labs.html'));
});

router.post('/api/login', verifyCsrf, async (req, res, next) => {
  try {
    if (!req.body || typeof req.body !== 'object') {
      const err = new Error('Invalid email or password');
      err.status = 400;
      throw err;
    }
    const { email, password } = req.body;
    const user = await authService.authenticateUser(email, password);
    
    req.session.regenerate((err) => {
      if (err) {
        return next(new Error('Internal server error'));
      }
      req.session.user = user;
      req.session.csrfToken = crypto.randomBytes(32).toString('hex');
      req.session.save((saveErr) => {
        if (saveErr) {
          return next(new Error('Internal server error'));
        }
        res.json({ success: true, user: { email: user.email, role: user.role }, csrfToken: req.session.csrfToken });
      });
    });
  } catch (err) {
    next(err);
  }
});

router.post('/api/logout', verifyCsrf, (req, res, next) => {
  req.session.destroy((err) => {
    if (err) {
      return next(new Error('Internal server error'));
    }
    res.clearCookie('connect.sid');
    res.json({ success: true });
  });
});

module.exports = router;
