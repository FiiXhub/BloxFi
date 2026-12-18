/**
 * BloxFi — AES-256-GCM cookie encryption helper
 * Dipakai untuk enkripsi/dekripsi .ROBLOSECURITY sebelum disimpan ke PostgreSQL.
 */
import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;   // 96-bit IV untuk GCM
const TAG_LENGTH = 16;  // 128-bit auth tag

function getKey(): Buffer {
  const raw = process.env.ROBUX_ENCRYPTION_KEY;
  if (!raw || raw.length < 32) {
    throw new Error(
      '[BloxFi] ROBUX_ENCRYPTION_KEY harus diset minimal 32 karakter di environment variables.'
    );
  }
  // Hash key menjadi tepat 32 bytes
  return crypto.createHash('sha256').update(raw).digest();
}

/**
 * Enkripsi teks plaintext.
 * Output format: hex(iv) + ':' + hex(authTag) + ':' + hex(ciphertext)
 */
export function encryptCookie(plaintext: string): string {
  const key = getKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv, { authTagLength: TAG_LENGTH });

  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();

  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

/**
 * Dekripsi teks yang dienkripsi dengan encryptCookie.
 */
export function decryptCookie(encryptedData: string): string {
  const [ivHex, tagHex, dataHex] = encryptedData.split(':');
  if (!ivHex || !tagHex || !dataHex) {
    throw new Error('[BloxFi] Format data terenkripsi tidak valid.');
  }

  const key = getKey();
  const iv = Buffer.from(ivHex, 'hex');
  const tag = Buffer.from(tagHex, 'hex');
  const data = Buffer.from(dataHex, 'hex');

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv, { authTagLength: TAG_LENGTH });
  decipher.setAuthTag(tag);

  return decipher.update(data).toString('utf8') + decipher.final('utf8');
}
