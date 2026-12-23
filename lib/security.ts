export type DetectedImageExt = 'png' | 'jpg' | 'webp';

const LOCAL_UPLOAD_RE =
  /^\/api\/uploads\/items\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp)$/i;
const LOCAL_ASSET_RE = /^\/assets\/[a-zA-Z0-9/_-]+\.(png|jpg|jpeg|webp)$/i;
const ROBLOX_GAMEPASS_ID_RE = /^\d{5,15}$/;
const ROBLOX_GAMEPASS_URL_RE =
  /^https:\/\/(www\.)?roblox\.com\/game-pass\/(\d{5,15})(\/[a-zA-Z0-9._~%-]*)?(\?.*)?$/i;
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,32}$/;

const PRIVATE_HOST_RE =
  /^(localhost|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|169\.254\.\d+\.\d+|0\.0\.0\.0|\[::1\]|::1)$/i;

export function sanitizePlainText(raw: unknown, maxLength: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLength);
}

export function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    if (parsed.username || parsed.password) return false;
    if (PRIVATE_HOST_RE.test(parsed.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

export function isSafeItemImageUrl(raw: string | null | undefined): boolean {
  if (!raw) return true;
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (trimmed.length > 500) return false;

  if (LOCAL_UPLOAD_RE.test(trimmed)) return true;
  if (LOCAL_ASSET_RE.test(trimmed) && !trimmed.includes('..')) return true;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    if (PRIVATE_HOST_RE.test(parsed.hostname)) return false;
    const host = parsed.hostname.toLowerCase();
    // Only allow verified Roblox CDN image hosts for remote images so Next/Image
    // optimization stays locked down and cannot be abused as an open image proxy.
    return host === 'rbxcdn.com' || host.endsWith('.rbxcdn.com');
  } catch {
    return false;
  }
}

export function isValidGamepassInput(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (ROBLOX_GAMEPASS_ID_RE.test(trimmed)) return true;
  return ROBLOX_GAMEPASS_URL_RE.test(trimmed);
}

export function isValidEmail(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  return trimmed.length <= 254 && EMAIL_RE.test(trimmed);
}

export function detectImageMagicBytes(buf: Buffer): DetectedImageExt | null {
  if (buf.length < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'png';
  }

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'jpg';
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return 'webp';
  }

  return null;
}

export function extToMime(ext: DetectedImageExt): string {
  switch (ext) {
    case 'png':
      return 'image/png';
    case 'jpg':
      return 'image/jpeg';
    case 'webp':
      return 'image/webp';
  }
}

// ─── Bot & suspicious request detection ──────────────────────────────────────

const SUSPICIOUS_UA_PATTERNS = [
  /curl\//i,
  /python-requests/i,
  /go-http-client/i,
  /java\//i,
  /wget\//i,
  /scrapy/i,
  /libwww/i,
  /zgrab/i,
  /masscan/i,
  /nmap/i,
];

/**
 * Returns true if the User-Agent looks like an automated scanner or bot
 * that should not be making storefront orders.
 */
export function isSuspiciousUserAgent(ua: string | null): boolean {
  if (!ua) return false; // missing UA is handled by rate limiting
  return SUSPICIOUS_UA_PATTERNS.some((p) => p.test(ua));
}

/**
 * Validates that a JSON body size is within acceptable limits.
 * Returns false if content-length exceeds maxBytes.
 */
export function isBodySizeAcceptable(
  req: { headers: { get(key: string): string | null } },
  maxBytes = 32_768 // 32 KB
): boolean {
  const cl = req.headers.get('content-length');
  if (!cl) return true; // no content-length header — let parsing handle it
  const size = parseInt(cl, 10);
  if (isNaN(size)) return true;
  return size <= maxBytes;
}
