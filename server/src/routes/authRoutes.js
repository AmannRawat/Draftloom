import { Router } from 'express';
import User from '../models/User.js';
import { createAuthController } from '../controllers/authController.js';
import { createAuthMiddleware } from '../middleware/authMiddleware.js';
import { createRateLimiter } from '../middleware/rateLimit.js';

export function createAuthRouter({ UserModel = User } = {}) {
  const router = Router();
  const controller = createAuthController({ UserModel });
  const requireAuth = createAuthMiddleware({ UserModel });
  const loginLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 20,
    message: 'Too many login attempts. Please try again later.',
  });

  router.post('/login', loginLimiter, controller.login);
  router.get('/me', requireAuth, controller.me);

  return router;
}

export default createAuthRouter();

