import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken, verifyAdminToken } from '@/lib/crypto';
import { selectWaBotGroup } from '@/lib/whatsapp/proxy';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (!verifyAdminToken(extractBearerToken(req)))
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  const { groupJid, groupName } = (await req.json()) as { groupJid?: string; groupName?: string };
  if (!groupJid) return NextResponse.json({ error: 'groupJid diperlukan.' }, { status: 400 });
  await selectWaBotGroup(groupJid, groupName);
  return NextResponse.json({ sent: true });
}
