const TTLCache = require('./cache.js');

const cache = new TTLCache(24 * 60 * 60 * 1000);
const KEY = process.env.UNSPLASH_ACCESS_KEY;

if (!KEY) {
  console.warn('UNSPLASH_ACCESS_KEY not set — destination photos will be hidden');
}

function shape(photo) {
  return {
    id: photo.id,
    url: photo.urls?.regular || '',
    urlSmall: photo.urls?.small || '',
    alt: photo.alt_description || photo.description || '',
    author: photo.user?.name || 'Unsplash photographer',
    authorUrl: photo.user?.links?.html
      ? `${photo.user.links.html}?utm_source=travel_explorer&utm_medium=referral`
      : 'https://unsplash.com',
    link: photo.links?.html
      ? `${photo.links.html}?utm_source=travel_explorer&utm_medium=referral`
      : '',
  };
}

async function searchPhotos(query, perPage = 5) {
  if (!KEY) return [];
  const q = String(query || '').trim();
  if (!q) return [];

  const key = `q:${q.toLowerCase()}|${perPage}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const url = `https://api.unsplash.com/search/photos`
    + `?query=${encodeURIComponent(q)}`
    + `&per_page=${perPage}&orientation=landscape`
    + `&content_filter=high`;

  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 6000);

  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: {
        Authorization: `Client-ID ${KEY}`,
        'Accept-Version': 'v1',
      },
    });

    if (!res.ok) {
      console.error('unsplash search:', res.status);
      return [];
    }

    const data = await res.json();
    const list = (data.results || []).map(shape);
    cache.set(key, list);
    return list;
  } catch (err) {
    console.error('unsplash search:', err.message);
    return [];
  } finally {
    clearTimeout(t);
  }
}

async function getHeroPhoto(query) {
  const results = await searchPhotos(query, 1);
  return results[0] || null;
}

module.exports = {
  searchPhotos,
  getHeroPhoto,
  isConfigured: () => Boolean(KEY),
};
