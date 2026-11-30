import { describe, expect, it } from 'vitest';
import { detectImage } from './index.js';

const png = Buffer.from('89504e470d0a1a0a0000000d', 'hex');
const jpeg = Buffer.from('ffd8ffe000104a46', 'hex');
const gif = Buffer.from('GIF89a....', 'ascii');
const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.from([0, 0, 0, 0]), Buffer.from('WEBPVP8 ')]);

describe('detectImage', () => {
  it.each([
    ['png', png, { contentType: 'image/png', extension: 'png' }],
    ['jpeg', jpeg, { contentType: 'image/jpeg', extension: 'jpg' }],
    ['gif', gif, { contentType: 'image/gif', extension: 'gif' }],
    ['webp', webp, { contentType: 'image/webp', extension: 'webp' }],
  ])('reconnaît %s par sa signature', (_nom, buffer, attendu) => {
    expect(detectImage(buffer)).toEqual(attendu);
  });

  it('refuse du texte déguisé en image', () => {
    expect(detectImage(Buffer.from('<?php echo 1; ?>'))).toBeNull();
    expect(detectImage(Buffer.from('<svg onload="alert(1)"></svg>'))).toBeNull();
  });

  it('refuse un fichier vide ou trop court', () => {
    expect(detectImage(Buffer.alloc(0))).toBeNull();
    expect(detectImage(Buffer.from([0xff, 0xd8]))).toBeNull();
  });
});
