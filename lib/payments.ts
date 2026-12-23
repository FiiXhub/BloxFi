/**
 * BloxFi — Payment gateway integration.
 * Hanya Tripay yang didukung. Midtrans telah dihapus sepenuhnya.
 */
import crypto from 'crypto';
import { decryptSecret, timingSafeStringCompare } from './crypto';
import type { OrderRecord, PaymentChannel, StoreSettings } from './types';

export interface PaymentCreationResult {
  mode: 'live' | 'sandbox';
  reference: string;
  paymentUrl: string | null;
  paymentQrUrl: string | null;
  paymentQrString: string | null;
  paymentPayCode: string | null;
  instruction: string;
}

export type KeySource = 'panel' | 'env' | 'none';

// ─── Tripay credentials ───────────────────────────────────────────────────────

export function getTripayCredentials(settings: StoreSettings): {
  apiKey: string | null;
  privateKey: string | null;
  merchantCode: string | null;
} {
  const apiKey =
    decryptSecret(settings.gateways.encryptedTripayApiKey)?.trim() ||
    process.env.TRIPAY_API_KEY?.trim() ||
    null;
  const privateKey =
    decryptSecret(settings.gateways.encryptedTripayPrivateKey)?.trim() ||
    process.env.TRIPAY_PRIVATE_KEY?.trim() ||
    null;
  const merchantCode =
    settings.gateways.tripayMerchantCode?.trim() ||
    process.env.TRIPAY_MERCHANT_CODE?.trim() ||
    null;

  return { apiKey, privateKey, merchantCode };
}

export function getTripayKeySources(settings: StoreSettings): {
  apiKeySource: KeySource;
  privateKeySource: KeySource;
} {
  const apiKeySource: KeySource = decryptSecret(
    settings.gateways.encryptedTripayApiKey
  )?.trim()
    ? 'panel'
    : process.env.TRIPAY_API_KEY?.trim()
      ? 'env'
      : 'none';

  const privateKeySource: KeySource = decryptSecret(
    settings.gateways.encryptedTripayPrivateKey
  )?.trim()
    ? 'panel'
    : process.env.TRIPAY_PRIVATE_KEY?.trim()
      ? 'env'
      : 'none';

  return { apiKeySource, privateKeySource };
}

// ─── Test koneksi Tripay ─────────────────────────────────────────────────────

