import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken, verifyAdminToken } from '@/lib/crypto';
import { getWaBotGroups, selectWaBotGroup } from '@/lib/whatsapp/proxy';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  if (!verifyAdminToken(extractBearerToken(req)))
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  const data = await getWaBotGroups();
  return NextResponse.json(data);
}

export async function POST(req: NextRequest) {
  if (!verifyAdminToken(extractBearerToken(req)))
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  const { groupJid, groupName, groupType } = (await req.json()) as {
    groupJid?: string;
    groupName?: string;
    groupType?: 'order' | 'expired';
  };
  if (!groupJid) return NextResponse.json({ error: 'groupJid diperlukan.' }, { status: 400 });
  const data = await selectWaBotGroup(groupJid, groupName, groupType === 'expired' ? 'expired' : 'order');
  return NextResponse.json(data);
}
