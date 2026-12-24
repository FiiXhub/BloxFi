import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken, verifyAdminToken } from '@/lib/crypto';
import { getWaBotStatus, disconnectWaBot } from '@/lib/whatsapp/proxy';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  if (!verifyAdminToken(extractBearerToken(req)))
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  const data = await getWaBotStatus();
  return NextResponse.json(data);
}

export async function DELETE(req: NextRequest) {
  if (!verifyAdminToken(extractBearerToken(req)))
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  const data = await disconnectWaBot();
  return NextResponse.json(data);
}
