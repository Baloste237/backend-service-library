import type { Logger } from '@loicst237/errors';
import type { AuditEntryInput, AuditWriteStore, JsonValue } from './types.js';

/** Contrat minimal que les modules d'un projet utilisent pour consigner une action sensible. */
export interface AuditRecorder {
  record(entry: AuditEntryInput): Promise<void>;
}

/** Clés interdites par défaut dans les métadonnées : un mot de passe, un secret, un jeton ou un hachage n'entre jamais dans le journal. */
export const DEFAULT_FORBIDDEN_KEYS = /pass(word)?|secret|token|hash/i;

/** Retire des métadonnées, récursivement, toute clé correspondant à `forbidden`. */
export function sanitizeMetadata(value: unknown, forbidden: RegExp = DEFAULT_FORBIDDEN_KEYS): unknown {
  if (Array.isArray(value)) return value.map((v) => sanitizeMetadata(v, forbidden));
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([key]) => !forbidden.test(key))
        .map(([key, v]) => [key, sanitizeMetadata(v, forbidden)]),
    );
  }
  return value;
}

export interface AuditRecorderOptions {
  /** Journal technique recevant les échecs d'écriture. Défaut : la console. */
  logger?: Logger;
  /** Clés retirées des métadonnées. Défaut : `DEFAULT_FORBIDDEN_KEYS`. */
  forbiddenKeys?: RegExp;
}

const consoleLogger: Logger = {
  error: (...a) => console.error(...a),
  warn: (...a) => console.warn(...a),
  info: (...a) => console.info(...a),
};

/**
 * Enregistreur d'audit. `record` ne rejette JAMAIS : un échec d'écriture est journalisé côté serveur
 * sans faire échouer l'opération métier qui l'appelle.
 */
export function createAuditRecorder(store: AuditWriteStore, options: AuditRecorderOptions = {}): AuditRecorder {
  const { logger = consoleLogger, forbiddenKeys = DEFAULT_FORBIDDEN_KEYS } = options;
  return {
    async record(entry) {
      try {
        await store.create({
          ...entry,
          metadata: entry.metadata === undefined ? undefined : (sanitizeMetadata(entry.metadata, forbiddenKeys) as JsonValue),
        });
      } catch (error) {
        logger.error("Échec d'écriture du journal d'audit", { action: entry.action }, error);
      }
    },
  };
}
