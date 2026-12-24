import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  rebuildGamepassPackages,
  rebuildInstanPackages,
  rebuildUsernamePackages,
} from '@/lib/pricing';
import { readDatabase, writeDatabase } from '@/lib/store';
import type { RobloxStockAccount } from '@/lib/types';

export const dynamic = 'force-dynamic';

function isAuthorized(req: NextRequest): boolean {
  const secret = req.headers.get('x-internal-secret');
  const expected = process.env.INTERNAL_BOT_SECRET || 'bloxfi-bot-internal';
  return Boolean(secret && secret === expected);
}

async function fetchRobloxProfile(username: string): Promise<{
  exists: boolean;
  userId: number | null;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
}> {
  try {
    const userRes = await fetch('https://users.roblox.com/v1/usernames/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usernames: [username], excludeBannedUsers: false }),
      signal: AbortSignal.timeout(8000),
    });
    if (!userRes.ok) return { exists: false, userId: null, username, displayName: null, avatarUrl: null };
    const userData = (await userRes.json()) as {
      data?: Array<{ id: number; name: string; displayName?: string }>;
    };
    const found = userData.data?.[0];
    if (!found?.id) {
      return { exists: false, userId: null, username, displayName: null, avatarUrl: null };
    }

    let avatarUrl: string | null = null;
    try {
      const thumbRes = await fetch(
        `https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${found.id}&size=150x150&format=Png&isCircular=false`,
        { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(6000) }
      );
      if (thumbRes.ok) {
        const thumbData = (await thumbRes.json()) as { data?: Array<{ imageUrl?: string }> };
        avatarUrl = thumbData.data?.[0]?.imageUrl ?? null;
      }
    } catch { /* ignore avatar error */ }

    return {
      exists: true,
      userId: found.id,
      username: found.name || username,
      displayName: found.displayName || found.name || username,
      avatarUrl,
    };
  } catch {
    return { exists: false, userId: null, username, displayName: null, avatarUrl: null };
  }
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const db = await readDatabase();
  const s = db.settings;
  const stockAccounts = s.robuxStockAccounts ?? [];
  const totalStock = stockAccounts.filter((a) => a.enabled).reduce((sum, a) => sum + a.balance, 0);

  return NextResponse.json({
    usernameRates: s.usernameRates,
    gamepassRatePer100: s.gamepassRatePer100,
    instanRates: s.instanRates,
    packages: s.packages,
    gameItems: s.gameItems,
    robuxStockAccounts: stockAccounts,
    totalStock,
  });
}

export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as Record<string, any>;
    const action = String(body.action || '');

    if (action === 'validate_stock') {
      const clean = String(body.username || '').trim().replace(/^@/, '');
      if (!/^[a-zA-Z0-9_]{3,20}$/.test(clean)) {
        return NextResponse.json(
          { error: 'Username Roblox tidak valid (3-20 karakter huruf/angka/underscore).' },
          { status: 400 }
        );
      }
      const profile = await fetchRobloxProfile(clean);
      if (!profile.exists) {
        return NextResponse.json(
          { error: `Akun Roblox @${clean} tidak ditemukan.` },
          { status: 404 }
        );
      }
      return NextResponse.json({ profile });
    }

    const db = await readDatabase();
    const s = db.settings;

    if (action === 'upsert_stock') {
      const clean = String(body.username || '').trim().replace(/^@/, '');
      const balance = Math.max(0, Math.round(Number(body.balance) || 0));
      if (!Array.isArray(s.robuxStockAccounts)) s.robuxStockAccounts = [];

      const existing = s.robuxStockAccounts.find(
        (a) => a.username.toLowerCase() === clean.toLowerCase()
      );
      const now = new Date().toISOString();

      if (existing) {
        existing.balance = balance;
        existing.enabled = true;
        existing.lastUpdatedAt = now;
        if (body.userId) existing.userId = Number(body.userId);
        if (body.avatarUrl) existing.avatarUrl = String(body.avatarUrl);
      } else {
        const newAcc: RobloxStockAccount = {
          id: crypto.randomUUID(),
          username: clean,
          userId: body.userId ? Number(body.userId) : null,
          avatarUrl: body.avatarUrl ? String(body.avatarUrl) : null,
          balance,
          enabled: true,
          lastUpdatedAt: now,
        };
        s.robuxStockAccounts.push(newAcc);
      }

      await writeDatabase(db);
      const totalStock = s.robuxStockAccounts
        .filter((a) => a.enabled)
        .reduce((sum, a) => sum + a.balance, 0);

      return NextResponse.json({
        saved: true,
        updatedExisting: Boolean(existing),
        username: clean,
        balance,
        totalStock,
      });
    }

    if (action === 'set_price') {
      const service = String(body.service || '').toLowerCase();
      const tier = Number(body.tier);
      const price = Math.max(100, Math.round(Number(body.price) || 0));

      if (service === 'username') {
        if (tier === 25) s.usernameRates.rate25 = price;
        else if (tier === 50) s.usernameRates.rate50 = price;
        else if (tier === 100) s.usernameRates.rate100 = price;
        else if (tier === 500) s.usernameRates.rate500 = price;
        else {
          return NextResponse.json(
            { error: 'Tier Via Username harus 25, 50, 100, atau 500.' },
            { status: 400 }
          );
        }
        s.packages.robux_username = rebuildUsernamePackages(s.packages.robux_username, s.usernameRates);
      } else if (service === 'login') {
        if (tier === 80) s.instanRates.rate80 = price;
        else if (tier === 500) s.instanRates.rate500 = price;
        else {
          return NextResponse.json(
            { error: 'Tier Via Login harus 80 atau 500.' },
            { status: 400 }
          );
        }
        s.packages.robux_instan = rebuildInstanPackages(s.packages.robux_instan, s.instanRates);
      } else if (service === '5hari') {
        s.gamepassRatePer100 = price;
        s.packages.robux_5hari = rebuildGamepassPackages(s.packages.robux_5hari, s.gamepassRatePer100);
      } else {
        return NextResponse.json(
          { error: 'Layanan harus username, login, atau 5hari.' },
          { status: 400 }
        );
      }

      await writeDatabase(db);
      return NextResponse.json({
        saved: true,
        usernameRates: s.usernameRates,
        instanRates: s.instanRates,
        gamepassRatePer100: s.gamepassRatePer100,
      });
    }

    if (action === 'update_item') {
      const query = String(body.query || '').trim().toLowerCase();
      const idx = /^\d+$/.test(query)
        ? Number(query) - 1
        : s.gameItems.findIndex((it) => it.name.toLowerCase().includes(query));

      const target = s.gameItems[idx];
      if (!target) {
        return NextResponse.json({ error: `Item "${body.query}" tidak ditemukan.` }, { status: 404 });
      }
      if (typeof body.price === 'number' && body.price > 0) {
        target.price = Math.round(body.price);
      }
      if (typeof body.inStock === 'boolean') {
        target.inStock = body.inStock;
      }
      await writeDatabase(db);
      return NextResponse.json({ saved: true, item: target });
    }

    return NextResponse.json({ error: 'Aksi tidak dikenal.' }, { status: 400 });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Internal error' }, { status: 500 });
  }
}
