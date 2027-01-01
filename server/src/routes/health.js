import { Router } from 'express';
import { env } from '../config/env.js';
import { getDatabaseStatus } from '../config/db.js';

const router = Router();

router.get('/', (_req, res) => {
  const database = getDatabaseStatus();
  res.status(200).json({
    success: true,
    status: database.connected ? 'ok' : 'degraded',
    environment: env.nodeEnv,
    database,
    timestamp: new Date().toISOString(),
  });
});

export default router;
