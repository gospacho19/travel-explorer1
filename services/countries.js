const TTLCache = require('./cache.js');

const BASE = 'https://restcountries.com/v3.1';
const cache = new TTLCache(24 * 60 * 60 * 1000);

// Full field set for single-country detail and name search.
const FIELDS = [
  'name', 'cca2', 'cca3', 'flag', 'flags',
  'region', 'subregion', 'capital', 'population',
  'languages', 'currencies', 'latlng', 'timezones',
  'maps', 'area', 'tld', 'car',
].join(',');

// The /all endpoint caps requests at 10 fields, so list/featured/compare
// views (which never show languages, currencies, etc.) use this slimmer set.
const LIST_FIELDS = [
  'name', 'cca2', 'cca3', 'flag', 'flags',
  'region', 'subregion', 'capital', 'population', 'area',
].join(',');

async function fetchJson(url, timeout = 8000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      const err = new Error(`${res.status} ${url}`);
      err.status = res.status;
      throw err;
    }
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

function normalize(raw) {
  if (!raw?.name) return null;

  const languages = raw.languages
    ? Object.values(raw.languages).map(String)
    : [];

  const currencies = raw.currencies
    ? Object.entries(raw.currencies).map(([code, info]) => ({
        code,
        name: info?.name || code,
        symbol: info?.symbol || '',
      }))
    : [];

  return {
    code: raw.cca2 || raw.cca3 || '',
    code3: raw.cca3 || '',
    name: raw.name.common || '',
    officialName: raw.name.official || raw.name.common || '',
    flag: raw.flag || '',
    flagImage: raw.flags?.svg || raw.flags?.png || '',
    flagAlt: raw.flags?.alt || `Flag of ${raw.name.common}`,
    region: raw.region || '',
    subregion: raw.subregion || '',
    capital: Array.isArray(raw.capital) && raw.capital.length ? raw.capital[0] : '',
    capitals: Array.isArray(raw.capital) ? raw.capital : [],
    population: typeof raw.population === 'number' ? raw.population : 0,
    area: typeof raw.area === 'number' ? raw.area : 0,
    languages,
    currencies,
    latlng: Array.isArray(raw.latlng) && raw.latlng.length === 2 ? raw.latlng : null,
    timezones: Array.isArray(raw.timezones) ? raw.timezones : [],
    mapsUrl: raw.maps?.openStreetMaps || raw.maps?.googleMaps || '',
    tld: Array.isArray(raw.tld) ? raw.tld : [],
    drivingSide: raw.car?.side || '',
  };
}

async function getAll() {
  const cached = cache.get('all');
  if (cached) return cached;

  try {
    const raw = await fetchJson(`${BASE}/all?fields=${LIST_FIELDS}`);
    const list = raw
      .map(normalize)
      .filter(Boolean)
      .sort((a, b) => a.name.localeCompare(b.name));
    cache.set('all', list);
    return list;
  } catch (err) {
    console.error('countries.getAll:', err.message);
    return [];
  }
}

async function getByCode(code) {
  if (!code || typeof code !== 'string') return null;
  const key = `c:${code.toUpperCase()}`;
  const cached = cache.get(key);
  if (cached) return cached;

  try {
    const raw = await fetchJson(
      `${BASE}/alpha/${encodeURIComponent(code)}?fields=${FIELDS}`
    );
    // /alpha returns object for cca3, array for cca2 — handle both
    const record = Array.isArray(raw) ? raw[0] : raw;
    const out = normalize(record);
    if (out) cache.set(key, out);
    return out;
  } catch (err) {
    if (err.status === 404) return null;
    console.error('countries.getByCode:', err.message);
    return null;
  }
}

async function searchByName(name) {
  const q = String(name || '').trim();
  if (!q) return [];

  const key = `s:${q.toLowerCase()}`;
  const cached = cache.get(key);
  if (cached) return cached;

  try {
    const raw = await fetchJson(
      `${BASE}/name/${encodeURIComponent(q)}?fields=${FIELDS}`
    );
    const list = (Array.isArray(raw) ? raw : [])
      .map(normalize)
      .filter(Boolean)
      .sort((a, b) => a.name.localeCompare(b.name));
    cache.set(key, list, 10 * 60 * 1000);
    return list;
  } catch (err) {
    if (err.status === 404) return [];
    console.error('countries.searchByName:', err.message);
    return [];
  }
}

module.exports = { getAll, getByCode, searchByName, normalize };
