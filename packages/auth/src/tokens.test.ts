import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';
import { createTokenService, hashToken, MIN_SECRET_LENGTH } from './index.js';

const roles = ['ADMIN', 'EMPLOYE'] as const;
const secret = 'un-secret-de-test-assez-long';
const make = (extra: object = {}) => createTokenService({ secret, roles, ...extra });

describe('initialisation', () => {
  it('échoue sans secret, sans valeur de repli', () => {
    expect(() => createTokenService({ secret: undefined as unknown as string, roles })).toThrow(/Secret JWT/);
    expect(() => createTokenService({ secret: '', roles })).toThrow(/Secret JWT/);
  });

  it(`échoue avec un secret de moins de ${MIN_SECRET_LENGTH} caractères`, () => {
    expect(() => createTokenService({ secret: 'court', roles })).toThrow(/trop court/);
  });
});

describe("jeton d'accès", () => {
  it("aller-retour : l'utilisateur signé est relu", () => {
    const t = make();
    const token = t.signAccessToken({ id: 'u1', role: 'ADMIN', email: 'a@b.c' });
    expect(t.verifyAccessToken(token)).toEqual({ id: 'u1', role: 'ADMIN', email: 'a@b.c' });
  });

  it('refuse un jeton signé avec un autre secret', () => {
    const token = make().signAccessToken({ id: 'u1', role: 'ADMIN' });
    const autre = createTokenService({ secret: 'un-autre-secret-assez-long', roles });
    expect(autre.verifyAccessToken(token)).toBeNull();
  });

  it('refuse un jeton falsifié ou du texte quelconque', () => {
    const t = make();
    const token = t.signAccessToken({ id: 'u1', role: 'EMPLOYE' });
    expect(t.verifyAccessToken(token.slice(0, -2) + 'xx')).toBeNull();
    expect(t.verifyAccessToken('pas-un-jeton')).toBeNull();
  });

  it('refuse un jeton expiré', () => {
    const t = make();
    const expire = jwt.sign({ role: 'ADMIN' }, secret, { subject: 'u1', expiresIn: -10 });
    expect(t.verifyAccessToken(expire)).toBeNull();
  });

  it('refuse un rôle inconnu du projet', () => {
    const t = make();
    const token = jwt.sign({ role: 'SUPERUSER' }, secret, { subject: 'u1' });
    expect(t.verifyAccessToken(token)).toBeNull();
  });

  it('refuse un jeton sans sujet', () => {
    const token = jwt.sign({ role: 'ADMIN' }, secret);
    expect(make().verifyAccessToken(token)).toBeNull();
  });

  it("refuse l'algorithme none", () => {
    const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const body = Buffer.from(JSON.stringify({ sub: 'u1', role: 'ADMIN' })).toString('base64url');
    expect(make().verifyAccessToken(`${header}.${body}.`)).toBeNull();
  });
});

describe('jeton de rafraîchissement', () => {
  it("est opaque, unique, et son empreinte correspond", () => {
    const t = make({ refreshTokenTtlDays: 1 });
    const a = t.newRefreshToken();
    const b = t.newRefreshToken();
    expect(a.token).not.toBe(b.token);
    expect(a.token.length).toBeGreaterThanOrEqual(64);
    expect(a.tokenHash).toBe(hashToken(a.token));
    expect(a.tokenHash).not.toContain(a.token);
  });

  it('expire à la durée demandée', () => {
    const { expiresAt } = make({ refreshTokenTtlDays: 2 }).newRefreshToken();
    const jours = (expiresAt.getTime() - Date.now()) / 86_400_000;
    expect(jours).toBeGreaterThan(1.99);
    expect(jours).toBeLessThanOrEqual(2);
  });
});
