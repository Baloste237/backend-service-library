import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LocalFileStorage } from './index.js';

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'uploads-'));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

const file = { folder: 'avatars', buffer: Buffer.from('contenu'), contentType: 'image/png', extension: 'png' };

describe('LocalFileStorage', () => {
  it('enregistre le fichier et renvoie une clé stable dossier/uuid.ext', async () => {
    const storage = new LocalFileStorage(dir, 'http://localhost:3000');
    const key = await storage.save(file);
    expect(key).toMatch(/^avatars\/[0-9a-f-]{36}\.png$/);
    expect((await readFile(join(dir, key))).toString()).toBe('contenu');
  });

  it("construit l'URL publique sans double barre", () => {
    expect(new LocalFileStorage(dir, 'http://localhost:3000/').url('avatars/a.png')).toBe('http://localhost:3000/uploads/avatars/a.png');
  });

  it('supprime le fichier, et reste silencieux s\'il n\'existe pas', async () => {
    const storage = new LocalFileStorage(dir, 'http://x');
    const key = await storage.save(file);
    await storage.delete(key);
    expect(existsSync(join(dir, key))).toBe(false);
    await expect(storage.delete(key)).resolves.toBeUndefined();
  });

  it('refuse toute clé qui sort du dossier racine', async () => {
    const storage = new LocalFileStorage(dir, 'http://x');
    await expect(storage.delete('../../etc/passwd')).rejects.toThrow(/invalide/);
    await expect(storage.save({ ...file, folder: '../evasion' })).rejects.toThrow(/invalide/);
  });

  it('deux fichiers identiques reçoivent deux clés distinctes', async () => {
    const storage = new LocalFileStorage(dir, 'http://x');
    expect(await storage.save(file)).not.toBe(await storage.save(file));
  });
});
