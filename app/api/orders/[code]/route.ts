import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { enqueueRobuxTransfer } from '@/lib/robux/queue';
import { executeAutoRobuxDispatch } from '@/lib/roblox-fulfillment';
import {
  readDatabase,
  sanitizeOrderForPublic,
  sanitizeReviewForPublic,
  writeDatabase,
} from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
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
  });
}

/**
 * Allows confirming payment ONLY for sandbox-mode invoices (when live Midtrans/Tripay keys are not configured yet),
 * triggering the exact same post-payment auto-dispatch pipeline as production webhooks.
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
    return NextResponse.json(
      { error: 'Invoice tidak ditemukan.' },
      { status: 404 }
    );
  }

  if (order.paymentMode !== 'sandbox') {
    return NextResponse.json(
      { error: 'Invoice mode produksi hanya dapat dikonfirmasi melalui webhook resmi Midtrans atau Tripay.' },
      { status: 403 }
    );
  }

  if (order.status !== 'pending_payment') {
    return NextResponse.json({ order: sanitizeOrderForPublic(order) });
  }

  const now = new Date().toISOString();
  order.status = 'paid';
  order.paidAt = now;
  order.updatedAt = now;
  order.dispatchLogs.push({
    id: crypto.randomUUID(),
    timestamp: now,
    status: 'queued',
    message: `Pembayaran Sandbox (${order.paymentGateway.toUpperCase()}) terkonfirmasi.`,
  });

  // Simpan status paid dulu — sama seperti webhook produksi
  await writeDatabase(db);

  // Push ke Redis queue untuk layanan robux_username (sama seperti webhook Midtrans/Tripay)
  if (order.serviceType === 'robux_username' && order.robloxUserId) {
    setImmediate(async () => {
      try {
        await enqueueRobuxTransfer({
          orderId: order.id as unknown as number,
          invoiceCode: order.invoiceCode,
          targetUserId: order.robloxUserId as number,
          targetUsername: order.robloxUsername,
          amountRobux: order.robuxAmount,
          accountType: '18_PLUS',
        });
      } catch (queueErr) {
        console.error('[BloxFi] Gagal push ke Redis queue (sandbox):', queueErr);
      }
    });
  }

  // Fallback: jalankan dispatch lama secara async hanya untuk layanan non-username
  // (robux_5hari, robux_instan, item_game). Via Username sudah ditangani queue worker.
  if (db.settings.robloxAccount.autoDispatchOnPaid && order.serviceType !== 'robux_username') {
    setImmediate(async () => {
      try {
        const freshDb = await readDatabase();
        const freshOrder = freshDb.orders.find(
          (o) => o.invoiceCode.toUpperCase() === normalized
        );
        if (!freshOrder || freshOrder.status !== 'paid') return;
        // Hanya jalankan untuk non-username (username sudah ditangani queue)
        if (freshOrder.serviceType === 'robux_username') return;

        const dispatchResult = await executeAutoRobuxDispatch(freshOrder, freshDb.settings);
        freshOrder.status = dispatchResult.nextStatus;
        freshOrder.dispatchLogs.push(dispatchResult.log);
        if (dispatchResult.delivered) {
          freshOrder.completedAt = new Date().toISOString();
        }
        freshOrder.updatedAt = new Date().toISOString();
        await writeDatabase(freshDb);
      } catch (dispatchErr) {
        console.error('[BloxFi] Async dispatch (sandbox) failed:', dispatchErr);
      }
    });
  }
  const existingReview = db.reviews.find(
    (r) => r.invoiceCode.toUpperCase() === order.invoiceCode.toUpperCase()
  );
  return NextResponse.json({
    order: sanitizeOrderForPublic(order),
    review: existingReview ? sanitizeReviewForPublic(existingReview) : null,
  });
}
