import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken, verifyAdminToken } from '@/lib/crypto';
import { getMidtransKeySource, getTripayKeySources } from '@/lib/payments';
import { getManualReviewOverview } from '@/lib/robux/manual-review';
import { readDatabase } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const token = extractBearerToken(req);
  if (!verifyAdminToken(token)) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  }

  const db = await readDatabase();
  const s = db.settings;

  const orders = db.orders.map((o) => ({
    ...o,
    encryptedLoginPassword: undefined,
    hasLoginPassword: Boolean(o.encryptedLoginPassword),
  }));

  // Antrean pengiriman semi-otomatis (worker merekomendasikan akun pool).
  let manualReviews: Awaited<ReturnType<typeof getManualReviewOverview>> = [];
  try {
    manualReviews = await getManualReviewOverview();
  } catch (err) {
    console.error('[BloxFi] Gagal memuat antrean manual review:', err);
  }

  const revenuePaid = db.orders
    .filter((o) => o.status === 'paid' || o.status === 'processing' || o.status === 'completed')
    .reduce((acc, o) => acc + o.subtotal, 0);

  const midtransKeySource = getMidtransKeySource(s);
  const tripaySources = getTripayKeySources(s);

  return NextResponse.json({
    summary: {
      totalOrders: db.orders.length,
      pendingOrders: db.orders.filter((o) => o.status === 'pending_payment').length,
      processingOrders: db.orders.filter((o) => o.status === 'paid' || o.status === 'processing').length,
      completedOrders: db.orders.filter((o) => o.status === 'completed').length,
      revenuePaid,
    },
    settings: {
      storeName: s.storeName,
      domain: s.domain,
      announcement: s.announcement,
      whatsappUrl: s.whatsappUrl,
      whatsappAdminLogin: s.whatsappAdminLogin || 'https://wa.me/6285157736502',
      whatsappAdminGamepass: s.whatsappAdminGamepass || 'https://wa.me/6281239327759',
      operatingHours: s.operatingHours,
      serviceAvailability: s.serviceAvailability,
      usernameRates: s.usernameRates,
      gamepassRatePer100: s.gamepassRatePer100,
      instanRates: s.instanRates,
      packages: s.packages,
      gameItems: s.gameItems,
      paymentChannels: s.paymentChannels,
      robloxAccount: {
        hasCookie: Boolean(
          s.robloxAccount.encryptedCookie ||
            process.env.ROBLOX_SECURITY_COOKIE?.trim()
        ),
        cookieSource: s.robloxAccount.encryptedCookie
          ? 'panel'
          : process.env.ROBLOX_SECURITY_COOKIE?.trim()
            ? 'env'
            : 'none',
        lastCheckedAt: s.robloxAccount.lastCheckedAt,
        accountUsername: s.robloxAccount.accountUsername,
        accountUserId: s.robloxAccount.accountUserId,
        accountBalance: s.robloxAccount.accountBalance,
        isPremium: s.robloxAccount.isPremium,
        autoDispatchOnPaid: s.robloxAccount.autoDispatchOnPaid,
        maxAutoDispatchRobux: s.robloxAccount.maxAutoDispatchRobux,
        groupId: s.robloxAccount.groupId,
      },
      robloxPool: (s.robloxPool || []).map((acc) => ({
        id: acc.id,
        label: acc.label,
        groupId: acc.groupId,
        enabled: acc.enabled,
        hasCookie: Boolean(acc.encryptedCookie),
        accountUsername: acc.accountUsername,
        accountUserId: acc.accountUserId,
        accountBalance: acc.accountBalance,
        isPremium: acc.isPremium,
        lastCheckedAt: acc.lastCheckedAt,
        lastUsedAt: acc.lastUsedAt,
        lastError: acc.lastError,
      })),
      gateways: {
        midtransEnabled: s.gateways.midtransEnabled,
        midtransProduction: s.gateways.midtransProduction,
        hasMidtransServerKey: midtransKeySource !== 'none',
        midtransKeySource,
        midtransClientKey:
          s.gateways.midtransClientKey ||
          process.env.MIDTRANS_CLIENT_KEY?.trim() ||
          '',
        tripayEnabled: s.gateways.tripayEnabled,
        tripayProduction: s.gateways.tripayProduction,
        hasTripayApiKey: tripaySources.apiKeySource !== 'none',
        tripayApiKeySource: tripaySources.apiKeySource,
        hasTripayPrivateKey: tripaySources.privateKeySource !== 'none',
        tripayPrivateKeySource: tripaySources.privateKeySource,
        tripayMerchantCode:
          s.gateways.tripayMerchantCode ||
          process.env.TRIPAY_MERCHANT_CODE?.trim() ||
          '',
      },
    },
    orders,
    reviews: db.reviews,
    manualReviews,
  });
}
