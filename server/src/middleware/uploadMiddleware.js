import path from 'path';
import multer from 'multer';
import { AppError } from '../utils/AppError.js';

export const MAX_IMPORT_FILE_BYTES = 100 * 1024; // 100 KB
export const ALLOWED_EXTENSIONS = new Set(['.txt', '.md']);

const ALLOWED_MIME_TYPES = new Set([
  'text/plain',
  'text/markdown',
  'text/x-markdown',
  'application/octet-stream', // Some browsers send this for .md files
  'application/x-markdown',
  '',
]);

function fileFilter(_req, file, cb) {
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return cb(
      new AppError('Only .txt and .md files are supported.', 400),
      false
    );
  }

  const mime = (file.mimetype || '').toLowerCase().split(';')[0].trim();
  if (!ALLOWED_MIME_TYPES.has(mime)) {
    return cb(
      new AppError('Unsupported file MIME type. Upload a .txt or .md text file.', 400),
      false
    );
  }

  return cb(null, true);
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMPORT_FILE_BYTES,
    files: 1,
  },
  fileFilter,
});

export function handleDocumentUpload(req, res, next) {
  upload.single('file')(req, res, (err) => {
    if (!err) {
      return next();
    }

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(
          new AppError('File exceeds the maximum allowed size of 100 KB.', 400)
        );
      }
      if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
        return next(
          new AppError('Upload a single file using the "file" field.', 400)
        );
      }
      return next(new AppError('Invalid file upload.', 400));
    }

    return next(err);
  });
}

