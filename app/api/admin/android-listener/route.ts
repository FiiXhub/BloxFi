import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  decryptSecret,
  encryptSecret,
  extractBearerToken,
  verifyAdminToken,
} from '@/lib/crypto';
import {
  convertStaticQrisToDynamic,
  parseAndValidateQris,
} from '@/lib/qris-emvco';
import { sanitizePlainText } from '@/lib/security';
import { readDatabase, writeDatabase } from '@/lib/store';

export const dynamic = 'force-dynamic';

function checkAuth(req: NextRequest): boolean {
  const token = extractBearerToken(req);
  return verifyAdminToken(token);
}

function maskSecret(val: string | null): string {
  if (!val || val.length < 10) return val ? '••••••••' : '';
  return `${val.slice(0, 6)}••••••••${val.slice(-4)}`;
}

export async function GET(req: NextRequest) {
  if (!checkAuth(req)) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  }

  const db = await readDatabase();
  const dq = db.settings.directQris!;
  const al = db.settings.androidListener!;

  const apiKey = decryptSecret(al.encryptedApiKey);
  const webhookSecret = decryptSecret(al.encryptedWebhookSecret);

  const includePairing = new URL(req.url).searchParams.get('includePairing') === '1';
  const origin = process.env.APP_URL || `https://${db.settings.domain || 'bloxfi.id'}`;
  const webhookUrl = `${origin.replace(/\/$/, '')}/api/webhooks/payment-notification`;

  let pairingCode: string | null = null;
  if (includePairing && apiKey && webhookSecret) {
    const params = new URLSearchParams({
      url: webhookUrl,
      key: apiKey,
      secret: webhookSecret,
      packages: (al.monitoredPackages || []).join(','),
    });
    pairingCode = `bloxfi-pair://v1?${params.toString()}`;
  }

  return NextResponse.json({
    webhookUrl,
    directQris: {
      enabled: dq.enabled,
      staticQrisString: dq.staticQrisString,
      merchantName: dq.merchantName,
      merchantCity: dq.merchantCity,
      channelName: dq.channelName,
      useUniqueCode: dq.useUniqueCode,
    },
    androidListener: {
      enabled: al.enabled,
      hasCredentials: Boolean(apiKey && webhookSecret),
      maskedApiKey: maskSecret(apiKey),
      maskedWebhookSecret: maskSecret(webhookSecret),
      monitoredPackages: al.monitoredPackages,
      lastPingAt: al.lastPingAt,
      lastWebhookAt: al.lastWebhookAt,
    },
    ...(includePairing ? { pairingCode } : {}),
  });
}

export async function POST(req: NextRequest) {
  if (!checkAuth(req)) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      action?: 'rotate_keys' | 'save_config' | 'test_dynamic_qr';
      directQris?: {
        enabled?: boolean;
        staticQrisString?: string;
        channelName?: string;
        useUniqueCode?: boolean;
      };
      androidListener?: {
        enabled?: boolean;
        monitoredPackages?: string[];
      };
      testAmount?: number;
    };

    const db = await readDatabase();
    const dq = db.settings.directQris!;
    const al = db.settings.androidListener!;

    if (body.action === 'rotate_keys') {
      const newApiKey = `blx_api_${crypto.randomBytes(24).toString('hex')}`;
      const newSecret = `blx_whsec_${crypto.randomBytes(24).toString('hex')}`;
      al.encryptedApiKey = encryptSecret(newApiKey);
      al.encryptedWebhookSecret = encryptSecret(newSecret);
      await writeDatabase(db);

      const origin = process.env.APP_URL || `https://${db.settings.domain || 'bloxfi.id'}`;
      const webhookUrl = `${origin.replace(/\/$/, '')}/api/webhooks/payment-notification`;
      const params = new URLSearchParams({
        url: webhookUrl,
        key: newApiKey,
        secret: newSecret,
        packages: (al.monitoredPackages || []).join(','),
      });

      return NextResponse.json({
        rotated: true,
        maskedApiKey: maskSecret(newApiKey),
        maskedWebhookSecret: maskSecret(newSecret),
        pairingCode: `bloxfi-pair://v1?${params.toString()}`,
      });
    }

    if (body.action === 'test_dynamic_qr') {
      const source = body.directQris?.staticQrisString?.trim() || dq.staticQrisString;
      const amt = Math.max(100, Math.round(Number(body.testAmount) || 15123));
      const parsed = parseAndValidateQris(source);
      if (!parsed.valid) {
        return NextResponse.json({ error: parsed.error }, { status: 400 });
      }
      const dynamicQr = convertStaticQrisToDynamic(source, amt);
      return NextResponse.json({
        ok: true,
        merchantName: parsed.merchantName,
        merchantCity: parsed.merchantCity,
        amount: amt,
        dynamicQr,
      });
    }

    if (body.action === 'save_config') {
      if (body.directQris) {
        const rawStatic = (body.directQris.staticQrisString ?? dq.staticQrisString).trim();
        if (rawStatic) {
          const parsed = parseAndValidateQris(rawStatic);
          if (!parsed.valid) {
            return NextResponse.json(
              { error: parsed.error || 'String QRIS statis tidak valid.' },
              { status: 400 }
            );
          }
          dq.staticQrisString = parsed.normalizedStatic;
          dq.merchantName = parsed.merchantName;
          dq.merchantCity = parsed.merchantCity;
        } else {
          dq.staticQrisString = '';
          dq.merchantName = '';
          dq.merchantCity = '';
        }
        if (typeof body.directQris.enabled === 'boolean') {
          if (body.directQris.enabled && !dq.staticQrisString) {
            return NextResponse.json(
              { error: 'Isi dan validasi string QRIS statis terlebih dahulu sebelum mengaktifkan.' },
              { status: 400 }
            );
          }
          dq.enabled = body.directQris.enabled;
        }
        if (typeof body.directQris.channelName === 'string' && body.directQris.channelName.trim()) {
          dq.channelName = sanitizePlainText(body.directQris.channelName, 50);
        }
        if (typeof body.directQris.useUniqueCode === 'boolean') {
          dq.useUniqueCode = body.directQris.useUniqueCode;
        }
      }

      if (body.androidListener) {
        if (typeof body.androidListener.enabled === 'boolean') {
          al.enabled = body.androidListener.enabled;
        }
        if (Array.isArray(body.androidListener.monitoredPackages)) {
          al.monitoredPackages = Array.from(
            new Set(
              body.androidListener.monitoredPackages
                .map((p) => sanitizePlainText(String(p), 80))
                .filter((p) => /^[a-zA-Z0-9._]+$/.test(p))
            )
          ).slice(0, 60);
        }
      }

      await writeDatabase(db);
      return NextResponse.json({
        saved: true,
        directQris: dq,
        androidListener: {
          enabled: al.enabled,
          monitoredPackages: al.monitoredPackages,
        },
      });
    }

    return NextResponse.json({ error: 'Aksi tidak dikenal.' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Gagal menyimpan pengaturan QRIS Direct & Listener.' },
      { status: 500 }
    );
  }
}
