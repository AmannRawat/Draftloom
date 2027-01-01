import mongoose from 'mongoose';
import Document, { createEmptyTiptapDoc } from '../models/Document.js';
import User from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import {
  assertCanDelete,
  assertCanEdit,
  assertCanManageSharing,
  assertCanRead,
  canDeleteDocument,
  canEditDocument,
  isDocumentOwner,
  isSharedWithUser,
} from '../utils/documentAccess.js';
import { validateTiptapDocument } from '../utils/validateTiptapContent.js';

const OBJECT_ID_HEX = /^[a-f\d]{24}$/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MAX_TITLE_LENGTH = 150;

export function isValidObjectId(id) {
  return (
    typeof id === 'string' &&
    OBJECT_ID_HEX.test(id) &&
    mongoose.Types.ObjectId.isValid(id)
  );
}

export function assertValidDocumentId(id) {
  if (!isValidObjectId(id)) {
    throw new AppError('Invalid document ID.', 400);
  }
}

export function assertValidTiptapContent(value) {
  const result = validateTiptapDocument(value);
  if (!result.valid) {
    throw new AppError(result.reason, 400);
  }
}

export function validateTitle(rawTitle) {
  if (typeof rawTitle !== 'string') {
    throw new AppError('Title must be a string.', 400);
  }
  const trimmed = rawTitle.trim();
  if (!trimmed) {
    throw new AppError('Title cannot be empty.', 400);
  }
  if (trimmed.length > MAX_TITLE_LENGTH) {
    throw new AppError(
      `Title must be ${MAX_TITLE_LENGTH} characters or fewer.`,
      400
    );
  }
  return trimmed;
}

function serializeOwner(owner) {
  if (!owner) return null;
  if (typeof owner === 'object' && owner.email) {
    return {
      id: owner.id || owner._id?.toString(),
      name: owner.name,
      email: owner.email,
    };
  }
  return {
    id: owner.toString(),
  };
}

