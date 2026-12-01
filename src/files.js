import { storeObject, readObject } from './objects.js';
import fs from 'node:fs';
import path from 'node:path';
import { all, one, run, root } from './db.js';
import { id, now, str, allowed, https, fail } from './util.js';
import { room, subject } from './access.js';
const formats = ['application/pdf', 'text/plain', 'image/png', 'image/jpeg', 'image/webp', 'audio/webm', 'audio/ogg', 'audio/mpeg', 'video/mp4', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.openxmlformats-officedocument.presentationml.presentation', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'];
export async function upload(b, u) {
  const kind = allowed(b.kind, ['chat', 'material', 'submission']),
    key = id();
  if (kind === 'chat') await room(u, b.room);else await subject(u, b.subject, kind === 'material');
  const name = str(b.name, 'nome do arquivo', 200),
    folder = str(b.folder || 'Geral', 'pasta', 120);
  let mime,
    body = '',
    href = '';
  if (kind === 'material' && b.href) {
    href = https(b.href);
    mime = 'text/uri-list';
  } else {
    mime = allowed(b.mime, formats);
    body = str(b.base64, 'arquivo', 11200000);
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(body) || Buffer.from(body, 'base64').length > 8 * 1024 * 1024) fail(422, 'Arquivo inválido ou maior que 8 MB.');
    if (process.env.S3_BUCKET) {
      href = await storeObject(u.tenant + '/' + key, Buffer.from(body, 'base64'), mime);
      body = '';
    }
  }
  await run('INSERT INTO files VALUES(?,?,?,?,?,?,?,?,?,?,?)', key, u.id, kind === 'chat' ? null : b.subject, kind === 'chat' ? b.room : null, kind, name, mime, folder, body, href, now());
  return {
    id: key
  };
}
export async function download(key, u, inline) {
  const f = await one('SELECT * FROM files WHERE id=?', key);
  if (!f) fail(404, 'Arquivo indisponível.');
  if (f.room) {
    await room(u, f.room);
    if (f.owner !== u.id && !(await one('SELECT id FROM messages WHERE file=? AND hidden=0', key))) fail(403, 'Anexo indisponível.');
  } else {
    await subject(u, f.subject);
    if (f.kind === 'submission' && u.role === 'aluno' && f.owner !== u.id && !(await one('SELECT c.uid FROM collaborators c JOIN attempts a ON c.attempt=a.id WHERE a.file=? AND c.uid=?', key, u.id))) fail(403, 'Entrega privada.');
  }
  if (f.href.startsWith('https://')) return {
    redirect: f.href
  };
  const bytes = f.href.startsWith('s3:') ? await readObject(f.href) : f.href.startsWith('asset:') ? fs.readFileSync(path.join(root, 'public/media', path.basename(f.href.slice(6)))) : Buffer.from(f.body, 'base64');
  return {
    bytes,
    mime: f.mime,
    name: f.name,
    inline: inline && ['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'audio/webm', 'audio/ogg', 'audio/mpeg', 'video/mp4', 'text/plain'].includes(f.mime)
  };
}
