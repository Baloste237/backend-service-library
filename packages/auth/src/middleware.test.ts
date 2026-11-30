import { createErrorHandler } from '@loicst237/errors';
import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { actorOf, authenticate, createTokenService } from './index.js';

const roles = ['ADMIN', 'EMPLOYE'] as const;
const tokens = createTokenService({ secret: 'un-secret-de-test-assez-long', roles });

const app = express();
app.get('/me', authenticate(tokens.verifyAccessToken), (req, res) => {
  res.json({ user: actorOf(req) });
});
app.use(createErrorHandler({ error: () => {}, warn: () => {}, info: () => {} }));

describe('authenticate', () => {
  it('401 UNAUTHORIZED sans en-tête', async () => {
    const res = await request(app).get('/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('401 UNAUTHORIZED avec un schéma autre que Bearer', async () => {
    const res = await request(app).get('/me').set('Authorization', 'Basic abc');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('401 INVALID_TOKEN avec un jeton invalide', async () => {
    const res = await request(app).get('/me').set('Authorization', 'Bearer nope');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_TOKEN');
  });

  it('renseigne req.user avec un jeton valide', async () => {
    const token = tokens.signAccessToken({ id: 'u1', role: 'EMPLOYE', email: 'e@x.fr' });
    const res = await request(app).get('/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.user).toEqual({ id: 'u1', role: 'EMPLOYE', email: 'e@x.fr' });
  });
});
