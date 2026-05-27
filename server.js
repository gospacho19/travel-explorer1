require('dotenv').config();

const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');

const express = require('express');
const session = require('express-session');
const helmet = require('helmet');
const compression = require('compression');

const { attachUser } = require('./middleware/auth.js');

const pagesRouter = require('./routes/pages.js');
const authRouter = require('./routes/auth.js');
const apiRouter = require('./routes/api.js');
const seoRouter = require('./routes/seo.js');

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.set('trust proxy', 1);

app.use((req, res, next) => {
  res.locals.cspNonce = crypto.randomBytes(16).toString('base64');
  next();
});

app.use(
  helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        'default-src': ["'self'"],
        'script-src': ["'self'", (req, res) => `'nonce-${res.locals.cspNonce}'`],
        'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        'font-src': ["'self'", 'https://fonts.gstatic.com', 'data:'],
        'img-src': [
          "'self'",
          'data:',
          'https://flagcdn.com',
          'https://upload.wikimedia.org',
          'https://images.unsplash.com',
          'https://openweathermap.org',
        ],
        'connect-src': ["'self'"],
      },
    },
    crossOriginEmbedderPolicy: false,
  })
);
app.use(compression());

app.use(
  express.static(path.join(__dirname, 'public'), {
    maxAge: '1d',
    etag: true,
  })
);

app.use(express.urlencoded({ extended: false, limit: '64kb' }));
app.use(express.json({ limit: '64kb' }));

const sessionSecret =
  process.env.SESSION_SECRET ||
  crypto.randomBytes(32).toString('hex');

if (!process.env.SESSION_SECRET && process.env.NODE_ENV === 'production') {
  console.warn('SESSION_SECRET not set in production — generated random one (will not persist across restarts)');
}

app.use(
  session({
    name: 'travel.sid',
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
      maxAge: 7 * 24 * 60 * 60 * 1000,
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    },
  })
);

app.use(attachUser);

app.use((req, res, next) => {
  res.locals.currentPath = req.path;
  next();
});

const publicDir = path.join(__dirname, 'public');
function asset(urlPath) {
  try {
    const rel = urlPath.replace(/^\/+/, '').split('?')[0];
    const stat = fs.statSync(path.join(publicDir, rel));
    return `${urlPath}?v=${Math.floor(stat.mtimeMs).toString(36)}`;
  } catch {
    return urlPath;
  }
}
app.use((req, res, next) => {
  res.locals.asset = asset;
  next();
});

app.use('/', seoRouter);
app.use('/', authRouter);
app.use('/api', apiRouter);
app.use('/', pagesRouter);

app.use((req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'Not found' });
  }
  res.status(404).render('error', {
    title: 'Page not found — Travel Explorer',
    description: 'The page you are looking for does not exist.',
    status: 404,
    heading: 'Page not found',
    message: 'The page you are looking for has moved or never existed.',
  });
});

app.use((err, req, res, _next) => {
  console.error('server error:', err);
  if (req.path.startsWith('/api/')) {
    return res.status(500).json({ error: 'Internal server error' });
  }
  res.status(500).render('error', {
    title: 'Something went wrong — Travel Explorer',
    description: 'An unexpected error occurred.',
    status: 500,
    heading: 'Something went wrong',
    message:
      'An unexpected error occurred on our side. Please try again, or head back to the homepage.',
  });
});

const server = app.listen(PORT, () => {
  console.log(`Travel Explorer running on http://localhost:${PORT}`);
});

function shutdown() {
  console.log('\nShutting down...');
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

module.exports = app;
