/**
 * POST /api/admin/roblox/manual-sent
 * Konfirmasi admin bahwa pengiriman manual (Roblox Game Client) sudah
 * dilakukan untuk pesanan PENDING_MANUAL_REVIEW.
 *
 * Satu transaksi PostgreSQL memotong kuota akun pool + menyelesaikan
 * robux_orders, lalu status di tabel orders (storefront) disinkronkan
 * menjadi completed sehingga halaman cek pesanan pembeli ikut ter-update.
 */
import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken, verifyAdminToken } from '@/lib/crypto';
import {
  ManualSentError,
  markManualSent,
} from '@/lib/robux/manual-review';
import { sanitizePlainText } from '@/lib/security';
import { readDatabase, writeDatabase } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const token = extractBearerToken(req);
  if (!verifyAdminToken(token)) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  }

  let body: { invoiceCode?: unknown; note?: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { error: 'Format permintaan tidak valid.' },
      { status: 400 }
    );
  }

  const invoiceCode =
    typeof body.invoiceCode === 'string'
      ? body.invoiceCode.trim().toUpperCase()
      : '';
  if (!invoiceCode || invoiceCode.length > 48) {
    return NextResponse.json(
      { error: 'Kode invoice wajib diisi dengan benar.' },
      { status: 400 }
    );
  }

  const note =
    typeof body.note === 'string' ? sanitizePlainText(body.note, 200) : '';

  let result;
  try {
    result = await markManualSent(invoiceCode, note);
  } catch (err) {
    if (err instanceof ManualSentError) {
      const status =
        err.code === 'NOT_FOUND'
          ? 404
          : err.code === 'NO_ACCOUNT' ||
              err.code === 'ALREADY_COMPLETED' ||
              err.code === 'INVALID_STATE' ||
              err.code === 'LIMIT_DAILY' ||
              err.code === 'LIMIT_MONTHLY'
            ? 409
            : 500;
      return NextResponse.json(
        { error: err.message, code: err.code, detail: err.detail },
        { status }
      );
    }
    console.error('[BloxFi] mark-manual-sent error:', err);
    return NextResponse.json(
      { error: 'Gagal menandai pesanan sebagai terkirim manual.' },
      { status: 500 }
    );
  }

  // Sinkronisasi status storefront (tabel orders) setelah transaksi worker DB.
  let syncedOrder = false;
  try {
    const db = await readDatabase();
    const order = db.orders.find(
      (o) => o.invoiceCode.toUpperCase() === invoiceCode
    );
    if (order) {
      const now = new Date().toISOString();
      order.status = 'completed';
      order.completedAt = now;
      order.updatedAt = now;
      order.dispatchLogs.push({
        id: crypto.randomUUID(),
        timestamp: now,
        status: 'success',
        message: `Admin menandai pesanan sudah dikirim manual dari akun pool @${result.account.username} (${result.amountRobux} Robux).${note ? ` Catatan: ${note}` : ''}`,
      });
      await writeDatabase(db);
      syncedOrder = true;
    }
  } catch (syncErr) {
    console.error(
      '[BloxFi] Sinkronisasi storefront setelah mark-manual-sent gagal:',
      syncErr
    );
  }

  return NextResponse.json({
    marked: true,
    invoiceCode: result.invoiceCode,
    account: result.account,
    amountRobux: result.amountRobux,
    remainingQuota: {
      daily: result.dailyRemaining,
      monthly: result.monthlyRemaining,
    },
    syncedOrder,
    message: `Invoice ${invoiceCode} selesai — kuota @${result.account.username} terpotong ${result.amountRobux} R$ (sisa harian ${result.dailyRemaining} R$, bulanan ${result.monthlyRemaining} R$).`,
  });
}
