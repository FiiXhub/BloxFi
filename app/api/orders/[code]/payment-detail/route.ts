/**
 * GET /api/orders/[code]/payment-detail
 *
 * Mengembalikan detail pembayaran untuk halaman invoice BloxFi.
 * Data diambil dari OrderRecord di DB (disimpan saat order dibuat),
 * dengan fallback ke Tripay API jika field QR belum ada (order lama).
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

  const type = classifyChannel(order.paymentChannelCode);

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
      payCode: null,
      checkoutUrl: null,
      instructions: ['Ini adalah mode Sandbox (testing). Gunakan tombol "Simulasi Bayar" di bawah untuk mensimulasikan pembayaran.'],
    });
  }

  // ── Coba ambil dari DB order dulu (data disimpan saat create) ─────────────
  // Field paymentQrUrl dan paymentPayCode ada di order baru
  const hasStoredData =
    order.paymentQrUrl !== undefined ||
    order.paymentPayCode !== undefined;

  if (hasStoredData) {
    const qrUrl = order.paymentQrUrl ?? null;
    const payCode = order.paymentPayCode ?? null;
    const expiredAt = new Date(Date.now() + 55 * 60 * 1000).toISOString();

    // Jika ada QR URL, kembalikan langsung tanpa hit Tripay API
    if (qrUrl || payCode) {
      return NextResponse.json({
        type,
        status: 'UNPAID',
        amount: order.totalAmount,
        expiredAt,
        reference: order.paymentReference,
        channelName: order.paymentChannelName,
        qrUrl,
        qrString: null,
        payCode,
        checkoutUrl: order.paymentUrl ?? null,
        instructions: [],
      });
    }
  }

  // ── Fallback: fetch dari Tripay API (untuk order lama atau data kosong) ───
  const { apiKey } = getTripayCredentials(db.settings);
  if (!apiKey) {
    return NextResponse.json({ error: 'Konfigurasi Tripay belum lengkap.' }, { status: 503 });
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
      // Kembalikan data minimal dari DB order agar page tidak crash
      return NextResponse.json({
        type,
        status: 'UNPAID',
        amount: order.totalAmount,
        expiredAt: new Date(Date.now() + 55 * 60 * 1000).toISOString(),
        reference: order.paymentReference,
        channelName: order.paymentChannelName,
        qrUrl: null,
        payCode: null,
        checkoutUrl: order.paymentUrl ?? null,
        instructions: ['Hubungi CS BloxFi jika QR code tidak muncul dalam 1 menit.'],
      });
    }

    const json = (await res.json()) as TripayDetailResponse;

    if (!json.success || !json.data) {
      return NextResponse.json({
        type,
        status: 'UNPAID',
        amount: order.totalAmount,
        expiredAt: new Date(Date.now() + 55 * 60 * 1000).toISOString(),
        reference: order.paymentReference,
        channelName: order.paymentChannelName,
        qrUrl: null,
        payCode: null,
        checkoutUrl: order.paymentUrl ?? null,
        instructions: [],
      });
    }

    const d = json.data;

    const instructions: string[] = [];
    if (d.instructions) {
      for (const block of d.instructions) {
        for (const step of block.steps ?? []) {
          instructions.push(step);
        }
      }
    }

    return NextResponse.json({
      type: classifyChannel(d.payment_method),
      status: d.status,
      amount: d.total_amount,
      expiredAt: new Date(d.expired_time * 1000).toISOString(),
      reference: d.reference,
      channelName: d.payment_name,
      qrUrl: d.qr_url ?? null,
      qrString: d.qr_string ?? null,
      payCode: d.pay_code ?? null,
      checkoutUrl: d.checkout_url ?? null,
      instructions,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'unknown';
    console.error(`[BloxFi] payment-detail fetch error: ${msg}`);
    // Kembalikan data minimal agar halaman tidak crash
    return NextResponse.json({
      type,
      status: 'UNPAID',
      amount: order.totalAmount,
      expiredAt: new Date(Date.now() + 55 * 60 * 1000).toISOString(),
      reference: order.paymentReference,
      channelName: order.paymentChannelName,
      qrUrl: null,
      payCode: null,
      checkoutUrl: order.paymentUrl ?? null,
      instructions: ['Koneksi ke Tripay gagal. Coba refresh halaman ini.'],
    });
  }
}
