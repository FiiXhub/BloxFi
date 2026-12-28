import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken, verifyAdminToken } from '@/lib/crypto';
import { getTripayKeySources } from '@/lib/payments';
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

  const revenuePaid = db.orders
    .filter((o) => ['paid', 'processing', 'completed'].includes(o.status))
    .reduce((acc, o) => acc + o.subtotal, 0);

  const tripaySources = getTripayKeySources(s);

  const itemRealSold = new Map<string, number>();
  for (const o of db.orders) {
    if (!['paid', 'processing', 'completed'].includes(o.status)) continue;
    if (o.serviceType !== 'item_game') continue;
    if (Array.isArray(o.cartItems) && o.cartItems.length > 0) {
      for (const ci of o.cartItems) {
        if (!ci.itemId) continue;
        itemRealSold.set(ci.itemId, (itemRealSold.get(ci.itemId) || 0) + Math.max(1, ci.quantity || 1));
      }
    } else if (o.itemId) {
      itemRealSold.set(o.itemId, (itemRealSold.get(o.itemId) || 0) + 1);
    }
  }

  const enrichedAdminItems = s.gameItems.map((it) => {
    const offset = typeof it.soldCountOffset === 'number' && it.soldCountOffset > 0 ? Math.round(it.soldCountOffset) : 0;
    const real = itemRealSold.get(it.id) || 0;
    return { ...it, soldCount: offset + real };
  });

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
      rateDisplayMode: s.rateDisplayMode || 'auto',
      rateDisplayCustomText: s.rateDisplayCustomText || '',
      packages: s.packages,
      gameItems: enrichedAdminItems,
      gameCategories: s.gameCategories ?? [],
      itemGameRate: s.itemGameRate ?? {
        ratePerRobux: 110,
        regionalRatePerRobux: 110,
        pricingMode: 'global',
      },
      operatingSchedule: s.operatingSchedule,
      paymentChannels: s.paymentChannels,
      robuxStockAccounts: s.robuxStockAccounts ?? [],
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
      gateways: {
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
  });
}
