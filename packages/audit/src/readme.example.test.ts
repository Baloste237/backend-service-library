// Exécute l'exemple minimal du README : s'il casse, la documentation est fausse.
import { expect, it } from 'vitest';
import { createAuditQueryService, createAuditRecorder, type AuditEntryInput, type AuditRow } from './index.js';

it("l'exemple du README fonctionne", async () => {
  // Le projet branche le stockage sur sa base ; ici, un tableau en mémoire.
  const rows: AuditRow[] = [];
  const store = {
    async create(entry: AuditEntryInput) {
      rows.push({
        id: String(rows.length + 1),
        entity: null,
        entityId: null,
        actorId: null,
        actorName: null,
        metadata: null,
        createdAt: new Date(),
        ...entry,
      } as AuditRow);
    },
    async list() {
      return { items: [...rows].reverse(), total: rows.length };
    },
    async findById(id: string) {
      return rows.find((r) => r.id === id) ?? null;
    },
    async summary() {
      return { total: rows.length };
    },
  };

  const audit = createAuditRecorder(store);
  await audit.record({ action: 'USER_LOGIN', module: 'auth', actorId: 'u1', metadata: { email: 'a@b.fr', password: 'jamais' } });

  const query = createAuditQueryService(store, async (ids) => new Map(ids.map((id) => [id, 'Jean Dupont'])));
  const { items } = await query.list({});

  expect(items[0]).toMatchObject({ action: 'USER_LOGIN', actorName: 'Jean Dupont', metadata: { email: 'a@b.fr' } });
});
