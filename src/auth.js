import { seal, unseal } from './mfa.js';
import crypto from 'node:crypto';
import { one, run } from './db.js';
import { str, id, now, secret, hash, password, matches, validOtp, base32, fail, email } from './util.js';
import { publicUser, audit } from './access.js';
const buckets = new Map();
export function rate(key, max, window = 60000) {
  const t = Date.now(),
    entry = buckets.get(key);
  if (!entry || entry.end < t) buckets.set(key, {
    n: 1,
    end: t + window
  });else if (++entry.n > max) fail(429, 'Muitas solicitações. Tente novamente mais tarde.');
}
setInterval(() => {
  for (const [k, v] of buckets) if (v.end < Date.now()) buckets.delete(k);
}, 60000).unref();
export const cookieOptions = '; Path=/; HttpOnly; SameSite=Strict' + (process.env.NODE_ENV === 'production' || process.env.COOKIE_SECURE === 'true' ? '; Secure' : '');
export const cookieToken = req => (req.headers.cookie || '').match(/(?:^|;\s*)aulae=([\w-]+)/)?.[1] || '';
export async function session(req) {
  return one('SELECT u.*,s.csrf FROM sessions s JOIN users u ON u.id=s.uid WHERE s.token=? AND s.expires>? AND NOT EXISTS(SELECT 1 FROM access_locks x WHERE x.uid=u.id)', hash(cookieToken(req)), Date.now());
}
const pending = new Map();
const dummy = password(secret());
export async function auth(route, b, ctx) {
  const {
    u,
    req,
    res
  } = ctx;
  if (route === 'login') {
    rate('login:' + req.socket.remoteAddress, 30, 15 * 60000);
    const user = await one('SELECT * FROM users WHERE email=? AND NOT EXISTS(SELECT 1 FROM access_locks x WHERE x.uid=users.id)', email(b.email));
    if (!matches(b.password, user?.password || dummy) || !user) fail(401, 'E-mail ou senha inválidos.');
    if (user.totp && !validOtp(unseal(user.totp), b.code)) {
      if (!b.code || hash(String(b.code)) !== user.backup) fail(401, 'Informe o código do autenticador ou de recuperação.');
      await run('UPDATE users SET backup=NULL WHERE id=?', user.id);
    }
    const token = secret(),
      csrf = secret();
    await run('INSERT INTO sessions VALUES(?,?,?,?)', hash(token), user.id, csrf, Date.now() + 8 * 3600000);
    res.setHeader('Set-Cookie', 'aulae=' + token + cookieOptions + '; Max-Age=28800');
    return {
      user: publicUser(user),
      csrf
    };
  }
  if (route === 'forgot') {
    rate('reset:' + req.socket.remoteAddress, 5, 15 * 60000);
    if (!process.env.SMTP_URL || !process.env.APP_URL) fail(503, 'O envio de recuperação por e-mail está desativado. Procure a administração.');
    const user = await one('SELECT * FROM users WHERE email=? AND NOT EXISTS(SELECT 1 FROM access_locks x WHERE x.uid=users.id)', email(b.email));
    if (user) {
      const token = secret();
      await run('DELETE FROM resets WHERE uid=?', user.id);
      await run('INSERT INTO resets VALUES(?,?,?)', hash(token), user.id, Date.now() + 15 * 60000);
      const {
        default: mailer
      } = await import('nodemailer');
      try {
        await mailer.createTransport(process.env.SMTP_URL).sendMail({
          from: process.env.MAIL_FROM,
          to: user.email,
          subject: 'Redefina sua senha do Aulae',
          text: 'Seu link individual é válido por 15 minutos.\n' + process.env.APP_URL.replace(/\/$/, '') + '/#reset/' + token
        });
      } catch {
        fail(503, 'Serviço de e-mail indisponível.');
      }
    }
    return {
      message: 'Se o e-mail estiver cadastrado, você receberá um link.'
    };
  }
  if (route === 'reset') {
    const digest = hash(str(b.token, 'token', 120)),
      record = await one('DELETE FROM resets WHERE token=? AND expires>? RETURNING uid', digest, Date.now());
    if (!record) fail(410, 'Link expirado ou já utilizado.');
    await run('UPDATE users SET password=? WHERE id=?', password(b.password), record.uid);
    await run('DELETE FROM sessions WHERE uid=?', record.uid);
    return {};
  }
  if (route === 'logout') {
    await run('DELETE FROM sessions WHERE token=?', hash(cookieToken(req)));
    res.setHeader('Set-Cookie', 'aulae=' + cookieOptions + '; Max-Age=0');
    return {};
  }
  if (route === 'mfa-start' || route === 'mfa-enable' || route === 'mfa-disable') {
    rate('mfa:' + u.id, 10);
    if (!matches(b.password, u.password)) fail(403, 'Confira sua senha atual.');
    if (route === 'mfa-start') {
      if (u.totp) fail(409, 'O autenticador já está ativo.');
      const key = crypto.randomBytes(20);
      pending.set(u.id, {
        key: key.toString('hex'),
        expires: Date.now() + 300000
      });
      return {
        key: base32(key)
      };
    }
    if (route === 'mfa-disable') {
      if (!u.totp || !validOtp(unseal(u.totp), b.code)) fail(422, 'Código inválido.');
      await run('UPDATE users SET totp=NULL,backup=NULL WHERE id=?', u.id);
    } else {
      const p = pending.get(u.id);
      if (!p || p.expires < Date.now() || !validOtp(p.key, b.code)) fail(422, 'Código inválido ou configuração expirada.');
      const backup = secret();
      await run('UPDATE users SET totp=?,backup=? WHERE id=?', seal(p.key), hash(backup), u.id);
      pending.delete(u.id);
      await audit(u, route, u.id);
      return {
        backup
      };
    }
    await audit(u, route, u.id);
    return {};
  }
  fail(404, 'Operação desconhecida.');
}
