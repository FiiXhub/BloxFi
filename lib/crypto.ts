import crypto from 'crypto';

// Stable in-memory fallback secrets when env vars are not yet configured in preview
const globalForCrypto = globalThis as unknown as {
  __bloxfiiSessionSecret?: Buffer;
  __bloxfiiEncKey?: Buffer;
};

function getSessionSecret(): Buffer {
  const envKey = process.env.ADMIN_SESSION_SECRET?.trim() || process.env.DATA_ENCRYPTION_KEY?.trim();
  if (envKey) {
    // scrypt membuat key derivation lebih aman dari brute-force
    return crypto.scryptSync(envKey, 'bloxfi-session-v1', 32);
  }
  // Fallback in-memory — semua token invalid jika server restart
  if (!globalForCrypto.__bloxfiiSessionSecret) {
    globalForCrypto.__bloxfiiSessionSecret = crypto.randomBytes(32);
  }
  return globalForCrypto.__bloxfiiSessionSecret;
}

function getEncryptionKey(): Buffer {
  const envKey = process.env.DATA_ENCRYPTION_KEY?.trim() || process.env.ADMIN_PASSCODE?.trim();
  if (envKey) {
    // scrypt dengan salt berbeda dari session secret agar key independen
    return crypto.scryptSync(envKey, 'bloxfi-enc-key-v1', 32);
  }
  // Fallback in-memory — semua encrypted data tidak bisa dibaca jika server restart
  if (!globalForCrypto.__bloxfiiEncKey) {
    globalForCrypto.__bloxfiiEncKey = crypto.randomBytes(32);
  }
  return globalForCrypto.__bloxfiiEncKey;
}

export function encryptSecret(plaintext: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('base64')}.${authTag.toString('base64')}.${encrypted.toString('base64')}`;
}

export function decryptSecret(payload: string | null | undefined): string | null {
  if (!payload) return null;
  try {
    const parts = payload.split('.');
    if (parts.length !== 3) return null;
    const [ivB64, tagB64, dataB64] = parts;
    const iv = Buffer.from(ivB64, 'base64');
    const authTag = Buffer.from(tagB64, 'base64');
    const encrypted = Buffer.from(dataB64, 'base64');
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      getEncryptionKey(),
      iv
    );
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch {
    return null;
  }
}

export function hashPassword(password: string): { hash: string; salt: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

export function verifyPassword(
  password: string,
  storedHash: string,
  storedSalt: string
): boolean {
  try {
    const derived = crypto.scryptSync(password, storedSalt, 64);
    const expected = Buffer.from(storedHash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function timingSafeStringCompare(a: string, b: string): boolean {
  const bufA = crypto.createHash('sha256').update(a).digest();
  const bufB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(bufA, bufB);
}

interface SessionPayload {
  role: 'admin';
  iat: number;
  exp: number;
}

export function createAdminToken(ttlSeconds = 60 * 60 * 12): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    role: 'admin',
    iat: now,
    exp: now + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url'
  );
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAdminToken(token: string | null | undefined): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return false;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return false;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as SessionPayload;
    const now = Math.floor(Date.now() / 1000);
    return parsed.role === 'admin' && parsed.exp > now;
  } catch {
    return false;
  }
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.get('authorization');
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim();
}
