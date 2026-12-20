/**
 * GET  /api/admin/robux-stock  — List semua akun stok Robux
 * POST /api/admin/robux-stock  — Tambah / update / hapus akun stok
 *
 * Akun stok = username Roblox + saldo manual yang diinput admin.
 * Tidak ada cookie, tidak ada Group ID, tidak ada pool routing.
 * Avatar diambil otomatis dari Roblox Thumbnails API.
 */
import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken, verifyAdminToken } from '@/lib/crypto';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { readDatabase, writeDatabase } from '@/lib/store';
import type { RobloxStockAccount } from '@/lib/types';

export const dynamic = 'force-dynamic';

const USERNAME_RE = /^[a-zA-Z0-9_]{3,20}$/;

async function fetchRobloxAvatar(username: string): Promise<{
  userId: number | null;
  avatarUrl: string | null;
}> {
  try {
    const userRes = await fetch('https://users.roblox.com/v1/usernames/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usernames: [username], excludeBannedUsers: false }),
      signal: AbortSignal.timeout(8000),
    });
    if (!userRes.ok) return { userId: null, avatarUrl: null };
    const userData = (await userRes.json()) as { data?: Array<{ id: number }> };
    const userId = userData.data?.[0]?.id ?? null;
    if (!userId) return { userId: null, avatarUrl: null };

    const thumbRes = await fetch(
      `https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${userId}&size=150x150&format=Png&isCircular=false`,
      { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(6000) }
    );
    if (!thumbRes.ok) return { userId, avatarUrl: null };
    const thumbData = (await thumbRes.json()) as { data?: Array<{ imageUrl?: string }> };
    return { userId, avatarUrl: thumbData.data?.[0]?.imageUrl ?? null };
  } catch {
    return { userId: null, avatarUrl: null };
  }
}

// ─── GET ─────────────────────────────────────────────────────────────────────

export async function GET(req: NextRequest) {
  const token = extractBearerToken(req);
  if (!verifyAdminToken(token)) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  }

  const db = await readDatabase();
  return NextResponse.json({
    accounts: db.settings.robuxStockAccounts ?? [],
    totalBalance: (db.settings.robuxStockAccounts ?? [])
      .filter((a) => a.enabled)
      .reduce((s, a) => s + a.balance, 0),
  });
}

// ─── POST ─────────────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  const token = extractBearerToken(req);
  if (!verifyAdminToken(token)) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  }

  const rate = checkRateLimit('admin-robux-stock', getClientIp(req), 60, 5 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Terlalu banyak permintaan. Coba lagi dalam ${rate.retryAfterSeconds} detik.` },
      { status: 429 }
    );
  }

  try {
    const body = (await req.json()) as {
      action?: 'add' | 'update' | 'delete' | 'toggle';
      id?: string;
      username?: string;
      balance?: number;
      enabled?: boolean;
    };

    const db = await readDatabase();
    if (!Array.isArray(db.settings.robuxStockAccounts)) {
      db.settings.robuxStockAccounts = [];
    }
    const accounts = db.settings.robuxStockAccounts;

    // ── Tambah akun baru ────────────────────────────────────────────────────
    if (body.action === 'add') {
      const cleanUsername = (body.username ?? '').trim();
      if (!USERNAME_RE.test(cleanUsername)) {
        return NextResponse.json(
          { error: 'Username Roblox tidak valid (3–20 karakter, huruf/angka/underscore).' },
          { status: 400 }
        );
      }
      const cleanBalance = Math.max(0, Math.round(Number(body.balance) || 0));

      // Cegah duplikasi username
      if (accounts.find((a) => a.username.toLowerCase() === cleanUsername.toLowerCase())) {
        return NextResponse.json(
          { error: `Akun @${cleanUsername} sudah terdaftar. Gunakan Update untuk mengubah saldo.` },
          { status: 409 }
        );
      }

      // Ambil avatar + userId dari Roblox API
      const { userId, avatarUrl } = await fetchRobloxAvatar(cleanUsername);

      const newAcc: RobloxStockAccount = {
        id: crypto.randomUUID(),
        username: userId ? cleanUsername : cleanUsername, // pakai canonical dari Roblox jika berhasil
        userId,
        avatarUrl,
        balance: cleanBalance,
        enabled: true,
        lastUpdatedAt: new Date().toISOString(),
      };

      accounts.unshift(newAcc);
      await writeDatabase(db);

      return NextResponse.json({
        account: newAcc,
        message: `Akun @${newAcc.username} ditambahkan (${cleanBalance.toLocaleString()} R$).`,
      });
    }

    // ── Update saldo ────────────────────────────────────────────────────────
    if (body.action === 'update') {
      const target = accounts.find((a) => a.id === body.id);
      if (!target) {
        return NextResponse.json({ error: 'Akun tidak ditemukan.' }, { status: 404 });
      }
      const cleanBalance = Math.max(0, Math.round(Number(body.balance) ?? target.balance));
      target.balance = cleanBalance;
      target.lastUpdatedAt = new Date().toISOString();

      // Refresh avatar jika belum ada
      if (!target.avatarUrl || !target.userId) {
        const { userId, avatarUrl } = await fetchRobloxAvatar(target.username);
        if (userId) { target.userId = userId; target.avatarUrl = avatarUrl; }
      }

      await writeDatabase(db);
      return NextResponse.json({
        account: target,
        message: `Saldo @${target.username} diperbarui menjadi ${cleanBalance.toLocaleString()} R$.`,
      });
    }

    // ── Toggle aktif/nonaktif ───────────────────────────────────────────────
    if (body.action === 'toggle') {
      const target = accounts.find((a) => a.id === body.id);
      if (!target) {
        return NextResponse.json({ error: 'Akun tidak ditemukan.' }, { status: 404 });
      }
      target.enabled = typeof body.enabled === 'boolean' ? body.enabled : !target.enabled;
      target.lastUpdatedAt = new Date().toISOString();
      await writeDatabase(db);
      return NextResponse.json({
        account: target,
        message: `Akun @${target.username} ${target.enabled ? 'diaktifkan' : 'dinonaktifkan'}.`,
      });
    }

    // ── Hapus akun ──────────────────────────────────────────────────────────
    if (body.action === 'delete') {
      const idx = accounts.findIndex((a) => a.id === body.id);
      if (idx === -1) {
        return NextResponse.json({ error: 'Akun tidak ditemukan.' }, { status: 404 });
      }
      const [removed] = accounts.splice(idx, 1);
      await writeDatabase(db);
      return NextResponse.json({
        deleted: true,
        message: `Akun @${removed.username} dihapus dari stok.`,
      });
    }

    return NextResponse.json({ error: 'Aksi tidak dikenal.' }, { status: 400 });
  } catch {
    return NextResponse.json(
      { error: 'Gagal memproses permintaan stok Robux.' },
      { status: 500 }
    );
  }
}
