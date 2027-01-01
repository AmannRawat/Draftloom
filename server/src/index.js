import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { env, validateProductionEnv } from './config/env.js';

async function startServer() {
  validateProductionEnv();

  const app = createApp();
  const connected = await connectDatabase();
  if (env.isProduction && !connected) {
    throw new Error('Could not connect to MongoDB in production mode.');
  }

  const server = app.listen(env.port, '0.0.0.0', () => {
    console.log(
      `[server] Running in ${env.nodeEnv} mode on http://0.0.0.0:${env.port}`
    );
  });

  const shutdown = async (signal) => {
    console.log(`[server] Received ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((error) => {
  console.error('[server] Fatal startup error:', error.message);
  process.exit(1);
});

