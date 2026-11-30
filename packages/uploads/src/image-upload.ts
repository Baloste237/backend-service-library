import { AppError } from '@loicst237/errors';
import type { RequestHandler } from 'express';
import multer from 'multer';
import { detectImage, MAX_IMAGE_BYTES, type DetectedImage } from './image-signature.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      image?: DetectedImage & { buffer: Buffer };
    }
  }
}

export interface ImageUploadOptions {
  /** Taille maximale en octets (2 Mo par défaut). */
  maxBytes?: number;
}

/**
 * Reçoit une image dans le champ multipart `field`, borne sa taille et vérifie son contenu réel
 * (signature binaire) : le type annoncé par le client est ignoré. Renseigne `req.image`.
 * Erreurs : 413 `FILE_TOO_LARGE`, 400 `INVALID_IMAGE`, 400 `VALIDATION_ERROR` (aucun fichier).
 */
export function imageUpload(field = 'file', { maxBytes = MAX_IMAGE_BYTES }: ImageUploadOptions = {}): RequestHandler {
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: maxBytes, files: 1 } }).single(field);
  const limitLabel = Math.round((maxBytes / (1024 * 1024)) * 10) / 10;
  return (req, res, next) => {
    upload(req, res, (error: unknown) => {
      if (error instanceof multer.MulterError) {
        if (error.code === 'LIMIT_FILE_SIZE') {
          return next(new AppError('FILE_TOO_LARGE', 413, `Image trop volumineuse (${limitLabel} Mo maximum)`));
        }
        return next(AppError.badRequest('Téléversement invalide'));
      }
      if (error) return next(error);
      if (!req.file) {
        return next(AppError.badRequest('Aucun fichier reçu', [{ field, message: 'Fichier requis' }]));
      }
      const detected = detectImage(req.file.buffer);
      if (!detected) {
        return next(new AppError('INVALID_IMAGE', 400, "Le fichier n'est pas une image valide (JPEG, PNG, WebP ou GIF)"));
      }
      req.image = { ...detected, buffer: req.file.buffer };
      next();
    });
  };
}
