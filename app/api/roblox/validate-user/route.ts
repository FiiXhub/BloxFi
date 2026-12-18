/**
 * POST /api/roblox/validate-user
 * Validasi username Roblox tujuan dan kembalikan userId + avatar.
 */
import { NextRequest, NextResponse } from 'next/server';
import { lookupRobloxUser } from '@/lib/robux/roblox-client';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  // Rate limit: max 20 request per menit per IP
  const ip = getClientIp(req);
  const rl = checkRateLimit('roblox-validate', ip, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Terlalu banyak permintaan. Coba lagi dalam 1 menit.' },
      { status: 429 }
    );
  }

  try {
    const body = (await req.json()) as { username?: string };
    const username = body.username?.trim();

    if (!username || username.length < 3 || username.length > 20) {
      return NextResponse.json(
        { error: 'Username Roblox tidak valid.' },
        { status: 400 }
      );
    }

    // Hanya huruf, angka, dan underscore
    if (!/^[a-zA-Z0-9_]+$/.test(username)) {
      return NextResponse.json(
        { error: 'Username Roblox hanya boleh berisi huruf, angka, dan underscore.' },
        { status: 400 }
      );
    }

    const user = await lookupRobloxUser(username);

    if (!user) {
      return NextResponse.json(
        { error: 'Akun Roblox tidak ditemukan.' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      userId: user.userId,
      username: user.username,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
    });
  } catch {
    return NextResponse.json(
      { error: 'Gagal memvalidasi username. Coba lagi.' },
      { status: 500 }
    );
  }
}
