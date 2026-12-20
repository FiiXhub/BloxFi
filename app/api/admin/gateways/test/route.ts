import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken, verifyAdminToken } from '@/lib/crypto';
import { testMidtransConnection, testTripayConnection } from '@/lib/payments';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { readDatabase } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const token = extractBearerToken(req);
  if (!verifyAdminToken(token)) {
    return NextResponse.json(
      { error: 'Sesi admin tidak valid atau sudah kedaluwarsa.' },
      { status: 401 }
    );
  }

  const rate = checkRateLimit('admin-gateway-test', getClientIp(req), 20, 5 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Terlalu banyak pengujian koneksi. Coba lagi dalam ${rate.retryAfterSeconds} detik.` },
      { status: 429 }
    );
  }

  try {
    const body = (await req.json()) as { gateway?: string };
    const db = await readDatabase();

    if (body.gateway === 'midtrans') {
      const result = await testMidtransConnection(db.settings);
      return NextResponse.json(result);
    }

    if (body.gateway === 'tripay') {
      const result = await testTripayConnection(db.settings);
      return NextResponse.json(result);
    }

    return NextResponse.json(
      { error: 'Parameter gateway harus midtrans atau tripay.' },
      { status: 400 }
    );
  } catch {
    return NextResponse.json(
      { error: 'Gagal menjalankan pengujian koneksi payment gateway.' },
      { status: 500 }
    );
  }
}
