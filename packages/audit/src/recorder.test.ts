import { describe, expect, it, vi } from 'vitest';
import { createAuditRecorder, sanitizeMetadata } from './index.js';

const logger = () => ({ error: vi.fn(), warn: vi.fn(), info: vi.fn() });

describe('createAuditRecorder', () => {
  it("écrit l'entrée dans le stockage", async () => {
    const store = { create: vi.fn().mockResolvedValue({}) };
    await createAuditRecorder(store, { logger: logger() }).record({ action: 'EQUIPMENT_CREATED', module: 'equipment', entityId: 'e1' });
    expect(store.create).toHaveBeenCalledWith(expect.objectContaining({ action: 'EQUIPMENT_CREATED', entityId: 'e1' }));
  });

  it("ne rejette jamais quand l'écriture échoue, et journalise l'erreur", async () => {
    const store = { create: vi.fn().mockRejectedValue(new Error('base indisponible')) };
    const log = logger();
    await expect(createAuditRecorder(store, { logger: log }).record({ action: 'X', module: 'm' })).resolves.toBeUndefined();
    expect(log.error).toHaveBeenCalledWith(expect.any(String), { action: 'X' }, expect.any(Error));
  });

  it("l'échec d'audit ne bloque pas l'opération appelante", async () => {
    const store = { create: vi.fn().mockRejectedValue(new Error('panne')) };
    const audit = createAuditRecorder(store, { logger: logger() });
    const operation = async () => {
      const result = 'créé';
      await audit.record({ action: 'CREATE', module: 'm' });
      return result;
    };
    await expect(operation()).resolves.toBe('créé');
  });

  it('journalise sur la console par défaut sans lever', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const store = { create: vi.fn().mockRejectedValue(new Error('panne')) };
    await expect(createAuditRecorder(store).record({ action: 'X', module: 'm' })).resolves.toBeUndefined();
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });

  it('retire des métadonnées tout champ mot de passe, jeton ou hachage, même imbriqué', async () => {
    const store = { create: vi.fn().mockResolvedValue({}) };
    await createAuditRecorder(store, { logger: logger() }).record({
      action: 'LOGIN_FAILED',
      module: 'auth',
      metadata: { email: 'a@b.c', password: 'secret', nested: { refreshToken: 't', passwordHash: 'h', keep: 1 } },
    });
    expect(store.create.mock.calls[0]?.[0].metadata).toEqual({ email: 'a@b.c', nested: { keep: 1 } });
  });

  it('ne transmet pas de métadonnées quand il n y en a pas', async () => {
    const store = { create: vi.fn().mockResolvedValue({}) };
    await createAuditRecorder(store, { logger: logger() }).record({ action: 'X', module: 'm' });
    expect(store.create.mock.calls[0]?.[0].metadata).toBeUndefined();
  });

  it('les clés interdites sont paramétrables', async () => {
    const store = { create: vi.fn().mockResolvedValue({}) };
    await createAuditRecorder(store, { logger: logger(), forbiddenKeys: /^iban$/i }).record({
      action: 'X',
      module: 'm',
      metadata: { iban: 'FR76', password: 'garde-car-regle-remplacee' },
    });
    expect(store.create.mock.calls[0]?.[0].metadata).toEqual({ password: 'garde-car-regle-remplacee' });
  });
});

describe('sanitizeMetadata', () => {
  it('parcourt les tableaux et conserve les dates', () => {
    const date = new Date('2026-01-01');
    expect(sanitizeMetadata({ items: [{ token: 'x', id: 1 }], at: date })).toEqual({ items: [{ id: 1 }], at: date });
  });
});
