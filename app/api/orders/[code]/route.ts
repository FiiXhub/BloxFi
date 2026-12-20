import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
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

  if (db.settings.robloxAccount.autoDispatchOnPaid) {
    const dispatchResult = await executeAutoRobuxDispatch(order, db.settings);
    order.status = dispatchResult.nextStatus;
    order.dispatchLogs.push(dispatchResult.log);
    if (dispatchResult.delivered) {
      order.completedAt = new Date().toISOString();
    }
    order.updatedAt = new Date().toISOString();
  }

  await writeDatabase(db);
  const existingReview = db.reviews.find(
    (r) => r.invoiceCode.toUpperCase() === order.invoiceCode.toUpperCase()
  );
  return NextResponse.json({
    order: sanitizeOrderForPublic(order),
    review: existingReview ? sanitizeReviewForPublic(existingReview) : null,
  });
}
