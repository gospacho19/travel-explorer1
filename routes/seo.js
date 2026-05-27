const express = require('express');
const countries = require('../services/countries.js');

const router = express.Router();

function xmlEscape(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

router.get('/sitemap.xml', async (req, res) => {
  const base = `${req.protocol}://${req.get('host')}`;

  const staticPaths = ['/', '/explore', '/compare', '/about', '/login', '/register'];

  let countryPaths = [];
  try {
    countryPaths = (await countries.getAll()).map((c) => `/country/${c.code}`);
  } catch (err) {
    console.error('sitemap:', err.message);
  }

  const today = new Date().toISOString().slice(0, 10);

  const entries = [
    ...staticPaths.map((p) => ({
      loc: `${base}${p}`,
      priority: p === '/' ? 1.0 : 0.8,
      changefreq: 'weekly',
    })),
    ...countryPaths.map((p) => ({
      loc: `${base}${p}`,
      priority: 0.6,
      changefreq: 'monthly',
    })),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.map((e) => `  <url>
    <loc>${xmlEscape(e.loc)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${e.changefreq}</changefreq>
    <priority>${e.priority.toFixed(1)}</priority>
  </url>`).join('\n')}
</urlset>
`;

  res.set('Content-Type', 'application/xml; charset=utf-8');
  res.send(xml);
});

router.get('/robots.txt', (req, res) => {
  const base = `${req.protocol}://${req.get('host')}`;

  res.set('Content-Type', 'text/plain; charset=utf-8');
  res.send(
`User-agent: *
Allow: /
Disallow: /api/
Disallow: /favorites
Disallow: /login
Disallow: /register

Sitemap: ${base}/sitemap.xml
`
  );
});

module.exports = router;
