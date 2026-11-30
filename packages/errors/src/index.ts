import type { ErrorRequestHandler, RequestHandler } from 'express';

export type ErrorDetails = unknown;

/** Erreur applicative portant un code stable, un statut HTTP et des détails facultatifs. */
export class AppError extends Error {
  constructor(
    public readonly code: string,
    public readonly status: number,
    message: string,
    public readonly details?: ErrorDetails,
  ) {
    super(message);
    this.name = 'AppError';
  }

  static badRequest(message: string, details?: ErrorDetails) {
    return new AppError('VALIDATION_ERROR', 400, message, details);
  }
  static unauthorized(code = 'UNAUTHORIZED', message = 'Authentification requise') {
    return new AppError(code, 401, message);
  }
  static forbidden(message = 'Accès refusé') {
    return new AppError('FORBIDDEN', 403, message);
  }
  static notFound(code: string, message: string) {
    return new AppError(code, 404, message);
  }
  static conflict(code: string, message: string, details?: ErrorDetails) {
    return new AppError(code, 409, message, details);
  }
}

export interface Logger {
  error: (...args: unknown[]) => void;
  warn: (...args: unknown[]) => void;
  info: (...args: unknown[]) => void;
}

export const consoleLogger: Logger = {
  error: (...a) => console.error(...a),
  warn: (...a) => console.warn(...a),
  info: (...a) => console.info(...a),
};

/** À placer après les routes : transforme toute route inconnue en 404 ROUTE_NOT_FOUND. */
export const notFoundHandler: RequestHandler = (_req, _res, next) => {
  next(new AppError('ROUTE_NOT_FOUND', 404, 'Route introuvable'));
};

/**
 * Gestionnaire d'erreurs Express (à placer en dernier).
 * Réponse : `{ success: false, error: { code, message, details? } }`.
 * Toute erreur inattendue devient un 500 générique ; le détail n'est écrit que dans le journal.
 */
export function createErrorHandler(logger: Logger = consoleLogger): ErrorRequestHandler {
  // Express identifie un gestionnaire d'erreurs à ses 4 paramètres.
  return (err, _req, res, _next) => {
    if (err instanceof AppError) {
      res.status(err.status).json({
        success: false,
        error: {
          code: err.code,
          message: err.message,
          ...(err.details !== undefined ? { details: err.details } : {}),
        },
      });
      return;
    }
    const { status, type } = err as { status?: number; type?: string };
    if (status === 400 && type === 'entity.parse.failed') {
      res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Corps JSON invalide' } });
      return;
    }
    if (status === 413) {
      res.status(413).json({ success: false, error: { code: 'PAYLOAD_TOO_LARGE', message: 'Requête trop volumineuse' } });
      return;
    }
    logger.error('Erreur inattendue', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: 'Erreur interne du serveur' } });
  };
}

/** Forme minimale d'une erreur Zod : évite de dépendre de Zod. */
export interface IssueLike {
  issues: ReadonlyArray<{ path: ReadonlyArray<PropertyKey>; message: string }>;
}

/** Convertit les problèmes d'une erreur Zod en `[{ field, message }]` pour `AppError.details`. */
export function formatZodIssues(error: IssueLike) {
  return error.issues.map((i) => ({ field: i.path.map(String).join('.'), message: i.message }));
}
