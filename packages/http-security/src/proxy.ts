import type { Express } from 'express';

/**
 * Fait confiance à `hops` proxys (celui de l'hébergeur : 1 sur Render) pour déterminer l'adresse IP réelle
 * du client, et masque l'en-tête `X-Powered-By`. Sans cela, tous les clients partagent l'IP du proxy et
 * la limitation de débit s'applique à tout le monde à la fois. Avec `0`, aucun proxy n'est cru.
 */
export function trustProxy(app: Express, hops: number): void {
  if (!Number.isInteger(hops) || hops < 0) throw new Error('trustProxy : le nombre de proxys doit être un entier positif ou nul.');
  app.set('trust proxy', hops);
  app.disable('x-powered-by');
}