export async function testTripayConnection(settings: StoreSettings): Promise<{
  ok: boolean;
  mode: 'production' | 'sandbox';
  source: KeySource;
  channelsCount?: number;
  message: string;
}> {
  const mode = settings.gateways.tripayProduction ? 'production' : 'sandbox';
  const sources = getTripayKeySources(settings);
  const { apiKey, privateKey, merchantCode } = getTripayCredentials(settings);

  if (!apiKey || !privateKey || !merchantCode) {
    const missing: string[] = [];
    if (!merchantCode) missing.push('Merchant Code');
    if (!apiKey) missing.push('API Key');
    if (!privateKey) missing.push('Private Key');
    return {
      ok: false,
      mode,
      source: sources.apiKeySource,
      message: `Kredensial Tripay belum lengkap: ${missing.join(', ')} wajib diisi.`,
    };
  }

  const endpoint = settings.gateways.tripayProduction
    ? 'https://tripay.co.id/api/merchant/payment-channel'
    : 'https://tripay.co.id/api-sandbox/merchant/payment-channel';

  try {
    const res = await fetch(endpoint, {
      method: 'GET',
      headers: { Accept: 'application/json', Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(9000),
    });

    const json = (await res.json().catch(() => null)) as {
      success?: boolean;
      message?: string;
      data?: Array<{ code?: string; active?: boolean }>;
    } | null;

    if (!res.ok || !json?.success) {
      return {
        ok: false,
        mode,
        source: sources.apiKeySource,
        message:
          json?.message ||
          `Tripay ${mode === 'production' ? 'Production' : 'Sandbox'} menolak API Key (HTTP ${res.status}).`,
      };
    }

    const activeCount = Array.isArray(json.data)
      ? json.data.filter((c) => c.active !== false).length
      : 0;

    return {
      ok: true,
      mode,
      source: sources.apiKeySource,
      channelsCount: activeCount,
      message: `Koneksi Tripay ${mode === 'production' ? 'Production' : 'Sandbox'} aktif (${activeCount} channel tersedia, Merchant ${merchantCode}).`,
    };
  } catch {
    return {
      ok: false,
      mode,
      source: sources.apiKeySource,
      message: 'Gagal menghubungi server Tripay (timeout atau jaringan bermasalah).',
    };
  }
}

// ─── Mapping channel code → Tripay method ────────────────────────────────────

function mapTripayMethodCode(channelCode: string): string {
  const map: Record<string, string> = {
    QRIS_TRIPAY:         'QRIS',
    SHOPEEPAY_TRIPAY:    'SHOPEEPAY',
    DANA_TRIPAY:         'DANA',
    OVO_TRIPAY:          'OVO',
    LINKAJA_TRIPAY:      'LINKAJA',
    GOPAY_TRIPAY:        'GOPAY',
    MANDIRI_VA_TRIPAY:   'MANDIRIVA',
    BRI_VA_TRIPAY:       'BRIVA',
    BCA_VA_TRIPAY:       'BCAVA',
    BNI_VA_TRIPAY:       'BNIVA',
    BSI_VA_TRIPAY:       'BSIVA',
    PERMATA_VA_TRIPAY:   'PERMATAVA',
    CIMB_VA_TRIPAY:      'CIMBVA',
    SAMPOERNA_VA_TRIPAY: 'SMSVA',
    ALFAMART_TRIPAY:     'ALFAMART',
    INDOMARET_TRIPAY:    'INDOMARET',
  };
  return map[channelCode] ?? channelCode.replace('_TRIPAY', '');
}

// ─── Buat transaksi pembayaran ────────────────────────────────────────────────

export async function createGatewayPayment(
  order: OrderRecord,
  channel: PaymentChannel,
  settings: StoreSettings
): Promise<PaymentCreationResult> {
  const appUrl = (process.env.APP_URL || 'https://bloxfi.id').replace(/\/+$/, '');

  const { apiKey, privateKey, merchantCode } = getTripayCredentials(settings);

  if (apiKey && privateKey && merchantCode) {
    const endpoint = settings.gateways.tripayProduction
      ? 'https://tripay.co.id/api/transaction/create'
      : 'https://tripay.co.id/api-sandbox/transaction/create';

    // Untuk QRIS & E-Wallet: kirim subtotal agar Tripay hitung fee dari subtotal
    // (fee customer dibebankan Tripay otomatis, tidak double-count)
    // Untuk VA & Retail: kirim totalAmount karena ada minimum nominal Tripay
    // "Izinkan Inkonsistensi Nilai = Ya" di Tripay memperbolehkan sum(items) != amount
    const isQrisOrEwallet = channel.group === 'QRIS & E-Wallet';
    const tripayAmount = isQrisOrEwallet ? order.subtotal : order.totalAmount;

    const signature = crypto
      .createHmac('sha256', privateKey)
      .update(`${merchantCode}${order.invoiceCode}${tripayAmount}`)
      .digest('hex');

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          method: mapTripayMethodCode(channel.code),
          merchant_ref: order.invoiceCode,
          amount: tripayAmount,
          customer_name: order.robloxUsername,
          customer_email:
            order.customerEmail || `${order.robloxUsername}@bloxfi.id`,
          customer_phone: order.customerWhatsapp,
          order_items: [
            {
              sku: order.serviceType,
              name: order.itemName
                ? `${order.gameName} - ${order.itemName}`
                : `${order.robuxAmount} Robux`,
              price: order.subtotal,  // harga produk tanpa fee — Tripay tambah fee sendiri
              quantity: 1,
            },
          ],
          return_url: `${appUrl}/invoice/${order.invoiceCode}`,
          expired_time: Math.floor(Date.now() / 1000) + 60 * 60, // 1 jam
          signature,
        }),
        signal: AbortSignal.timeout(10000),
      });

      if (res.ok) {
        const json = (await res.json()) as {
          success?: boolean;
          message?: string;
          data?: {
            reference?: string;
            checkout_url?: string;
            qr_url?: string;
            qr_string?: string;
            pay_code?: string;
          };
        };
        if (json.success && json.data) {
          const d = json.data;
          return {
            mode: 'live',
            reference: d.reference || order.invoiceCode,
            paymentUrl: d.checkout_url || null,
            paymentQrUrl: d.qr_url || null,
            paymentQrString: d.qr_string || null,
            paymentPayCode: d.pay_code || null,  // nomor VA / kode bayar retail
            instruction: d.pay_code
              ? `Kode Bayar: ${d.pay_code}. Selesaikan pembayaran melalui metode yang dipilih.`
              : `Selesaikan pembayaran melalui halaman Tripay (${channel.name}). Pengiriman Robux berjalan otomatis setelah status PAID.`,
          };
        }

        // Tripay terima request tapi tidak ada data — log untuk debug
        const errBody = JSON.stringify(json).slice(0, 500);
        console.error(`[BloxFi] Tripay create transaction: res.ok tapi data kosong/gagal. success=${json.success} message="${json.message}" Response: ${errBody}`);
      } else {
        // HTTP error dari Tripay — log body untuk debug
        const errText = await res.text().catch(() => '(unreadable)');
        console.error(`[BloxFi] Tripay create transaction HTTP ${res.status}: ${errText.slice(0, 300)}`);
      }
    } catch (err) {
      console.error('[BloxFi] Tripay create transaction exception:', err instanceof Error ? err.message : err);
    }
  }

  // Mode sandbox — untuk testing sebelum API Key Tripay aktif
  const tripayMock = `T${order.invoiceCode.replace(/[^A-Z0-9]/g, '').slice(-10)}`;
  return {
    mode: 'sandbox',
    reference: `TPY-SBX-${tripayMock}`,
    paymentUrl: null,
    paymentQrUrl: null,
    paymentQrString: null,
    paymentPayCode: null,
    instruction: `Mode Sandbox Tripay (${channel.name}): Referensi ${tripayMock}. Gunakan tombol simulasi bayar di halaman invoice untuk menguji pengiriman otomatis sebelum mengisi API Key Tripay di VPS Coolify.`,
  };
}

// ─── Verifikasi signature Tripay ──────────────────────────────────────────────

export function verifyTripaySignature(
  rawBody: string,
  receivedSignature: string,
  privateKey: string
): boolean {
  if (!rawBody || !receivedSignature || !privateKey) return false;
  const expected = crypto
    .createHmac('sha256', privateKey)
    .update(rawBody)
    .digest('hex');
  return timingSafeStringCompare(expected, receivedSignature);
}
