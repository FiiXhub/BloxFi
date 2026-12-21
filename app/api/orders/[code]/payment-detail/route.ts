/**
 * GET /api/orders/[code]/payment-detail
 *
 * Fetch detail transaksi dari Tripay API (server-side agar API key tidak
 * terekspos ke client), kembalikan data yang dibutuhkan untuk render
 * payment UI di halaman invoice BloxFi.
 *
 * Response:
 * - type: 'qris' | 'va' | 'ewallet' | 'retail' | 'sandbox'
 * - qrUrl / qrString — untuk QRIS
 * - payCode — untuk VA, e-wallet deeplink, retail code
 * - bankName / accountNumber — untuk VA
 * - expiredAt — ISO string
 * - amount — total yang harus dibayar
 * - status — 'UNPAID' | 'PAID' | 'EXPIRED' | 'FAILED'
 * - instructions — langkah-langkah pembayaran (array string)
 */

import { NextRequest, NextResponse } from 'next/server';
import { getTripayCredentials } from '@/lib/payments';
import { readDatabase } from '@/lib/store';

export const dynamic = 'force-dynamic';

// Tripay API transaction detail response shape (fields that matter to us)
interface TripayTransactionDetail {
  reference: string;
  merchant_ref: string;
  payment_method: string;
  payment_name: string;
  total_amount: number;
  fee_merchant: number;
  fee_customer: number;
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

function classifyChannel(method: string): 'qris' | 'va' | 'ewallet' | 'retail' {
  const m = method.toUpperCase();
  if (m === 'QRIS') return 'qris';
  if (m.includes('VA') || m.includes('VIRTUAL') || m === 'MANDIRIVA' ||
      m === 'BCAVA' || m === 'BRIVA' || m === 'BNIVA' || m === 'BSIVA' ||
      m === 'PERMATAVA' || m === 'CIMBVA' || m === 'SMSVA') return 'va';
  if (m === 'ALFAMART' || m === 'INDOMARET') return 'retail';
  return 'ewallet';
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const invoiceCode = decodeURIComponent(code).trim().toUpperCase();

  // Load order dari DB
  const db = await readDatabase();
  const order = db.orders.find(
    (o) => o.invoiceCode.toUpperCase() === invoiceCode
  );

  if (!order) {
    return NextResponse.json({ error: 'Invoice tidak ditemukan.' }, { status: 404 });
  }

  // Hanya perlu detail pembayaran saat masih pending
  if (order.status !== 'pending_payment') {
    return NextResponse.json({ error: 'Pembayaran sudah tidak aktif.' }, { status: 400 });
  }

  // Mode sandbox — kembalikan data mock tanpa hit API Tripay
  if (order.paymentMode === 'sandbox') {
    return NextResponse.json({
      type: 'sandbox',
      status: 'UNPAID',
      amount: order.totalAmount,
      expiredAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      reference: order.paymentReference,
      channelName: order.paymentChannelName,
      instructions: ['Ini adalah mode Sandbox (testing). Gunakan tombol "Simulasi Bayar" di bawah untuk mensimulasikan pembayaran.'],
    });
  }

  // Production — fetch dari Tripay API
  const { apiKey } = getTripayCredentials(db.settings);
  if (!apiKey) {
    return NextResponse.json({ error: 'Konfigurasi Tripay belum lengkap.' }, { status: 503 });
  }

  const endpoint = db.settings.gateways.tripayProduction
    ? `https://tripay.co.id/api/transaction/detail?reference=${encodeURIComponent(order.paymentReference)}`
    : `https://tripay.co.id/api-sandbox/transaction/detail?reference=${encodeURIComponent(order.paymentReference)}`;

  try {
    const res = await fetch(endpoint, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(10000),
      cache: 'no-store',
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: `Tripay API error (HTTP ${res.status}).` },
        { status: 502 }
      );
    }

    const json = (await res.json()) as TripayDetailResponse;

    if (!json.success || !json.data) {
      return NextResponse.json(
        { error: json.message || 'Gagal mengambil detail dari Tripay.' },
        { status: 502 }
      );
    }

    const d = json.data;
    const type = classifyChannel(d.payment_method);

    // Flatten instructions jadi array string agar mudah di-render
    const instructions: string[] = [];
    if (d.instructions) {
      for (const block of d.instructions) {
        for (const step of block.steps ?? []) {
          instructions.push(step);
        }
      }
    }

    return NextResponse.json({
      type,
      status: d.status,
      amount: d.total_amount,
      expiredAt: new Date(d.expired_time * 1000).toISOString(),
      reference: d.reference,
      channelName: d.payment_name,
      // QRIS
      qrUrl: d.qr_url ?? null,
      qrString: d.qr_string ?? null,
      // VA / retail / ewallet
      payCode: d.pay_code ?? null,
      // Deeplink checkout URL (untuk e-wallet mobile)
      checkoutUrl: d.checkout_url ?? null,
      instructions,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'unknown';
    return NextResponse.json(
      { error: `Gagal menghubungi Tripay: ${msg}` },
      { status: 503 }
    );
  }
}
