import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken, verifyAdminToken } from '@/lib/crypto';
import { isSafeItemImageUrl, sanitizePlainText } from '@/lib/security';
import { readDatabase, writeDatabase } from '@/lib/store';
import type { GameCategory, GameItem } from '@/lib/types';

export const dynamic = 'force-dynamic';

function checkAuth(req: NextRequest): boolean {
  const token = extractBearerToken(req);
  return verifyAdminToken(token);
}

function extractPlaceId(raw: string): string | null {
  const trimmed = (raw || '').trim();
  if (/^\d{4,15}$/.test(trimmed)) return trimmed;
  const match = trimmed.match(/roblox\.com\/(?:[a-z]{2}\/)?games\/(\d{4,15})/i);
  return match ? match[1] : null;
}

function toSlug(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export async function POST(req: NextRequest) {
  if (!checkAuth(req)) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      mode?: 'preview' | 'commit';
      gameUrl?: string;
      categoryName?: string;
      coverUrl?: string | null;
      subtitle?: string;
      badge?: string;
      items?: Array<{
        gamepassId?: number;
        name?: string;
        robuxValue?: number;
        price?: number;
        imageUrl?: string | null;
        description?: string;
      }>;
    };

    // ── MODE 1: PREVIEW (Ambil Nama Game, Cover HD, & Seluruh Gamepass dari Roblox) ──
    if (body.mode === 'preview') {
      const placeId = extractPlaceId(body.gameUrl || '');
      if (!placeId) {
        return NextResponse.json(
          {
            error:
              'Link tidak valid. Masukkan link game Roblox (contoh: https://www.roblox.com/id/games/6911148748/Car-Driving-Indonesia#!/store) atau Place ID angka.',
          },
          { status: 400 }
        );
      }

      // 1. Place ID -> Universe ID
      const uniRes = await fetch(
        `https://apis.roblox.com/universes/v1/places/${placeId}/universe`,
        { signal: AbortSignal.timeout(10000) }
      );
      if (!uniRes.ok) {
        return NextResponse.json(
          { error: 'Game Roblox tidak ditemukan untuk link/Place ID tersebut.' },
          { status: 404 }
        );
      }
      const uniData = (await uniRes.json()) as { universeId?: number };
      const universeId = uniData.universeId;
      if (!universeId) {
        return NextResponse.json(
          { error: 'Universe ID tidak ditemukan untuk game ini.' },
          { status: 404 }
        );
      }

      // 2. Fetch info game, banner HD 16:9, icon fallback, & daftar gamepass secara paralel
      const [gameRes, thumbRes, iconRes, gpRes] = await Promise.all([
        fetch(`https://games.roblox.com/v1/games?universeIds=${universeId}`, {
          signal: AbortSignal.timeout(10000),
        }),
        fetch(
          `https://thumbnails.roblox.com/v1/games/multiget/thumbnails?universeIds=${universeId}&countPerUniverse=1&defaults=true&size=768x432&format=Png&isCircular=false`,
          { signal: AbortSignal.timeout(10000) }
        ),
        fetch(
          `https://thumbnails.roblox.com/v1/games/icons?universeIds=${universeId}&size=512x512&format=Png&isCircular=false`,
          { signal: AbortSignal.timeout(10000) }
        ),
        fetch(
          `https://apis.roblox.com/game-passes/v1/universes/${universeId}/game-passes?passView=Full&pageSize=100`,
          { signal: AbortSignal.timeout(12000) }
        ),
      ]);

      const gameJson = gameRes.ok
        ? ((await gameRes.json()) as {
            data?: Array<{ name?: string; description?: string }>;
          })
        : { data: [] };
      const thumbJson = thumbRes.ok
        ? ((await thumbRes.json()) as {
            data?: Array<{ thumbnails?: Array<{ imageUrl?: string }> }>;
          })
        : { data: [] };
      const iconJson = iconRes.ok
        ? ((await iconRes.json()) as { data?: Array<{ imageUrl?: string }> })
        : { data: [] };
      const gpJson = gpRes.ok
        ? ((await gpRes.json()) as {
            gamePasses?: Array<{
              id: number;
              name: string;
              description?: string;
              price?: number | null;
              isForSale?: boolean;
            }>;
          })
        : { gamePasses: [] };

      const rawName = gameJson.data?.[0]?.name || `Roblox Game ${placeId}`;
      const coverUrl =
        thumbJson.data?.[0]?.thumbnails?.[0]?.imageUrl ||
        iconJson.data?.[0]?.imageUrl ||
        null;

      const rawPasses = (gpJson.gamePasses || []).filter(
        (gp) => gp.isForSale && typeof gp.price === 'number' && gp.price > 0
      );

      // 3. Ambil gambar icon semua Gamepass secara batch (maks 50 per request)
      const gpIconMap = new Map<number, string>();
      for (let i = 0; i < rawPasses.length; i += 50) {
        const chunk = rawPasses.slice(i, i + 50);
        const ids = chunk.map((p) => p.id).join(',');
        try {
          const gpThumbRes = await fetch(
            `https://thumbnails.roblox.com/v1/game-passes?gamePassIds=${ids}&size=150x150&format=Png`,
            { signal: AbortSignal.timeout(10000) }
          );
          if (gpThumbRes.ok) {
            const gpThumbJson = (await gpThumbRes.json()) as {
              data?: Array<{ targetId?: number; imageUrl?: string }>;
            };
            for (const row of gpThumbJson.data || []) {
              if (row.targetId && row.imageUrl) {
                gpIconMap.set(row.targetId, row.imageUrl);
              }
            }
          }
        } catch {
          // Abaikan error thumbnail satuan agar import tetap lancar
        }
      }

      const gamepasses = rawPasses
        .map((gp) => ({
          gamepassId: gp.id,
          name: sanitizePlainText(gp.name, 80),
          description: sanitizePlainText(gp.description || 'Gift langsung in-game', 120) || 'Gift langsung in-game',
          robuxValue: Number(gp.price) || 0,
          imageUrl: gpIconMap.get(gp.id) || null,
        }))
        .sort((a, b) => a.robuxValue - b.robuxValue);

      return NextResponse.json({
        placeId,
        universeId,
        gameName: sanitizePlainText(rawName, 60),
        coverUrl,
        gamepasses,
      });
    }

    // ── MODE 2: COMMIT (Simpan Kategori + Seluruh Item Gamepass terpilih ke DB) ──
    if (body.mode === 'commit') {
      const categoryName = sanitizePlainText(body.categoryName, 60);
      if (categoryName.length < 2) {
        return NextResponse.json(
          { error: 'Nama kategori minimal 2 karakter.' },
          { status: 400 }
        );
      }

      const db = await readDatabase();
      if (!Array.isArray(db.settings.gameCategories)) {
        db.settings.gameCategories = [];
      }

      const rateCfg = db.settings.itemGameRate ?? {
        ratePerRobux: 110,
        regionalRatePerRobux: 110,
        pricingMode: 'global' as const,
      };
      const activeRate =
        rateCfg.pricingMode === 'regional'
          ? rateCfg.regionalRatePerRobux
          : rateCfg.ratePerRobux;

      const safeCover =
        typeof body.coverUrl === 'string' && isSafeItemImageUrl(body.coverUrl)
          ? body.coverUrl.trim()
          : null;

      // Upsert kategori
      const existingCatIdx = db.settings.gameCategories.findIndex(
        (c) => c.name.trim().toLowerCase() === categoryName.toLowerCase()
      );
      if (existingCatIdx >= 0) {
        const cur = db.settings.gameCategories[existingCatIdx];
        db.settings.gameCategories[existingCatIdx] = {
          ...cur,
          imageUrl: safeCover ?? cur.imageUrl ?? null,
          subtitle: sanitizePlainText(body.subtitle, 100) || cur.subtitle,
          badge: sanitizePlainText(body.badge, 24) || cur.badge,
          active: true,
        };
      } else {
        const newCat: GameCategory = {
          id: crypto.randomUUID(),
          name: categoryName,
          slug: toSlug(categoryName) || crypto.randomUUID().slice(0, 8),
          imageUrl: safeCover,
          subtitle: sanitizePlainText(body.subtitle, 100) || 'Gift Gamepass & Item In-Game',
          badge: sanitizePlainText(body.badge, 24) || undefined,
          sortOrder: db.settings.gameCategories.length,
          active: true,
          createdAt: new Date().toISOString(),
        };
        db.settings.gameCategories.push(newCat);
      }

      // Upsert seluruh item yang dipilih (anti-duplikat berdasarkan game + name)
      const incoming = Array.isArray(body.items) ? body.items : [];
      let addedCount = 0;
      let updatedCount = 0;

      for (const raw of incoming) {
        const name = sanitizePlainText(raw.name, 80);
        const robuxValue = Math.max(1, Math.round(Number(raw.robuxValue) || 0));
        if (!name || robuxValue <= 0) continue;

        const computedPrice =
          typeof raw.price === 'number' && raw.price >= 500
            ? Math.round(raw.price)
            : Math.max(500, Math.round(robuxValue * activeRate));
        const safeImg =
          typeof raw.imageUrl === 'string' && isSafeItemImageUrl(raw.imageUrl)
            ? raw.imageUrl.trim()
            : null;
        const desc =
          sanitizePlainText(raw.description, 120) || 'Gift langsung in-game';

        const existingItemIdx = db.settings.gameItems.findIndex(
          (it) =>
            it.game.trim().toLowerCase() === categoryName.toLowerCase() &&
            it.name.trim().toLowerCase() === name.toLowerCase()
        );

        if (existingItemIdx >= 0) {
          const curItem = db.settings.gameItems[existingItemIdx];
          db.settings.gameItems[existingItemIdx] = {
            ...curItem,
            robuxValue,
            price: computedPrice,
            imageUrl: safeImg ?? curItem.imageUrl ?? null,
            inStock: true,
          };
          updatedCount++;
        } else {
          const newItem: GameItem = {
            id: crypto.randomUUID(),
            game: categoryName,
            name,
            description: desc,
            robuxValue,
            price: computedPrice,
            deliveryMethod: 'gift_ingame',
            inStock: true,
            imageUrl: safeImg,
          };
          db.settings.gameItems.push(newItem);
          addedCount++;
        }
      }

      await writeDatabase(db);
      return NextResponse.json({
        imported: true,
        addedCount,
        updatedCount,
        categories: db.settings.gameCategories,
        gameItems: db.settings.gameItems,
      });
    }

    return NextResponse.json({ error: 'Mode tidak valid.' }, { status: 400 });
  } catch (err: any) {
    console.error('[BloxFi] import-roblox error:', err?.message || err);
    return NextResponse.json(
      { error: 'Gagal mengambil data dari server Roblox. Coba beberapa saat lagi.' },
      { status: 500 }
    );
  }
}
