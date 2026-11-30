// Exécute l'exemple minimal du README : s'il casse, la documentation est fausse.
import { createErrorHandler } from '@loicst237/errors';
import express from 'express';
import request from 'supertest';
import { expect, it } from 'vitest';
import { z } from 'zod';
import { createPaginationSchema, ok, paginated, validate } from './index.js';

it("l'exemple du README fonctionne", async () => {
  const app = express();
  app.use(express.json());

  const listQuery = createPaginationSchema({ defaultLimit: 10, maxLimit: 50 });

  app.get('/items', validate({ query: listQuery }), (req, res) => {
    const { page, limit } = req.query as unknown as { page: number; limit: number };
    paginated(res, ['a', 'b'], page, limit, 2);
  });

  app.post('/items', validate({ body: z.object({ name: z.string().min(2) }) }), (req, res) => {
    ok(res, req.body, 201);
  });

  app.use(createErrorHandler());

  expect((await request(app).get('/items?limit=1000')).body.meta.limit).toBe(50);
  expect((await request(app).post('/items').send({ name: 'x' })).status).toBe(400);
  expect((await request(app).post('/items').send({ name: 'Perceuse' })).status).toBe(201);
});
