// Charge le typage de `req.user` (déclaré globalement par @loicst237/auth).
import type {} from '@loicst237/auth';
import { AppError } from '@loicst237/errors';
import type { Request, RequestHandler } from 'express';
import { markGuard, markPublic } from './marks.js';

export interface RbacOptions<A extends string, R extends string> {
  /** Table unique action -> rôles autorisés. Exemple : `{ 'equipment:write': ['ADMIN', 'RESPONSABLE'] }`. */
  permissions: Record<A, readonly R[]>;
  /** Rôle ayant la main sur les ressources personnelles (règle « propriétaire ou administrateur »). Défaut : `ADMIN`. */
  adminRole?: R | string;
}

/**
 * Construit les gardes d'autorisation à partir de la table de permissions du projet.
 * À placer derrière `authenticate` (de `@loicst237/auth`) : les gardes lisent `req.user`.
 */
export function createRbac<A extends string, R extends string>({ permissions, adminRole = 'ADMIN' }: RbacOptions<A, R>) {
  const isAllowed = (action: A, role: string): boolean => {
    const roles = permissions[action] as readonly string[] | undefined;
    return roles?.includes(role) ?? false;
  };

  const assertKnown = (action: A) => {
    if (!(action in permissions)) throw new Error(`Action inconnue dans la table de permissions : ${action}`);
  };

  return {
    isAllowed,

    /** Garde de rôle : 401 sans identité, 403 si le rôle de l'appelant n'est pas autorisé pour l'action. */
    authorize(action: A): RequestHandler {
      assertKnown(action);
      return markGuard<RequestHandler>((req, _res, next) => {
        if (!req.user) return next(AppError.unauthorized());
        if (!isAllowed(action, req.user.role)) return next(AppError.forbidden());
        next();
      }, action);
    },

    /** Autorise l'administrateur, ou l'appelant dont l'identifiant est celui renvoyé par le résolveur. */
    ownerOrAdmin(resolveOwnerId: (req: Request) => string | undefined): RequestHandler {
      return markGuard<RequestHandler>((req, _res, next) => {
        if (!req.user) return next(AppError.unauthorized());
        if (req.user.role === adminRole) return next();
        if (resolveOwnerId(req) === req.user.id) return next();
        next(AppError.forbidden());
      }, 'owner-or-admin');
    },

    /** Autorise le propriétaire de la ressource, ou tout rôle autorisé pour `action`. */
    ownerOrAllowed(action: A, resolveOwnerId: (req: Request) => string | undefined): RequestHandler {
      assertKnown(action);
      return markGuard<RequestHandler>((req, _res, next) => {
        if (!req.user) return next(AppError.unauthorized());
        if (resolveOwnerId(req) === req.user.id || isAllowed(action, req.user.role)) return next();
        next(AppError.forbidden());
      }, `owner-or:${action}`);
    },
  };
}

/** Route réservée aux utilisateurs connectés, sans restriction de rôle (ex. sa propre fiche). */
export function authenticatedOnly(): RequestHandler {
  return markGuard<RequestHandler>((req, _res, next) => (req.user ? next() : next(AppError.unauthorized())), 'authenticated');
}

/** Déclare explicitement une route publique (inscription, connexion, fiche publique, santé). */
export function publicRoute(): RequestHandler {
  return markPublic<RequestHandler>((_req, _res, next) => next());
}
