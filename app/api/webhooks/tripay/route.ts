import { NextRequest, NextResponse } from 'next/server';
import { getTripayCredentials, verifyTripaySignature } from '@/lib/payments';
import { executeAutoRobuxDispatch } from '@/lib/roblox-fulfillment';
import { readDatabase, writeDatabase } from '@/lib/store';
import { enqueueRobuxTransfer } from '@/lib/robux/queue';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get('x-callback-signature') || '';
    const db = await readDatabase();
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

      // Simpan status paid dulu — balas Tripay dengan 200 OK segera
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
            console.error('[BloxFi] Gagal push ke Redis queue (Tripay):', queueErr);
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
              (o) => o.invoiceCode === payload.merchant_ref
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
            console.error('[BloxFi] Async dispatch (Tripay) failed:', dispatchErr);
          }
        });
      }

      return NextResponse.json({ success: true });

    } else if (
      order.status === 'pending_payment' &&
      (payload.status === 'EXPIRED' || payload.status === 'FAILED')
    ) {
      order.status = 'cancelled';
      order.updatedAt = new Date().toISOString();
      await writeDatabase(db);
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: 'Gagal memproses callback Tripay.' },
      { status: 500 }
    );
  }
}
