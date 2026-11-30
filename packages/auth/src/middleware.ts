import { AppError } from '@loicst237/errors';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { TokenVerifier } from './types.js';

/**
 * Extrait le jeton `Authorization: Bearer ...`, le vérifie et renseigne `req.user`.
 * 401 `UNAUTHORIZED` sans jeton, 401 `INVALID_TOKEN` si le jeton est invalide ou expiré.
 */
export function authenticate(verify: TokenVerifier): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      return next(AppError.unauthorized());
    }
    const user = verify(header.slice('Bearer '.length).trim());
    if (!user) {
      return next(AppError.unauthorized('INVALID_TOKEN', 'Jeton invalide ou expiré'));
    }
    req.user = user;
    next();
  };
}

/** Utilisateur authentifié de la requête ; à n'appeler que derrière `authenticate`. */
export function actorOf(req: Request) {
  if (!req.user) throw AppError.unauthorized();
  return req.user;
}
