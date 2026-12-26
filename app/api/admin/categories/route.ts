import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken, verifyAdminToken } from '@/lib/crypto';
import { isSafeItemImageUrl, sanitizePlainText } from '@/lib/security';
import { readDatabase, writeDatabase } from '@/lib/store';
import type { GameCategory } from '@/lib/types';

export const dynamic = 'force-dynamic';

function checkAuth(req: NextRequest): boolean {
  const token = extractBearerToken(req);
  return verifyAdminToken(token);
}

function toSlug(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export async function GET(req: NextRequest) {
  if (!checkAuth(req)) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  }
  const db = await readDatabase();
  const categories = [...(db.settings.gameCategories ?? [])].sort(
    (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)
  );
  return NextResponse.json({ categories });
}

export async function POST(req: NextRequest) {
  if (!checkAuth(req)) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  }
  try {
    const body = (await req.json()) as Partial<GameCategory> & {
      action?: string;
      gameName?: string;
    };

    // Hapus seluruh item yatim berdasarkan nama game
    if (body.action === 'delete_orphan_items' && typeof body.gameName === 'string') {
      const targetLower = body.gameName.trim().toLowerCase();
      if (!targetLower) {
        return NextResponse.json({ error: 'Nama game wajib diisi.' }, { status: 400 });
      }
      const db = await readDatabase();
      const before = db.settings.gameItems.length;
      db.settings.gameItems = db.settings.gameItems.filter(
        (it) => it.game.trim().toLowerCase() !== targetLower
      );
      const removedCount = before - db.settings.gameItems.length;
      await writeDatabase(db);
      return NextResponse.json({
        deletedOrphans: removedCount,
        categories: db.settings.gameCategories ?? [],
        gameItems: db.settings.gameItems,
      });
    }

    const name = sanitizePlainText(body.name, 60);
    if (name.length < 2) {
      return NextResponse.json(
        { error: 'Nama kategori minimal 2 karakter.' },
        { status: 400 }
      );
    }

    const db = await readDatabase();
    if (!Array.isArray(db.settings.gameCategories)) {
      db.settings.gameCategories = [];
    }

    if (
      db.settings.gameCategories.some(
        (c) => c.name.trim().toLowerCase() === name.toLowerCase()
      )
    ) {
      return NextResponse.json(
        { error: `Kategori "${name}" sudah ada.` },
        { status: 409 }
      );
    }

    const imageUrl =
      typeof body.imageUrl === 'string' && isSafeItemImageUrl(body.imageUrl)
        ? body.imageUrl.trim()
        : null;

    const category: GameCategory = {
      id: crypto.randomUUID(),
      name,
      slug: toSlug(name) || crypto.randomUUID().slice(0, 8),
      imageUrl,
      subtitle: sanitizePlainText(body.subtitle, 100) || undefined,
      badge: sanitizePlainText(body.badge, 24) || undefined,
      sortOrder:
        typeof body.sortOrder === 'number'
          ? Math.max(0, Math.round(body.sortOrder))
          : db.settings.gameCategories.length,
      active: body.active !== false,
      createdAt: new Date().toISOString(),
    };

    db.settings.gameCategories.push(category);
    await writeDatabase(db);

    return NextResponse.json(
      { category, categories: db.settings.gameCategories },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal membuat kategori.' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  if (!checkAuth(req)) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  }
  try {
    const body = (await req.json()) as Partial<GameCategory> & { id?: string };
    const db = await readDatabase();
    if (!Array.isArray(db.settings.gameCategories)) {
      db.settings.gameCategories = [];
    }

    const idx = db.settings.gameCategories.findIndex((c) => c.id === body.id);
    if (idx === -1) {
      return NextResponse.json(
        { error: 'Kategori tidak ditemukan.' },
        { status: 404 }
      );
    }

    const current = db.settings.gameCategories[idx];
    const nextName =
      typeof body.name === 'string' && sanitizePlainText(body.name, 60).length >= 2
        ? sanitizePlainText(body.name, 60)
        : current.name;

    if (
      nextName.toLowerCase() !== current.name.toLowerCase() &&
      db.settings.gameCategories.some(
        (c, i) => i !== idx && c.name.trim().toLowerCase() === nextName.toLowerCase()
      )
    ) {
      return NextResponse.json(
        { error: `Nama kategori "${nextName}" sudah digunakan.` },
        { status: 409 }
      );
    }

    const nextImageUrl =
      body.imageUrl === null || body.imageUrl === ''
        ? null
        : typeof body.imageUrl === 'string' && isSafeItemImageUrl(body.imageUrl)
          ? body.imageUrl.trim()
          : current.imageUrl ?? null;

    const updated: GameCategory = {
      ...current,
      name: nextName,
      slug: toSlug(nextName) || current.slug,
      imageUrl: nextImageUrl,
      subtitle:
        body.subtitle !== undefined
          ? sanitizePlainText(body.subtitle, 100) || undefined
          : current.subtitle,
      badge:
        body.badge !== undefined
          ? sanitizePlainText(body.badge, 24) || undefined
          : current.badge,
      sortOrder:
        typeof body.sortOrder === 'number'
          ? Math.max(0, Math.round(body.sortOrder))
          : current.sortOrder,
      active: typeof body.active === 'boolean' ? body.active : current.active,
    };

    // Jika nama kategori berubah, sinkronkan semua item game yang memakai nama kategori lama
    if (nextName !== current.name) {
      const oldLower = current.name.trim().toLowerCase();
      for (const item of db.settings.gameItems) {
        if (item.game.trim().toLowerCase() === oldLower) {
          item.game = nextName;
        }
      }
    }

    db.settings.gameCategories[idx] = updated;
    await writeDatabase(db);

    return NextResponse.json({
      category: updated,
      categories: db.settings.gameCategories,
      gameItems: db.settings.gameItems,
    });
  } catch {
    return NextResponse.json(
      { error: 'Gagal memperbarui kategori.' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  if (!checkAuth(req)) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  }
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    const deleteItems = searchParams.get('deleteItems') === 'true';
    if (!id) {
      return NextResponse.json(
        { error: 'ID kategori wajib disertakan.' },
        { status: 400 }
      );
    }

    const db = await readDatabase();
    if (!Array.isArray(db.settings.gameCategories)) {
      db.settings.gameCategories = [];
    }

    const targetCat = db.settings.gameCategories.find((c) => c.id === id);
    if (!targetCat) {
      return NextResponse.json(
        { error: 'Kategori tidak ditemukan.' },
        { status: 404 }
      );
    }

    db.settings.gameCategories = db.settings.gameCategories.filter(
      (c) => c.id !== id
    );

    if (deleteItems) {
      const targetLower = targetCat.name.trim().toLowerCase();
      db.settings.gameItems = db.settings.gameItems.filter(
        (it) => it.game.trim().toLowerCase() !== targetLower
      );
    }

    await writeDatabase(db);
    return NextResponse.json({
      deleted: true,
      categories: db.settings.gameCategories,
      gameItems: db.settings.gameItems,
    });
  } catch {
    return NextResponse.json(
      { error: 'Gagal menghapus kategori.' },
      { status: 500 }
    );
  }
}
