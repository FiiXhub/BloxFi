import crypto from 'crypto';
import { decryptSecret, timingSafeStringCompare } from './crypto';
import type { OrderRecord, PaymentChannel, StoreSettings } from './types';

export interface PaymentCreationResult {
  mode: 'live' | 'sandbox';
  reference: string;
  paymentUrl: string | null;
  instruction: string;
}

export type KeySource = 'panel' | 'env' | 'none';

export function getMidtransServerKey(settings: StoreSettings): string | null {
  const panelKey = decryptSecret(settings.gateways.encryptedMidtransServerKey)?.trim();
  if (panelKey) return panelKey;
  const envKey = process.env.MIDTRANS_SERVER_KEY?.trim();
  return envKey || null;
}

export function getMidtransKeySource(settings: StoreSettings): KeySource {
  if (decryptSecret(settings.gateways.encryptedMidtransServerKey)?.trim()) {
    return 'panel';
  }
  if (process.env.MIDTRANS_SERVER_KEY?.trim()) {
    return 'env';
  }
  return 'none';
}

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

export async function testMidtransConnection(settings: StoreSettings): Promise<{
  ok: boolean;
  mode: 'production' | 'sandbox';
  source: KeySource;
  message: string;
}> {
  const mode = settings.gateways.midtransProduction ? 'production' : 'sandbox';
  const source = getMidtransKeySource(settings);
  const serverKey = getMidtransServerKey(settings);

  if (!serverKey) {
    return {
      ok: false,
      mode,
      source,
      message: 'Midtrans Server Key belum diisi. Masukkan Server Key lalu klik Simpan.',
    };
  }

  const baseUrl = settings.gateways.midtransProduction
    ? 'https://api.midtrans.com'
    : 'https://api.sandbox.midtrans.com';
  const basicAuth = Buffer.from(`${serverKey}:`).toString('base64');

  try {
    const res = await fetch(`${baseUrl}/v2/bloxfi-conn-probe-000/status`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Basic ${basicAuth}`,
      },
      signal: AbortSignal.timeout(9000),
    });

    if (res.status === 401 || res.status === 403) {
      return {
        ok: false,
        mode,
        source,
        message: `Midtrans ${mode === 'production' ? 'Production' : 'Sandbox'} menolak Server Key (HTTP ${res.status}). Periksa kesesuaian key dengan mode aktif.`,
      };
    }

    // Midtrans returns 404 (status_code 404) when authenticated cleanly for a probe order ID
    if (res.status === 404 || res.ok) {
      return {
        ok: true,
        mode,
        source,
        message: `Koneksi Midtrans ${mode === 'production' ? 'Production' : 'Sandbox'} terverifikasi aktif (Sumber: ${source === 'panel' ? 'Panel Admin' : 'ENV Server'}).`,
      };
    }

    return {
      ok: false,
      mode,
      source,
      message: `Midtrans mengembalikan status HTTP ${res.status}. Periksa kembali konfigurasi Anda.`,
    };
  } catch {
    return {
      ok: false,
      mode,
      source,
      message: 'Gagal menghubungi server Midtrans (timeout atau jaringan bermasalah).',
    };
  }
}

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
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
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

function mapTripayMethodCode(channelCode: string): string {
  const map: Record<string, string> = {
    QRIS_TRIPAY: 'QRIS',
    SHOPEEPAY_TRIPAY: 'SHOPEEPAY',
    DANA_TRIPAY: 'DANA',
    OVO_TRIPAY: 'OVO',
    MANDIRI_VA_TRIPAY: 'MANDIRIVA',
    ALFAMART_TRIPAY: 'ALFAMART',
  };
  return map[channelCode] || 'QRIS';
}

function mapMidtransEnabledPayments(channelCode: string): string[] {
  const map: Record<string, string[]> = {
    GOPAY_MIDTRANS: ['gopay', 'other_qris'],
    BCA_VA_MIDTRANS: ['bca_va'],
    BRI_VA_MIDTRANS: ['bri_va'],
    BNI_VA_MIDTRANS: ['bni_va'],
    INDOMARET_MIDTRANS: ['indomaret'],
  };
  return map[channelCode] || ['gopay', 'bca_va', 'bri_va', 'bni_va'];
}

export async function createGatewayPayment(
  order: OrderRecord,
  channel: PaymentChannel,
  settings: StoreSettings
): Promise<PaymentCreationResult> {
  const appUrl = (process.env.APP_URL || 'https://bloxfi.id').replace(
    /\/+$/,
    ''
  );

  // 1. Midtrans Snap Integration
  if (channel.gateway === 'midtrans') {
    const serverKey = getMidtransServerKey(settings);
    if (serverKey) {
      const endpoint = settings.gateways.midtransProduction
        ? 'https://app.midtrans.com/snap/v1/transactions'
        : 'https://app.sandbox.midtrans.com/snap/v1/transactions';

      const basicAuth = Buffer.from(`${serverKey}:`).toString('base64');

      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Authorization: `Basic ${basicAuth}`,
          },
          body: JSON.stringify({
            transaction_details: {
              order_id: order.invoiceCode,
              gross_amount: order.totalAmount,
            },
            enabled_payments: mapMidtransEnabledPayments(channel.code),
            customer_details: {
              first_name: order.robloxUsername,
              phone: order.customerWhatsapp,
              email: order.customerEmail || `${order.robloxUsername}@bloxfi.id`,
            },
            item_details: [
              {
                id: order.serviceType,
                price: order.subtotal,
                quantity: 1,
                name: order.itemName
                  ? `${order.gameName}: ${order.itemName}`.slice(0, 50)
                  : `Robux ${order.robuxAmount} (${order.serviceType})`.slice(0, 50),
              },
              ...(order.paymentFee > 0
                ? [
                    {
                      id: 'payment-fee',
                      price: order.paymentFee,
                      quantity: 1,
                      name: `Biaya ${channel.name}`.slice(0, 50),
                    },
                  ]
                : []),
            ],
            callbacks: {
              finish: `${appUrl}/invoice/${order.invoiceCode}`,
            },
          }),
          signal: AbortSignal.timeout(10000),
        });

        if (res.ok) {
          const data = (await res.json()) as {
            token?: string;
            redirect_url?: string;
          };
          if (data.redirect_url) {
            return {
              mode: 'live',
              reference: data.token || order.invoiceCode,
              paymentUrl: data.redirect_url,
              instruction: `Selesaikan pembayaran melalui halaman Midtrans (${channel.name}). Pesanan diproses otomatis segera setelah terkonfirmasi.`,
            };
          }
        }
      } catch {
        // Fallback cleanly to sandbox checkout if gateway unreachable
      }
    }

    const vaMock = `8077${order.invoiceCode.replace(/\D/g, '').slice(-10).padStart(10, '0')}`;
    return {
      mode: 'sandbox',
      reference: `MID-SBX-${order.invoiceCode}`,
      paymentUrl: null,
      instruction: channel.code.includes('VA')
        ? `Mode Sandbox Midtrans: Gunakan kode Virtual Account ${vaMock} atau klik tombol simulasi bayar di halaman invoice untuk menguji alur otomatis.`
        : `Mode Sandbox Midtrans (${channel.name}): Scan QR / konfirmasi pembayaran uji coba di halaman invoice untuk memicu webhook otomatis.`,
    };
  }

  // 2. Tripay Closed Payment Integration
  const { apiKey, privateKey, merchantCode } = getTripayCredentials(settings);
  if (apiKey && privateKey && merchantCode) {
    const endpoint = settings.gateways.tripayProduction
      ? 'https://tripay.co.id/api/transaction/create'
      : 'https://tripay.co.id/api-sandbox/transaction/create';

    const signature = crypto
      .createHmac('sha256', privateKey)
      .update(`${merchantCode}${order.invoiceCode}${order.totalAmount}`)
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
          amount: order.totalAmount,
          customer_name: order.robloxUsername,
          customer_email:
            order.customerEmail || `${order.robloxUsername}@bloxfi.id`,
          customer_phone: order.customerWhatsapp,
          order_items: [
            {
              sku: order.serviceType,
              name: order.itemName
                ? `${order.gameName} - ${order.itemName}`
                : `${order.robuxAmount} Robux (${order.serviceType})`,
              price: order.totalAmount,
              quantity: 1,
            },
          ],
          return_url: `${appUrl}/invoice/${order.invoiceCode}`,
          expired_time: Math.floor(Date.now() / 1000) + 60 * 60 * 3,
          signature,
        }),
        signal: AbortSignal.timeout(10000),
      });

      if (res.ok) {
        const json = (await res.json()) as {
          success?: boolean;
          data?: {
            reference?: string;
            checkout_url?: string;
            pay_code?: string;
          };
        };
        if (json.success && json.data?.checkout_url) {
          return {
            mode: 'live',
            reference: json.data.reference || order.invoiceCode,
            paymentUrl: json.data.checkout_url,
            instruction: json.data.pay_code
              ? `Kode Bayar Tripay: ${json.data.pay_code}. Selesaikan pembayaran melalui halaman checkout Tripay.`
              : `Selesaikan pembayaran melalui halaman Tripay (${channel.name}). Pengiriman Robux berjalan otomatis setelah status PAID.`,
          };
        }
      }
    } catch {
      // Fallback cleanly to sandbox checkout if gateway unreachable
    }
  }

  const tripayMock = `T${order.invoiceCode.replace(/[^A-Z0-9]/g, '').slice(-10)}`;
  return {
    mode: 'sandbox',
    reference: `TPY-SBX-${tripayMock}`,
    paymentUrl: null,
    instruction: `Mode Sandbox Tripay (${channel.name}): Referensi ${tripayMock}. Gunakan tombol simulasi bayar di halaman invoice untuk menguji pengiriman otomatis sebelum mengisi API Key Tripay di VPS Coolify.`,
  };
}

export function verifyMidtransSignature(params: {
  orderId: string;
  statusCode: string;
  grossAmount: string;
  signatureKey: string;
  serverKey: string;
}): boolean {
  const expected = crypto
    .createHash('sha512')
    .update(
      `${params.orderId}${params.statusCode}${params.grossAmount}${params.serverKey}`
    )
    .digest('hex');
  return timingSafeStringCompare(expected, params.signatureKey);
}

export function verifyTripaySignature(
  rawBody: string,
  receivedSignature: string,
  privateKey: string
): boolean {
  const expected = crypto
    .createHmac('sha256', privateKey)
    .update(rawBody)
    .digest('hex');
  return timingSafeStringCompare(expected, receivedSignature);
}
