/**
 * GET  /api/admin/stock-accounts  — List semua akun pengirim
 * POST /api/admin/stock-accounts  — Tambah akun pengirim baru
 */
import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken, verifyAdminToken } from '@/lib/crypto';
import { encryptCookie } from '@/lib/robux/crypto';
import { validateSenderAccount } from '@/lib/robux/roblox-client';
import { getPool } from '@/lib/robux/db';
import type { StockAccount } from '@/lib/robux/db';

export const dynamic = 'force-dynamic';

// ─── GET — List akun pengirim ──────────────────────────────────────────────

export async function GET(req: NextRequest) {
  const token = extractBearerToken(req);
  if (!verifyAdminToken(token)) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  }

  try {
    const pool = getPool();
    const { rows } = await pool.query<StockAccount>(
      `SELECT id, username, user_id, robux_balance, is_premium,
              proxy_url, status, cooldown_until, last_used_at,
              created_at, updated_at
       FROM stock_accounts
       ORDER BY id ASC`
    );

    // Jangan kembalikan encrypted_cookie ke frontend
    const sanitized = rows.map((acc) => ({
      id: acc.id,
      username: acc.username,
      userId: acc.user_id,
      robuxBalance: acc.robux_balance,
      isPremium: acc.is_premium,
      proxyUrl: acc.proxy_url ? '(tersimpan)' : null,
      status: acc.status,
      cooldownUntil: acc.cooldown_until,
      lastUsedAt: acc.last_used_at,
      createdAt: acc.created_at,
      updatedAt: acc.updated_at,
    }));

    return NextResponse.json({ accounts: sanitized });
  } catch (err) {
    console.error('[BloxFi] GET stock-accounts error:', err);
    return NextResponse.json(
      { error: 'Gagal mengambil data akun pengirim.' },
      { status: 500 }
    );
  }
}

// ─── POST — Tambah akun pengirim ──────────────────────────────────────────

export async function POST(req: NextRequest) {
  const token = extractBearerToken(req);
  if (!verifyAdminToken(token)) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      cookie?: string;
      proxyUrl?: string;
    };

    const rawCookie = body.cookie?.trim();
    const proxyUrl = body.proxyUrl?.trim() || null;

    if (!rawCookie) {
      return NextResponse.json(
        { error: 'Cookie .ROBLOSECURITY wajib diisi.' },
        { status: 400 }
      );
    }

    // Bersihkan prefix _|WARNING:... jika ada
    const cookie = rawCookie.startsWith('_|WARNING')
      ? rawCookie
      : rawCookie.replace(/^\.ROBLOSECURITY=/, '');

    // Validasi cookie ke Roblox API
    let accountInfo;
    try {
      accountInfo = await validateSenderAccount(cookie, proxyUrl);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'COOKIE_INVALID') {
        return NextResponse.json(
          { error: 'Cookie tidak valid atau sudah expired. Silakan login ulang ke Roblox.' },
          { status: 400 }
        );
      }
      return NextResponse.json(
        { error: `Gagal memvalidasi cookie: ${msg}` },
        { status: 400 }
      );
    }

    if (!accountInfo.isPremium) {
      return NextResponse.json(
        { error: 'Akun tidak memiliki status Premium/Plus. Hanya akun Premium yang bisa digunakan sebagai pengirim.' },
        { status: 400 }
      );
    }

    // Enkripsi cookie sebelum simpan
    const encryptedCookie = encryptCookie(cookie);

    // Simpan ke database
    const pool = getPool();
    const { rows } = await pool.query(
      `INSERT INTO stock_accounts
         (username, user_id, encrypted_cookie, robux_balance, is_premium, proxy_url, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'ACTIVE')
       ON CONFLICT DO NOTHING
       RETURNING id, username, robux_balance, is_premium, status`,
      [
        accountInfo.username,
        accountInfo.userId,
        encryptedCookie,
        accountInfo.robuxBalance,
        accountInfo.isPremium,
        proxyUrl,
      ]
    );

    if (rows.length === 0) {
      return NextResponse.json(
        { error: 'Akun ini sudah terdaftar sebelumnya.' },
        { status: 409 }
      );
    }

    return NextResponse.json({
      message: 'Akun pengirim berhasil ditambahkan.',
      account: {
        id: rows[0].id,
        username: rows[0].username,
        robuxBalance: rows[0].robux_balance,
        isPremium: rows[0].is_premium,
        status: rows[0].status,
      },
    });
  } catch (err) {
    console.error('[BloxFi] POST stock-accounts error:', err);
    return NextResponse.json(
      { error: 'Gagal menambahkan akun pengirim.' },
      { status: 500 }
    );
  }
}
