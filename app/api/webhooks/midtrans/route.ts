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

    const order = db.orders.find((o) => o.invoiceCode === payload.order_id);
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

      const dispatchMessage: Record<string, string> = {
        robux_username: 'Pembayaran diterima. Pesanan masuk antrean pengiriman admin BloxFi.',
        robux_instan:   'Pembayaran diterima. Admin BloxFi akan memproses via login akun kamu.',
        robux_5hari:    'Pembayaran diterima. Sistem akan membeli Gamepass kamu secara otomatis.',
        item_game:      'Pembayaran diterima. Admin BloxFi akan mengirim item game kamu.',
      };

      order.dispatchLogs.push({
        id: crypto.randomUUID(),
        timestamp: now,
        status: 'queued',
        message: dispatchMessage[order.serviceType] ?? 'Pembayaran Midtrans terkonfirmasi.',
      });

      // Simpan status paid — balas Midtrans segera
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
          } catch (err) {
            console.error('[BloxFi] Auto-dispatch robux_5hari (Midtrans) gagal:', err);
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
