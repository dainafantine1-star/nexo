import { randomBytes, createHash, scrypt as scryptCb, timingSafeEqual, createCipheriv, createDecipheriv } from 'node:crypto';
import { promisify } from 'node:util';
const scrypt = promisify(scryptCb);
export const token = () => randomBytes(32).toString('base64url');
export const hash = (value: string | Uint8Array) => createHash('sha256').update(value).digest('hex');
export async function passwordHash(password: string) {
  const salt = randomBytes(16).toString('hex');
  const result = await scrypt(password, salt, 64) as Buffer;
  return salt + ':' + result.toString('hex');
}
export async function verifyPassword(password: string, value: string) {
  const [salt, expected] = value.split(':');
  if (!salt || !expected) return false;
  const actual = await scrypt(password, salt, 64) as Buffer;
  const bytes = Buffer.from(expected, 'hex');
  return actual.length === bytes.length && timingSafeEqual(actual, bytes);
}
export function encrypt(value: unknown, key: Buffer) {
  const nonce = randomBytes(12), cipher = createCipheriv('aes-256-gcm', key, nonce);
  const payload = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()]);
  return [nonce, cipher.getAuthTag(), payload].map(x => x.toString('base64url')).join('.');
}
export function decrypt<T>(value: string, key: Buffer): T {
  const [nonce, tag, payload] = value.split('.').map(x => Buffer.from(x, 'base64url'));
  const cipher = createDecipheriv('aes-256-gcm', key, nonce); cipher.setAuthTag(tag);
  return JSON.parse(Buffer.concat([cipher.update(payload), cipher.final()]).toString('utf8')) as T;
}
export class HttpError extends Error { status: number; constructor(status: number, message: string) { super(message); this.status = status; } }
export function assert(condition: unknown, status: number, message: string): asserts condition { if (!condition) throw new HttpError(status, message); }
export function textValue(value: unknown, name: string, max = 500, required = true): string {
  assert(typeof value === 'string', 422, name + ' precisa ser um texto.');
  const clean = value.trim(); assert(clean.length <= max && (!required || clean.length > 0), 422, name + ' inválido.'); return clean;
}
export function cents(value: unknown, name = 'Valor') { assert(typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= 100_000_000_000, 422, name + ' inválido.'); return value; }
export function email(value: unknown) { const clean = textValue(value, 'E-mail', 254).toLowerCase(); assert(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean), 422, 'E-mail inválido.'); return clean; }
export function password(value: unknown) { assert(typeof value === 'string' && value.length >= 12 && value.length <= 128, 422, 'A senha deve ter de 12 a 128 caracteres.'); return value; }
