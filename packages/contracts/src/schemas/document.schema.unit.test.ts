import { describe, expect, it } from 'vitest';
import { CASE_ATTACHMENT_LIMIT } from './case.schema.js';
import { FILE_SIGNATURES, matchesFileSignature } from './document.schema.js';
import { INSPECTION_MEDIA_LIMITS } from './inspection.schema.js';
import { REPORT_MEDIA_LIMIT } from './report.schema.js';

const bytes = (...values: number[]) => new Uint8Array(values);
const text = (value: string) => bytes(...[...value].map((char) => char.charCodeAt(0)));

describe('matchesFileSignature', () => {
  it('confere o começo de cada formato', () => {
    expect(matchesFileSignature('application/pdf', text('%PDF-1.7'))).toBe(true);
    expect(matchesFileSignature('application/pdf', text('<html>'))).toBe(false);
    expect(matchesFileSignature('image/jpeg', bytes(0xff, 0xd8, 0xff, 0xe0))).toBe(true);
    expect(matchesFileSignature('image/jpeg', bytes(0x89, 0x50, 0x4e, 0x47))).toBe(false);
    expect(matchesFileSignature('audio/mp4', bytes(0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70))).toBe(true);
    expect(matchesFileSignature('image/webp', text('RIFF\0\0\0\0WEBPVP8 '))).toBe(true);
    expect(matchesFileSignature('image/webp', text('RIFF\0\0\0\0WAVEfmt '))).toBe(false);
  });

  it('texto não tem assinatura: só tamanho e tipo valem', () => {
    expect(matchesFileSignature('text/csv', text('a;b'))).toBe(true);
  });

  it('xls não tem assinatura: o Windows manda CSV com esse tipo', () => {
    expect(matchesFileSignature('application/vnd.ms-excel', text('a;b'))).toBe(true);
  });

  it('todo tipo aceito no envio direto, fora texto e xls, tem assinatura', () => {
    const accepted = [
      ...CASE_ATTACHMENT_LIMIT.mimes,
      ...REPORT_MEDIA_LIMIT.mimes,
      ...Object.values(INSPECTION_MEDIA_LIMITS).flatMap((limit) => limit.mimes),
    ];
    expect(
      accepted.filter(
        (mime) => !mime.startsWith('text/') && mime !== 'application/vnd.ms-excel' && !FILE_SIGNATURES[mime],
      ),
    ).toEqual([]);
  });
});
