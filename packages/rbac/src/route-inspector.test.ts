import { authenticate, type AuthUser } from '@loicst237/auth';
import express, { Router } from 'express';
import { describe, expect, it } from 'vitest';
import { createRbac, listRoutes, publicRoute, unguardedRoutes } from './index.js';

const rbac = createRbac({ permissions: { 'thing:read': ['ADMIN'] } });
const verify = (): AuthUser | null => ({ id: 'u1', role: 'ADMIN' });
const end = (_req: unknown, res: { end: () => void }) => void res.end();

describe('inspecteur de routes', () => {
  it('détecte une route non publique sans autorisation', () => {
    const app = express();
    app.get('/ok', authenticate(verify), rbac.authorize('thing:read'), end);
    app.get('/health', publicRoute(), end);
    app.delete('/oubli', authenticate(verify), end);
    expect(unguardedRoutes(app).map((r) => `${r.method} ${r.path}`)).toEqual(['DELETE /oubli']);
  });

  it('parcourt aussi les routeurs imbriqués', () => {
    const app = express();
    const router = Router();
    router.get('/', authenticate(verify), rbac.authorize('thing:read'), end);
    router.post('/', authenticate(verify), end);
    app.use('/things', router);
    const missing = unguardedRoutes(app);
    expect(missing).toHaveLength(1);
    expect(missing[0]?.method).toBe('POST');
  });

  it('aucune route sans garde dans une appli entièrement protégée', () => {
    const app = express();
    app.get('/a', authenticate(verify), rbac.authorize('thing:read'), end);
    expect(unguardedRoutes(app)).toEqual([]);
  });

  it('décrit la garde de chaque route', () => {
    const app = express();
    app.get('/a', authenticate(verify), rbac.authorize('thing:read'), end);
    app.get('/p', publicRoute(), end);
    const routes = listRoutes(app);
    expect(routes.find((r) => r.path === '/a')).toMatchObject({ guard: 'thing:read', public: false });
    expect(routes.find((r) => r.path === '/p')).toMatchObject({ public: true });
  });
});
