import { createErrorHandler, notFoundHandler } from '@loicst237/errors';
import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { validate } from './index.js';

function makeApp() {
  const app = express();
  app.use(express.json());
  app.post('/items', validate({ body: z.object({ name: z.string().min(2) }) }), (req, res) => {
    res.status(201).json({ success: true, data: req.body });
  });
  app.get(
    '/items/:id',
    validate({ params: z.object({ id: z.coerce.number().int() }), query: z.object({ n: z.coerce.number().default(1) }) }),
    (req, res) => {
      res.json({ id: (req.params as unknown as { id: number }).id, n: (req.query as unknown as { n: number }).n });
    },
  );
  app.use(notFoundHandler);
  app.use(createErrorHandler({ error: () => {}, warn: () => {}, info: () => {} }));
  return app;
}

describe('validate', () => {
  it('400 VALIDATION_ERROR avec le champ en cause préfixé par la partie', async () => {
    const res = await request(makeApp()).post('/items').send({ name: 'a' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details[0].field).toBe('body.name');
  });

  it('201 quand le corps est valide', async () => {
    const res = await request(makeApp()).post('/items').send({ name: 'ok' });
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('un corps absent est validé comme un objet vide', async () => {
    const res = await request(makeApp()).post('/items');
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].field).toBe('body.name');
  });

  it('remplace params et query par leur version parsée (Express 5)', async () => {
    const res = await request(makeApp()).get('/items/42?n=7');
    expect(res.body).toEqual({ id: 42, n: 7 });
  });

  it('refuse un paramètre invalide sans appeler la route', async () => {
    const res = await request(makeApp()).get('/items/abc');
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].field).toBe('params.id');
  });

  it('cumule les erreurs de plusieurs parties', async () => {
    const res = await request(makeApp()).get('/items/abc?n=zzz');
    const fields = res.body.error.details.map((d: { field: string }) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['params.id', 'query.n']));
  });
});
