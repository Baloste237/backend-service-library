// Exécute l'exemple minimal du README : s'il casse, la documentation est fausse.
import express from 'express';
import request from 'supertest';
import { expect, it } from 'vitest';
import { AppError, createErrorHandler, notFoundHandler } from './index.js';

it("l'exemple du README fonctionne", async () => {
  const app = express();

  app.get('/users/:id', () => {
    throw AppError.notFound('USER_NOT_FOUND', 'Utilisateur introuvable');
  });

  app.use(notFoundHandler);
  app.use(createErrorHandler());

  const res = await request(app).get('/users/42');
  expect(res.status).toBe(404);
  expect(res.body).toEqual({ success: false, error: { code: 'USER_NOT_FOUND', message: 'Utilisateur introuvable' } });
});
