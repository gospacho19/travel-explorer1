const express = require('express');
const rateLimit = require('express-rate-limit');

const countries = require('../services/countries.js');
const { favorites } = require('../db.js');
const { requireAuth } = require('../middleware/auth.js');

const router = express.Router();

const writeLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests' },
});

const CODE_RE = /^[A-Z]{2,3}$/;

router.get('/favorites', requireAuth, (req, res) => {
  try {
    res.json({ favorites: favorites.list(req.user.id) });
  } catch (err) {
    console.error('list favorites:', err.message);
    res.status(500).json({ error: 'Could not load favorites' });
  }
});

router.post('/favorites', requireAuth, writeLimiter, async (req, res) => {
  const code = String(req.body.code || '').toUpperCase().trim();

  if (!CODE_RE.test(code)) {
    return res.status(400).json({ error: 'Invalid country code' });
  }

  try {
    const country = await countries.getByCode(code);
    if (!country) return res.status(404).json({ error: 'Country not found' });

    favorites.add({
      userId: req.user.id,
      countryCode: country.code,
      countryName: country.name,
      flagEmoji: country.flag,
      region: country.region,
      capital: country.capital,
    });

    res.status(201).json({ ok: true, favorited: true });
  } catch (err) {
    console.error('add favorite:', err.message);
    res.status(500).json({ error: 'Could not save favourite' });
  }
});

router.delete('/favorites/:code', requireAuth, writeLimiter, (req, res) => {
  const code = String(req.params.code || '').toUpperCase().trim();
  if (!CODE_RE.test(code)) {
    return res.status(400).json({ error: 'Invalid country code' });
  }

  try {
    favorites.remove({ userId: req.user.id, countryCode: code });
    res.json({ ok: true, favorited: false });
  } catch (err) {
    console.error('remove favorite:', err.message);
    res.status(500).json({ error: 'Could not remove favourite' });
  }
});

router.patch('/favorites/:code/note', requireAuth, writeLimiter, (req, res) => {
  const code = String(req.params.code || '').toUpperCase().trim();
  const note = String(req.body.note || '').slice(0, 500);

  if (!CODE_RE.test(code)) {
    return res.status(400).json({ error: 'Invalid country code' });
  }

  try {
    favorites.updateNote({ userId: req.user.id, countryCode: code, note });
    res.json({ ok: true, note });
  } catch (err) {
    console.error('update note:', err.message);
    res.status(500).json({ error: 'Could not update note' });
  }
});

router.get('/search', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) return res.json({ results: [] });

  try {
    const results = await countries.searchByName(q);
    res.json({
      results: results.slice(0, 8).map((c) => ({
        code: c.code,
        name: c.name,
        flag: c.flag,
        region: c.region,
        capital: c.capital,
      })),
    });
  } catch (err) {
    res.json({ results: [] });
  }
});

module.exports = router;
