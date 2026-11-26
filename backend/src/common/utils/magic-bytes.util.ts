import { BadRequestException } from '@nestjs/common';

export interface ValidatedFileType {
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';
  extension: '.jpg' | '.png' | '.webp' | '.pdf';
}

/**
 * Inspects actual binary magic bytes instead of trusting client-supplied MIME headers.
 */
export function detectAndValidateIdentityFile(
  buffer: Buffer,
): ValidatedFileType {
  if (!buffer || buffer.length < 12) {
    throw new BadRequestException(
      'El archivo está vacío o dañado. Sube una imagen JPG/PNG/WEBP o un PDF válido.',
    );
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mimeType: 'image/jpeg', extension: '.jpg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mimeType: 'image/png', extension: '.png' };
  }

  // WEBP: "RIFF" .... "WEBP"
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mimeType: 'image/webp', extension: '.webp' };
  }

  // PDF: "%PDF-"
  if (buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return { mimeType: 'application/pdf', extension: '.pdf' };
  }

  throw new BadRequestException(
    'Firma binaria de archivo no válida. Solo se aceptan archivos reales JPG, PNG, WEBP o PDF.',
  );
}
