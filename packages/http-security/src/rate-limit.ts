import type { RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';

export interface RateLimiterOptions {
  /** Nombre maximal de requêtes par fenêtre et par adresse IP cliente. */
  max: number;
  /** Durée de la fenêtre en millisecondes (défaut : 15 minutes). */
  windowMs?: number;
  /** Message renvoyé au client au-delà de la limite. */
  message?: string;
}

/**
 * Limiteur de débit par adresse IP. Au-delà de la limite : 429 `RATE_LIMITED` au format d'erreur uniforme.
 * Pour que l'IP soit celle du client réel derrière un proxy, appelez `trustProxy` au préalable.
 */
export function createRateLimiter({ max, windowMs = 15 * 60 * 1000, message = 'Trop de requêtes, réessayez plus tard' }: RateLimiterOptions): RequestHandler {
  return rateLimit({
    windowMs,
    limit: max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({ success: false, error: { code: 'RATE_LIMITED', message } });
    },
  });
}
