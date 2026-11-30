import { describe, expect, it } from 'vitest';
import { saluer } from './index.js';

describe('saluer', () => {
  it('construit un message', () => {
    expect(saluer('Loic')).toBe('Bonjour Loic');
  });
});
