import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getTripayCredentials, verifyTripaySignature } from '@/lib/payments';
import { executeAutoRobuxDispatch } from '@/lib/roblox-fulfillment';
import { readDatabase, writeDatabase } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get('x-callback-signature') || '';
    const db = readDatabase();
    const { privateKey } = getTripayCredentials(db.settings);

    if (!privateKey) {
      return NextResponse.json(
        { error: 'Tripay Private Key belum dikonfigurasi.' },
        { status: 503 }
      );
    }

    if (!signature || !verifyTripaySignature(rawBody, signature, privateKey)) {
      return NextResponse.json(
        { error: 'Signature callback Tripay tidak valid.' },
        { status: 401 }
      );
    }

    const callbackEvent = req.headers.get('x-callback-event');
    if (callbackEvent && callbackEvent !== 'payment_status') {
      return NextResponse.json(
        { error: 'Tipe event callback Tripay tidak didukung.' },
        { status: 400 }
      );
    }

    const payload = JSON.parse(rawBody) as {
      merchant_ref?: string;
      status?: string;
      reference?: string;
      total_amount?: number;
      amount_received?: number;
    };

    if (!payload.merchant_ref) {
      return NextResponse.json(
        { error: 'merchant_ref tidak ditemukan.' },
        { status: 400 }
      );
    }

    const order = db.orders.find(
      (o) => o.invoiceCode === payload.merchant_ref
    );
    if (!order) {
      return NextResponse.json({ success: true });
    }

    if (payload.status === 'PAID' && order.status === 'pending_payment') {
      if (
        typeof payload.total_amount === 'number' &&
        Math.round(payload.total_amount) !== order.totalAmount
      ) {
        return NextResponse.json(
          { error: 'Nominal total_amount Tripay tidak sesuai dengan total invoice.' },
          { status: 400 }
        );
      }

      const now = new Date().toISOString();
      order.status = 'paid';
      order.paidAt = now;
      order.updatedAt = now;
      order.dispatchLogs.push({
        id: crypto.randomUUID(),
        timestamp: now,
        status: 'queued',
        message: 'Webhook Tripay menerima status PAID. Memulai pengiriman otomatis.',
      });

      if (db.settings.robloxAccount.autoDispatchOnPaid) {
        const dispatch = await executeAutoRobuxDispatch(order, db.settings);
        order.status = dispatch.nextStatus;
        order.dispatchLogs.push(dispatch.log);
        if (dispatch.delivered) {
          order.completedAt = new Date().toISOString();
        }
        order.updatedAt = new Date().toISOString();
      }
      writeDatabase(db);
    } else if (
      order.status === 'pending_payment' &&
      (payload.status === 'EXPIRED' || payload.status === 'FAILED')
    ) {
      order.status = 'cancelled';
      order.updatedAt = new Date().toISOString();
      writeDatabase(db);
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: 'Gagal memproses callback Tripay.' },
      { status: 500 }
    );
  }
}
