import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  decryptSecret,
  encryptSecret,
  extractBearerToken,
  verifyAdminToken,
} from '@/lib/crypto';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { getPool } from '@/lib/robux/db';
import { verifyRobloxAdminSession } from '@/lib/roblox-fulfillment';
import { sanitizePlainText } from '@/lib/security';
import { readDatabase, writeDatabase } from '@/lib/store';
import type { RobloxPoolAccount } from '@/lib/types';

export const dynamic = 'force-dynamic';

function sanitizePoolItem(acc: RobloxPoolAccount) {
  return {
    id: acc.id,
    label: acc.label,
    groupId: acc.groupId,
    enabled: acc.enabled,
    hasCookie: Boolean(acc.encryptedCookie),
    accountUsername: acc.accountUsername,
    accountUserId: acc.accountUserId,
    accountBalance: acc.accountBalance,
    isPremium: acc.isPremium,
    lastCheckedAt: acc.lastCheckedAt,
    lastUsedAt: acc.lastUsedAt,
    lastError: acc.lastError,
  };
}

export async function POST(req: NextRequest) {
  const token = extractBearerToken(req);
  if (!verifyAdminToken(token)) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  }

  const rate = checkRateLimit(
    'admin-roblox-pool',
    getClientIp(req),
    40,
    5 * 60 * 1000
  );
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Terlalu banyak permintaan ke API pool Roblox. Coba lagi sebentar.' },
      { status: 429 }
    );
  }

  try {
    const body = (await req.json()) as {
      action?: 'add' | 'add_manual' | 'check' | 'toggle' | 'update' | 'delete';
      id?: string;
      label?: string;
      groupId?: string;
      cookie?: string;
      enabled?: boolean;
      // add_manual fields
      username?: string;
      userId?: number;
      initialBalance?: number;
    };

    const db = await readDatabase();
    if (!Array.isArray(db.settings.robloxPool)) {
      db.settings.robloxPool = [];
    }
    const pool = db.settings.robloxPool;

    if (body.action === 'add') {
      if (pool.length >= 60) {
        return NextResponse.json(
          { error: 'Batas maksimal pool sementara adalah 60 akun Roblox.' },
          { status: 400 }
        );
      }

      const rawCookie = (body.cookie || '').trim();
      if (rawCookie.length < 20) {
        return NextResponse.json(
          { error: 'Tempel cookie .ROBLOSECURITY yang valid terlebih dahulu.' },
          { status: 400 }
        );
      }

      const check = await verifyRobloxAdminSession(rawCookie);
      if (!check.connected || !check.userId || !check.username) {
        return NextResponse.json(
          {
            error:
              check.error ||
              'Cookie .ROBLOSECURITY tidak valid atau sesi sudah kedaluwarsa.',
          },
          { status: 400 }
        );
      }

      const now = new Date().toISOString();
      const cleanLabel =
        sanitizePlainText(body.label || '', 40) || `Akun @${check.username}`;
      const cleanGroupId = (body.groupId || '').replace(/\D/g, '').slice(0, 20);
      const encryptedCookie = encryptSecret(rawCookie);

      const existing = pool.find((a) => a.accountUserId === check.userId);
      if (existing) {
        existing.label = cleanLabel;
        existing.encryptedCookie = encryptedCookie;
        if (cleanGroupId) existing.groupId = cleanGroupId;
        existing.enabled = true;
        existing.accountUsername = check.username;
        existing.accountUserId = check.userId;
        existing.accountBalance = check.balance ?? 0;
        existing.isPremium = Boolean(check.isPremium);
        existing.lastCheckedAt = now;
        existing.lastError = null;
        await writeDatabase(db);

        return NextResponse.json({
          account: sanitizePoolItem(existing),
          updatedExisting: true,
          message: `Cookie @${check.username} berhasil diperbarui (Saldo: ${check.balance ?? 0} Robux).`,
        });
      }

      const created: RobloxPoolAccount = {
        id: crypto.randomUUID(),
        label: cleanLabel,
        encryptedCookie,
        groupId: cleanGroupId,
        enabled: true,
        accountUsername: check.username,
        accountUserId: check.userId,
        accountBalance: check.balance ?? 0,
        isPremium: Boolean(check.isPremium),
        lastCheckedAt: now,
        lastUsedAt: null,
        lastError: null,
      };

      pool.unshift(created);
      await writeDatabase(db);

      return NextResponse.json({
        account: sanitizePoolItem(created),
        updatedExisting: false,
        message: `Akun @${check.username} berhasil ditambahkan ke Pool (Saldo: ${check.balance ?? 0} Robux).`,
      });
    }

    if (body.action === 'add_manual') {
      if (pool.length >= 60) {
        return NextResponse.json(
          { error: 'Batas maksimal pool sementara adalah 60 akun.' },
          { status: 400 }
        );
      }

      const cleanUsername = sanitizePlainText(String(body.username || ''), 50).trim();
      if (!cleanUsername || !/^[a-zA-Z0-9_]{3,20}$/.test(cleanUsername)) {
        return NextResponse.json(
          { error: 'Username Roblox wajib diisi (3–20 karakter, huruf/angka/underscore).' },
          { status: 400 }
        );
      }

      const cleanUserId =
        typeof body.userId === 'number' && Number.isInteger(body.userId) && body.userId > 0
          ? body.userId
          : null;

      const cleanBalance =
        typeof body.initialBalance === 'number' && body.initialBalance >= 0
          ? Math.round(body.initialBalance)
          : 0;

      const cleanLabel =
        sanitizePlainText(body.label || '', 40) || `@${cleanUsername}`;
      const cleanGroupId = (body.groupId || '').replace(/\D/g, '').slice(0, 20);

      const existing = pool.find(
        (a) => a.accountUsername?.toLowerCase() === cleanUsername.toLowerCase()
      );
      if (existing) {
        // Update saldo & label jika akun sudah ada
        existing.label = cleanLabel;
        if (cleanGroupId) existing.groupId = cleanGroupId;
        existing.accountBalance = cleanBalance;
        existing.enabled = true;
        if (cleanUserId) existing.accountUserId = cleanUserId;
        existing.lastError = null;
        await writeDatabase(db);
        return NextResponse.json({
          account: sanitizePoolItem(existing),
          updatedExisting: true,
          message: `Akun @${cleanUsername} diperbarui (Saldo: ${cleanBalance} R$).`,
        });
      }

      const created: RobloxPoolAccount = {
        id: crypto.randomUUID(),
        label: cleanLabel,
        encryptedCookie: '', // kosong — akun manual, kirim dilakukan admin
        groupId: cleanGroupId,
        enabled: true,
        accountUsername: cleanUsername,
        accountUserId: cleanUserId,
        accountBalance: cleanBalance,
        isPremium: false,
        lastCheckedAt: new Date().toISOString(),
        lastUsedAt: null,
        lastError: null, // tidak pernah set error untuk akun manual
      };

      pool.unshift(created);
      await writeDatabase(db);

      // ── Sinkronisasi ke stock_accounts agar worker bisa merekomendasikan akun ──
      // Worker hanya membaca stock_accounts. Akun manual disimpan di roblox_pool
      // (store_config) sebagai UI reference, tapi HARUS juga ada di stock_accounts
      // agar masuk ke jalur PENDING_MANUAL_REVIEW.
      try {
        const pg = getPool();
        await pg.query(
          `INSERT INTO stock_accounts (
             username, user_id, encrypted_cookie, robux_balance,
             is_premium, proxy_url, status
           )
           VALUES ($1, $2, '', $3, false, NULL, 'ACTIVE')
           ON CONFLICT (LOWER(username)) DO UPDATE SET
             robux_balance = EXCLUDED.robux_balance,
             user_id       = COALESCE(EXCLUDED.user_id, stock_accounts.user_id),
             status        = 'ACTIVE',
             updated_at    = NOW()`,
          [cleanUsername, cleanUserId, cleanBalance]
        );
      } catch (syncErr) {
        console.error('[BloxFi] Gagal sinkronisasi add_manual ke stock_accounts:', syncErr);
        // Non-fatal: akun sudah tersimpan di roblox_pool, warning saja
      }

      return NextResponse.json({
        account: sanitizePoolItem(created),
        updatedExisting: false,
        message: `Akun @${cleanUsername} ditambahkan manual ke Pool (Saldo awal: ${cleanBalance} R$). Kuota harian/bulanan akan dipotong saat admin klik Mark as Sent.`,
      });
    }

    if (body.action === 'check') {
      const targetId = (body.id || '').trim();
      const targets = targetId
        ? pool.filter((a) => a.id === targetId)
        : pool.filter((a) => a.enabled);

      if (targets.length === 0) {
        return NextResponse.json(
          {
            error: targetId
              ? 'Akun pool tidak ditemukan.'
              : 'Belum ada akun aktif di Pool Roblox.',
          },
          { status: 404 }
        );
      }

      let connectedCount = 0;
      for (const acc of targets) {
        const now = new Date().toISOString();
        acc.lastCheckedAt = now;

        // Akun manual (tanpa cookie) — skip verifikasi, bersihkan error dekripsi
        if (!acc.encryptedCookie) {
          if (acc.lastError === 'Cookie gagal didekripsi.' || acc.lastError === 'Cookie gagal didekripsi') {
            acc.lastError = null;
          }
          // Hitung sebagai "connected" untuk tujuan statistik pool
          connectedCount += 1;
          continue;
        }

        const decrypted = decryptSecret(acc.encryptedCookie)?.trim();

        if (!decrypted) {
          acc.lastError = 'Cookie gagal didekripsi.';
          continue;
        }

        const check = await verifyRobloxAdminSession(decrypted);
        if (check.connected && check.userId) {
          connectedCount += 1;
          acc.accountUsername = check.username || acc.accountUsername;
          acc.accountUserId = check.userId;
          acc.accountBalance = check.balance ?? 0;
          acc.isPremium = Boolean(check.isPremium);
          acc.lastError = null;
        } else {
          acc.lastError =
            check.error || 'Sesi kedaluwarsa atau ditolak server Roblox.';
        }
      }

      await writeDatabase(db);

      const totalBalance = pool
        .filter((a) => a.enabled && typeof a.accountBalance === 'number')
        .reduce((sum, a) => sum + (a.accountBalance ?? 0), 0);

      return NextResponse.json({
        checkedCount: targets.length,
        connectedCount,
        totalBalance,
        message:
          targets.length === 1
            ? connectedCount === 1
              ? `Akun @${targets[0].accountUsername} aktif (Saldo: ${targets[0].accountBalance ?? 0} R$).`
              : `Akun ${targets[0].label} gagal dicek: ${targets[0].lastError}`
            : `Selesai cek ${targets.length} akun: ${connectedCount} aktif, total stok Pool ${totalBalance} R$.`,
      });
    }

    if (body.action === 'toggle') {
      const target = pool.find((a) => a.id === body.id);
      if (!target) {
        return NextResponse.json(
          { error: 'Akun pool tidak ditemukan.' },
          { status: 404 }
        );
      }
      target.enabled =
        typeof body.enabled === 'boolean' ? body.enabled : !target.enabled;
      await writeDatabase(db);
      return NextResponse.json({
        account: sanitizePoolItem(target),
        message: `Akun @${target.accountUsername || target.label} ${target.enabled ? 'diaktifkan' : 'dijeda'}.`,
      });
    }

    if (body.action === 'update') {
      const target = pool.find((a) => a.id === body.id);
      if (!target) {
        return NextResponse.json(
          { error: 'Akun pool tidak ditemukan.' },
          { status: 404 }
        );
      }
      if (typeof body.label === 'string') {
        const clean = sanitizePlainText(body.label, 40);
        if (clean) target.label = clean;
      }
      if (typeof body.groupId === 'string') {
        target.groupId = body.groupId.replace(/\D/g, '').slice(0, 20);
      }
      await writeDatabase(db);
      return NextResponse.json({
        account: sanitizePoolItem(target),
        message: `Pengaturan akun @${target.accountUsername || target.label} diperbarui.`,
      });
    }

    if (body.action === 'delete') {
      const idx = pool.findIndex((a) => a.id === body.id);
      if (idx === -1) {
        return NextResponse.json(
          { error: 'Akun pool tidak ditemukan.' },
          { status: 404 }
        );
      }
      const [removed] = pool.splice(idx, 1);
      await writeDatabase(db);
      return NextResponse.json({
        deleted: true,
        message: `Akun @${removed.accountUsername || removed.label} dihapus dari Pool.`,
      });
    }

    return NextResponse.json(
      { error: 'Aksi pool Roblox tidak dikenal.' },
      { status: 400 }
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal memproses permintaan Pool Roblox.' },
      { status: 500 }
    );
  }
}
