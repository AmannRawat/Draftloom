import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootEnvPath = path.resolve(__dirname, '../../../.env');
const serverEnvPath = path.resolve(__dirname, '../../.env');

// Load root .env first, then allow server/.env to fill any unset values
dotenv.config({ path: rootEnvPath });
dotenv.config({ path: serverEnvPath });

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI || '',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  dnsServers: (process.env.DNS_SERVERS || '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean),
};

export function isPlaceholderValue(value) {
  if (!value) return true;
  return (
    value.includes('<username>') ||
    value.includes('<password>') ||
    value.includes('<cluster>') ||
    value.startsWith('replace-with-')
  );
}

export function validateProductionEnv() {
  if (!env.isProduction) return;

  const missing = [];
  if (!env.mongoUri || isPlaceholderValue(env.mongoUri)) {
    missing.push('MONGO_URI');
  }
  if (!env.jwtSecret || isPlaceholderValue(env.jwtSecret)) {
    missing.push('JWT_SECRET');
  } else if (env.jwtSecret.length < 16) {
    throw new Error('JWT_SECRET must be at least 16 characters in production.');
  }

  if (missing.length > 0) {
    throw new Error(
      `Missing required production environment variables: ${missing.join(', ')}`
    );
  }
}
