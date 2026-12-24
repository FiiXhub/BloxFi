import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken, verifyAdminToken } from '@/lib/crypto';
import { getWaBotGroupMembers } from '@/lib/whatsapp/proxy';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  if (!verifyAdminToken(extractBearerToken(req))) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  }
  const data = await getWaBotGroupMembers();
  return NextResponse.json(data);
}
