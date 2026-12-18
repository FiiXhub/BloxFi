import { NextRequest, NextResponse } from 'next/server';
import { lookupRobloxUser } from '@/lib/roblox-fulfillment';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const username = req.nextUrl.searchParams.get('username') || '';
  if (!username.trim()) {
    return NextResponse.json(
      { found: false, error: 'Masukkan username Roblox terlebih dahulu.' },
      { status: 400 }
    );
  }

  const result = await lookupRobloxUser(username);
  return NextResponse.json(result);
}
