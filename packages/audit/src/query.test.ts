import { AppError } from '@loicst237/errors';
import { describe, expect, it, vi } from 'vitest';
import { createAuditQueryService, type AuditRow } from './index.js';

const row = (over: Partial<AuditRow> = {}): AuditRow => ({
  id: 'r1',
  action: 'EQUIPMENT_CREATED',
  module: 'equipment',
  entity: null,
  entityId: null,
  actorId: null,
  actorName: null,
  metadata: null,
  createdAt: new Date('2026-01-01'),
  ...over,
});

function makeStore(rows: AuditRow[]) {
  return {
    list: vi.fn().mockResolvedValue({ items: rows, total: rows.length }),
    findById: vi.fn(async (id: string) => rows.find((r) => r.id === id) ?? null),
    summary: vi.fn().mockResolvedValue({ total: rows.length }),
  };
}

describe('createAuditQueryService', () => {
  it("un journal vide renvoie une liste vide (aucune donnée d'exemple)", async () => {
    const resolver = vi.fn();
    const out = await createAuditQueryService(makeStore([]), resolver).list({});
    expect(out).toEqual({ items: [], total: 0 });
    expect(resolver).not.toHaveBeenCalled();
  });

  it("le nom enregistré à l'écriture prime sur la résolution", async () => {
    const resolver = vi.fn();
    const store = makeStore([row({ actorId: 'u1', actorName: 'Nom enregistré' })]);
    const out = await createAuditQueryService(store, resolver).list({});
    expect(out.items[0]?.actorName).toBe('Nom enregistré');
    expect(resolver).not.toHaveBeenCalled();
  });

  it('résout les noms manquants en une seule requête, sans doublons', async () => {
    const resolver = vi.fn().mockResolvedValue(new Map([['u1', 'Jean'], ['u2', 'Awa']]));
    const store = makeStore([row({ id: 'a', actorId: 'u1' }), row({ id: 'b', actorId: 'u1' }), row({ id: 'c', actorId: 'u2' })]);
    const out = await createAuditQueryService(store, resolver).list({});
    expect(resolver).toHaveBeenCalledTimes(1);
    expect(resolver).toHaveBeenCalledWith(['u1', 'u2']);
    expect(out.items.map((i) => i.actorName)).toEqual(['Jean', 'Jean', 'Awa']);
  });

  it('un acteur introuvable donne un nom nul', async () => {
    const resolver = vi.fn().mockResolvedValue(new Map());
    const out = await createAuditQueryService(makeStore([row({ actorId: 'supprimé' })]), resolver).list({});
    expect(out.items[0]?.actorName).toBeNull();
  });

  it('get : 404 AUDIT_ENTRY_NOT_FOUND pour une entrée inconnue', async () => {
    const service = createAuditQueryService(makeStore([]), vi.fn());
    await expect(service.get('absent')).rejects.toMatchObject({ code: 'AUDIT_ENTRY_NOT_FOUND', status: 404 });
    await expect(service.get('absent')).rejects.toBeInstanceOf(AppError);
  });

  it("get : renvoie l'entrée avec le nom résolu", async () => {
    const resolver = vi.fn().mockResolvedValue(new Map([['u1', 'Jean']]));
    const service = createAuditQueryService(makeStore([row({ id: 'r9', actorId: 'u1' })]), resolver);
    expect((await service.get('r9')).actorName).toBe('Jean');
  });

  it('summary : transmet le résumé du stockage', async () => {
    expect(await createAuditQueryService(makeStore([row()]), vi.fn()).summary()).toEqual({ total: 1 });
  });

  it("n'expose aucune opération d'écriture ni de suppression", () => {
    const service = createAuditQueryService(makeStore([]), vi.fn());
    expect(Object.keys(service).sort()).toEqual(['get', 'list', 'summary']);
  });
});
