import { authenticate, type AuthUser } from '@loicst237/auth';
import { createErrorHandler } from '@loicst237/errors';
import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { authenticatedOnly, createRbac, publicRoute } from './index.js';

const ROLES = ['ADMIN', 'MANAGER', 'VIEWER'] as const;
type Role = (typeof ROLES)[number];

const rbac = createRbac({
  permissions: {
    'thing:read': ['ADMIN', 'MANAGER', 'VIEWER'],
    'thing:write': ['ADMIN', 'MANAGER'],
    'thing:admin': ['ADMIN'],
  } as const,
});

// Jeton factice « tok:<ROLE>:<id> » pour tester sans JWT.
const verify = (token: string): AuthUser | null => {
  const [kind, role, id] = token.split(':');
  return kind === 'tok' && ROLES.includes(role as Role) ? { id: id ?? 'u1', role: role as Role } : null;
};
const as = (role: Role, id = 'u1') => `Bearer tok:${role}:${id}`;
const silent = { error: () => {}, warn: () => {}, info: () => {} };

function makeApp() {
  const app = express();
  app.post('/write', authenticate(verify), rbac.authorize('thing:write'), (_req, res) => void res.json({ ok: true }));
  app.get('/admin', authenticate(verify), rbac.authorize('thing:admin'), (_req, res) => void res.json({ ok: true }));
  app.patch('/users/:id', authenticate(verify), rbac.ownerOrAdmin((req) => String(req.params.id)), (_req, res) => void res.json({ ok: true }));
  app.get('/users/:id', authenticate(verify), rbac.ownerOrAllowed('thing:write', (req) => String(req.params.id)), (_req, res) => void res.json({ ok: true }));
  app.get('/me', authenticate(verify), authenticatedOnly(), (_req, res) => void res.json({ ok: true }));
  app.get('/health', publicRoute(), (_req, res) => void res.json({ ok: true }));
  app.use(createErrorHandler(silent));
  return app;
}

describe('isAllowed', () => {
  it('suit la table fournie', () => {
    expect(rbac.isAllowed('thing:write', 'MANAGER')).toBe(true);
    expect(rbac.isAllowed('thing:write', 'VIEWER')).toBe(false);
    expect(rbac.isAllowed('thing:admin', 'ADMIN')).toBe(true);
  });

  it('refuse un rôle inconnu', () => {
    expect(rbac.isAllowed('thing:read', 'SUPERUSER')).toBe(false);
  });
});

describe('authorize', () => {
  const app = makeApp();

  it('401 sans jeton', async () => {
    expect((await request(app).post('/write')).status).toBe(401);
  });

  it.each(ROLES)('thing:write — %s', async (role) => {
    const res = await request(app).post('/write').set('Authorization', as(role));
    expect(res.status).toBe(rbac.isAllowed('thing:write', role) ? 200 : 403);
  });

  it('thing:admin : seul ADMIN passe', async () => {
    expect((await request(app).get('/admin').set('Authorization', as('ADMIN'))).status).toBe(200);
    expect((await request(app).get('/admin').set('Authorization', as('MANAGER'))).status).toBe(403);
  });

  it('sans jeton puis rôle insuffisant sur la même route : 401 puis 403', async () => {
    expect((await request(app).post('/write')).status).toBe(401);
    expect((await request(app).post('/write').set('Authorization', as('VIEWER'))).status).toBe(403);
  });

  it('échoue dès la définition pour une action absente de la table', () => {
    expect(() => rbac.authorize('thing:inconnue' as 'thing:read')).toThrow(/Action inconnue/);
  });
});

describe('propriétaire ou administrateur', () => {
  const app = makeApp();

  it('le propriétaire passe', async () => {
    expect((await request(app).patch('/users/u1').set('Authorization', as('VIEWER', 'u1'))).status).toBe(200);
  });

  it('un autre non-administrateur reçoit 403', async () => {
    expect((await request(app).patch('/users/u2').set('Authorization', as('MANAGER', 'u1'))).status).toBe(403);
  });

  it("l'administrateur passe", async () => {
    expect((await request(app).patch('/users/u2').set('Authorization', as('ADMIN', 'a1'))).status).toBe(200);
  });

  it('le rôle administrateur est paramétrable', async () => {
    const r = createRbac({ permissions: { 'x:read': ['ROOT'] }, adminRole: 'ROOT' });
    const a = express();
    const root = (t: string): AuthUser | null => (t === 'root' ? { id: 'r', role: 'ROOT' } : null);
    a.patch('/u/:id', authenticate(root), r.ownerOrAdmin((req) => String(req.params.id)), (_q, s) => void s.json({ ok: true }));
    a.use(createErrorHandler(silent));
    expect((await request(a).patch('/u/zzz').set('Authorization', 'Bearer root')).status).toBe(200);
  });
});

describe('propriétaire ou rôle autorisé', () => {
  const app = makeApp();

  it('le propriétaire lit sa fiche même sans droit', async () => {
    expect((await request(app).get('/users/u1').set('Authorization', as('VIEWER', 'u1'))).status).toBe(200);
  });

  it("un rôle autorisé lit la fiche d'un autre", async () => {
    expect((await request(app).get('/users/u2').set('Authorization', as('MANAGER', 'u1'))).status).toBe(200);
  });

  it("un rôle non autorisé ne lit pas la fiche d'un autre", async () => {
    expect((await request(app).get('/users/u2').set('Authorization', as('VIEWER', 'u1'))).status).toBe(403);
  });
});

describe('authenticatedOnly et publicRoute', () => {
  const app = makeApp();

  it('route connectée : 401 sans jeton, 200 pour tout rôle', async () => {
    expect((await request(app).get('/me')).status).toBe(401);
    expect((await request(app).get('/me').set('Authorization', as('VIEWER'))).status).toBe(200);
  });

  it('route publique accessible sans jeton', async () => {
    expect((await request(app).get('/health')).status).toBe(200);
  });
});
