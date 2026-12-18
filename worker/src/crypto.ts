import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const TAG_LENGTH = 16;

function getKey(): Buffer {
  const raw = process.env.ROBUX_ENCRYPTION_KEY;
  if (!raw || raw.length < 32) {
    throw new Error('[Worker] ROBUX_ENCRYPTION_KEY belum diset atau terlalu pendek.');
  }
  return crypto.createHash('sha256').update(raw).digest();
}

export function decryptCookie(encryptedData: string): string {
  const [ivHex, tagHex, dataHex] = encryptedData.split(':');
  if (!ivHex || !tagHex || !dataHex) {
    throw new Error('[Worker] Format data terenkripsi tidak valid.');
  }
  const key = getKey();
  const iv = Buffer.from(ivHex, 'hex');
  const tag = Buffer.from(tagHex, 'hex');
  const data = Buffer.from(dataHex, 'hex');
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv, { authTagLength: TAG_LENGTH });
  decipher.setAuthTag(tag);
  return decipher.update(data).toString('utf8') + decipher.final('utf8');
}
