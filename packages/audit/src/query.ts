import { AppError } from '@loicst237/errors';
import type { AuditReadStore, AuditRow } from './types.js';

/** Résout des identifiants d'utilisateurs en noms d'affichage (injecté : le paquet n'importe aucun module du projet). */
export type ActorNameResolver = (ids: string[]) => Promise<Map<string, string>>;

/**
 * Consultation du journal. Un nom d'acteur enregistré à l'écriture prime ; sinon il est résolu à la lecture,
 * en une seule requête par page. Aucune opération d'écriture, de modification ou de suppression n'existe.
 */
export function createAuditQueryService<Row extends AuditRow, Query, Summary>(
  store: AuditReadStore<Row, Query, Summary>,
  resolveActorNames: ActorNameResolver,
) {
  async function withActorNames(rows: Row[]) {
    const ids = [...new Set(rows.filter((r) => !r.actorName && r.actorId).map((r) => r.actorId as string))];
    const names = ids.length ? await resolveActorNames(ids) : new Map<string, string>();
    return rows.map((r) => ({ ...r, actorName: r.actorName ?? (r.actorId ? (names.get(r.actorId) ?? null) : null) }));
  }

  return {
    async list(query: Query) {
      const { items, total } = await store.list(query);
      return { items: await withActorNames(items), total };
    },

    /** Lève `AUDIT_ENTRY_NOT_FOUND` (404) si l'entrée n'existe pas. */
    async get(id: string) {
      const row = await store.findById(id);
      if (!row) throw AppError.notFound('AUDIT_ENTRY_NOT_FOUND', "Entrée d'audit introuvable");
      return (await withActorNames([row]))[0]!;
    },

    summary: () => store.summary(),
  };
}

export type AuditQueryService = ReturnType<typeof createAuditQueryService>;
