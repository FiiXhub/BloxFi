import { NextRequest, NextResponse } from 'next/server';
import { getMidtransServerKey, verifyMidtransSignature } from '@/lib/payments';
import { executeAutoRobuxDispatch } from '@/lib/roblox-fulfillment';
import { readDatabase, writeDatabase } from '@/lib/store';
import { enqueueRobuxTransfer } from '@/lib/robux/queue';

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

    const db = await readDatabase();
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

      // Simpan status paid dulu — balas Midtrans dengan 200 OK segera
      await writeDatabase(db);

      // Push ke Redis queue untuk sistem Via Username jika serviceType = robux_username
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
            console.error('[BloxFi] Gagal push ke Redis queue (Midtrans):', queueErr);
          }
        });
      }

      // Jalankan dispatch lama secara async hanya untuk layanan NON-username
      // (robux_5hari, robux_instan, item_game). Via Username sudah ditangani queue worker.
      if (
        db.settings.robloxAccount.autoDispatchOnPaid &&
        order.serviceType !== 'robux_username'
      ) {
        setImmediate(async () => {
          try {
            const freshDb = await readDatabase();
            const freshOrder = freshDb.orders.find(
              (o) => o.invoiceCode === payload.order_id
            );
            if (!freshOrder || freshOrder.status !== 'paid') return;

            const dispatch = await executeAutoRobuxDispatch(freshOrder, freshDb.settings);
            freshOrder.status = dispatch.nextStatus;
            freshOrder.dispatchLogs.push(dispatch.log);
            if (dispatch.delivered) {
              freshOrder.completedAt = new Date().toISOString();
            }
            freshOrder.updatedAt = new Date().toISOString();
            await writeDatabase(freshDb);
          } catch (dispatchErr) {
            console.error('[BloxFi] Async dispatch (Midtrans) failed:', dispatchErr);
          }
        });
      }

      return NextResponse.json({ status: 'ok' });

    } else if (
      order.status === 'pending_payment' &&
      (txStatus === 'expire' || txStatus === 'cancel' || txStatus === 'deny')
    ) {
      order.status = 'cancelled';
      order.updatedAt = new Date().toISOString();
      await writeDatabase(db);
    }

    return NextResponse.json({ status: 'ok' });
  } catch {
    return NextResponse.json(
      { error: 'Gagal memproses webhook Midtrans.' },
      { status: 500 }
    );
  }
}
