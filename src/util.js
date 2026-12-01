import crypto from 'node:crypto';
export const id = () => crypto.randomUUID();
export const now = () => new Date().toISOString();
export function fail(status, message) {
  throw Object.assign(new Error(message), {
    status
  });
}
export function str(value, label, max = 200, min = 1) {
  if (typeof value !== 'string' || value.trim().length < min || value.trim().length > max) fail(422, 'Confira o campo ' + label + '.');
  return value.trim();
}
export function num(value, label, min, max) {
  if (value == null || value === '' || !Number.isInteger(Number(value)) || Number(value) < min || Number(value) > max) fail(422, 'Confira o campo ' + label + '.');
  return Number(value);
}
export function instant(value) {
  if (!value || !Number.isFinite(Date.parse(value))) fail(422, 'Informe uma data válida.');
  return new Date(value).toISOString();
}
export function allowed(value, list) {
  if (!list.includes(value)) fail(422, 'Opção inválida.');
  return value;
}
export const hash = value => crypto.createHash('sha256').update(value).digest('hex');
export const secret = () => crypto.randomBytes(32).toString('base64url');
export function password(value) {
  str(value, 'senha', 256, 10);
  const salt = secret();
  return 'scrypt$' + salt + '$' + crypto.scryptSync(value, salt, 64).toString('hex');
}
export function matches(value, stored) {
  if (typeof value !== 'string' || value.length > 256) return false;
  const [, salt, hex] = stored.split('$');
  return crypto.timingSafeEqual(crypto.scryptSync(value, salt, 64), Buffer.from(hex, 'hex'));
}
export function email(value) {
  const v = str(value, 'e-mail', 200).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) fail(422, 'Informe um e-mail válido.');
  return v;
}
export function https(value) {
  try {
    const u = new URL(value);
    if (u.protocol === 'https:' && !u.username && !u.password) return u.href;
  } catch {}
  fail(422, 'Informe um endereço HTTPS válido.');
}
export function base32(bytes) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = 0,
    value = 0,
    out = '';
  for (const byte of bytes) {
    value = value << 8 | byte;
    bits += 8;
    while (bits >= 5) {
      out += alphabet[value >>> bits - 5 & 31];
      bits -= 5;
    }
  }
  return out + (bits ? alphabet[value << 5 - bits & 31] : '');
}
export function otp(key, t = Date.now()) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(t / 30000)));
  const mac = crypto.createHmac('sha1', Buffer.from(key, 'hex')).update(counter).digest();
  return String((mac.readUInt32BE(mac.at(-1) & 15) & 0x7fffffff) % 1000000).padStart(6, '0');
}
export const validOtp = (key, value) => [-30000, 0, 30000].some(dt => otp(key, Date.now() + dt) === value);
export const demo = process.env.DEMO_MODE === 'true' || process.env.DEMO_MODE !== 'false' && process.env.NODE_ENV !== 'production';
