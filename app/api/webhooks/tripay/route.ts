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

    const order = db.orders.find((o) => o.invoiceCode === payload.merchant_ref);
    if (!order) {
      return NextResponse.json({ success: true });
    }

    if (payload.status === 'PAID' && order.status === 'pending_payment') {
      // Verifikasi ketat nominal & referensi Tripay (anti underpayment / manipulasi)
      if (typeof payload.total_amount !== 'number' || !Number.isFinite(payload.total_amount)) {
        console.warn(`[BloxFi] Webhook missing total_amount for ${order.invoiceCode}`);
        return NextResponse.json(
          { error: 'Nominal total_amount wajib dikirim oleh gateway.' },
          { status: 400 }
        );
      }

      // Toleransi pembulatan maksimal Rp 100 (bukan 1% agar transaksi besar tetap ketat)
      const maxRoundingTolerance = 100;
      if (payload.total_amount < order.totalAmount - maxRoundingTolerance) {
        console.warn(
          `[BloxFi] Webhook amount mismatch: expected ${order.totalAmount}, received ${payload.total_amount} for ${order.invoiceCode}`
        );
        return NextResponse.json(
          { error: 'Nominal pembayaran tidak sesuai dengan total invoice.' },
          { status: 400 }
        );
      }

      if (
        payload.reference &&
        order.paymentReference &&
        order.paymentReference !== order.invoiceCode &&
        payload.reference !== order.paymentReference
      ) {
        console.warn(
          `[BloxFi] Webhook reference mismatch: expected ${order.paymentReference}, received ${payload.reference} for ${order.invoiceCode}`
        );
        return NextResponse.json(
          { error: 'Referensi transaksi Tripay tidak cocok.' },
          { status: 400 }
        );
      }

      const now = new Date().toISOString();
      order.status = 'paid';
      order.paidAt = now;
      order.updatedAt = now;

      // Pesan dispatch log per jenis layanan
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
        message: dispatchMessage[order.serviceType] ?? 'Pembayaran Tripay terkonfirmasi.',
      });

      // Simpan status paid — balas Tripay segera
      await writeDatabase(db);

      // Kirim notifikasi WhatsApp ke grup admin (non-blocking)
      void import('@/lib/whatsapp/proxy').then(({ notifyNewOrder }) =>
        notifyNewOrder(order).catch(() => null)
      );

      // Untuk robux_5hari: dispatch otomatis via cookie .ROBLOSECURITY (beli Gamepass)
      if (
        order.serviceType === 'robux_5hari' &&
        db.settings.robloxAccount.autoDispatchOnPaid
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
          } catch (err) {
            console.error('[BloxFi] Auto-dispatch robux_5hari (Tripay) gagal:', err);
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

      void import('@/lib/whatsapp/proxy').then(({ notifyOrderExpired }) =>
        notifyOrderExpired(order).catch(() => null)
      );
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: 'Gagal memproses callback Tripay.' },
      { status: 500 }
    );
  }
}
