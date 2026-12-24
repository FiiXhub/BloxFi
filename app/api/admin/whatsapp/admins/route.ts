import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken, verifyAdminToken } from '@/lib/crypto';
import { deleteWaBotAdmin, getWaBotAdmins, saveWaBotAdmin } from '@/lib/whatsapp/proxy';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  if (!verifyAdminToken(extractBearerToken(req))) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  }
  const data = await getWaBotAdmins();
  return NextResponse.json(data);
}

export async function POST(req: NextRequest) {
  if (!verifyAdminToken(extractBearerToken(req))) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  }
  const body = (await req.json()) as {
    phone?: string;
    name?: string;
    role?: 'super_admin' | 'order_admin';
    permissions?: string[];
  };
  if (!body.phone) {
    return NextResponse.json({ error: 'Nomor WhatsApp admin wajib diisi.' }, { status: 400 });
  }
  const data = await saveWaBotAdmin({
    phone: body.phone,
    name: body.name || 'Admin',
    role: body.role === 'super_admin' ? 'super_admin' : 'order_admin',
    permissions: Array.isArray(body.permissions) ? body.permissions : ['orders'],
  });
  return NextResponse.json(data);
}

export async function DELETE(req: NextRequest) {
  if (!verifyAdminToken(extractBearerToken(req))) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  }
  const phone = req.nextUrl.searchParams.get('phone') || '';
  if (!phone) {
    return NextResponse.json({ error: 'Parameter phone diperlukan.' }, { status: 400 });
  }
  const data = await deleteWaBotAdmin(phone);
  return NextResponse.json(data);
}
