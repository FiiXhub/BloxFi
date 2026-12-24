import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken, verifyAdminToken } from '@/lib/crypto';
import { connectWaBot } from '@/lib/whatsapp/proxy';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (!verifyAdminToken(extractBearerToken(req)))
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });

  const body = (await req.json()) as { method?: string; phone?: string };
  if (!body.method || !['qr', 'pairing'].includes(body.method))
    return NextResponse.json({ error: 'Method harus qr atau pairing.' }, { status: 400 });
  if (body.method === 'pairing' && !body.phone)
    return NextResponse.json({ error: 'Nomor WhatsApp wajib diisi.' }, { status: 400 });

  const data = await connectWaBot(body.method as 'qr'|'pairing', body.phone);
  return NextResponse.json(data);
}
