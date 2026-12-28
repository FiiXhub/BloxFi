import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { executeAutoRobuxDispatch } from '@/lib/roblox-fulfillment';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import {
  readDatabase,
  sanitizeOrderForPublic,
  sanitizeReviewForPublic,
  writeDatabase,
} from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const rate = checkRateLimit('order-get', getClientIp(req), 90, 5 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Terlalu banyak permintaan. Coba lagi dalam ${rate.retryAfterSeconds} detik.` },
      { status: 429 }
    );
  }
  const { code } = await context.params;
  const normalized = decodeURIComponent(code).trim().toUpperCase();
  const db = await readDatabase();
  const order = db.orders.find(
    (o) => o.invoiceCode.toUpperCase() === normalized
  );

  if (!order) {
    return NextResponse.json(
      { error: `Nomor invoice "${normalized}" tidak ditemukan.` },
      { status: 404 }
    );
  }

  const existingReview = db.reviews.find(
    (r) => r.invoiceCode.toUpperCase() === order.invoiceCode.toUpperCase()
  );

  return NextResponse.json({
    order: sanitizeOrderForPublic(order),
    review: existingReview ? sanitizeReviewForPublic(existingReview) : null,
    whatsappUrl: db.settings.whatsappUrl || 'https://wa.me/6285157736502',
  });
}

/**
 * Konfirmasi pembayaran sandbox (hanya untuk mode sandbox, bukan produksi).
 * Alur identik dengan webhook produksi.
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const normalized = decodeURIComponent(code).trim().toUpperCase();

  let action = '';
  try {
    const body = (await req.json()) as { action?: string };
    action = body.action || '';
  } catch {
    return NextResponse.json({ error: 'Permintaan tidak valid.' }, { status: 400 });
  }

  if (action !== 'simulate_sandbox_payment') {
    return NextResponse.json({ error: 'Aksi tidak didukung.' }, { status: 400 });
  }

  const db = await readDatabase();
  const order = db.orders.find(
    (o) => o.invoiceCode.toUpperCase() === normalized
  );

  if (!order) {
    return NextResponse.json({ error: 'Invoice tidak ditemukan.' }, { status: 404 });
  }

  if (order.paymentMode !== 'sandbox') {
    return NextResponse.json(
      { error: 'Invoice mode produksi hanya dapat dikonfirmasi melalui webhook resmi.' },
      { status: 403 }
    );
  }

  if (order.status !== 'pending_payment') {
    const existingReview = db.reviews.find(
      (r) => r.invoiceCode.toUpperCase() === order.invoiceCode.toUpperCase()
    );
    return NextResponse.json({
      order: sanitizeOrderForPublic(order),
      review: existingReview ? sanitizeReviewForPublic(existingReview) : null,
    });
  }

  const now = new Date().toISOString();
  order.status = 'paid';
  order.paidAt = now;
  order.updatedAt = now;

  const dispatchMessage: Record<string, string> = {
    robux_username: 'Pembayaran Sandbox diterima. Pesanan masuk antrean pengiriman admin BloxFi.',
    robux_instan:   'Pembayaran Sandbox diterima. Admin BloxFi akan memproses via login akun kamu.',
    robux_5hari:    'Pembayaran Sandbox diterima. Sistem akan membeli Gamepass kamu secara otomatis.',
    item_game:      'Pembayaran Sandbox diterima. Admin BloxFi akan mengirim item game kamu.',
  };

  order.dispatchLogs.push({
    id: crypto.randomUUID(),
    timestamp: now,
    status: 'queued',
    message: dispatchMessage[order.serviceType] ?? `Pembayaran Sandbox (${order.paymentGateway.toUpperCase()}) terkonfirmasi.`,
  });

  // Simpan status paid
  await writeDatabase(db);

  // Untuk robux_5hari: dispatch otomatis via cookie .ROBLOSECURITY (beli Gamepass)
  if (
    order.serviceType === 'robux_5hari' &&
    db.settings.robloxAccount.autoDispatchOnPaid
  ) {
    setImmediate(async () => {
      try {
        const freshDb = await readDatabase();
        const freshOrder = freshDb.orders.find(
          (o) => o.invoiceCode.toUpperCase() === normalized
        );
        if (!freshOrder || freshOrder.status !== 'paid') return;

        const dispatchResult = await executeAutoRobuxDispatch(freshOrder, freshDb.settings);
        freshOrder.status = dispatchResult.nextStatus;
        freshOrder.dispatchLogs.push(dispatchResult.log);
        if (dispatchResult.delivered) {
          freshOrder.completedAt = new Date().toISOString();
        }
        freshOrder.updatedAt = new Date().toISOString();
        await writeDatabase(freshDb);
      } catch (err) {
        console.error('[BloxFi] Auto-dispatch robux_5hari (sandbox) gagal:', err);
      }
    });
  }

  const existingReview = db.reviews.find(
    (r) => r.invoiceCode.toUpperCase() === order.invoiceCode.toUpperCase()
  );
  return NextResponse.json({
    order: sanitizeOrderForPublic(order),
    review: existingReview ? sanitizeReviewForPublic(existingReview) : null,
    whatsappUrl: db.settings.whatsappUrl || 'https://wa.me/6285157736502',
  });
}
