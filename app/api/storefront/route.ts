import { NextResponse } from 'next/server';
import { getPublicStorefrontData } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function GET() {
  const data = await getPublicStorefrontData();
  return NextResponse.json(data);
}
