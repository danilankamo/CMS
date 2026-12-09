import { verifyToken } from '../utils/jwt.js';

/**
 * Factory for authentication middleware to allow dependency injection in tests.
 *
 * @param {{ verify?: (token: string) => Record<string, any> }} [options]
 */
export function createProtectMiddleware(options = {}) {
  const verify = options.verify || verifyToken;

  return function protect(req, res, next) {
    const authHeader = req.headers?.authorization;

    if (!authHeader || typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Not authorized, missing or invalid token',
      });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Not authorized, missing or invalid token',
      });
    }

    try {
      const decoded = verify(token);
      const userId = decoded.id || decoded.sub || decoded._id;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'Not authorized, invalid token payload',
        });
      }

      req.user = {
        id: String(userId),
        name: decoded.name || '',
        email: decoded.email || '',
        role: decoded.role || 'student',
      };

      return next();
    } catch {
      return res.status(401).json({
        success: false,
        message: 'Not authorized, token failed or expired',
      });
    }
  };
}

export const protect = createProtectMiddleware();

/**
 * Restrict route access to specific user roles.
 *
 * @param {...string} allowedRoles
 */
export function requireRole(...allowedRoles) {
  return function authorize(req, res, next) {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: insufficient permissions',
      });
    }
    return next();
  };
}
