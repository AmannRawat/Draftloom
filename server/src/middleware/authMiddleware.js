import User from '../models/User.js';
import { getUserById, verifyToken } from '../services/authService.js';
import { AppError } from '../utils/AppError.js';

function extractBearerToken(authHeader = '') {
  if (!authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  return token || null;
}

export function createAuthMiddleware({ UserModel = User } = {}) {
  return async function requireAuth(req, _res, next) {
    try {
      const token = extractBearerToken(req.headers.authorization);
      if (!token) {
        throw new AppError('Authentication token is required.', 401);
      }

      const payload = verifyToken(token);
      if (!payload?.sub) {
        throw new AppError('Invalid authentication token.', 401);
      }

      req.user = await getUserById(payload.sub, { UserModel });
      next();
    } catch (error) {
      next(error);
    }
  };
}

export const requireAuth = createAuthMiddleware();

