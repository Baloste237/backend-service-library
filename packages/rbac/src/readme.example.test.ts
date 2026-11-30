// Exécute l'exemple minimal du README : s'il casse, la documentation est fausse.
import { authenticate, createTokenService } from '@loicst237/auth';
import { createErrorHandler } from '@loicst237/errors';
import express from 'express';
import request from 'supertest';
import { expect, it } from 'vitest';
import { createRbac, publicRoute, unguardedRoutes } from './index.js';

it("l'exemple du README fonctionne", async () => {
  const tokens = createTokenService({ secret: 'un-secret-de-test-assez-long', roles: ['ADMIN', 'EMPLOYE'] });

  const rbac = createRbac({
    permissions: {
      'equipment:read': ['ADMIN', 'EMPLOYE'],
      'equipment:write': ['ADMIN'],
    },
  });

  const app = express();
  app.get('/health', publicRoute(), (_req, res) => void res.json({ status: 'ok' }));
  app.get('/equipment', authenticate(tokens.verifyAccessToken), rbac.authorize('equipment:read'), (_req, res) => void res.json([]));
  app.post('/equipment', authenticate(tokens.verifyAccessToken), rbac.authorize('equipment:write'), (_req, res) => void res.status(201).json({}));
  app.use(createErrorHandler());

  // En test : aucune route ne doit rester sans garde.
  expect(unguardedRoutes(app)).toEqual([]);

  const employe = tokens.signAccessToken({ id: 'u1', role: 'EMPLOYE' });
  expect((await request(app).post('/equipment').set('Authorization', `Bearer ${employe}`)).status).toBe(403);
  expect((await request(app).get('/equipment').set('Authorization', `Bearer ${employe}`)).status).toBe(200);
});
