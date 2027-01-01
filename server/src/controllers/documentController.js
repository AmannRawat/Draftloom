import Document from '../models/Document.js';
import User from '../models/User.js';
import {
  createDocument,
  deleteDocumentForUser,
  getDocumentForUser,
  listDocumentShares,
  listDocumentsForUser,
  revokeDocumentShare,
  shareDocumentWithEmail,
  updateDocumentForUser,
} from '../services/documentService.js';
import { convertUploadedFileToDocument } from '../utils/importToTiptap.js';

export function createDocumentController({
  DocumentModel = Document,
  UserModel = User,
} = {}) {
  async function create(req, res, next) {
    try {
      const { title, content } = req.body || {};
      const document = await createDocument(
        { title, content, userId: req.user.id },
        { DocumentModel }
      );
      res.status(201).json({
        success: true,
        data: { document },
      });
    } catch (error) {
      next(error);
    }
  }

  async function list(req, res, next) {
    try {
      const result = await listDocumentsForUser(req.user.id, { DocumentModel });
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async function getById(req, res, next) {
    try {
      const document = await getDocumentForUser(req.params.id, req.user.id, {
        DocumentModel,
      });
      res.status(200).json({
        success: true,
        data: { document },
      });
    } catch (error) {
      next(error);
    }
  }

  async function update(req, res, next) {
    try {
      const document = await updateDocumentForUser(
        req.params.id,
        req.user.id,
        req.body || {},
        { DocumentModel }
      );
      res.status(200).json({
        success: true,
        data: { document },
      });
    } catch (error) {
      next(error);
    }
  }

  async function remove(req, res, next) {
    try {
      const deleted = await deleteDocumentForUser(req.params.id, req.user.id, {
        DocumentModel,
      });
      res.status(200).json({
        success: true,
        data: deleted,
      });
    } catch (error) {
      next(error);
    }
  }

  async function getShares(req, res, next) {
    try {
      const shares = await listDocumentShares(req.params.id, req.user.id, {
        DocumentModel,
      });
      res.status(200).json({
        success: true,
        data: shares,
      });
    } catch (error) {
      next(error);
    }
  }

  async function share(req, res, next) {
    try {
      const { email } = req.body || {};
      const result = await shareDocumentWithEmail(
        req.params.id,
        req.user.id,
        email,
        { DocumentModel, UserModel }
      );
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async function revokeShare(req, res, next) {
    try {
      const result = await revokeDocumentShare(
        req.params.id,
        req.user.id,
        req.params.userId,
        { DocumentModel }
      );
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async function importFile(req, res, next) {
    try {
      const { title, content } = convertUploadedFileToDocument(req.file);
      const document = await createDocument(
        { title, content, userId: req.user.id },
        { DocumentModel }
      );
      res.status(201).json({
        success: true,
        data: { document },
      });
    } catch (error) {
      next(error);
    }
  }

  return {
    create,
    importFile,
    list,
    getById,
    update,
    remove,
    getShares,
    share,
    revokeShare,
  };
}

