// Exécute l'exemple minimal du README : s'il casse, la documentation est fausse.
import express from 'express';
import request from 'supertest';
import { expect, it } from 'vitest';
import { createCors, createRateLimiter, healthHandler, securityHeaders, trustProxy } from './index.js';

it("l'exemple du README fonctionne", async () => {
  const app = express();

  trustProxy(app, 1); // 1 proxy : celui de l'hébergeur
  app.use(securityHeaders());
  app.use(createCors({ origins: 'https://mon-frontend.exemple.fr' }));

  // La sonde de santé avant les limiteurs : elle n'est jamais bloquée.
  app.get('/health', healthHandler({ check: async () => undefined }));

  app.use(createRateLimiter({ max: 300 }));
  app.post('/auth/login', createRateLimiter({ max: 10, message: 'Trop de tentatives' }), (_req, res) => void res.json({ ok: true }));

  expect((await request(app).get('/health')).status).toBe(200);
  const res = await request(app).post('/auth/login').set('Origin', 'https://mon-frontend.exemple.fr');
  expect(res.headers['access-control-allow-origin']).toBe('https://mon-frontend.exemple.fr');
});
