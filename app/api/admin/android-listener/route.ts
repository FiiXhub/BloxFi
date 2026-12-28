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
import type { QrisProfile } from '@/lib/types';

export const dynamic = 'force-dynamic';

function checkAuth(req: NextRequest): boolean {
  const token = extractBearerToken(req);
  return verifyAdminToken(token);
}

function maskSecret(val: string | null): string {
  if (!val || val.length < 10) return val ? '••••••••' : '';
  return `${val.slice(0, 6)}••••••••${val.slice(-4)}`;
}

function syncActiveFields(
  dq: NonNullable<Awaited<ReturnType<typeof readDatabase>>['settings']['directQris']>
) {
  const profiles = dq.profiles || [];
  const active =
    profiles.find((p) => p.id === dq.activeProfileId) || profiles[0] || null;

  dq.activeProfileId = active ? active.id : null;
  dq.staticQrisString = active ? active.staticQrisString : '';
  dq.merchantName = active ? active.merchantName : '';
  dq.merchantCity = active ? active.merchantCity : '';
  dq.acquirerName = active ? active.acquirerName : '';
  dq.acquirerCode = active ? active.acquirerCode : 'qris';
  dq.nmid = active ? active.nmid : '';
  if (!active) {
    dq.enabled = false;
  }
}

