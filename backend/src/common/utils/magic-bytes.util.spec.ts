import { BadRequestException } from '@nestjs/common';
import { detectAndValidateIdentityFile } from './magic-bytes.util';

describe('detectAndValidateIdentityFile (Magic Bytes)', () => {
  it('accepts valid JPEG binary signature', () => {
    const buf = Buffer.from([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
    ]);
    expect(detectAndValidateIdentityFile(buf)).toEqual({
      mimeType: 'image/jpeg',
      extension: '.jpg',
    });
  });

  it('accepts valid PNG binary signature', () => {
    const buf = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    expect(detectAndValidateIdentityFile(buf)).toEqual({
      mimeType: 'image/png',
      extension: '.png',
    });
  });

  it('accepts valid WEBP binary signature', () => {
    const buf = Buffer.from('RIFF\x24\x00\x00\x00WEBPVP8 ', 'binary');
    expect(detectAndValidateIdentityFile(buf)).toEqual({
      mimeType: 'image/webp',
      extension: '.webp',
    });
  });

  it('accepts valid PDF binary signature', () => {
    const buf = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n', 'utf8');
    expect(detectAndValidateIdentityFile(buf)).toEqual({
      mimeType: 'application/pdf',
      extension: '.pdf',
    });
  });

  it('rejects spoofed HTML/SVG payload masquerading as image', () => {
    const fakeSvg = Buffer.from(
      '<svg onload="alert(1)" xmlns="http://www.w3.org/2000/svg"></svg>',
      'utf8',
    );
    expect(() => detectAndValidateIdentityFile(fakeSvg)).toThrow(
      BadRequestException,
    );
  });

  it('rejects empty or truncated buffers', () => {
    expect(() => detectAndValidateIdentityFile(Buffer.alloc(4))).toThrow(
      BadRequestException,
    );
  });
});
