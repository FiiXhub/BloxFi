import { NextRequest, NextResponse } from 'next/server';
import {
  encryptSecret,
  extractBearerToken,
  verifyAdminToken,
} from '@/lib/crypto';
import {
  rebuildGamepassPackages,
  rebuildInstanPackages,
  rebuildUsernamePackages,
} from '@/lib/pricing';
import {
  isSafeItemImageUrl,
  isValidHttpUrl,
  sanitizePlainText,
} from '@/lib/security';
import { readDatabase, writeDatabase } from '@/lib/store';
import type {
  GameItem,
  InstanBaseRates,
  PaymentChannel,
  RobuxPackage,
  ServiceType,
  UsernameBaseRates,
} from '@/lib/types';

export const dynamic = 'force-dynamic';

const VALID_CHANNEL_GROUPS = new Set<PaymentChannel['group']>([
  'QRIS & E-Wallet',
  'Virtual Account',
  'Gerai Retail',
]);

export async function PATCH(req: NextRequest) {
  const token = extractBearerToken(req);
  if (!verifyAdminToken(token)) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      storeInfo?: {
        announcement?: string;
        whatsappUrl?: string;
        whatsappAdminLogin?: string;
        whatsappAdminGamepass?: string;
        operatingHours?: string;
        serviceAvailability?: Record<ServiceType, boolean>;
      };
      usernameRates?: UsernameBaseRates;
      recalcUsernamePackages?: boolean;
      gamepassRatePer100?: number;
      recalcGamepassPackages?: boolean;
      instanRates?: InstanBaseRates;
      recalcInstanPackages?: boolean;
      packages?: {
        robux_username?: RobuxPackage[];
        robux_5hari?: RobuxPackage[];
        robux_instan?: RobuxPackage[];
      };
      gameItems?: GameItem[];
      paymentChannels?: PaymentChannel[];
      robloxAccount?: {
        cookie?: string;
        clearCookie?: boolean;
        autoDispatchOnPaid?: boolean;
        maxAutoDispatchRobux?: number;
        groupId?: string;
      };
      gateways?: {
        midtransEnabled?: boolean;
        midtransProduction?: boolean;
        midtransServerKey?: string;
        clearMidtransServerKey?: boolean;
        midtransClientKey?: string;
        tripayEnabled?: boolean;
        tripayProduction?: boolean;
        tripayApiKey?: string;
        tripayPrivateKey?: string;
        clearTripayKeys?: boolean;
        tripayMerchantCode?: string;
      };
    };

    const db = await readDatabase();
    const s = db.settings;

    if (body.storeInfo) {
      if (typeof body.storeInfo.announcement === 'string') {
        s.announcement = sanitizePlainText(body.storeInfo.announcement, 240);
      }
      if (typeof body.storeInfo.whatsappUrl === 'string') {
        const cleaned = body.storeInfo.whatsappUrl.trim();
        if (cleaned === '' || isValidHttpUrl(cleaned)) {
          s.whatsappUrl = cleaned;
        } else {
          return NextResponse.json(
            { error: 'URL WhatsApp harus diawali https:// atau http:// yang valid.' },
            { status: 400 }
          );
        }
      }
      if (typeof body.storeInfo.whatsappAdminLogin === 'string') {
        const cleaned = body.storeInfo.whatsappAdminLogin.trim();
        if (cleaned === '' || isValidHttpUrl(cleaned)) {
          s.whatsappAdminLogin = cleaned;
        } else {
          return NextResponse.json(
            { error: 'URL WA Admin Login harus diawali https:// atau http:// yang valid.' },
            { status: 400 }
          );
        }
      }
      if (typeof body.storeInfo.whatsappAdminGamepass === 'string') {
        const cleaned = body.storeInfo.whatsappAdminGamepass.trim();
        if (cleaned === '' || isValidHttpUrl(cleaned)) {
          s.whatsappAdminGamepass = cleaned;
        } else {
          return NextResponse.json(
            { error: 'URL WA Admin Gamepass harus diawali https:// atau http:// yang valid.' },
            { status: 400 }
          );
        }
      }
      if (typeof body.storeInfo.operatingHours === 'string') {
        s.operatingHours = sanitizePlainText(body.storeInfo.operatingHours, 100);
      }
      if (body.storeInfo.serviceAvailability) {
        s.serviceAvailability = {
          robux_username: Boolean(
            body.storeInfo.serviceAvailability.robux_username ??
              s.serviceAvailability.robux_username
          ),
          robux_5hari: Boolean(
            body.storeInfo.serviceAvailability.robux_5hari ??
              s.serviceAvailability.robux_5hari
          ),
          robux_instan: Boolean(
            body.storeInfo.serviceAvailability.robux_instan ??
              s.serviceAvailability.robux_instan
          ),
          item_game: Boolean(
            body.storeInfo.serviceAvailability.item_game ??
              s.serviceAvailability.item_game
          ),
        };
      }
    }

    if (body.usernameRates) {
      s.usernameRates = {
        rate25: Math.max(500, Math.round(Number(body.usernameRates.rate25) || s.usernameRates.rate25)),
        rate50: Math.max(1000, Math.round(Number(body.usernameRates.rate50) || s.usernameRates.rate50)),
        rate100: Math.max(1000, Math.round(Number(body.usernameRates.rate100) || s.usernameRates.rate100)),
        rate500: Math.max(5000, Math.round(Number(body.usernameRates.rate500) || s.usernameRates.rate500)),
      };
      if (body.recalcUsernamePackages) {
        s.packages.robux_username = rebuildUsernamePackages(
          s.packages.robux_username,
          s.usernameRates
        );
      }
    }

    if (typeof body.gamepassRatePer100 === 'number' && body.gamepassRatePer100 >= 1000) {
      s.gamepassRatePer100 = Math.round(body.gamepassRatePer100);
      if (body.recalcGamepassPackages) {
        s.packages.robux_5hari = rebuildGamepassPackages(
          s.packages.robux_5hari,
          s.gamepassRatePer100
        );
      }
    }

    if (body.instanRates) {
      s.instanRates = {
        rate80: Math.max(1000, Math.round(Number(body.instanRates.rate80) || s.instanRates.rate80)),
        rate500: Math.max(5000, Math.round(Number(body.instanRates.rate500) || s.instanRates.rate500)),
      };
      if (body.recalcInstanPackages) {
        s.packages.robux_instan = rebuildInstanPackages(
          s.packages.robux_instan,
          s.instanRates
        );
      }
    }

    if (body.packages) {
      if (Array.isArray(body.packages.robux_username)) {
        s.packages.robux_username = body.packages.robux_username.slice(0, 60).map((p) => ({
          id: sanitizePlainText(String(p.id), 64),
          robux: Math.max(1, Math.round(Number(p.robux))),
          price: Math.max(500, Math.round(Number(p.price))),
          enabled: Boolean(p.enabled),
        }));
      }
      if (Array.isArray(body.packages.robux_5hari)) {
        s.packages.robux_5hari = body.packages.robux_5hari.slice(0, 60).map((p) => ({
          id: sanitizePlainText(String(p.id), 64),
          robux: Math.max(1, Math.round(Number(p.robux))),
          price: Math.max(500, Math.round(Number(p.price))),
          enabled: Boolean(p.enabled),
        }));
      }
      if (Array.isArray(body.packages.robux_instan)) {
        s.packages.robux_instan = body.packages.robux_instan.slice(0, 60).map((p) => ({
          id: sanitizePlainText(String(p.id), 64),
          robux: Math.max(1, Math.round(Number(p.robux))),
          price: Math.max(500, Math.round(Number(p.price))),
          category: p.category === 'bundling' ? 'bundling' : 'standard',
          enabled: Boolean(p.enabled),
        }));
      }
    }

    if (Array.isArray(body.gameItems)) {
      const sanitizedItems: GameItem[] = [];
      for (const item of body.gameItems.slice(0, 120)) {
        const rawImage =
          typeof item.imageUrl === 'string' ? item.imageUrl.trim() : '';
        if (rawImage && !isSafeItemImageUrl(rawImage)) {
          return NextResponse.json(
            {
              error:
                'URL gambar item tidak valid. Unggah gambar melalui tombol upload atau gunakan URL resmi CDN Roblox (https://*.rbxcdn.com).',
            },
            { status: 400 }
          );
        }

        sanitizedItems.push({
          id: sanitizePlainText(String(item.id), 64),
          game: sanitizePlainText(String(item.game), 60),
          name: sanitizePlainText(String(item.name), 80),
          description: sanitizePlainText(String(item.description || ''), 180),
          robuxValue: Math.max(1, Math.round(Number(item.robuxValue) || 100)),
          price: Math.max(1000, Math.round(Number(item.price) || 1000)),
          deliveryMethod:
            item.deliveryMethod === 'private_server' || item.deliveryMethod === 'trade'
              ? item.deliveryMethod
              : 'gift_ingame',
          inStock: Boolean(item.inStock),
          imageUrl: rawImage || null,
        });
      }
      s.gameItems = sanitizedItems;
    }

    if (Array.isArray(body.paymentChannels)) {
      s.paymentChannels = body.paymentChannels.slice(0, 40).map((c) => ({
        code: sanitizePlainText(String(c.code), 40),
        name: sanitizePlainText(String(c.name), 80),
        group: VALID_CHANNEL_GROUPS.has(c.group) ? c.group : 'QRIS & E-Wallet',
        gateway: c.gateway === 'midtrans' ? 'midtrans' : 'tripay',
        feeFlat: Math.max(0, Math.round(Number(c.feeFlat) || 0)),
        feePercent: Math.max(0, Math.min(25, Number(c.feePercent) || 0)),
        enabled: Boolean(c.enabled),
      }));
    }

    if (body.robloxAccount) {
      if (body.robloxAccount.clearCookie) {
        s.robloxAccount.encryptedCookie = null;
        s.robloxAccount.accountUsername = null;
        s.robloxAccount.accountUserId = null;
        s.robloxAccount.accountBalance = null;
        s.robloxAccount.isPremium = false;
      } else if (
        typeof body.robloxAccount.cookie === 'string' &&
        body.robloxAccount.cookie.trim().length > 10
      ) {
        s.robloxAccount.encryptedCookie = encryptSecret(
          body.robloxAccount.cookie.trim()
        );
      }

      if (typeof body.robloxAccount.autoDispatchOnPaid === 'boolean') {
        s.robloxAccount.autoDispatchOnPaid = body.robloxAccount.autoDispatchOnPaid;
      }
      if (typeof body.robloxAccount.maxAutoDispatchRobux === 'number') {
        s.robloxAccount.maxAutoDispatchRobux = Math.max(
          25,
          Math.round(body.robloxAccount.maxAutoDispatchRobux)
        );
      }
      if (typeof body.robloxAccount.groupId === 'string') {
        s.robloxAccount.groupId = body.robloxAccount.groupId.replace(/\D/g, '').slice(0, 20);
      }
    }

    if (body.gateways) {
      if (typeof body.gateways.midtransEnabled === 'boolean') {
        s.gateways.midtransEnabled = body.gateways.midtransEnabled;
      }
      if (typeof body.gateways.midtransProduction === 'boolean') {
        s.gateways.midtransProduction = body.gateways.midtransProduction;
      }
      if (body.gateways.clearMidtransServerKey) {
        s.gateways.encryptedMidtransServerKey = null;
      } else if (
        typeof body.gateways.midtransServerKey === 'string' &&
        body.gateways.midtransServerKey.trim().length > 0
      ) {
        s.gateways.encryptedMidtransServerKey = encryptSecret(
          body.gateways.midtransServerKey.trim()
        );
      }
      if (typeof body.gateways.midtransClientKey === 'string') {
        s.gateways.midtransClientKey =
          sanitizePlainText(body.gateways.midtransClientKey, 160) || null;
      }

      if (typeof body.gateways.tripayEnabled === 'boolean') {
        s.gateways.tripayEnabled = body.gateways.tripayEnabled;
      }
      if (typeof body.gateways.tripayProduction === 'boolean') {
        s.gateways.tripayProduction = body.gateways.tripayProduction;
      }
      if (body.gateways.clearTripayKeys) {
        s.gateways.encryptedTripayApiKey = null;
        s.gateways.encryptedTripayPrivateKey = null;
      } else {
        if (
          typeof body.gateways.tripayApiKey === 'string' &&
          body.gateways.tripayApiKey.trim().length > 0
        ) {
          s.gateways.encryptedTripayApiKey = encryptSecret(
            body.gateways.tripayApiKey.trim()
          );
        }
        if (
          typeof body.gateways.tripayPrivateKey === 'string' &&
          body.gateways.tripayPrivateKey.trim().length > 0
        ) {
          s.gateways.encryptedTripayPrivateKey = encryptSecret(
            body.gateways.tripayPrivateKey.trim()
          );
        }
      }
      if (typeof body.gateways.tripayMerchantCode === 'string') {
        s.gateways.tripayMerchantCode =
          sanitizePlainText(body.gateways.tripayMerchantCode, 80) || null;
      }
    }

    await writeDatabase(db);
    return NextResponse.json({ saved: true });
  } catch {
    return NextResponse.json(
      { error: 'Gagal menyimpan pengaturan.' },
      { status: 500 }
    );
  }
}
