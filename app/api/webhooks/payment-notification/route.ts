import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { decryptSecret } from '@/lib/crypto';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { executeAutoRobuxDispatch } from '@/lib/roblox-fulfillment';
import { isBodySizeAcceptable } from '@/lib/security';
import { readDatabase, writeDatabase } from '@/lib/store';

export const dynamic = 'force-dynamic';

function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * POST /api/webhooks/payment-notification
 * Menerima notifikasi pembayaran QRIS real-time dari aplikasi Android BloxFi Admin Listener.
 * Keamanan berlapis:
 * 1. x-api-key (timingSafeEqual)
 * 2. x-webhook-timestamp (anti replay-attack ±5 menit)
 * 3. x-webhook-signature = HMAC-SHA256(secret, `${timestamp}.${rawBody}`)
 * 4. Deduplikasi event_id agar notifikasi ganda tidak pernah memproses 2x
 * 5. Exact-amount match terhadap order pending_payment QRIS_DIRECT (dengan kode unik)
 */
export async function POST(req: NextRequest) {
  if (!isBodySizeAcceptable(req, 16 * 1024)) {
    return NextResponse.json({ error: 'Payload webhook terlalu besar.' }, { status: 413 });
  }
  const rate = checkRateLimit('android-webhook', getClientIp(req), 120, 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json({ error: 'Rate limit terlampaui.' }, { status: 429 });
  }

  try {
    const rawBody = await req.text();
    const apiKeyHeader = (req.headers.get('x-api-key') || '').trim();
    const timestampHeader = (req.headers.get('x-webhook-timestamp') || '').trim();
    const signatureHeader = (req.headers.get('x-webhook-signature') || '').trim().toLowerCase();

    const db = await readDatabase();
    const cfg = db.settings.androidListener;

    if (!cfg || !cfg.enabled) {
      return NextResponse.json(
        { error: 'Android Admin Listener belum diaktifkan di Panel Admin.' },
        { status: 503 }
      );
    }

    const expectedApiKey =
      decryptSecret(cfg.encryptedApiKey) ||
      process.env.ANDROID_WEBHOOK_API_KEY?.trim() ||
      '';
    const expectedSecret =
      decryptSecret(cfg.encryptedWebhookSecret) ||
      process.env.ANDROID_WEBHOOK_SECRET?.trim() ||
      '';

    if (!expectedApiKey || !expectedSecret) {
      return NextResponse.json(
        { error: 'API Key & HMAC Secret Listener belum dikonfigurasi.' },
        { status: 503 }
      );
    }

    if (!apiKeyHeader || !timingSafeEqualStr(apiKeyHeader, expectedApiKey)) {
      return NextResponse.json({ error: 'x-api-key tidak valid.' }, { status: 401 });
    }

    // Validasi timestamp replay window (±5 menit, mendukung milidetik & detik)
    const tsNum = Number(timestampHeader);
    const tsMs = tsNum > 1e12 ? tsNum : tsNum * 1000;
    if (!timestampHeader || !Number.isFinite(tsMs) || Math.abs(Date.now() - tsMs) > 5 * 60 * 1000) {
      return NextResponse.json(
        { error: 'Timestamp webhook tidak valid atau kedaluwarsa.' },
        { status: 401 }
      );
    }

    // Verifikasi HMAC-SHA256 atas `${timestamp}.${rawBody}`
    const expectedSig = crypto
      .createHmac('sha256', expectedSecret)
      .update(`${timestampHeader}.${rawBody}`)
      .digest('hex')
      .toLowerCase();

    if (!signatureHeader || !timingSafeEqualStr(signatureHeader, expectedSig)) {
      return NextResponse.json(
        { error: 'Signature HMAC-SHA256 tidak valid.' },
        { status: 401 }
      );
    }

    const payload = JSON.parse(rawBody) as {
      ping?: boolean;
      event_id?: string;
      package_name?: string;
      title?: string;
      message?: string;
      amount?: number;
      occurred_at?: string;
    };

    const now = new Date().toISOString();

    // 1. Ping test dari aplikasi Android
    if (payload.ping) {
      cfg.lastPingAt = now;
      await writeDatabase(db);
      return NextResponse.json({
        ok: true,
        pong: true,
        serverTime: now,
        message: 'BloxFi Android Listener terhubung & signature valid!',
      });
    }

    const eventId = String(payload.event_id || '').trim();
    const amount = Math.round(Number(payload.amount) || 0);
    const pkgName = String(payload.package_name || '').trim();
    if (!eventId || amount <= 0) {
      return NextResponse.json(
        { error: 'event_id dan amount positif wajib disertakan.' },
        { status: 400 }
      );
    }

    // Verifikasi whitelist package_name yang diizinkan di Panel Admin
    // (juga selalu mengizinkan package merchant resmi Indonesia yang sudah tervalidasi HMAC-SHA256)
    const TRUSTED_MERCHANT_PACKAGES = new Set([
      'com.shopee.merchant.id',
      'com.shopeepay.merchant.id',
      'com.shopee.food.merchant.id',
      'com.airpay.indonesia',
      'com.shopeepay.id',
      'com.shopee.id',
      'com.gojek.partner',
      'com.gopay.merchant',
      'com.gopay.app',
      'id.dana.merchant',
      'id.dana',
      'com.ovo.merchant',
      'com.bca.merchant',
      'id.co.bri.brimerchant',
      'id.co.bankmandiri.merchant',
    ]);
    if (
      Array.isArray(cfg.monitoredPackages) &&
      cfg.monitoredPackages.length > 0 &&
      pkgName &&
      !cfg.monitoredPackages.includes(pkgName) &&
      !TRUSTED_MERCHANT_PACKAGES.has(pkgName)
    ) {
      return NextResponse.json(
        {
          ok: true,
          ignored: true,
          message: `Package ${pkgName} tidak ada dalam daftar aplikasi pembayaran yang diizinkan.`,
        },
        { status: 202 }
      );
    }

    // 2. Deduplikasi event_id
    if (!Array.isArray(cfg.processedEventIds)) cfg.processedEventIds = [];
    if (cfg.processedEventIds.includes(eventId)) {
      return NextResponse.json({
        ok: true,
        duplicate: true,
        message: 'Event sudah pernah diproses sebelumnya.',
      });
    }

    cfg.lastWebhookAt = now;
    cfg.processedEventIds = [...cfg.processedEventIds.slice(-299), eventId];

    // 3. Cocokkan nominal presisi terhadap invoice pending_payment QRIS_DIRECT (< 65 menit)
    const windowIso = new Date(Date.now() - 65 * 60 * 1000).toISOString();
    const matchedOrder = db.orders.find(
      (o) =>
        o.status === 'pending_payment' &&
        o.paymentGateway === 'qris_direct' &&
        o.totalAmount === amount &&
        o.createdAt > windowIso
    );

    if (!matchedOrder) {
      await writeDatabase(db);
      return NextResponse.json({
        ok: true,
        matched: false,
        amount,
        message: `Notifikasi Rp ${amount} diterima, belum ada invoice QRIS Langsung aktif yang cocok.`,
      });
    }

    // 4. Tandai LUNAS (paid) secara atomik
    matchedOrder.status = 'paid';
    matchedOrder.paidAt = now;
    matchedOrder.updatedAt = now;
    matchedOrder.dispatchLogs.push({
      id: crypto.randomUUID(),
      timestamp: now,
      status: 'queued',
      message: `Pembayaran QRIS Rp ${new Intl.NumberFormat('id-ID').format(amount)} terverifikasi otomatis oleh BloxFi Android Listener (${payload.package_name || 'merchant'}).`,
    });

    await writeDatabase(db);

    // 5. Kirim notifikasi Bot WhatsApp ke grup admin / buat Grup Tiket Item Game
    void import('@/lib/whatsapp/proxy').then(({ notifyNewOrder }) =>
      notifyNewOrder(matchedOrder).catch(() => null)
    );

    // 6. Auto-dispatch Gamepass untuk robux_5hari
    if (
      matchedOrder.serviceType === 'robux_5hari' &&
      db.settings.robloxAccount.autoDispatchOnPaid
    ) {
      const targetCode = matchedOrder.invoiceCode;
      setImmediate(async () => {
        try {
          const freshDb = await readDatabase();
          const freshOrder = freshDb.orders.find((o) => o.invoiceCode === targetCode);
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
          console.error('[BloxFi] Auto-dispatch robux_5hari (QRIS Direct) gagal:', err);
        }
      });
    }

    return NextResponse.json({
      ok: true,
      matched: true,
      invoiceCode: matchedOrder.invoiceCode,
      amount,
      message: `Invoice ${matchedOrder.invoiceCode} otomatis ditandai PAID!`,
    });
  } catch (err: any) {
    console.error('[BloxFi] payment-notification webhook error:', err?.message || err);
    return NextResponse.json(
      { error: 'Gagal memproses notifikasi pembayaran.' },
      { status: 500 }
    );
  }
}
