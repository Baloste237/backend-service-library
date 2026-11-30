import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { AppError, createErrorHandler, formatZodIssues, notFoundHandler } from './index.js';

function makeApp() {
  const logger = { error: vi.fn(), warn: vi.fn(), info: vi.fn() };
  const app = express();
  app.use(express.json({ limit: '1kb' }));
  app.post('/items', (req, res) => res.status(201).json({ success: true, data: req.body }));
  app.get('/boom', () => {
    throw new Error('secret technique: password=abc');
  });
  app.get('/conflict', () => {
    throw new AppError('DUPLICATE', 409, 'Déjà existant');
  });
  app.get('/details', () => {
    throw AppError.badRequest('Entrée invalide', [{ field: 'body.name', message: 'requis' }]);
  });
  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));
  return { app, logger };
}

describe('gestion des erreurs', () => {
  it('404 ROUTE_NOT_FOUND pour une route inconnue', async () => {
    const res = await request(makeApp().app).get('/nope');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ success: false, error: { code: 'ROUTE_NOT_FOUND', message: expect.any(String) } });
  });

  it('500 INTERNAL_ERROR opaque, détail uniquement dans les journaux', async () => {
    const { app, logger } = makeApp();
    const res = await request(app).get('/boom');
    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(res.body)).not.toContain('secret technique');
    expect(logger.error).toHaveBeenCalled();
  });

  it('AppError rendue avec son code et son statut', async () => {
    const res = await request(makeApp().app).get('/conflict');
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('DUPLICATE');
  });

  it('AppError transmet ses détails', async () => {
    const res = await request(makeApp().app).get('/details');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toEqual([{ field: 'body.name', message: 'requis' }]);
  });

  it('400 VALIDATION_ERROR sur JSON mal formé', async () => {
    const res = await request(makeApp().app).post('/items').set('Content-Type', 'application/json').send('{bad');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('413 PAYLOAD_TOO_LARGE au-delà de la limite', async () => {
    const res = await request(makeApp().app).post('/items').send({ texte: 'x'.repeat(5000) });
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });
});

describe('fabriques d\'erreurs', () => {
  it('portent le bon statut et le bon code', () => {
    expect(AppError.badRequest('x')).toMatchObject({ status: 400, code: 'VALIDATION_ERROR' });
    expect(AppError.unauthorized()).toMatchObject({ status: 401, code: 'UNAUTHORIZED' });
    expect(AppError.forbidden()).toMatchObject({ status: 403, code: 'FORBIDDEN' });
    expect(AppError.notFound('USER_NOT_FOUND', 'x')).toMatchObject({ status: 404, code: 'USER_NOT_FOUND' });
    expect(AppError.conflict('DUP', 'x')).toMatchObject({ status: 409, code: 'DUP' });
  });
});

describe('formatZodIssues', () => {
  it('convertit les problèmes sans dépendre de Zod', () => {
    const out = formatZodIssues({ issues: [{ path: ['body', 'user', 0], message: 'invalide' }] });
    expect(out).toEqual([{ field: 'body.user.0', message: 'invalide' }]);
  });
});
