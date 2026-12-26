import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { getPublicStorefrontData } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const rate = checkRateLimit('storefront-get', getClientIp(req), 120, 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Terlalu banyak permintaan. Mohon tunggu sebentar.' },
      { status: 429 }
    );
  }
  const data = await getPublicStorefrontData();
  return NextResponse.json(data);
}
