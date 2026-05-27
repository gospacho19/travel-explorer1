const express = require('express');
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');

const { users } = require('../db.js');

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many attempts. Try again later.' },
});

function safeNext(value) {
  if (typeof value !== 'string') return '/';
  if (!value.startsWith('/') || value.startsWith('//')) return '/';
  return value;
}

function validate({ email, password, displayName }) {
  const errors = {};

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Please enter a valid email address.';
  }

  if (!displayName || displayName.trim().length < 2 || displayName.trim().length > 60) {
    errors.displayName = 'Name must be 2 to 60 characters.';
  }

  if (!password || password.length < 8) {
    errors.password = 'Password must be at least 8 characters.';
  } else if (password.length > 200) {
    errors.password = 'Password is too long.';
  }

  return errors;
}

router.get('/register', (req, res) => {
  if (req.user) return res.redirect('/');
  res.render('register', {
    title: 'Create account',
    description: 'Join Travel Explorer to save destinations and plan trips.',
    errors: {},
    values: {},
    next: safeNext(req.query.next),
  });
});

router.post('/register', authLimiter, async (req, res) => {
  const email = String(req.body.email || '').trim();
  const password = String(req.body.password || '');
  const displayName = String(req.body.displayName || '').trim();

  const errors = validate({ email, password, displayName });

  if (users.findByEmail(email)) {
    errors.email = 'That email is already registered.';
  }

  if (Object.keys(errors).length) {
    return res.status(400).render('register', {
      title: 'Create account',
      description: 'Join Travel Explorer to save destinations and plan trips.',
      errors,
      values: { email, displayName },
      next: safeNext(req.body.next),
    });
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const result = users.create({ email, passwordHash, displayName });
  req.session.userId = result.lastInsertRowid;

  return req.session.save(() => res.redirect(safeNext(req.body.next)));
});

router.get('/login', (req, res) => {
  if (req.user) return res.redirect('/');
  res.render('login', {
    title: 'Sign in',
    description: 'Sign in to Travel Explorer to access your saved destinations.',
    error: null,
    values: {},
    next: safeNext(req.query.next),
  });
});

router.post('/login', authLimiter, async (req, res) => {
  const email = String(req.body.email || '').trim();
  const password = String(req.body.password || '');
  const next = safeNext(req.body.next);

  // Same response for missing user OR wrong password — avoids user enumeration
  const fail = () =>
    res.status(401).render('login', {
      title: 'Sign in',
      description: 'Sign in to Travel Explorer to access your saved destinations.',
      error: 'Email or password is incorrect.',
      values: { email },
      next,
    });

  if (!email || !password) return fail();

  const user = users.findByEmail(email);
  if (!user) return fail();

  const ok = await bcrypt.compare(password, user.password_hash);
  if (!ok) return fail();

  // Regenerate session id on login to defeat session fixation
  req.session.regenerate((err) => {
    if (err) {
      console.error('regenerate:', err.message);
      return res.status(500).send('Internal error');
    }
    req.session.userId = user.id;
    req.session.save(() => res.redirect(next));
  });
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('travel.sid');
    res.redirect('/');
  });
});

module.exports = router;
