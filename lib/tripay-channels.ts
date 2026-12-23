/**
 * BloxFi — Tripay live channel sync.
 *
 * Menarik daftar kanal pembayaran aktif langsung dari Tripay API
 * (endpoint merchant/payment-channel) dan memetakannya ke PaymentChannel[].
 *
 * Cache in-memory 5 menit agar tidak membebani Tripay API setiap request.
 * Jika Tripay API gagal (timeout, kredensial belum diisi, dsb.), fungsi
 * mengembalikan null sehingga caller dapat fallback ke data DB / default.
 */

import type { PaymentChannel } from './types';
import type { StoreSettings } from './types';
import { getTripayCredentials } from './payments';

// ─── Tripay API response shape ────────────────────────────────────────────────

interface TripayChannelItem {
  group: string;
  code: string;
  name: string;
  type: string;
  fee_customer: {
    flat: number;
    percent: number;
  };
  active: boolean;
  minimum_fee: number;
}

interface TripayChannelResponse {
  success: boolean;
  message?: string;
  data?: TripayChannelItem[];
}

// ─── Code-mapping: Tripay code → kode internal BloxFi ────────────────────────
// Tripay mengirim code seperti "QRIS", "SHOPEEPAY", "MANDIRIVA", dll.
// BloxFi menyimpan sebagai "QRIS_TRIPAY", "SHOPEEPAY_TRIPAY", dsb.

const TRIPAY_TO_BLOXFI: Record<string, string> = {
  QRIS:        'QRIS_TRIPAY',
  QRIS2:       'QRIS2_TRIPAY',   // Tripay QRIS versi 2
  SHOPEEPAY:   'SHOPEEPAY_TRIPAY',
  DANA:        'DANA_TRIPAY',
  OVO:         'OVO_TRIPAY',
  MANDIRIVA:   'MANDIRI_VA_TRIPAY',
  ALFAMART:    'ALFAMART_TRIPAY',
  ALFAMIDI:    'ALFAMART_TRIPAY',   // Alfamidi share code dengan Alfamart
  INDOMARET:   'INDOMARET_TRIPAY',
  BRIVA:        'BRI_VA_TRIPAY',
  BCAVA:        'BCA_VA_TRIPAY',
  BNIVA:        'BNI_VA_TRIPAY',
  BSIVA:        'BSI_VA_TRIPAY',
  PERMATAVA:    'PERMATA_VA_TRIPAY',
  CIMBVA:       'CIMB_VA_TRIPAY',
  SMSVA:        'SAMPOERNA_VA_TRIPAY',
  LINKAJA:      'LINKAJA_TRIPAY',
  GOPAY:        'GOPAY_TRIPAY',
};

// ─── Group mapping: Tripay group name → BloxFi group ─────────────────────────

function mapGroup(tripayGroup: string): PaymentChannel['group'] {
  const g = tripayGroup.toUpperCase();
  if (g.includes('VIRTUAL') || g.includes('TRANSFER') || g === 'TRANSFER BANK') {
    return 'Virtual Account';
  }
  if (
    g.includes('RETAIL') ||
    g.includes('CONVENIENCE') ||
    g.includes('MINIMARKET') ||
    g.includes('GERAI')
  ) {
    return 'Gerai Retail';
  }
  // Default: QRIS & E-Wallet
  return 'QRIS & E-Wallet';
}

// ─── In-memory cache ──────────────────────────────────────────────────────────

interface CacheEntry {
  channels: PaymentChannel[];
  fetchedAt: number; // Date.now()
}

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 menit
let _cache: CacheEntry | null = null;
// Cache key bergantung pada merchant code agar beda merchant tidak sharing cache
let _cacheKey = '';

// ─── Main function ────────────────────────────────────────────────────────────

/**
 * Mengambil kanal pembayaran langsung dari Tripay API.
 *
 * @returns PaymentChannel[] jika berhasil, null jika gagal (credential belum diisi,
 *          API error, timeout, dsb.)
 */
export async function fetchTripayLiveChannels(
  settings: StoreSettings
): Promise<PaymentChannel[] | null> {
  const { apiKey, merchantCode } = getTripayCredentials(settings);

  // Belum ada credential → tidak bisa fetch, kembalikan null
  if (!apiKey || !merchantCode) return null;

  const cacheKey = `${merchantCode}:${settings.gateways.tripayProduction ? 'prod' : 'sbx'}`;

  // Pakai cache jika masih fresh
  if (
    _cache &&
    _cacheKey === cacheKey &&
    Date.now() - _cache.fetchedAt < CACHE_TTL_MS
  ) {
    return _cache.channels;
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
      // Timeout 8 detik — cukup untuk Tripay, tidak memblokir SSR terlalu lama
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      console.warn(`[BloxFi] Tripay channel API HTTP ${res.status} — menggunakan fallback.`);
      return null;
    }

    const json = (await res.json()) as TripayChannelResponse;

    if (!json.success || !Array.isArray(json.data)) {
      console.warn(`[BloxFi] Tripay channel API sukses=false: ${json.message ?? 'unknown'}`);
      return null;
    }

    const channels: PaymentChannel[] = json.data
      .filter((item) => item.active)
      .map((item): PaymentChannel => {
        const bloxfiCode = TRIPAY_TO_BLOXFI[item.code] ?? `${item.code}_TRIPAY`;
        const group = mapGroup(item.group);
        // VA Tripay memiliki minimum transaksi Rp 10.000 (kebijakan global Tripay)
        const minAmount = group === 'Virtual Account' ? 10000 : 0;
        return {
          code:       bloxfiCode,
          name:       item.name,
          group,
          gateway:    'tripay',
          feeFlat:    item.fee_customer?.flat    ?? 0,
          feePercent: item.fee_customer?.percent ?? 0,
          feeMin:     item.minimum_fee           ?? 0,
          minAmount,
          enabled:    true,
        };
      });

    // Deduplicate berdasarkan code (Alfamidi bisa overlap dengan Alfamart)
    const seen = new Set<string>();
    const unique = channels.filter((c) => {
      if (seen.has(c.code)) return false;
      seen.add(c.code);
      return true;
    });

    // Simpan ke cache
    _cache = { channels: unique, fetchedAt: Date.now() };
    _cacheKey = cacheKey;

    return unique;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[BloxFi] Tripay channel fetch gagal: ${msg} — menggunakan fallback.`);
    return null;
  }
}

/**
 * Invalidasi cache secara paksa.
 * Dipanggil setelah admin mengubah credential Tripay di panel.
 */
export function invalidateTripayChannelCache(): void {
  _cache = null;
  _cacheKey = '';
}
