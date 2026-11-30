// Exécute l'exemple minimal du README : s'il casse, la documentation est fausse.
import { createErrorHandler } from '@loicst237/errors';
import express from 'express';
import request from 'supertest';
import { expect, it } from 'vitest';
import { actorOf, authenticate, createTokenService, hashPassword, verifyPassword } from './index.js';

it("l'exemple du README fonctionne", async () => {
  const tokens = createTokenService({
    secret: 'un-secret-de-test-assez-long', // lu dans l'environnement, sans valeur de repli
    roles: ['ADMIN', 'EMPLOYE'],
    accessTokenTtl: '15m',
  });

  const hash = await hashPassword('Secret123!', 4);
  expect(await verifyPassword('Secret123!', hash)).toBe(true);

  const app = express();
  app.get('/me', authenticate(tokens.verifyAccessToken), (req, res) => {
    res.json({ id: actorOf(req).id });
  });
  app.use(createErrorHandler());

  const accessToken = tokens.signAccessToken({ id: 'u1', role: 'ADMIN' });
  const res = await request(app).get('/me').set('Authorization', `Bearer ${accessToken}`);
  expect(res.body).toEqual({ id: 'u1' });
});
