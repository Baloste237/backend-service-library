import { createErrorHandler } from '@loicst237/errors';
import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { imageUpload } from './index.js';

const png = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(64)]);

function makeApp(maxBytes?: number) {
  const app = express();
  app.post('/avatar', imageUpload('avatar', { maxBytes }), (req, res) => {
    res.json({ type: req.image?.contentType, ext: req.image?.extension, size: req.image?.buffer.length });
  });
  app.use(createErrorHandler({ error: () => {}, warn: () => {}, info: () => {} }));
  return app;
}

describe('imageUpload', () => {
  it('accepte une vraie image et renseigne req.image', async () => {
    const res = await request(makeApp()).post('/avatar').attach('avatar', png, { filename: 'a.png', contentType: 'image/png' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ type: 'image/png', ext: 'png', size: png.length });
  });

  it('ignore le type annoncé par le client : un faux fichier image est refusé', async () => {
    const res = await request(makeApp())
      .post('/avatar')
      .attach('avatar', Buffer.from('<?php system($_GET[1]); ?>'), { filename: 'virus.png', contentType: 'image/png' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_IMAGE');
  });

  it("déduit le vrai type même si le client annonce autre chose", async () => {
    const res = await request(makeApp()).post('/avatar').attach('avatar', png, { filename: 'a.txt', contentType: 'text/plain' });
    expect(res.body.type).toBe('image/png');
  });

  it('413 FILE_TOO_LARGE au-delà de la taille bornée', async () => {
    const res = await request(makeApp(1024)).post('/avatar').attach('avatar', Buffer.concat([png, Buffer.alloc(2000)]), { filename: 'a.png' });
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('FILE_TOO_LARGE');
  });

  it('refuse une requête sans fichier', async () => {
    const res = await request(makeApp()).post('/avatar').field('x', '1');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('refuse un fichier envoyé dans un autre champ', async () => {
    const res = await request(makeApp()).post('/avatar').attach('autre', png, { filename: 'a.png' });
    expect(res.status).toBe(400);
  });
});
