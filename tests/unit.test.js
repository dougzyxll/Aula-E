import test from 'node:test';
import assert from 'node:assert/strict';
import { password, matches, base32, otp, instant, num, https } from '../src/util.js';
test('scrypt usa salt por conta e valida a senha', () => {
  const a = password('SenhaTeste!123');
  assert.notEqual(a, password('SenhaTeste!123'));
  assert(matches('SenhaTeste!123', a));
  assert(!matches('diferente', a));
});
test('TOTP RFC 6238 aceita vetor de referência truncado para seis dígitos', () => {
  const key = Buffer.from('12345678901234567890');
  assert.equal(otp(key.toString('hex'), 59000), '287082');
  assert.equal(base32(Buffer.from('foo')), 'MZXW6');
});
test('validadores de tempo, intervalo e URL', () => {
  assert.throws(() => instant('x'));
  assert.throws(() => num(null, 'resposta', 0, 1));
  assert.throws(() => https('file:///a'));
  assert.equal(num('0', 'resposta', 0, 1), 0);
});
