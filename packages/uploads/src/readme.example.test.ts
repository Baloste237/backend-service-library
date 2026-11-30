// Exécute l'exemple minimal du README : s'il casse, la documentation est fausse.
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createErrorHandler } from '@loicst237/errors';
import express from 'express';
import request from 'supertest';
import { expect, it } from 'vitest';
import { imageUpload, LocalFileStorage } from './index.js';

it("l'exemple du README fonctionne", async () => {
  const dir = await mkdtemp(join(tmpdir(), 'readme-'));
  try {
    const storage = new LocalFileStorage(dir, 'http://localhost:3000');

    const app = express();
    app.use('/uploads', express.static(dir));

    app.post('/avatar', imageUpload('avatar', { maxBytes: 1024 * 1024 }), async (req, res) => {
      const { buffer, contentType, extension } = req.image!;
      const key = await storage.save({ folder: 'avatars', buffer, contentType, extension });
      res.json({ url: storage.url(key) });
    });

    app.use(createErrorHandler());

    const png = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(16)]);
    const res = await request(app).post('/avatar').attach('avatar', png, { filename: 'moi.png' });
    expect(res.status).toBe(200);
    expect(res.body.url).toMatch(/^http:\/\/localhost:3000\/uploads\/avatars\/[0-9a-f-]{36}\.png$/);

    const key = res.body.url.replace('http://localhost:3000/uploads/', '');
    expect(existsSync(join(dir, key))).toBe(true);
    expect((await request(app).get(`/uploads/${key}`)).status).toBe(200);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
