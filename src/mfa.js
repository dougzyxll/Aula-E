import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { dataDir } from './db.js';
import { fail } from './util.js';
function encryptionKey() {
  const configured = process.env.MFA_ENCRYPTION_KEY;
  if (configured) {
    const key = Buffer.from(configured, 'base64');
    if (key.length !== 32) fail(503, 'Chave de criptografia de dois fatores inválida.');
    return key;
  }
  if (process.env.NODE_ENV === 'production') fail(503, 'Configure MFA_ENCRYPTION_KEY no servidor para usar dois fatores.');
  const file = path.join(dataDir, 'mfa.local.key');
  try {
    fs.writeFileSync(file, crypto.randomBytes(32), {
      flag: 'wx',
      mode: 0o600
    });
  } catch (e) {
    if (e.code !== 'EEXIST') throw e;
  }
  return fs.readFileSync(file);
}
export function seal(secret) {
  const iv = crypto.randomBytes(12),
    cipher = crypto.createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]);
  return ['gcm', iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), ciphertext.toString('base64url')].join('.');
}
export function unseal(encoded) {
  if (!encoded.startsWith('gcm.')) return encoded;
  const [, iv, tag, body] = encoded.split('.');
  const decipher = crypto.createDecipheriv('aes-256-gcm', encryptionKey(), Buffer.from(iv, 'base64url'));
  decipher.setAuthTag(Buffer.from(tag, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(body, 'base64url')), decipher.final()]).toString('utf8');
}
