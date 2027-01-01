import { AppError } from './AppError.js';

function normalizeId(value) {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (value._id) return value._id.toString();
  if (typeof value.toString === 'function') return value.toString();
  return '';
}

export function isDocumentOwner(doc, userId) {
  return Boolean(doc && userId) && normalizeId(doc.owner) === normalizeId(userId);
}

export function isSharedWithUser(doc, userId) {
  if (!doc || !userId || !Array.isArray(doc.sharedWith)) {
    return false;
  }
  const targetId = normalizeId(userId);
  return doc.sharedWith.some((entry) => normalizeId(entry) === targetId);
}

export function canReadDocument(doc, userId) {
  return isDocumentOwner(doc, userId) || isSharedWithUser(doc, userId);
}

export function canEditDocument(doc, userId) {
  return isDocumentOwner(doc, userId) || isSharedWithUser(doc, userId);
}

export function canDeleteDocument(doc, userId) {
  return isDocumentOwner(doc, userId);
}

export function canManageSharing(doc, userId) {
  return isDocumentOwner(doc, userId);
}

export function assertCanRead(doc, userId) {
  if (!canReadDocument(doc, userId)) {
    throw new AppError('You do not have permission to view this document.', 403);
  }
}

export function assertCanEdit(doc, userId) {
  if (!canEditDocument(doc, userId)) {
    throw new AppError('You do not have permission to edit this document.', 403);
  }
}

export function assertCanDelete(doc, userId) {
  if (!canDeleteDocument(doc, userId)) {
    throw new AppError('Only the document owner can delete this document.', 403);
  }
}

export function assertCanManageSharing(doc, userId) {
  if (!canManageSharing(doc, userId)) {
    throw new AppError('Only the document owner can manage sharing.', 403);
  }
}

