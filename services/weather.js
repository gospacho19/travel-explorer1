const TTLCache = require('./cache.js');

const cache = new TTLCache(30 * 60 * 1000);
const KEY = process.env.OPENWEATHER_API_KEY;

if (!KEY) {
  console.warn('OPENWEATHER_API_KEY not set — weather panels will be hidden');
}

async function getCurrent(lat, lon) {
  if (!KEY) return null;
  if (typeof lat !== 'number' || typeof lon !== 'number') return null;

  const key = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const url = `https://api.openweathermap.org/data/2.5/weather`
    + `?lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}`
    + `&units=metric&appid=${KEY}`;

  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 6000);

  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) {
      console.error('openweather:', res.status);
      return null;
    }
    const data = await res.json();

    const condition = data.weather?.[0] || {};
    const out = {
      temperature: Math.round(data.main?.temp ?? 0),
      feelsLike: Math.round(data.main?.feels_like ?? 0),
      humidity: Math.round(data.main?.humidity ?? 0),
      windSpeed: Math.round((data.wind?.speed ?? 0) * 3.6), // m/s -> km/h
      label: condition.description
        ? condition.description.charAt(0).toUpperCase() + condition.description.slice(1)
        : 'Unknown',
      iconCode: condition.icon || '',
      iconUrl: condition.icon
        ? `https://openweathermap.org/img/wn/${condition.icon}@2x.png`
        : '',
      city: data.name || '',
      country: data.sys?.country || '',
    };

    cache.set(key, out);
    return out;
  } catch (err) {
    console.error('openweather:', err.message);
    return null;
  } finally {
    clearTimeout(t);
  }
}

module.exports = { getCurrent, isConfigured: () => Boolean(KEY) };
