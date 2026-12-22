/**
 * GET /api/orders/[code]/payment-detail
 *
 * Fetch detail transaksi dari Tripay API server-side.
 * Selalu hit Tripay /transaction/detail untuk mendapat data terbaru
 * termasuk qr_url, pay_code, expired_time, dsb.
 */

import { NextRequest, NextResponse } from 'next/server';
import { getTripayCredentials } from '@/lib/payments';
import { readDatabase } from '@/lib/store';

export const dynamic = 'force-dynamic';

interface TripayTransactionDetail {
  reference: string;
  merchant_ref: string;
  payment_method: string;
  payment_name: string;
  total_amount: number;
  status: 'UNPAID' | 'PAID' | 'EXPIRED' | 'FAILED' | 'REFUND';
  expired_time: number;
  qr_url?: string;
  qr_string?: string;
  pay_code?: string;
  checkout_url?: string;
  instructions?: Array<{ title: string; steps: string[] }>;
}

interface TripayDetailResponse {
  success: boolean;
  message?: string;
  data?: TripayTransactionDetail;
}

function classifyChannel(code: string): 'qris' | 'va' | 'ewallet' | 'retail' {
  const m = (code || '').toUpperCase().replace('_TRIPAY', '');
  if (m === 'QRIS') return 'qris';
  if (m.includes('VA') || m === 'MANDIRIVA' || m === 'BCAVA' ||
      m === 'BRIVA' || m === 'BNIVA' || m === 'BSIVA' ||
      m === 'PERMATAVA' || m === 'CIMBVA' || m === 'SMSVA') return 'va';
  if (m === 'ALFAMART' || m === 'INDOMARET') return 'retail';
  return 'ewallet';
}

function buildFallback(order: {
  paymentChannelCode: string;
  totalAmount: number;
  paymentReference: string;
  paymentChannelName: string;
  paymentUrl: string | null;
}, msg: string) {
  return NextResponse.json({
    type: classifyChannel(order.paymentChannelCode),
    status: 'UNPAID',
    amount: order.totalAmount,
    expiredAt: new Date(Date.now() + 55 * 60 * 1000).toISOString(),
    reference: order.paymentReference,
    channelName: order.paymentChannelName,
    qrUrl: null,
    qrString: null,
    payCode: null,
    checkoutUrl: order.paymentUrl ?? null,
    instructions: [msg],
  });
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const invoiceCode = decodeURIComponent(code).trim().toUpperCase();

  const db = await readDatabase();
  const order = db.orders.find(o => o.invoiceCode.toUpperCase() === invoiceCode);

  if (!order) {
    return NextResponse.json({ error: 'Invoice tidak ditemukan.' }, { status: 404 });
  }

  if (order.status !== 'pending_payment') {
    return NextResponse.json({ error: 'Pembayaran sudah tidak aktif.' }, { status: 400 });
  }

  // ── Mode sandbox ──────────────────────────────────────────────────────────
  if (order.paymentMode === 'sandbox') {
    return NextResponse.json({
      type: 'sandbox',
      status: 'UNPAID',
      amount: order.totalAmount,
      expiredAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      reference: order.paymentReference,
      channelName: order.paymentChannelName,
      qrUrl: null,
      qrString: null,
      payCode: null,
      checkoutUrl: null,
      instructions: ['Mode Sandbox (testing). Gunakan tombol Simulasi Bayar di bawah.'],
    });
  }

  // ── Production: selalu fetch dari Tripay /transaction/detail ─────────────
  // Tripay mengembalikan qr_url, qr_string, pay_code di endpoint ini
  const { apiKey } = getTripayCredentials(db.settings);
  if (!apiKey) {
    return buildFallback(order, 'Konfigurasi Tripay belum lengkap. Hubungi admin.');
  }

  const endpoint = db.settings.gateways.tripayProduction
    ? `https://tripay.co.id/api/transaction/detail?reference=${encodeURIComponent(order.paymentReference)}`
    : `https://tripay.co.id/api-sandbox/transaction/detail?reference=${encodeURIComponent(order.paymentReference)}`;

  try {
    const res = await fetch(endpoint, {
      headers: { Authorization: `Bearer ${apiKey}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(10000),
      cache: 'no-store',
    });

    if (!res.ok) {
      console.error(`[BloxFi] Tripay detail HTTP ${res.status} for ${order.paymentReference}`);
      return buildFallback(order, 'Gagal mengambil data dari Tripay. Coba refresh halaman.');
    }

    const json = (await res.json()) as TripayDetailResponse;

    if (!json.success || !json.data) {
      console.error(`[BloxFi] Tripay detail API gagal: ${json.message ?? 'unknown'}`);
      return buildFallback(order, json.message ?? 'Gagal mengambil detail pembayaran.');
    }

    const d = json.data;

    // Flatten instructions
    const instructions: string[] = [];
    if (d.instructions) {
      for (const block of d.instructions) {
        for (const step of block.steps ?? []) {
          // Strip HTML tags dari instruksi Tripay
          instructions.push(step.replace(/<[^>]*>/g, ''));
        }
      }
    }

    // qr_url: dari Tripay detail API langsung
    // Jika tidak ada qr_url tapi ada checkout_url, kita kirim checkout_url
    // agar PaymentEmbed bisa embed sebagai iframe
    const qrUrl = d.qr_url || null;
    const checkoutUrl = d.checkout_url || order.paymentUrl || null;

    return NextResponse.json({
      type: classifyChannel(d.payment_method),
      status: d.status,
      amount: d.total_amount,
      expiredAt: new Date(d.expired_time * 1000).toISOString(),
      reference: d.reference,
      channelName: d.payment_name,
      qrUrl,
      qrString: d.qr_string ?? null,
      payCode: d.pay_code ?? null,
      checkoutUrl,
      instructions,
    });

  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[BloxFi] payment-detail exception: ${msg}`);
    return buildFallback(order, 'Koneksi ke Tripay gagal. Refresh halaman dalam beberapa detik.');
  }
}
