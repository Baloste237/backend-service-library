import { describe, expect, it } from 'vitest';
import { hashPassword, verifyAgainstDummy, verifyPassword } from './index.js';

describe('mots de passe', () => {
  it('hache sans conserver le texte en clair et vérifie', async () => {
    const hash = await hashPassword('Secret123!', 4);
    expect(hash).not.toContain('Secret123!');
    expect(await verifyPassword('Secret123!', hash)).toBe(true);
    expect(await verifyPassword('autre', hash)).toBe(false);
  });

  it('deux hachages du même mot de passe diffèrent (sel)', async () => {
    expect(await hashPassword('x', 4)).not.toBe(await hashPassword('x', 4));
  });

  it('verifyAgainstDummy renvoie toujours false', async () => {
    expect(await verifyAgainstDummy('nimporte-quoi', 4)).toBe(false);
  });
});
