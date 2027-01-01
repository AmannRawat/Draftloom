import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { env, isPlaceholderValue } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const SALT_ROUNDS = 10;

export function getJwtSecret() {
  if (!env.jwtSecret || isPlaceholderValue(env.jwtSecret)) {
    throw new AppError('Authentication is not configured on the server.', 500);
  }
  return env.jwtSecret;
}

export async function hashPassword(plainPassword) {
  return bcrypt.hash(plainPassword, SALT_ROUNDS);
}

export async function comparePassword(plainPassword, passwordHash) {
  if (!plainPassword || !passwordHash) {
    return false;
  }
  return bcrypt.compare(plainPassword, passwordHash);
}

export function signToken(user) {
  const secret = getJwtSecret();
  const id = user.id || user._id?.toString();
  return jwt.sign({ sub: id, email: user.email }, secret, {
    expiresIn: env.jwtExpiresIn,
  });
}

export function verifyToken(token) {
  const secret = getJwtSecret();
  try {
    return jwt.verify(token, secret);
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw new AppError('Authentication token has expired.', 401);
    }
    throw new AppError('Invalid authentication token.', 401);
  }
}

export function toPublicUser(user) {
  if (!user) return null;
  return {
    id: user.id || user._id?.toString(),
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export async function loginWithCredentials(
  { email, password },
  { UserModel = User } = {}
) {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await UserModel.findOne({ email: normalizedEmail }).select(
    '+passwordHash'
  );

  if (!user) {
    throw new AppError('Invalid email or password.', 401);
  }

  const isValid = await comparePassword(password, user.passwordHash);
  if (!isValid) {
    throw new AppError('Invalid email or password.', 401);
  }

  const token = signToken(user);
  return {
    token,
    user: toPublicUser(user),
  };
}

export async function getUserById(userId, { UserModel = User } = {}) {
  const user = await UserModel.findById(userId).select('-passwordHash');
  if (!user) {
    throw new AppError('User account no longer exists.', 401);
  }
  return toPublicUser(user);
}

