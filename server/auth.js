import jwt from 'jsonwebtoken';
import { queryOne } from './db.js';
import { ALL_PERMISSIONS, ROLE_PRESETS } from '../src/constants/permissions.js';

function getJwtSecret() {
  return process.env.JWT_SECRET || 'synchronous-ops-dev-secret-change-in-prod';
}

export function parsePermissions(row) {
  if (!row) return [];
  if (row.role === 'ADMIN') return ALL_PERMISSIONS;
  try {
    const parsed = JSON.parse(row.permissions_json || '[]');
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // ignore parse error
  }
  return ROLE_PRESETS[row.role] || ROLE_PRESETS.INTERN;
}

export function signToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      department: user.department
    },
    getJwtSecret(),
    { expiresIn: '7d' }
  );
}

export function sanitizeUser(row) {
  if (!row) return null;
  const { password_hash, google_sub, ...safe } = row;
  return {
    id: safe.id,
    name: safe.name,
    email: safe.email,
    role: safe.role,
    department: safe.department,
    performanceRate: safe.performance_rate,
    score: safe.score,
    avatar: safe.avatar,
    avatarBg: safe.avatar_bg,
    activeStatus: Boolean(safe.active_status),
    allowedGoogleEmail: safe.allowed_google_email || safe.email,
    loginEnabled: safe.login_enabled !== 0,
    googleLinked: Boolean(google_sub),
    permissions: parsePermissions(row)
  };
}

export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : req.query.token;

  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, getJwtSecret());
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }

  try {
    const freshUser = await queryOne('SELECT * FROM users WHERE id = ?', [decoded.id]);
    if (!freshUser || !freshUser.active_status || freshUser.login_enabled === 0) {
      return res.status(403).json({ error: 'Account disabled or revoked by Admin' });
    }
    req.user = sanitizeUser(freshUser);
    next();
  } catch (err) {
    return res.status(503).json({ error: 'Database temporarily unavailable' });
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Forbidden: requires one of [${roles.join(', ')}]`
      });
    }
    next();
  };
}

export function requirePermission(permKey) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    if (req.user.role === 'ADMIN') return next();
    if (!Array.isArray(req.user.permissions) || !req.user.permissions.includes(permKey)) {
      return res.status(403).json({
        error: `Forbidden: missing permission '${permKey}'`
      });
    }
    next();
  };
}
