import cors from 'cors';
import type { RequestHandler } from 'express';

/** Découpe une liste d'origines séparées par des virgules (variable d'environnement). */
export function parseOrigins(value: string | undefined): string[] {
  if (!value) return [];
  return value
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
}

export interface CorsOptions {
  /** Origines autorisées, par liste ou chaîne séparée par des virgules. Aucune origine : aucune autorisation CORS. */
  origins: string | readonly string[] | undefined;
  /** Autorise les cookies et l'en-tête Authorization (défaut : `true`). */
  credentials?: boolean;
  /** En-têtes de réponse lisibles par le navigateur (par exemple `Content-Disposition`). */
  exposedHeaders?: string[];
}

/**
 * CORS à origines explicites. Le joker `*` est refusé (l'initialisation échoue) : avec des identifiants, il
 * ouvrirait l'API à n'importe quel site. Sans origine configurée, aucune origine n'est autorisée.
 */
export function createCors({ origins, credentials = true, exposedHeaders = [] }: CorsOptions): RequestHandler {
  const list = typeof origins === 'string' || origins === undefined ? parseOrigins(origins) : [...origins];
  if (list.includes('*')) {
    throw new Error('CORS : le joker * est interdit, listez les origines autorisées explicitement.');
  }
  return cors({ origin: list.length ? list : false, credentials, exposedHeaders });
}
