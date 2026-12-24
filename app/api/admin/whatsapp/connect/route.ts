/**
 * POST /api/admin/whatsapp/connect
 *
 * Memulai koneksi WhatsApp Bot.
 * Body: { method: 'qr' | 'pairing', phone?: string }
 *
 * Untuk QR: kembalikan QR string langsung (akan di-render jadi gambar di client)
 * Untuk Pairing Code: kembalikan 8-digit code
 *
 * Gunakan Server-Sent Events (SSE) untuk streaming update QR yang refresh.
 */
import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken, verifyAdminToken } from '@/lib/crypto';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const token = extractBearerToken(req);
  if (!verifyAdminToken(token)) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  }

  const body = (await req.json()) as { method?: 'qr' | 'pairing'; phone?: string };

  if (!body.method || !['qr', 'pairing'].includes(body.method)) {
    return NextResponse.json({ error: 'Method harus "qr" atau "pairing".' }, { status: 400 });
  }

  if (body.method === 'pairing' && !body.phone) {
    return NextResponse.json({ error: 'Nomor WhatsApp wajib diisi untuk pairing code.' }, { status: 400 });
  }

  const { connectWa, getWaStatus } = await import('@/lib/whatsapp/client');

  // Jika sudah connecting atau connected, return status saat ini
  const current = getWaStatus();
  if (current.status === 'connected') {
    return NextResponse.json({ status: 'connected', message: 'Bot sudah terhubung.' });
  }

  // Mulai koneksi
  const usePairingCode = body.method === 'pairing';
  const phone = body.phone?.replace(/[^\d]/g, '');

  // Fire-and-forget — koneksi berjalan di background
  void connectWa({
    usePairingCode,
    phoneNumber: phone,
  });

  // Tunggu sebentar agar QR/pairing code tersedia
  await new Promise(r => setTimeout(r, usePairingCode ? 4000 : 2000));

  const updated = getWaStatus();

  return NextResponse.json({
    status: updated.status,
    qrCode: updated.qr,
    pairingCode: updated.pairingCode,
    message: usePairingCode
      ? 'Masukkan kode ini di WhatsApp → Perangkat Tertaut → Tautkan Perangkat → Masukkan Kode'
      : 'Scan QR Code dengan WhatsApp → Perangkat Tertaut → Tautkan Perangkat',
  });
}
