import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken, verifyAdminToken } from '@/lib/crypto';
import {
  getEffectiveRobloxCookie,
  verifyRobloxAdminSession,
} from '@/lib/roblox-fulfillment';
import { readDatabase, writeDatabase } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const token = extractBearerToken(req);
  if (!verifyAdminToken(token)) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  }

  const db = await readDatabase();
  const cookie = getEffectiveRobloxCookie(db.settings);

  if (!cookie) {
    return NextResponse.json(
      {
        connected: false,
        error:
          'Cookie .ROBLOSECURITY belum disimpan di panel atau environment variable.',
      },
      { status: 400 }
    );
  }

  const check = await verifyRobloxAdminSession(cookie);
  const now = new Date().toISOString();

  db.settings.robloxAccount.lastCheckedAt = now;
  if (check.connected) {
    db.settings.robloxAccount.accountUsername = check.username || null;
    db.settings.robloxAccount.accountUserId = check.userId || null;
    db.settings.robloxAccount.accountBalance = check.balance ?? null;
    db.settings.robloxAccount.isPremium = Boolean(check.isPremium);
  }
  await writeDatabase(db);

  return NextResponse.json(check);
}
