import { subscribe, signal } from './src/signals.js';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { migrate, root, transaction, one, run, all } from './src/db.js';
import { seed } from './src/seed.js';
import { auth, session, rate, cookieToken } from './src/auth.js';
import { state } from './src/state.js';
import { academic } from './src/academic.js';
import { chat, connections, wake, heartbeat } from './src/chat.js';
import { upload, download } from './src/files.js';
import { live } from './src/live.js';
import { admin } from './src/admin.js';
import { tutor } from './src/tutor.js';
import { subject, publicUser } from './src/access.js';
import { fail, id, demo, hash } from './src/util.js';
await migrate();
await seed();
await subscribe(wake);
const mime = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.html': 'text/html',
  '.mp4': 'video/mp4',
  '.jpg': 'image/jpeg',
  '.vtt': 'text/vtt',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2'
};
const host = process.env.JITSI_HOST || '';
if (host && !/^[a-z\d.-]+(:\d+)?$/i.test(host)) throw Error('JITSI_HOST inválido.');
const videoOrigin = host ? ' https://' + host : '';
const esc = v => String(v).replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
})[c]);
const send = (res, data) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
};
async function body(req) {
  let len = 0,
    parts = [];
  for await (const c of req) {
    len += c.length;
    if (len > 11500000) fail(413, 'Envie até 8 MB.');
    parts.push(c);
  }
  try {
    const v = JSON.parse(Buffer.concat(parts).toString() || '{}');
    if (v && typeof v === 'object' && !Array.isArray(v)) return v;
  } catch {}
  fail(422, 'JSON inválido.');
}
function streamFile(req, res, file) {
  const size = fs.statSync(file).size;
  res.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream');
  res.setHeader('Accept-Ranges', 'bytes');
  const range = req.headers.range;
  let start = 0,
    end = size - 1;
  if (range) {
    const m = /^bytes=(\d+)-(\d*)$/.exec(range);
    if (!m || Number(m[1]) >= size) {
      res.writeHead(416, {
        'Content-Range': 'bytes */' + size
      });
      return res.end();
    }
    start = Number(m[1]);
    end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
    if (end < start) fail(416, 'Intervalo inválido.');
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${size}`,
      'Content-Length': end - start + 1
    });
  } else res.setHeader('Content-Length', size);
  const stream = fs.createReadStream(file, {
    start,
    end
  });
  res.on('close', () => stream.destroy());
  stream.on('error', () => res.destroy());
  stream.pipe(res);
}
const authOps = ['login', 'reset', 'forgot', 'logout', 'mfa-start', 'mfa-enable', 'mfa-disable'];
const chatOps = ['room', 'thread', 'read', 'message', 'typing', 'react', 'pin', 'report'];
const liveOps = ['lobby', 'knock', 'admit', 'join-live', 'arrived', 'stroke', 'record-request', 'record-consent', 'record-start', 'record-stop'];
const adminOps = ['edit-user', 'lock-user', 'edit-subject', 'user', 'institution', 'rename-institution', 'program', 'class', 'subject', 'permission', 'enroll', 'unenroll', 'moderate', 'settings', 'read-notices'];
export const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost'),
      p = decodeURIComponent(url.pathname);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'" + videoOrigin + "; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' https: blob:; frame-src 'self'" + videoOrigin + "; connect-src 'self' https:; object-src 'none'; frame-ancestors 'self'; base-uri 'none'; form-action 'self'");
    if (req.method === 'GET' && process.env.AULAE_BROWSER_TESTS === 'true' && process.env.NODE_ENV === 'test' && demo) {
      if (p === '/__qa') return streamFile(req, res, path.join(root, 'tests/browser.html'));
      if (p === '/__qa/runner.js') return streamFile(req, res, path.join(root, 'tests/browser.js'));
    }
    if (p === '/health') return send(res, {
      ok: true
    });
    if (!p.startsWith('/api/')) {
      if (req.method !== 'GET') fail(405, 'Método inválido.');
      if (!/^\/(?:index\.html|styles\.css|app\.js|ui\/[a-z-]+\.js|icons\.svg)?$/.test(p)) fail(404, 'Página não encontrada.');
      return streamFile(req, res, path.join(root, 'public', p === '/' ? 'index.html' : p.slice(1)));
    }
    const u = await transaction(() => session(req)),
      op = p.slice(5);
    if (op === 'bootstrap' && req.method === 'GET') return send(res, {
      user: u ? publicUser(u) : null,
      csrf: u?.csrf,
      demo
    });
    if (!u && !['login', 'forgot', 'reset'].includes(op)) fail(401, 'Entre para continuar.');
    if (req.method === 'GET') {
      if (op === 'notices') return send(res, await transaction(() => all('SELECT id,title,target,seen FROM notices WHERE uid=? ORDER BY created DESC LIMIT 30', u.id)));
      if (op === 'state') return send(res, await transaction(() => state(u)));
      if (op === 'events') {
        const k = id(),
          token = hash(cookieToken(req));
        res.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'X-Accel-Buffering': 'no'
        });
        res.write('retry: 3000\n\n');
        connections.set(k, {
          res,
          tenant: u.tenant,
          uid: u.id
        });
        await transaction(() => heartbeat(u.id));
        const timer = setInterval(async () => {
          try {
            const alive = await transaction(() => one('SELECT uid FROM sessions WHERE token=? AND expires>?', token, Date.now()));
            if (!alive) return res.end();
            await transaction(() => heartbeat(u.id));
            res.write(': heartbeat\n\n');
          } catch {
            res.end();
          }
        }, 15000);
        req.on('close', () => {
          clearInterval(timer);
          connections.delete(k);
        });
        return;
      }
      if (op.startsWith('media/')) {
        if (!/^media\/[a-z]+\.(mp4|vtt|jpg)$/.test(op)) fail(404, 'Mídia indisponível.');
        const authorized = await transaction(async () => {
          const rows = await all('SELECT m.subject FROM lessons l JOIN modules m ON m.id=l.module WHERE l.video=? OR l.captions=? OR l.poster=?', p, p, p);
          for (const r of rows) {
            try {
              await subject(u, r.subject);
              return true;
            } catch (e) {
              if (e.status !== 403) throw e;
            }
          }
          return false;
        });
        if (!authorized) fail(403, 'Mídia indisponível.');
        return streamFile(req, res, path.join(root, 'public', op));
      }
      if (op.startsWith('files/')) {
        const f = await transaction(() => download(op.slice(6), u, url.searchParams.get('view') === '1'));
        if (f.redirect) {
          res.writeHead(302, {
            Location: f.redirect
          });
          return res.end();
        }
        res.setHeader('Content-Type', f.mime);
        res.setHeader('Content-Disposition', (f.inline ? 'inline' : 'attachment') + "; filename*=UTF-8''" + encodeURIComponent(f.name));
        res.setHeader('Content-Security-Policy', "sandbox; default-src 'none'; frame-ancestors 'self'");
        return res.end(f.bytes);
      }
      if (op.startsWith('certificate/')) {
        const c = await transaction(() => one('SELECT c.*,s.title,u.name,i.name AS campus FROM certificates c JOIN subjects s ON s.id=c.subject JOIN users u ON u.id=c.uid JOIN institutions i ON i.id=u.tenant WHERE c.id=? AND c.uid=?', op.slice(12), u.id));
        if (!c) fail(404, 'Certificado indisponível.');
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="certificado-aulae.html"');
        return res.end(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Certificado de conclusão</title><style>body{margin:8%;border:3px double #225949;padding:7%;font:22px Georgia;color:#183c34}h1{font-size:55px}small{font:14px monospace}</style><p>${esc(c.campus)} · Aulae</p><h1>Certificado de conclusão</h1><p>Certificamos que <b>${esc(c.name)}</b> concluiu as aulas de <b>${esc(c.title)}</b>.</p><p>${esc(c.issued.slice(0, 10).split('-').reverse().join('/'))}</p><small>Registro ${esc(c.id)}</small></html>`);
      }
      fail(404, 'Recurso inexistente.');
    }
    if (req.method !== 'POST') fail(405, 'Método inválido.');
    if (!req.headers['content-type']?.startsWith('application/json')) fail(415, 'Use application/json.');
    if (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) fail(403, 'Origem inválida.');
    if (!['login', 'forgot', 'reset'].includes(op) && req.headers['x-csrf-token'] !== u.csrf) fail(403, 'Atualize a página para renovar a sessão.');
    if (u) rate('api:' + u.id, 500);
    const b = await body(req);
    const result = op === 'tutor' ? await tutor(b, u) : await transaction(async () => {
      if (authOps.includes(op)) return auth(op, b, {
        u,
        req,
        res
      });
      if (chatOps.includes(op)) return chat(op, b, u);
      if (liveOps.includes(op)) return live(op, b, u);
      if (adminOps.includes(op)) return admin(op, b, u);
      if (op === 'file') return upload(b, u);
      return academic(op, b, u);
    });
    if (u && !['login', 'thread', 'read', 'lobby', 'tutor', 'mfa-start', 'join-live', 'progress', 'attempt-detail'].includes(op)) await signal(u.tenant, chatOps.includes(op) ? 'chat' : liveOps.includes(op) ? 'live' : 'state', wake).catch(() => {});
    send(res, result);
  } catch (e) {
    if (res.headersSent) return res.end();
    const conflict = ['23505', 'SQLITE_CONSTRAINT_UNIQUE', 'SQLITE_CONSTRAINT_PRIMARYKEY'].includes(e.code) || /UNIQUE constraint failed/.test(e.message);
    res.statusCode = e.status || (conflict ? 409 : 500);
    if (res.statusCode === 500) console.error('Request error', e.name, e.code || '', e.message);
    send(res, {
      error: e.status ? e.message : conflict ? 'Registro já existente.' : 'Não foi possível concluir a operação.'
    });
  }
});
const cliOption = name => process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : undefined;
const bind = cliOption('--host') || process.env.HOST || '127.0.0.1';
server.listen(Number(cliOption('--port') || process.env.PORT || 3000), bind, () => console.log('Aulae · http://' + bind + ':' + server.address().port));
