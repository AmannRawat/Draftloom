import User from '../models/User.js';
import { loginWithCredentials } from '../services/authService.js';
import { AppError } from '../utils/AppError.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function createAuthController({ UserModel = User } = {}) {
  async function login(req, res, next) {
    try {
      const { email, password } = req.body || {};

      if (typeof email !== 'string' || !EMAIL_PATTERN.test(email.trim())) {
        throw new AppError('Please provide a valid email address.', 400);
      }
      if (typeof password !== 'string' || password.length === 0) {
        throw new AppError('Password is required.', 400);
      }

      const result = await loginWithCredentials(
        { email, password },
        { UserModel }
      );

      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  function me(req, res) {
    res.status(200).json({
      success: true,
      data: { user: req.user },
    });
  }

  return { login, me };
}

