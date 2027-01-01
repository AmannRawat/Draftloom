import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import healthRouter from './routes/health.js';
import { createAuthRouter } from './routes/authRoutes.js';
import { createDocumentRouter } from './routes/documentRoutes.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { securityHeaders } from './middleware/securityHeaders.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDistPath = path.resolve(__dirname, '../../client/dist');

export function createApp({ UserModel, DocumentModel } = {}) {
  const app = express();

  app.disable('x-powered-by');
  if (env.isProduction) {
    // Render terminates TLS behind a single reverse proxy hop
    app.set('trust proxy', 1);
  }
  app.use(securityHeaders);

  const corsOrigin = env.isProduction
    ? env.clientUrl && env.clientUrl !== 'http://localhost:5173'
      ? [env.clientUrl]
      : false
    : env.clientUrl;

  app.use(
    cors({
      origin: corsOrigin,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  // API routes
  app.use('/api/health', healthRouter);
  app.use('/api/auth', createAuthRouter(UserModel ? { UserModel } : undefined));
  app.use(
    '/api/documents',
    createDocumentRouter(
      UserModel || DocumentModel ? { UserModel, DocumentModel } : undefined
    )
  );

  // Unknown API routes return JSON 404
  app.use('/api', notFoundHandler);

  // Serve built React frontend in production (single-service Render deployment)
  if (env.isProduction && fs.existsSync(clientDistPath)) {
    app.use(express.static(clientDistPath));
    app.get(/^(?!\/api(?:\/|$)).*/, (_req, res) => {
      res.sendFile(path.join(clientDistPath, 'index.html'));
    });
  } else {
    app.use(notFoundHandler);
  }

  // Centralized error handler
  app.use(errorHandler);

  return app;
}
