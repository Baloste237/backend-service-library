import type { RequestHandler } from 'express';
import helmet, { type HelmetOptions } from 'helmet';

/**
 * En-têtes de sécurité (helmet). Par défaut, `Cross-Origin-Resource-Policy: cross-origin` :
 * un frontend hébergé sur un autre domaine peut afficher les images servies par l'API.
 */
export function securityHeaders(options: HelmetOptions = {}): RequestHandler {
  return helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' }, ...options });
}
