import { NextRequest, NextResponse } from 'next/server';
import { lookupRobloxUser } from '@/lib/roblox-fulfillment';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,20}$/;

export async function GET(req: NextRequest) {
  // Rate limit: 20 req/menit per IP — mencegah enumerasi akun Roblox
  const rate = checkRateLimit('roblox-lookup', getClientIp(req), 20, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { found: false, error: `Terlalu banyak permintaan. Coba lagi dalam ${rate.retryAfterSeconds} detik.` },
      { status: 429 }
    );
  }

  const username = (req.nextUrl.searchParams.get('username') || '').trim();
  if (!username) {
    return NextResponse.json(
      { found: false, error: 'Masukkan username Roblox terlebih dahulu.' },
      { status: 400 }
    );
  }

  if (!USERNAME_REGEX.test(username)) {
    return NextResponse.json(
      { found: false, error: 'Username tidak valid (3-20 karakter, huruf/angka/underscore).' },
      { status: 400 }
    );
  }

  const result = await lookupRobloxUser(username);
  return NextResponse.json(result);
}
