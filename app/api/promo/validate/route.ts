import { NextRequest, NextResponse } from 'next/server';
import { validateAndCalculatePromo } from '@/lib/promo';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { readDatabase } from '@/lib/store';
import type { ServiceType } from '@/lib/types';

export const dynamic = 'force-dynamic';

const VALID_SERVICES: ServiceType[] = [
  'robux_username',
  'robux_5hari',
  'robux_instan',
  'item_game',
];

export async function POST(req: NextRequest) {
  const rate = checkRateLimit('promo-validate', getClientIp(req), 40, 5 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Terlalu banyak percobaan. Coba lagi dalam ${rate.retryAfterSeconds} detik.` },
      { status: 429 }
    );
  }

  try {
    const body = (await req.json()) as {
      code?: string;
      serviceType?: ServiceType;
      subtotal?: number;
    };

    const serviceType = body.serviceType;
    const subtotal = Number(body.subtotal) || 0;
    if (!serviceType || !VALID_SERVICES.includes(serviceType) || subtotal <= 0) {
      return NextResponse.json(
        { error: 'Pilih paket atau item terlebih dahulu sebelum memakai kode promo.' },
        { status: 400 }
      );
    }

    const db = await readDatabase();
    const result = validateAndCalculatePromo(
      db.settings.promoCodes,
      body.code || '',
      serviceType,
      subtotal
    );

    if (!result.valid || !result.promo) {
      return NextResponse.json({ valid: false, error: result.error }, { status: 400 });
    }

    return NextResponse.json({
      valid: true,
      code: result.promo.code,
      description: result.promo.description || '',
      discountType: result.promo.discountType,
      discountValue: result.promo.discountValue,
      discountAmount: result.discountAmount,
      finalSubtotal: result.finalSubtotal,
    });
  } catch {
    return NextResponse.json({ error: 'Gagal memvalidasi kode promo.' }, { status: 500 });
  }
}
