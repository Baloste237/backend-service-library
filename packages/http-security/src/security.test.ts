import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createCors, createRateLimiter, healthHandler, parseOrigins, securityHeaders, trustProxy } from './index.js';

describe('en-têtes de sécurité', () => {
  const app = express();
  trustProxy(app, 0);
  app.use(securityHeaders());
  app.get('/x', (_req, res) => void res.json({ ok: true }));

  it('pose les en-têtes helmet et la politique cross-origin pour les images', async () => {
    const res = await request(app).get('/x');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['cross-origin-resource-policy']).toBe('cross-origin');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});

describe('CORS', () => {
  const make = (origins: Parameters<typeof createCors>[0]) => {
    const app = express();
    app.use(createCors({ origins, exposedHeaders: ['Content-Disposition'] }));
    app.get('/x', (_req, res) => void res.json({ ok: true }));
    return app;
  };

  it('autorise une origine listée, avec les identifiants', async () => {
    const res = await request(make('https://app.exemple.fr, https://admin.exemple.fr')).get('/x').set('Origin', 'https://admin.exemple.fr');
    expect(res.headers['access-control-allow-origin']).toBe('https://admin.exemple.fr');
    expect(res.headers['access-control-allow-credentials']).toBe('true');
    expect(res.headers['access-control-expose-headers']).toContain('Content-Disposition');
  });

  it('ne renvoie aucune autorisation pour une origine non listée', async () => {
    const res = await request(make(['https://app.exemple.fr'])).get('/x').set('Origin', 'https://pirate.example');
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it("n'autorise aucune origine quand aucune n'est configurée", async () => {
    const res = await request(make(undefined)).get('/x').set('Origin', 'https://app.exemple.fr');
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('refuse le joker * dès l\'initialisation', () => {
    expect(() => createCors({ origins: '*' })).toThrow(/joker/);
    expect(() => createCors({ origins: ['https://a.fr', '*'] })).toThrow(/joker/);
  });

  it('parseOrigins ignore les espaces et les entrées vides', () => {
    expect(parseOrigins(' https://a.fr , ,https://b.fr ')).toEqual(['https://a.fr', 'https://b.fr']);
    expect(parseOrigins(undefined)).toEqual([]);
  });
});

describe('limitation de débit', () => {
  function makeApp(hops: number) {
    const app = express();
    trustProxy(app, hops);
    app.post('/login', createRateLimiter({ max: 3, windowMs: 60_000, message: 'Trop de tentatives' }), (_req, res) => void res.json({ ok: true }));
    return app;
  }

  it('renvoie 429 RATE_LIMITED au-delà de la limite', async () => {
    const app = makeApp(0);
    for (let i = 0; i < 3; i++) expect((await request(app).post('/login')).status).toBe(200);
    const res = await request(app).post('/login');
    expect(res.status).toBe(429);
    expect(res.body).toEqual({ success: false, error: { code: 'RATE_LIMITED', message: 'Trop de tentatives' } });
    expect(res.headers['ratelimit']).toBeDefined();
  });

  it("derrière un proxy de confiance, les compteurs sont par IP cliente réelle", async () => {
    const app = makeApp(1);
    for (let i = 0; i < 3; i++) await request(app).post('/login').set('X-Forwarded-For', '203.0.113.1');
    expect((await request(app).post('/login').set('X-Forwarded-For', '203.0.113.1')).status).toBe(429);
    expect((await request(app).post('/login').set('X-Forwarded-For', '203.0.113.2')).status).toBe(200);
  });

  it('chaque limiteur a ses propres compteurs', async () => {
    const app = express();
    app.get('/a', createRateLimiter({ max: 1 }), (_req, res) => void res.end());
    app.get('/b', createRateLimiter({ max: 1 }), (_req, res) => void res.end());
    await request(app).get('/a');
    expect((await request(app).get('/a')).status).toBe(429);
    expect((await request(app).get('/b')).status).toBe(200);
  });
});

describe('trustProxy', () => {
  it('refuse une valeur invalide', () => {
    expect(() => trustProxy(express(), -1)).toThrow();
    expect(() => trustProxy(express(), 1.5)).toThrow();
  });
});

describe('sonde de santé', () => {
  it('200 quand la dépendance répond', async () => {
    const app = express();
    app.get('/health', healthHandler({ check: async () => 1 }));
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, data: { status: 'ok' } });
  });

  it("503 sans divulguer la cause quand la dépendance est injoignable", async () => {
    const logger = { error: vi.fn() };
    const app = express();
    app.get('/health', healthHandler({ check: async () => { throw new Error('connect ECONNREFUSED 10.0.0.5:5432'); }, logger }));
    const res = await request(app).get('/health');
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('SERVICE_UNAVAILABLE');
    expect(JSON.stringify(res.body)).not.toContain('ECONNREFUSED');
    expect(logger.error).toHaveBeenCalled();
  });

  it('reste disponible quand le limiteur global est épuisé, s\'il est monté avant', async () => {
    const app = express();
    app.get('/health', healthHandler({ check: async () => 1 }));
    app.use(createRateLimiter({ max: 1 }));
    app.get('/x', (_req, res) => void res.end());
    await request(app).get('/x');
    expect((await request(app).get('/x')).status).toBe(429);
    expect((await request(app).get('/health')).status).toBe(200);
  });
});
