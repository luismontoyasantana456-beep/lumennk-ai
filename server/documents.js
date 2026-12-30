import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import mammoth from 'mammoth';
import { UserError } from './errors.js';

export const MAX_BYTES = 20 * 1024 * 1024;

/** El tipo se decide por el contenido del archivo, no por lo que diga el navegador. */
export function detectType(buf, name) {
  if (buf.subarray(0, 1024).includes('%PDF-')) return 'application/pdf';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP') return 'image/webp';
  if (buf.subarray(0, 2).toString() === 'PK' && /\.docx$/i.test(name)) return 'text/plain+docx';
  if (/\.(txt|md|csv)$/i.test(name) && !buf.includes(0)) return 'text/plain';
  return null;
}

export async function saveDocument(dir, buf, name) {
  if (!Buffer.isBuffer(buf) || !buf.length) throw new UserError('El archivo está vacío.');
  let mime = detectType(buf, name);
  if (!mime) throw new UserError('Formato no compatible. Sube PDF, Word (.docx), texto (.txt, .md) o fotos de apuntes (JPG, PNG, WebP).', 415);
  if (mime.startsWith('image/') && buf.length > 7 * 1024 * 1024) throw new UserError('La foto supera 7 MB. Redúcela e inténtalo otra vez.', 413);
  if (mime === 'text/plain+docx') {
    try { buf = Buffer.from((await mammoth.extractRawText({ buffer: buf })).value); } catch { throw new UserError('No pude leer ese archivo de Word. Guárdalo como PDF y súbelo.'); }
    mime = 'text/plain';
  }
  if (mime === 'text/plain') {
    let text;
    try { text = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { text = new TextDecoder('windows-1252').decode(buf); }
    if (!text.trim()) throw new UserError('El archivo no contiene texto.');
    if (text.length > 1_500_000) throw new UserError('El texto es demasiado largo. Divídelo en partes.', 413);
    buf = Buffer.from(text);
  }
  const file = crypto.randomUUID();
  await fs.writeFile(path.join(dir, file), buf, { mode: 0o600 });
  return { file, mime, size: buf.length };
}

export async function documentBlock(dir, doc) {
  const data = await fs.readFile(path.join(dir, path.basename(doc.file)));
  if (doc.mime.startsWith('image/')) return { type: 'image', source: { type: 'base64', media_type: doc.mime, data: data.toString('base64') } };
  const source = doc.mime === 'application/pdf'
    ? { type: 'base64', media_type: 'application/pdf', data: data.toString('base64') }
    : { type: 'text', media_type: 'text/plain', data: data.toString('utf8') };
  return { type: 'document', source, title: doc.name.slice(0, 200) };
}
export const removeFile = (dir, file) => fs.rm(path.join(dir, path.basename(file)), { force: true });
