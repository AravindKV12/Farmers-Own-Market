import jwt from 'jsonwebtoken';
import db from '../db.js';

export const JWT_SECRET = process.env.JWT_SECRET || 'farmers-own-market-local-dev-secret-2026';

export function signToken(user, expiresIn = '7d') {
  return jwt.sign(
    { id: user.id, role: user.role, email: user.email, username: user.username || '' },
    JWT_SECRET,
    { expiresIn }
  );
}

export function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Please log in.' });
  }

  const token = authHeader.slice(7);
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = db
      .prepare(
        'SELECT id, name, username, email, role, phone, location, farm_name, bio, verified, created_at FROM users WHERE id = ?'
      )
      .get(payload.id);

    if (!user) {
      return res.status(401).json({ error: 'Account no longer exists.' });
    }

    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session. Please log in again.' });
  }
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Access denied. Requires ${allowedRoles.join(' or ')} role.`,
      });
    }
    next();
  };
}
