import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { decryptSecret } from '@/lib/crypto';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { isBodySizeAcceptable } from '@/lib/security';
import { readDatabase, writeDatabase } from '@/lib/store';

export const dynamic = 'force-dynamic';

function timingSafeEqualsStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Endpoint 1-Klik Sync untuk Aplikasi Android BloxFi Admin Listener.
 * Mengembalikan daftar QR Merchant aktif & daftar package pembayaran dari website
 * tanpa perlu salin ulang kode pairing setiap kali admin mengganti QR di panel.
 */
export async function POST(req: NextRequest) {
  if (!isBodySizeAcceptable(req, 8 * 1024)) {
    return NextResponse.json({ error: 'Payload terlalu besar.' }, { status: 413 });
  }
  const rate = checkRateLimit('android-sync', getClientIp(req), 30, 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json({ error: 'Terlalu banyak permintaan sync.' }, { status: 429 });
  }

  const rawBody = await req.text();
  const apiKeyHeader = (req.headers.get('x-api-key') || '').trim();
  const timestampHeader = (req.headers.get('x-webhook-timestamp') || '').trim();
  const signatureHeader = (req.headers.get('x-webhook-signature') || '').trim().toLowerCase();

  const db = await readDatabase();
  const al = db.settings.androidListener;
  const dq = db.settings.directQris;

  if (!al) {
    return NextResponse.json({ error: 'Android Listener belum dikonfigurasi.' }, { status: 503 });
  }

  const storedApiKey = decryptSecret(al.encryptedApiKey);
  const storedSecret = decryptSecret(al.encryptedWebhookSecret);
  if (!storedApiKey || !storedSecret) {
    return NextResponse.json(
      { error: 'API Key / HMAC Secret belum digenerate di Panel Admin.' },
      { status: 503 }
    );
  }

  if (!apiKeyHeader || !timingSafeEqualsStr(apiKeyHeader, storedApiKey)) {
    return NextResponse.json({ error: 'x-api-key tidak valid.' }, { status: 401 });
  }

  const tsNum = Number(timestampHeader);
  const tsMs = tsNum > 1e12 ? tsNum : tsNum * 1000;
  if (!timestampHeader || !Number.isFinite(tsMs) || Math.abs(Date.now() - tsMs) > 5 * 60 * 1000) {
    return NextResponse.json({ error: 'Timestamp kedaluwarsa.' }, { status: 401 });
  }

  const expectedSig = crypto
    .createHmac('sha256', storedSecret)
    .update(`${timestampHeader}.${rawBody}`)
    .digest('hex')
    .toLowerCase();

  if (!signatureHeader || !timingSafeEqualsStr(signatureHeader, expectedSig)) {
    return NextResponse.json({ error: 'Signature HMAC tidak valid.' }, { status: 401 });
  }

  al.lastPingAt = new Date().toISOString();
  await writeDatabase(db);

  const profiles = (dq?.profiles || []).map((p) => ({
    id: p.id,
    label: p.label,
    merchantName: p.merchantName,
    merchantCity: p.merchantCity,
    acquirerName: p.acquirerName,
    acquirerCode: p.acquirerCode,
    nmid: p.nmid,
    isActive: p.id === dq?.activeProfileId,
    recommendedPackages: p.recommendedPackages || [],
  }));

  const activeProfile = profiles.find((p) => p.isActive) || profiles[0] || null;

  return NextResponse.json({
    ok: true,
    syncedAt: new Date().toISOString(),
    listenerEnabled: Boolean(al.enabled),
    directQrisEnabled: Boolean(dq?.enabled),
    monitoredPackages: al.monitoredPackages || [],
    activeMerchant: activeProfile,
    merchants: profiles,
  });
}
