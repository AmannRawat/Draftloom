import { Router } from 'express';
import Document from '../models/Document.js';
import User from '../models/User.js';
import { createDocumentController } from '../controllers/documentController.js';
import { createAuthMiddleware } from '../middleware/authMiddleware.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import { handleDocumentUpload } from '../middleware/uploadMiddleware.js';

export function createDocumentRouter({
  DocumentModel = Document,
  UserModel = User,
} = {}) {
  const router = Router();
  const controller = createDocumentController({ DocumentModel, UserModel });
  const requireAuth = createAuthMiddleware({ UserModel });
  const importLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 20,
    message: 'Too many file import requests. Please try again later.',
  });

  router.use(requireAuth);

  router.post('/', controller.create);
  router.post('/import', importLimiter, handleDocumentUpload, controller.importFile);
  router.get('/', controller.list);
  router.get('/:id/shares', controller.getShares);
  router.post('/:id/share', controller.share);
  router.delete('/:id/share/:userId', controller.revokeShare);
  router.get('/:id', controller.getById);
  router.patch('/:id', controller.update);
  router.delete('/:id', controller.remove);

  return router;
}

export default createDocumentRouter();