export function toDocumentSummary(doc, userId) {
  const isOwner = isDocumentOwner(doc, userId);
  return {
    id: doc.id || doc._id?.toString(),
    title: doc.title,
    owner: serializeOwner(doc.owner),
    isOwner,
    canEdit: canEditDocument(doc, userId),
    canDelete: canDeleteDocument(doc, userId),
    sharedCount: Array.isArray(doc.sharedWith) ? doc.sharedWith.length : 0,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export function toDocumentDetail(doc, userId) {
  return {
    ...toDocumentSummary(doc, userId),
    content: doc.content,
    sharedWith: Array.isArray(doc.sharedWith)
      ? doc.sharedWith.map((entry) =>
          typeof entry === 'object' && entry?._id
            ? entry._id.toString()
            : entry.toString()
        )
      : [],
  };
}

export async function createDocument(
  { title, content, userId },
  { DocumentModel = Document } = {}
) {
  const safeTitle =
    title === undefined ? 'Untitled Document' : validateTitle(title);

  let safeContent;
  if (content === undefined) {
    safeContent = createEmptyTiptapDoc();
  } else {
    assertValidTiptapContent(content);
    safeContent = content;
  }

  const created = await DocumentModel.create({
    title: safeTitle,
    content: safeContent,
    owner: userId,
    sharedWith: [],
  });

  return toDocumentDetail(created, userId);
}

export async function listDocumentsForUser(
  userId,
  { DocumentModel = Document } = {}
) {
  const docs = await DocumentModel.find({
    $or: [{ owner: userId }, { sharedWith: userId }],
  })
    .select('-content')
    .populate('owner', 'name email')
    .sort({ updatedAt: -1 });

  const owned = [];
  const shared = [];

  for (const doc of docs) {
    const summary = toDocumentSummary(doc, userId);
    if (summary.isOwner) {
      owned.push(summary);
    } else {
      shared.push(summary);
    }
  }

  return { owned, shared };
}

export async function getDocumentForUser(
  docId,
  userId,
  { DocumentModel = Document } = {}
) {
  assertValidDocumentId(docId);

  const doc = await DocumentModel.findById(docId).populate('owner', 'name email');
  if (!doc) {
    throw new AppError('Document not found.', 404);
  }

  assertCanRead(doc, userId);
  return toDocumentDetail(doc, userId);
}

export async function updateDocumentForUser(
  docId,
  userId,
  payload,
  { DocumentModel = Document } = {}
) {
  assertValidDocumentId(docId);

  const updates = {};
  if (Object.prototype.hasOwnProperty.call(payload, 'title')) {
    updates.title = validateTitle(payload.title);
  }
  if (Object.prototype.hasOwnProperty.call(payload, 'content')) {
    assertValidTiptapContent(payload.content);
    updates.content = payload.content;
  }

  if (Object.keys(updates).length === 0) {
    throw new AppError(
      'Provide a valid title or content field to update.',
      400
    );
  }

  const doc = await DocumentModel.findById(docId);
  if (!doc) {
    throw new AppError('Document not found.', 404);
  }

  assertCanEdit(doc, userId);

  if (updates.title !== undefined) {
    doc.title = updates.title;
  }
  if (updates.content !== undefined) {
    doc.content = updates.content;
    if (typeof doc.markModified === 'function') {
      doc.markModified('content');
    }
  }

  await doc.save();
  if (typeof doc.populate === 'function') {
    await doc.populate('owner', 'name email');
  }

  return toDocumentDetail(doc, userId);
}

export async function deleteDocumentForUser(
  docId,
  userId,
  { DocumentModel = Document } = {}
) {
  assertValidDocumentId(docId);

  const doc = await DocumentModel.findById(docId);
  if (!doc) {
    throw new AppError('Document not found.', 404);
  }

  assertCanDelete(doc, userId);
  await doc.deleteOne();

  return { id: doc.id || doc._id?.toString() };
}

function serializeCollaborator(user) {
  if (!user) return null;
  if (typeof user === 'object' && user.email) {
    return {
      id: user.id || user._id?.toString(),
      name: user.name,
      email: user.email,
    };
  }
  return { id: user.toString() };
}

async function fetchPopulatedShares(docId, DocumentModel) {
  const updated = await DocumentModel.findById(docId)
    .populate('owner', 'name email')
    .populate('sharedWith', 'name email');

  if (!updated) {
    throw new AppError('Document not found.', 404);
  }

  return {
    owner: serializeCollaborator(updated.owner),
    sharedWith: Array.isArray(updated.sharedWith)
      ? updated.sharedWith.map(serializeCollaborator).filter(Boolean)
      : [],
  };
}

export async function listDocumentShares(
  docId,
  userId,
  { DocumentModel = Document } = {}
) {
  assertValidDocumentId(docId);

  const doc = await DocumentModel.findById(docId);
  if (!doc) {
    throw new AppError('Document not found.', 404);
  }

  assertCanManageSharing(doc, userId);
  return fetchPopulatedShares(docId, DocumentModel);
}

export async function shareDocumentWithEmail(
  docId,
  userId,
  rawEmail,
  { DocumentModel = Document, UserModel = User } = {}
) {
  assertValidDocumentId(docId);

  if (typeof rawEmail !== 'string' || !EMAIL_PATTERN.test(rawEmail.trim())) {
    throw new AppError('Please provide a valid email address.', 400);
  }
  const email = rawEmail.trim().toLowerCase();

  const doc = await DocumentModel.findById(docId);
  if (!doc) {
    throw new AppError('Document not found.', 404);
  }

  assertCanManageSharing(doc, userId);

  const recipient = await UserModel.findOne({ email }).select('_id name email');
  if (!recipient) {
    throw new AppError('No registered user found with that email.', 404);
  }

  const recipientId = recipient._id.toString();
  if (isDocumentOwner(doc, recipientId)) {
    throw new AppError('You cannot share a document with yourself.', 400);
  }

  if (isSharedWithUser(doc, recipientId)) {
    throw new AppError('This document is already shared with that user.', 409);
  }

  // Atomic $addToSet prevents duplicates even under concurrent requests
  const result = await DocumentModel.updateOne(
    { _id: docId, owner: userId },
    { $addToSet: { sharedWith: recipientId } }
  );

  if (result.modifiedCount === 0 && result.matchedCount > 0) {
    throw new AppError('This document is already shared with that user.', 409);
  }

  const shares = await fetchPopulatedShares(docId, DocumentModel);
  return {
    ...shares,
    addedUser: serializeCollaborator(recipient),
  };
}

export async function revokeDocumentShare(
  docId,
  userId,
  targetUserId,
  { DocumentModel = Document } = {}
) {
  assertValidDocumentId(docId);
  if (!isValidObjectId(targetUserId)) {
    throw new AppError('Invalid user ID.', 400);
  }

  const doc = await DocumentModel.findById(docId);
  if (!doc) {
    throw new AppError('Document not found.', 404);
  }

  assertCanManageSharing(doc, userId);

  // Atomic $pull removes the collaborator cleanly
  await DocumentModel.updateOne(
    { _id: docId, owner: userId },
    { $pull: { sharedWith: targetUserId } }
  );

  return fetchPopulatedShares(docId, DocumentModel);
}

