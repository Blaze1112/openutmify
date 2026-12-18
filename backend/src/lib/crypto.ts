import crypto from 'crypto';
import { HttpError } from './http';

/** AES-256-GCM com ENCRYPTION_KEY (64 caracteres hex = 32 bytes). Formato: iv.tag.dados (base64url). */
const key = (): Buffer => {
  const hex = process.env.ENCRYPTION_KEY || '';
  if (!/^[0-9a-fA-F]{64}$/.test(hex)) throw new HttpError(503, 'ENCRYPTION_KEY não configurada no servidor');
  return Buffer.from(hex, 'hex');
};

export const encrypt = (plain: string): string => {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const data = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), data].map((b) => b.toString('base64url')).join('.');
};

export const decrypt = (payload: string): string => {
  const [iv, tag, data] = payload.split('.').map((p) => Buffer.from(p, 'base64url'));
  const d = crypto.createDecipheriv('aes-256-gcm', key(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(data), d.final()]).toString('utf8');
};
