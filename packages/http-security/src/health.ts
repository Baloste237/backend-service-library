import type { Logger } from '@loicst237/errors';
import type { RequestHandler } from 'express';

export interface HealthOptions {
  /** Sonde une dépendance (la base de données, par exemple) ; doit rejeter si elle est injoignable. */
  check: () => Promise<unknown>;
  /** Reçoit le détail technique d'un échec (jamais renvoyé au client). Défaut : console. */
  logger?: Pick<Logger, 'error'>;
}

/**
 * Sonde de santé : 200 `{ success: true, data: { status: 'ok' } }` si `check` réussit,
 * 503 `SERVICE_UNAVAILABLE` sinon, sans divulguer la cause.
 * À monter AVANT les limiteurs de débit, pour que la sonde de l'hébergeur ne soit jamais bloquée,
 * et à déclarer comme route publique.
 */
export function healthHandler({ check, logger = console }: HealthOptions): RequestHandler {
  return async (_req, res) => {
    try {
      await check();
      res.status(200).json({ success: true, data: { status: 'ok' } });
    } catch (error) {
      logger.error('Sonde de santé : dépendance injoignable', error);
      res.status(503).json({ success: false, error: { code: 'SERVICE_UNAVAILABLE', message: 'Dépendance injoignable' } });
    }
  };
}
