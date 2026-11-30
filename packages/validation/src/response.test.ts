import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { ok, paginated } from './index.js';

describe('réponses uniformes', () => {
  const app = express();
  app.get('/ok', (_req, res) => ok(res, { a: 1 }));
  app.post('/ok', (_req, res) => ok(res, { a: 1 }, 201));
  app.get('/list', (_req, res) => paginated(res, ['x', 'y'], 2, 10, 25));
  app.get('/empty', (_req, res) => paginated(res, [], 1, 10, 0));

  it('ok : success et data, statut paramétrable', async () => {
    expect((await request(app).get('/ok')).body).toEqual({ success: true, data: { a: 1 } });
    expect((await request(app).post('/ok')).status).toBe(201);
  });

  it('paginated : meta avec total et nombre de pages', async () => {
    const res = await request(app).get('/list');
    expect(res.body.meta).toEqual({ page: 2, limit: 10, total: 25, totalPages: 3 });
  });

  it('paginated : une liste vide a une page', async () => {
    expect((await request(app).get('/empty')).body.meta.totalPages).toBe(1);
  });
});
