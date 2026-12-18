import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getMidtransServerKey, verifyMidtransSignature } from '@/lib/payments';
import { executeAutoRobuxDispatch } from '@/lib/roblox-fulfillment';
import { readDatabase, writeDatabase } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const payload = (await req.json()) as {
      order_id?: string;
      status_code?: string;
      gross_amount?: string;
      signature_key?: string;
      transaction_status?: string;
      fraud_status?: string;
    };

    const db = readDatabase();
    const serverKey = getMidtransServerKey(db.settings);

    if (!serverKey) {
      return NextResponse.json(
        { error: 'Midtrans Server Key belum dikonfigurasi.' },
        { status: 503 }
      );
    }

    if (
      !payload.order_id ||
      !payload.status_code ||
      !payload.gross_amount ||
      !payload.signature_key
    ) {
      return NextResponse.json(
        { error: 'Payload webhook Midtrans tidak lengkap.' },
        { status: 400 }
      );
    }

    const valid = verifyMidtransSignature({
      orderId: payload.order_id,
      statusCode: payload.status_code,
      grossAmount: payload.gross_amount,
      signatureKey: payload.signature_key,
      serverKey,
    });

    if (!valid) {
      return NextResponse.json(
        { error: 'Signature Midtrans tidak valid.' },
        { status: 401 }
      );
    }

    const order = db.orders.find(
      (o) => o.invoiceCode === payload.order_id
    );
    if (!order) {
      return NextResponse.json({ status: 'ignored' });
    }

    const txStatus = payload.transaction_status;
    const isPaid =
      txStatus === 'settlement' ||
      (txStatus === 'capture' && payload.fraud_status === 'accept');

    if (isPaid && order.status === 'pending_payment') {
      const paidAmount = Math.round(Number(payload.gross_amount));
      if (!Number.isFinite(paidAmount) || paidAmount !== order.totalAmount) {
        return NextResponse.json(
          { error: 'Nominal pembayaran Midtrans tidak sesuai dengan total invoice.' },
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
        message: 'Webhook Midtrans menerima status SETTLEMENT. Memulai pengiriman otomatis.',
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
      (txStatus === 'expire' || txStatus === 'cancel' || txStatus === 'deny')
    ) {
      order.status = 'cancelled';
      order.updatedAt = new Date().toISOString();
      writeDatabase(db);
    }

    return NextResponse.json({ status: 'ok' });
  } catch {
    return NextResponse.json(
      { error: 'Gagal memproses webhook Midtrans.' },
      { status: 500 }
    );
  }
}
