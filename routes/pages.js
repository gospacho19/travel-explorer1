const express = require('express');

const countries = require('../services/countries.js');
const weather = require('../services/weather.js');
const unsplash = require('../services/unsplash.js');
const { favorites, searches } = require('../db.js');
const { requireAuth } = require('../middleware/auth.js');

const router = express.Router();

const FEATURED_CODES = ['JP', 'IS', 'IT', 'NZ', 'MA', 'PE'];

router.get('/', async (req, res, next) => {
  try {
    const all = await countries.getAll();
    const picked = FEATURED_CODES
      .map((code) => all.find((c) => c.code === code))
      .filter(Boolean);

    const featured = picked.length ? picked : all.slice(0, 6);

    res.render('home', {
      title: 'Travel Explorer — Discover the world',
      description:
        'Explore countries, compare destinations, check live weather, and save your travel wishlist. Free, fast, and made for curious travellers.',
      featured,
      totalCountries: all.length,
      apiAvailable: all.length > 0,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/explore', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    const region = String(req.query.region || '').trim();
    const sort = String(req.query.sort || 'name').trim();

    let list = q ? await countries.searchByName(q) : await countries.getAll();

    if (region) {
      list = list.filter((c) => c.region.toLowerCase() === region.toLowerCase());
    }

    if (sort === 'population-desc') {
      list = [...list].sort((a, b) => b.population - a.population);
    } else if (sort === 'population-asc') {
      list = [...list].sort((a, b) => a.population - b.population);
    } else if (sort === 'area-desc') {
      list = [...list].sort((a, b) => b.area - a.area);
    }

    if (q && req.user) {
      try {
        searches.log({ userId: req.user.id, query: q });
      } catch (e) {
        console.error('log search:', e.message);
      }
    }

    res.render('explore', {
      title: q
        ? `Search results for "${q}" — Travel Explorer`
        : 'Explore countries — Travel Explorer',
      description: q
        ? `Search results for "${q}" — explore countries with population, region, language, currency and live weather data.`
        : 'Browse every country in the world. Filter by region, sort by population, and dive into rich detail for any destination.',
      list,
      query: q,
      region,
      sort,
      regions: ['Africa', 'Americas', 'Asia', 'Europe', 'Oceania', 'Antarctic'],
    });
  } catch (err) {
    next(err);
  }
});

router.get('/country/:code', async (req, res, next) => {
  try {
    const code = String(req.params.code || '').toUpperCase();
    const country = await countries.getByCode(code);

    if (!country) {
      return res.status(404).render('error', {
        title: 'Country not found — Travel Explorer',
        description: 'We could not find that country.',
        status: 404,
        heading: 'Country not found',
        message:
          'We could not find a country matching that code. Try the Explore page to browse all countries.',
      });
    }

    const photoQuery = country.capital
      ? `${country.capital} ${country.name} city`
      : `${country.name} landscape`;

    const [currentWeather, heroPhoto, gallery] = await Promise.all([
      country.latlng
        ? weather.getCurrent(country.latlng[0], country.latlng[1])
        : Promise.resolve(null),
      unsplash.getHeroPhoto(photoQuery),
      unsplash.searchPhotos(`${country.name} travel`, 4),
    ]);

    const isFavorited = req.user
      ? favorites.has({ userId: req.user.id, countryCode: country.code })
      : false;

    res.render('country', {
      title: `${country.name} — Travel Explorer`,
      description: `Explore ${country.name}: population, currency, language, capital city ${country.capital || 'and more'} — discover travel facts and live weather.`,
      ogImage: heroPhoto?.url || country.flagImage || '',
      country,
      currentWeather,
      heroPhoto,
      gallery: gallery.filter((p) => !heroPhoto || p.id !== heroPhoto.id).slice(0, 3),
      isFavorited,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/compare', async (req, res, next) => {
  try {
    const rawCodes = req.query.codes
      ? String(req.query.codes).split(',').filter(Boolean).slice(0, 4)
      : [];

    const list = (
      await Promise.all(rawCodes.map((c) => countries.getByCode(c)))
    ).filter(Boolean);

    const all = await countries.getAll();

    res.render('compare', {
      title: list.length
        ? `Comparing ${list.map((c) => c.name).join(' vs ')} — Travel Explorer`
        : 'Compare countries — Travel Explorer',
      description:
        'Side-by-side comparison of countries: population, area, languages, currencies and more. Pick up to four destinations.',
      list,
      allCountries: all,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/favorites', requireAuth, (req, res, next) => {
  try {
    const list = favorites.list(req.user.id);
    res.render('favorites', {
      title: 'My wishlist — Travel Explorer',
      description: 'Your saved travel destinations.',
      list,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/about', (req, res) => {
  res.render('about', {
    title: 'About — Travel Explorer',
    description:
      'Travel Explorer was built as a coursework project for the Web Development and User Experience module. Read about the design and engineering decisions behind it.',
  });
});

module.exports = router;
