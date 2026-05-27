const { users } = require('../db.js');

function attachUser(req, res, next) {
  res.locals.currentUser = null;

  if (req.session?.userId) {
    try {
      const user = users.findById(req.session.userId);
      if (user) {
        req.user = user;
        res.locals.currentUser = user;
      } else {
        req.session.userId = undefined;
      }
    } catch (err) {
      console.error('attachUser:', err.message);
    }
  }

  next();
}

function requireAuth(req, res, next) {
  if (req.user) return next();

  const wantsJson =
    req.path.startsWith('/api/') ||
    req.get('Accept')?.includes('application/json');

  if (wantsJson) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  return res.redirect(`/login?next=${encodeURIComponent(req.originalUrl)}`);
}

module.exports = { attachUser, requireAuth };
