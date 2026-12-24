/**
 * GET /api/admin/whatsapp/groups — List semua grup yang diikuti bot
 * POST /api/admin/whatsapp/groups — Pilih grup target notifikasi
 */
import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken, verifyAdminToken } from '@/lib/crypto';
import { updateWaConfig } from '@/lib/whatsapp/db';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const token = extractBearerToken(req);
  if (!verifyAdminToken(token)) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  }

  const { getWaGroups, isWaConnected } = await import('@/lib/whatsapp/client');

  if (!isWaConnected()) {
    return NextResponse.json({ error: 'Bot WhatsApp belum terhubung.' }, { status: 400 });
  }

  const groups = await getWaGroups();
  return NextResponse.json({ groups });
}

export async function POST(req: NextRequest) {
  const token = extractBearerToken(req);
  if (!verifyAdminToken(token)) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  }

  const body = (await req.json()) as {
    groupJid?: string;
    notifyNewOrder?: boolean;
    notifyComplete?: boolean;
  };

  if (!body.groupJid) {
    return NextResponse.json({ error: 'groupJid wajib diisi.' }, { status: 400 });
  }

  await updateWaConfig({
    group_jid: body.groupJid,
    ...(body.notifyNewOrder !== undefined && { notify_new_order: body.notifyNewOrder }),
    ...(body.notifyComplete !== undefined && { notify_complete: body.notifyComplete }),
  });

  // Kirim pesan selamat datang ke grup yang dipilih
  const { isWaConnected } = await import('@/lib/whatsapp/client');
  if (isWaConnected()) {
    const { formatWelcomeMessage } = await import('@/lib/whatsapp/format');
    const { getWaGroups } = await import('@/lib/whatsapp/client');
    const groups = await getWaGroups();
    const group = groups.find(g => g.jid === body.groupJid);

    if (group) {
      const { default: sock } = await import('@/lib/whatsapp/client').then(m => ({ default: m }));
      // Kirim welcome message via API internal
      void fetch(`${process.env.APP_URL || 'https://bloxfi.id'}/api/admin/whatsapp/send-welcome`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ groupJid: body.groupJid, groupName: group.name }),
      }).catch(() => null);
    }
  }

  return NextResponse.json({ saved: true, message: 'Grup notifikasi berhasil disimpan.' });
}
