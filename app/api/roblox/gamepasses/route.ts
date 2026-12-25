import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { lookupRobloxUser } from '@/lib/roblox-fulfillment';

export const dynamic = 'force-dynamic';

export interface UserGamepassItem {
  id: number;
  name: string;
  price: number | null;
  isForSale: boolean;
  universeId: number;
  gameName: string;
  url: string;
}

function extractGamepassId(raw: string): string | null {
  const trimmed = raw.trim();
  if (/^\d{5,15}$/.test(trimmed)) return trimmed;
  const match = trimmed.match(/roblox\.com\/game-pass\/(\d{5,15})/i);
  return match ? match[1] : null;
}

export async function GET(req: NextRequest) {
  const rate = checkRateLimit('roblox-gamepasses', getClientIp(req), 40, 5 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Terlalu banyak permintaan. Coba lagi dalam ${rate.retryAfterSeconds} detik.` },
      { status: 429 }
    );
  }

  const sp = req.nextUrl.searchParams;
  const rawInput = (sp.get('gamepassInput') || '').trim();

  // Mode 1: Lookup single Gamepass by ID or URL
  if (rawInput) {
    const passId = extractGamepassId(rawInput);
    if (!passId) {
      return NextResponse.json({ gamepass: null, error: 'Format ID/Link Gamepass tidak valid.' }, { status: 400 });
    }
    try {
      const res = await fetch(
        `https://apis.roblox.com/game-passes/v1/game-passes/${passId}/product-info`,
        { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(8000) }
      );
      if (!res.ok) {
        return NextResponse.json({ gamepass: null, error: 'Gamepass tidak ditemukan.' }, { status: 404 });
      }
      const info = (await res.json()) as {
        Name?: string;
        PriceInRobux?: number | null;
        IsForSale?: boolean;
        Creator?: { Id?: number; Name?: string };
      };
      return NextResponse.json({
        gamepass: {
          id: Number(passId),
          name: info.Name || `Gamepass #${passId}`,
          price: typeof info.PriceInRobux === 'number' ? info.PriceInRobux : null,
          isForSale: Boolean(info.IsForSale),
          creatorId: info.Creator?.Id ?? null,
          creatorName: info.Creator?.Name ?? null,
          url: `https://www.roblox.com/game-pass/${passId}`,
        },
      });
    } catch {
      return NextResponse.json({ gamepass: null, error: 'Gagal menghubungi server Roblox.' }, { status: 502 });
    }
  }

  // Mode 2: List all Gamepasses created by a userId / username
  let userId = (sp.get('userId') || '').trim();
  const username = (sp.get('username') || '').trim();

  if (!/^\d+$/.test(userId)) {
    if (!username) {
      return NextResponse.json({ gamepasses: [], error: 'userId atau username wajib diisi.' }, { status: 400 });
    }
    const lookup = await lookupRobloxUser(username);
    if (!lookup.found || !lookup.userId) {
      return NextResponse.json({ gamepasses: [], error: lookup.error || 'User tidak ditemukan.' }, { status: 404 });
    }
    userId = String(lookup.userId);
  }

  try {
    const gamesRes = await fetch(
      `https://games.roblox.com/v2/users/${userId}/games?accessFilter=2&limit=50&sortOrder=Asc`,
      { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(8000) }
    );

    if (!gamesRes.ok) {
      return NextResponse.json({ gamepasses: [], error: 'Gagal memuat daftar map Roblox.' }, { status: 502 });
    }

    const gamesJson = (await gamesRes.json()) as {
      data?: Array<{ id: number; name?: string }>;
    };
    const universes = (gamesJson.data || []).slice(0, 12);

    const perUniverse = await Promise.all(
      universes.map(async (u): Promise<UserGamepassItem[]> => {
        try {
          const gpRes = await fetch(
            `https://apis.roblox.com/game-passes/v1/universes/${u.id}/game-passes?passView=Full&pageSize=50`,
            { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(8000) }
          );
          if (!gpRes.ok) return [];
          const gpJson = (await gpRes.json()) as {
            gamePasses?: Array<{
              id: number;
              name?: string;
              displayName?: string;
              price?: number | null;
              isForSale?: boolean;
            }>;
          };
          return (gpJson.gamePasses || []).map((gp) => ({
            id: gp.id,
            name: gp.displayName || gp.name || `Gamepass #${gp.id}`,
            price: typeof gp.price === 'number' ? gp.price : null,
            isForSale: Boolean(gp.isForSale),
            universeId: u.id,
            gameName: u.name || 'Map Roblox',
            url: `https://www.roblox.com/game-pass/${gp.id}`,
          }));
        } catch {
          return [];
        }
      })
    );

    const gamepasses = perUniverse.flat();
    return NextResponse.json({ gamepasses });
  } catch {
    return NextResponse.json({ gamepasses: [], error: 'Server Roblox sedang sibuk.' }, { status: 502 });
  }
}
