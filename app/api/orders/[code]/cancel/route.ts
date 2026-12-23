/**
 * POST /api/orders/[code]/cancel
 * Membatalkan order yang masih pending_payment.
 * Buyer bisa batalkan sendiri tanpa perlu admin.
 */
import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { readDatabase, writeDatabase } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const invoiceCode = decodeURIComponent(code).trim().toUpperCase();

  const db = await readDatabase();
  const order = db.orders.find(o => o.invoiceCode.toUpperCase() === invoiceCode);

  if (!order) {
    return NextResponse.json({ error: 'Invoice tidak ditemukan.' }, { status: 404 });
  }

  if (order.status !== 'pending_payment') {
    return NextResponse.json(
      { error: 'Hanya pesanan yang belum dibayar yang dapat dibatalkan.' },
      { status: 400 }
    );
  }

  const now = new Date().toISOString();
  order.status = 'cancelled';
  order.updatedAt = now;
  order.dispatchLogs.push({
    id: crypto.randomUUID(),
    timestamp: now,
    status: 'failed',
    message: 'Pesanan dibatalkan oleh pembeli. Kamu bisa membuat pesanan baru kapan saja.',
  });

  await writeDatabase(db);

  return NextResponse.json({
    cancelled: true,
    message: 'Pesanan berhasil dibatalkan. Kamu bisa membuat pesanan baru sekarang.',
  });
}
