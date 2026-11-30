import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createS3Storage, S3FileStorage } from './s3.js';

const file = { folder: 'equipment', buffer: Buffer.from('image-binaire'), contentType: 'image/png', extension: 'png' };

describe('S3FileStorage (double du client)', () => {
  it('envoie un PutObject avec le bon bucket, la bonne clé et le type de contenu', async () => {
    const send = vi.fn().mockResolvedValue({});
    const storage = new S3FileStorage({ bucket: 'mon-bucket', publicBaseUrl: 'https://cdn.exemple.fr/', client: { send } });
    const key = await storage.save(file);
    const input = send.mock.calls[0]?.[0].input;
    expect(key).toMatch(/^equipment\/[0-9a-f-]{36}\.png$/);
    expect(input).toMatchObject({ Bucket: 'mon-bucket', Key: key, ContentType: 'image/png' });
    expect(input.CacheControl).toContain('immutable');
  });

  it("construit l'URL publique à partir de la base du CDN", () => {
    const storage = new S3FileStorage({ bucket: 'b', publicBaseUrl: 'https://cdn.exemple.fr/', client: { send: vi.fn() } });
    expect(storage.url('equipment/a.png')).toBe('https://cdn.exemple.fr/equipment/a.png');
  });

  it('delete envoie un DeleteObject', async () => {
    const send = vi.fn().mockResolvedValue({});
    await new S3FileStorage({ bucket: 'b', publicBaseUrl: 'https://x', client: { send } }).delete('equipment/a.png');
    expect(send.mock.calls[0]?.[0].input).toEqual({ Bucket: 'b', Key: 'equipment/a.png' });
  });
});

describe('createS3Storage', () => {
  it('exige les variables de configuration', () => {
    expect(() => createS3Storage({ region: 'auto' })).toThrow(/bucket, accessKeyId, secretAccessKey, publicBaseUrl/);
    expect(() => createS3Storage({ region: 'auto', bucket: 'b' })).toThrow(/accessKeyId/);
  });
});

// Exerce le vrai SDK AWS (signature, chemin, en-têtes) contre un faux point d'accès S3 local.
describe('createS3Storage contre un faux serveur S3', () => {
  const received: { method?: string; url?: string; headers: IncomingMessage['headers']; bytes: number }[] = [];
  let server: Server;
  let endpoint: string;

  beforeAll(async () => {
    server = createServer((req, res) => {
      let bytes = 0;
      req.on('data', (chunk: Buffer) => (bytes += chunk.length));
      req.on('end', () => {
        received.push({ method: req.method, url: req.url, headers: req.headers, bytes });
        res.statusCode = req.method === 'DELETE' ? 204 : 200;
        res.setHeader('ETag', '"abc"');
        res.end();
      });
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    endpoint = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

  const make = () =>
    createS3Storage({ endpoint, region: 'auto', bucket: 'bucket-test', accessKeyId: 'AKIATEST', secretAccessKey: 'secret-test', publicBaseUrl: 'https://cdn.exemple.fr' });

  it('PUT signé en chemin « path-style » avec le contenu', async () => {
    const key = await make().save(file);
    const req = received.find((r) => r.method === 'PUT');
    expect(req?.url).toContain(`/bucket-test/${key}`);
    expect(req?.headers['content-type']).toBe('image/png');
    expect(String(req?.headers.authorization)).toMatch(/^AWS4-HMAC-SHA256 Credential=AKIATEST\//);
    expect(req!.bytes).toBeGreaterThanOrEqual(file.buffer.length);
  });

  it('DELETE de la clé demandée', async () => {
    await make().delete('equipment/x.png');
    const req = received.find((r) => r.method === 'DELETE');
    expect(req?.url).toContain('/bucket-test/equipment/x.png');
  });
});
