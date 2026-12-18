import { NextRequest } from 'next/server';

interface BucketEntry {
  timestamps: number[];
}

const MAX_TRACKED_KEYS = 2000;
const buckets = new Map<string, BucketEntry>();

function pruneBuckets(now: number, maxAgeMs: number) {
  if (buckets.size <= MAX_TRACKED_KEYS) return;
  for (const [key, entry] of buckets.entries()) {
    const fresh = entry.timestamps.filter((t) => now - t < maxAgeMs);
    if (fresh.length === 0) {
      buckets.delete(key);
    } else {
      entry.timestamps = fresh;
    }
    if (buckets.size <= MAX_TRACKED_KEYS * 0.75) break;
  }
}

export function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp.slice(0, 64);
  const cfIp = req.headers.get('cf-connecting-ip')?.trim();
  if (cfIp) return cfIp.slice(0, 64);
  return 'unknown';
}

export function checkRateLimit(
  namespace: string,
  identifier: string,
  limit: number,
  windowMs: number
): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const now = Date.now();
  pruneBuckets(now, windowMs);

  const key = `${namespace}:${identifier}`;
  const entry = buckets.get(key) ?? { timestamps: [] };
  const recent = entry.timestamps.filter((t) => now - t < windowMs);

  if (recent.length >= limit) {
    entry.timestamps = recent;
    buckets.set(key, entry);
    const oldest = recent[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  recent.push(now);
  entry.timestamps = recent;
  buckets.set(key, entry);

  return {
    allowed: true,
    remaining: Math.max(0, limit - recent.length),
    retryAfterSeconds: 0,
  };
}
