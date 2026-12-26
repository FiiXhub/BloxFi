/**
 * GET /api/orders/[code]/payment-detail
 *
 * Mengembalikan detail pembayaran dari data yang sudah disimpan saat
 * order dibuat (paymentQrString, paymentQrUrl, paymentPayCode, dll).
 *
 * qr_string disimpan saat Tripay /transaction/create response — itulah
 * satu-satunya sumber yang mengembalikan qr_string aktif dari Tripay.
 * Endpoint /transaction/detail SELALU mengembalikan qr_string: null.
 */

import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { readDatabase } from '@/lib/store';

export const dynamic = 'force-dynamic';

function classifyChannel(code: string): 'qris' | 'va' | 'ewallet' | 'retail' {
  const m = (code || '').toUpperCase().replace('_TRIPAY', '');
  if (m === 'QRIS' || m === 'QRIS2' || m.startsWith('QRIS')) return 'qris';
  if (
    m.includes('VA') ||
    m === 'MANDIRIVA' ||
    m === 'BCAVA' ||
    m === 'BRIVA' ||
    m === 'BNIVA' ||
    m === 'BSIVA' ||
    m === 'PERMATAVA' ||
    m === 'CIMBVA' ||
    m === 'SMSVA'
  )
    return 'va';
  if (m === 'ALFAMART' || m === 'INDOMARET') return 'retail';
  return 'ewallet';
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const rate = checkRateLimit('payment-detail', getClientIp(req), 60, 5 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Terlalu banyak permintaan. Coba lagi dalam ${rate.retryAfterSeconds} detik.` },
      { status: 429 }
    );
  }
  const { code } = await context.params;
  const invoiceCode = decodeURIComponent(code).trim().toUpperCase();

  const db = await readDatabase();
  const order = db.orders.find(
    (o) => o.invoiceCode.toUpperCase() === invoiceCode
  );

  if (!order) {
    return NextResponse.json(
      { error: 'Invoice tidak ditemukan.' },
      { status: 404 }
    );
  }

  if (order.status !== 'pending_payment') {
    return NextResponse.json(
      { error: 'Pembayaran sudah tidak aktif.' },
      { status: 400 }
    );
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
      qrString: null,
      payCode: null,
      checkoutUrl: null,
      instructions: [
        'Mode Sandbox (testing). Gunakan tombol Simulasi Bayar di bawah.',
      ],
    });
  }

  // ── Production: baca dari data yang disimpan saat order dibuat ──────────
  // qr_string DAN qr_url disimpan dari response Tripay /transaction/create.
  // Tripay /transaction/detail TIDAK mengembalikan qr_string (selalu null).

  const qrString = order.paymentQrString ?? null;
  const qrUrl = order.paymentQrUrl ?? null;
  const payCode = order.paymentPayCode ?? null;
  const checkoutUrl = order.paymentUrl ?? null;

  // Hitung expiredAt dari waktu order dibuat + 1 jam
  const createdTs = new Date(order.createdAt).getTime();
  const expiredAt = new Date(createdTs + 60 * 60 * 1000).toISOString();

  return NextResponse.json({
    type,
    status: 'UNPAID',
    amount: order.totalAmount,
    expiredAt,
    reference: order.paymentReference,
    channelName: order.paymentChannelName,
    qrUrl,
    qrString,
    payCode,
    checkoutUrl,
    // Instruksi dari paymentInstruction yang sudah disimpan
    instructions: order.paymentInstruction
      ? [order.paymentInstruction]
      : [],
  });
}