export async function GET(req: NextRequest) {
  if (!checkAuth(req)) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  }

  const db = await readDatabase();
  const dq = db.settings.directQris!;
  const al = db.settings.androidListener!;

  // Enrich legacy profiles if acquirerName is missing
  const profiles: QrisProfile[] = (dq.profiles || []).map((p) => {
    if (!p.acquirerName || p.acquirerCode === 'qris') {
      const parsed = parseAndValidateQris(p.staticQrisString);
      if (parsed.valid) {
        return {
          ...p,
          merchantName: parsed.merchantName,
          merchantCity: parsed.merchantCity,
          acquirerName: parsed.acquirerName,
          acquirerCode: parsed.acquirerCode,
          nmid: parsed.nmid,
          recommendedPackages: parsed.recommendedPackages,
        };
      }
    }
    return p;
  });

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
      acquirerName: dq.acquirerName || '',
      acquirerCode: dq.acquirerCode || 'qris',
      nmid: dq.nmid || '',
      channelName: dq.channelName,
      useUniqueCode: dq.useUniqueCode,
      activeProfileId: dq.activeProfileId || (profiles[0]?.id ?? null),
      profiles,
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
      action?:
        | 'rotate_keys'
        | 'save_config'
        | 'test_dynamic_qr'
        | 'add_qris_profile'
        | 'set_active_qris'
        | 'delete_qris_profile';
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
      profileId?: string;
      staticQrisString?: string;
      label?: string;
      setActive?: boolean;
      autoLinkPackages?: boolean;
      testAmount?: number;
    };

    const db = await readDatabase();
    const dq = db.settings.directQris!;
    const al = db.settings.androidListener!;
    if (!Array.isArray(dq.profiles)) dq.profiles = [];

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

    if (body.action === 'add_qris_profile') {
      const raw = (body.staticQrisString || '').trim();
      const parsed = parseAndValidateQris(raw);
      if (!parsed.valid) {
        return NextResponse.json(
          { error: parsed.error || 'QRIS statis tidak valid.' },
          { status: 400 }
        );
      }

      // Cek apakah QRIS identik sudah tersimpan
      const existing = dq.profiles.find(
        (p) => p.staticQrisString === parsed.normalizedStatic
      );

      let targetProfile: QrisProfile;
      if (existing) {
        existing.label = body.label?.trim()
          ? sanitizePlainText(body.label, 50)
          : existing.label;
        existing.merchantName = parsed.merchantName;
        existing.merchantCity = parsed.merchantCity;
        existing.acquirerName = parsed.acquirerName;
        existing.acquirerCode = parsed.acquirerCode;
        existing.nmid = parsed.nmid;
        existing.recommendedPackages = parsed.recommendedPackages;
        targetProfile = existing;
      } else {
        targetProfile = {
          id: `qris-${crypto.randomBytes(5).toString('hex')}`,
          label: body.label?.trim()
            ? sanitizePlainText(body.label, 50)
            : `${parsed.acquirerName} · ${parsed.merchantName}`.slice(0, 50),
          staticQrisString: parsed.normalizedStatic,
          merchantName: parsed.merchantName,
          merchantCity: parsed.merchantCity,
          acquirerName: parsed.acquirerName,
          acquirerCode: parsed.acquirerCode,
          nmid: parsed.nmid,
          recommendedPackages: parsed.recommendedPackages,
          createdAt: new Date().toISOString(),
        };
        dq.profiles.unshift(targetProfile);
      }

      if (body.setActive !== false || !dq.activeProfileId) {
        dq.activeProfileId = targetProfile.id;
      }

      // Auto-link recommended Android packages agar langsung dipantau
      if (body.autoLinkPackages !== false && targetProfile.recommendedPackages.length > 0) {
        al.monitoredPackages = Array.from(
          new Set([...al.monitoredPackages, ...targetProfile.recommendedPackages])
        ).slice(0, 60);
      }

      syncActiveFields(dq);
      await writeDatabase(db);

      return NextResponse.json({
        added: true,
        profile: targetProfile,
        directQris: dq,
        monitoredPackages: al.monitoredPackages,
      });
    }

    if (body.action === 'set_active_qris') {
      const target = dq.profiles.find((p) => p.id === body.profileId);
      if (!target) {
        return NextResponse.json({ error: 'Profil QRIS tidak ditemukan.' }, { status: 404 });
      }
      dq.activeProfileId = target.id;
      if (body.autoLinkPackages !== false && target.recommendedPackages.length > 0) {
        al.monitoredPackages = Array.from(
          new Set([...al.monitoredPackages, ...target.recommendedPackages])
        ).slice(0, 60);
      }
      syncActiveFields(dq);
      await writeDatabase(db);

      return NextResponse.json({
        activated: true,
        directQris: dq,
        monitoredPackages: al.monitoredPackages,
      });
    }

    if (body.action === 'delete_qris_profile') {
      const before = dq.profiles.length;
      dq.profiles = dq.profiles.filter((p) => p.id !== body.profileId);
      if (dq.profiles.length === before) {
        return NextResponse.json({ error: 'Profil QRIS tidak ditemukan.' }, { status: 404 });
      }
      if (dq.activeProfileId === body.profileId) {
        dq.activeProfileId = dq.profiles[0]?.id ?? null;
      }
      syncActiveFields(dq);
      await writeDatabase(db);

      return NextResponse.json({
        deleted: true,
        directQris: dq,
      });
    }

    if (body.action === 'test_dynamic_qr') {
      const targetProfile = body.profileId
        ? dq.profiles.find((p) => p.id === body.profileId)
        : dq.profiles.find((p) => p.id === dq.activeProfileId) || dq.profiles[0];
      const source =
        targetProfile?.staticQrisString ||
        body.directQris?.staticQrisString?.trim() ||
        dq.staticQrisString;
      const amt = Math.max(100, Math.round(Number(body.testAmount) || 15147));
      const parsed = parseAndValidateQris(source);
      if (!parsed.valid) {
        return NextResponse.json({ error: parsed.error }, { status: 400 });
      }
      const dynamicQr = convertStaticQrisToDynamic(source, amt);
      return NextResponse.json({
        ok: true,
        merchantName: parsed.merchantName,
        merchantCity: parsed.merchantCity,
        acquirerName: parsed.acquirerName,
        acquirerCode: parsed.acquirerCode,
        nmid: parsed.nmid,
        amount: amt,
        dynamicQr,
      });
    }

    if (body.action === 'save_config') {
      if (body.directQris) {
        if (typeof body.directQris.enabled === 'boolean') {
          if (body.directQris.enabled && !dq.staticQrisString) {
            return NextResponse.json(
              { error: 'Upload minimal 1 foto QRIS Merchant terlebih dahulu sebelum mengaktifkan.' },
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

      syncActiveFields(dq);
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
