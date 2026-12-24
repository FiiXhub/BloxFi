/**
 * GET /api/admin/whatsapp/status — Status koneksi WhatsApp Bot
 * DELETE /api/admin/whatsapp/status — Putus koneksi + hapus session
 */
import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken, verifyAdminToken } from '@/lib/crypto';
import { getWaStatus } from '@/lib/whatsapp/client';
import { getWaConfig } from '@/lib/whatsapp/db';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const token = extractBearerToken(req);
  if (!verifyAdminToken(token)) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  }

  const { status, qr, pairingCode } = getWaStatus();
  const config = await getWaConfig();

  return NextResponse.json({
    status,
    qrCode: qr,
    pairingCode,
    botPhone: config.bot_phone,
    groupJid: config.group_jid,
    notifyNewOrder: config.notify_new_order,
    notifyComplete: config.notify_complete,
    isConnected: config.is_connected,
    connectedAt: config.connected_at,
  });
}

export async function DELETE(req: NextRequest) {
  const token = extractBearerToken(req);
  if (!verifyAdminToken(token)) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  }

  const { disconnectWa } = await import('@/lib/whatsapp/client');
  await disconnectWa();

  return NextResponse.json({ disconnected: true, message: 'WhatsApp Bot berhasil diputus dan session dihapus.' });
}
