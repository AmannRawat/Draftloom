import dns from 'dns';
import mongoose from 'mongoose';
import { env, isPlaceholderValue } from './env.js';

const DEFAULT_DEV_DNS_SERVERS = ['8.8.8.8', '8.8.4.4'];
const LOOPBACK_DNS = new Set(['127.0.0.1', '::1']);

const READY_STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

function sanitizeConnectionMessage(message = '') {
  return message.replace(/mongodb(\+srv)?:\/\/[^\s]+/gi, '[redacted-uri]');
}

function applyDevDnsOverride() {
  if (env.isProduction) {
    return;
  }

  if (env.dnsServers.length > 0) {
    dns.setServers(env.dnsServers);
    console.log(`[db] Using configured dev DNS servers: ${env.dnsServers.join(', ')}`);
    return;
  }

  const currentServers = dns.getServers();
  const isLoopbackOnly =
    currentServers.length > 0 &&
    currentServers.every((server) => LOOPBACK_DNS.has(server));

  if (isLoopbackOnly) {
    dns.setServers(DEFAULT_DEV_DNS_SERVERS);
    console.log(
      `[db] Detected loopback-only DNS (${currentServers.join(', ')}); using dev fallback DNS servers: ${DEFAULT_DEV_DNS_SERVERS.join(', ')}`
    );
  }
}

export function getDatabaseStatus() {
  const readyState = mongoose.connection.readyState;
  const configured = Boolean(env.mongoUri) && !isPlaceholderValue(env.mongoUri);
  return {
    readyState,
    state: READY_STATE_LABELS[readyState] || 'unknown',
    configured,
    connected: readyState === 1,
  };
}

export async function connectDatabase() {
  if (!env.mongoUri || isPlaceholderValue(env.mongoUri)) {
    console.warn(
      '[db] MONGO_URI is not configured (missing or placeholder). Skipping MongoDB connection.'
    );
    return false;
  }

  applyDevDnsOverride();

  try {
    await mongoose.connect(env.mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log('[db] Connected to MongoDB.');
    return true;
  } catch (error) {
    console.error(
      `[db] MongoDB connection failed: ${sanitizeConnectionMessage(error.message)}`
    );
    return false;
  }
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    console.log('[db] Disconnected from MongoDB.');
  }
}
