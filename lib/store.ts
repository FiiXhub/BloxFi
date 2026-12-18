import fs from 'fs';
import path from 'path';

// ─── Write lock sederhana untuk mencegah race condition ───────────────────────
// Karena Next.js App Router berjalan single-process, Mutex berbasis Promise
// cukup untuk menghindari dua request menulis bersamaan.
let _writeLock: Promise<void> = Promise.resolve();

function withWriteLock(fn: () => void): void {
  _writeLock = _writeLock.then(() => {
    fn();
  });
}
// ──────────────────────────────────────────────────────────────────────────────
import {
  DEFAULT_GAMEPASS_PACKAGES,
  DEFAULT_GAMEPASS_RATE_PER_100,
  DEFAULT_GAME_ITEMS,
  DEFAULT_INSTAN_PACKAGES,
  DEFAULT_INSTAN_RATES,
  DEFAULT_PAYMENT_CHANNELS,
  DEFAULT_USERNAME_PACKAGES,
  DEFAULT_USERNAME_RATES,
} from './pricing';
import type {
  OrderRecord,
  PublicReview,
  PublicStorefrontData,
  ReviewRecord,
  ReviewSummary,
  StoreSettings,
} from './types';

interface PersistedDatabase {
  settings: StoreSettings;
  orders: OrderRecord[];
  reviews: ReviewRecord[];
}

function getSafeDataFilePath(): string {
  const baseDir = path.resolve(process.cwd(), process.env.DATA_DIR || 'data');
  const target = path.resolve(baseDir, 'bloxfii-store.json');
  if (!target.startsWith(baseDir + path.sep)) {
    throw new Error('Invalid DATA_DIR configuration');
  }
  if (!fs.existsSync(baseDir)) {
    fs.mkdirSync(baseDir, { recursive: true });
  }
  return target;
}

function createDefaultDatabase(): PersistedDatabase {
  return {
    settings: {
      storeName: 'BloxFi',
      domain: 'bloxfi.id',
      announcement:
        'Pengiriman Robux Via Username otomatis dari akun Roblox Premium 24/7 setelah pembayaran terkonfirmasi.',
      whatsappUrl: 'https://wa.me/6281200000000',
      whatsappAdminLogin: 'https://wa.me/6285157736502',
      whatsappAdminGamepass: 'https://wa.me/6281239327759',
      operatingHours: 'Otomatis 24 Jam (CS 08.00 - 23.00 WIB)',
      serviceAvailability: {
        robux_username: true,
        robux_5hari: true,
        robux_instan: true,
        item_game: true,
      },
      usernameRates: { ...DEFAULT_USERNAME_RATES },
      gamepassRatePer100: DEFAULT_GAMEPASS_RATE_PER_100,
      instanRates: { ...DEFAULT_INSTAN_RATES },
      packages: {
        robux_username: DEFAULT_USERNAME_PACKAGES.map((p) => ({ ...p })),
        robux_5hari: DEFAULT_GAMEPASS_PACKAGES.map((p) => ({ ...p })),
        robux_instan: DEFAULT_INSTAN_PACKAGES.map((p) => ({ ...p })),
      },
      gameItems: DEFAULT_GAME_ITEMS.map((item) => ({ ...item })),
      paymentChannels: DEFAULT_PAYMENT_CHANNELS.map((c) => ({ ...c })),
      robloxAccount: {
        encryptedCookie: null,
        lastCheckedAt: null,
        accountUsername: null,
        accountUserId: null,
        accountBalance: null,
        isPremium: false,
        autoDispatchOnPaid: true,
        maxAutoDispatchRobux: 5000,
        groupId: '',
      },
      robloxPool: [],
      gateways: {
        midtransEnabled: true,
        midtransProduction: process.env.MIDTRANS_IS_PRODUCTION === 'true',
        encryptedMidtransServerKey: null,
        midtransClientKey: process.env.MIDTRANS_CLIENT_KEY || null,
        tripayEnabled: true,
        tripayProduction: process.env.TRIPAY_IS_PRODUCTION === 'true',
        encryptedTripayApiKey: null,
        encryptedTripayPrivateKey: null,
        tripayMerchantCode: process.env.TRIPAY_MERCHANT_CODE || null,
      },
      adminPasswordHash: null,
      adminPasswordSalt: null,
    },
    orders: [],
    reviews: [],
  };
}

export function readDatabase(): PersistedDatabase {
  const filePath = getSafeDataFilePath();
  if (!fs.existsSync(filePath)) {
    const initial = createDefaultDatabase();
    writeDatabase(initial);
    return initial;
  }

  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedDatabase>;
    const defaults = createDefaultDatabase();

    const parsedSettings = parsed.settings;
    const migratedStoreName =
      !parsedSettings?.storeName || parsedSettings.storeName === 'Bloxfii'
        ? 'BloxFi'
        : parsedSettings.storeName;
    const migratedDomain =
      !parsedSettings?.domain || parsedSettings.domain === 'bloxfii.id'
        ? 'bloxfi.id'
        : parsedSettings.domain;

    return {
      settings: {
        ...defaults.settings,
        ...(parsedSettings || {}),
        storeName: migratedStoreName,
        domain: migratedDomain,
        serviceAvailability: {
          ...defaults.settings.serviceAvailability,
          ...(parsedSettings?.serviceAvailability || {}),
        },
        usernameRates: {
          ...defaults.settings.usernameRates,
          ...(parsedSettings?.usernameRates || {}),
        },
        instanRates: {
          ...defaults.settings.instanRates,
          ...(parsedSettings?.instanRates || {}),
        },
        packages: {
          robux_username:
            parsedSettings?.packages?.robux_username ||
            defaults.settings.packages.robux_username,
          robux_5hari:
            parsedSettings?.packages?.robux_5hari ||
            defaults.settings.packages.robux_5hari,
          robux_instan:
            parsedSettings?.packages?.robux_instan ||
            defaults.settings.packages.robux_instan,
        },
        gameItems: parsedSettings?.gameItems || defaults.settings.gameItems,
        paymentChannels:
          parsedSettings?.paymentChannels || defaults.settings.paymentChannels,
        robloxAccount: {
          ...defaults.settings.robloxAccount,
          ...(parsedSettings?.robloxAccount || {}),
        },
        robloxPool: Array.isArray(parsedSettings?.robloxPool)
          ? parsedSettings.robloxPool
          : [],
        gateways: {
          ...defaults.settings.gateways,
          ...(parsedSettings?.gateways || {}),
        },
      },
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      reviews: Array.isArray(parsed.reviews) ? parsed.reviews : [],
    };
  } catch (err) {
    // Jangan hapus data secara diam-diam — log error dan lempar exception
    // agar operator tahu ada masalah. Silent data loss lebih berbahaya
    // daripada server error yang terlihat.
    console.error('[BloxFi] CRITICAL: readDatabase failed, database may be corrupted.', err);
    throw new Error(
      'Database corrupted or unreadable. Check server logs immediately.'
    );
  }
}

export function writeDatabase(db: PersistedDatabase): void {
  withWriteLock(() => {
    const filePath = getSafeDataFilePath();
    const tempPath = `${filePath}.${process.pid}.tmp`;

    // Tulis ke temp file dulu (atomic write)
    fs.writeFileSync(tempPath, JSON.stringify(db, null, 2), 'utf8');
    fs.renameSync(tempPath, filePath);

    // Backup otomatis — simpan 1 backup rolling per hari
    try {
      const baseDir = path.dirname(filePath);
      const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
      const backupPath = path.join(baseDir, `bloxfii-store.backup-${today}.json`);
      // Hanya tulis backup sekali per hari (jika sudah ada hari ini, skip)
      if (!fs.existsSync(backupPath)) {
        fs.copyFileSync(filePath, backupPath);
        // Hapus backup lebih dari 7 hari
        const files = fs.readdirSync(baseDir);
        const backupFiles = files
          .filter((f) => f.startsWith('bloxfii-store.backup-') && f.endsWith('.json'))
          .sort();
        if (backupFiles.length > 7) {
          const toDelete = backupFiles.slice(0, backupFiles.length - 7);
          for (const f of toDelete) {
            fs.unlinkSync(path.join(baseDir, f));
          }
        }
      }
    } catch (backupErr) {
      // Backup gagal tidak boleh menghentikan operasi utama
      console.warn('[BloxFi] Backup failed (non-critical):', backupErr);
    }
  });
}

function maskUsername(username: string): string {
  const clean = username.trim();
  if (clean.length <= 3) return `${clean.slice(0, 1)}***`;
  return `${clean.slice(0, Math.min(4, clean.length - 2))}***`;
}

export function getPublicStorefrontData(): PublicStorefrontData {
  const db = readDatabase();
  const s = db.settings;

  const activeChannels = s.paymentChannels.filter((channel) => {
    if (!channel.enabled) return false;
    if (channel.gateway === 'midtrans' && !s.gateways.midtransEnabled) {
      return false;
    }
    if (channel.gateway === 'tripay' && !s.gateways.tripayEnabled) {
      return false;
    }
    return true;
  });

  const completedList = db.orders.filter((o) => o.status === 'completed');
  const completedOrders = completedList.length;
  const processingOrders = db.orders.filter(
    (o) => o.status === 'paid' || o.status === 'processing'
  ).length;
  const totalRobuxDelivered = completedList.reduce(
    (sum, o) => sum + o.robuxAmount,
    0
  );

  const recentOrders = db.orders
    .filter(
      (o) =>
        o.status === 'paid' ||
        o.status === 'processing' ||
        o.status === 'completed'
    )
    .slice(0, 8)
    .map((o) => ({
      id: o.id,
      maskedUsername: maskUsername(o.robloxUsername),
      avatarUrl: o.robloxAvatarUrl,
      serviceType: o.serviceType,
      robuxAmount: o.robuxAmount,
      itemName: o.itemName,
      gameName: o.gameName,
      status: o.status,
      createdAt: o.createdAt,
    }));

  const reviews = db.reviews.slice(0, 24).map(sanitizeReviewForPublic);
  const reviewSummary = computeReviewSummary(db.reviews);

  const enabledPoolWithBalance = s.robloxPool.filter(
    (acc) => acc.enabled && typeof acc.accountBalance === 'number'
  );
  const robloxLiveStock =
    s.robloxPool.length > 0
      ? enabledPoolWithBalance.length > 0
        ? enabledPoolWithBalance.reduce(
            (sum, acc) => sum + (acc.accountBalance ?? 0),
            0
          )
        : null
      : s.robloxAccount.accountBalance;

  return {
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
    packages: {
      robux_username: s.packages.robux_username.filter((p) => p.enabled),
      robux_5hari: s.packages.robux_5hari.filter((p) => p.enabled),
      robux_instan: s.packages.robux_instan.filter((p) => p.enabled),
    },
    gameItems: s.gameItems,
    paymentChannels: activeChannels,
    robloxLiveStock,
    orderSummary: {
      completedOrders,
      processingOrders,
      totalRobuxDelivered,
    },
    recentOrders,
    reviews,
    reviewSummary,
  };
}

export function sanitizeReviewForPublic(review: ReviewRecord): PublicReview {
  return {
    id: review.id,
    robloxUsername: review.robloxUsername,
    robloxDisplayName: review.robloxDisplayName,
    robloxAvatarUrl: review.robloxAvatarUrl,
    serviceType: review.serviceType,
    robuxAmount: review.robuxAmount,
    itemName: review.itemName,
    gameName: review.gameName,
    rating: review.rating,
    comment: review.comment,
    createdAt: review.createdAt,
  };
}

export function computeReviewSummary(reviews: ReviewRecord[]): ReviewSummary {
  if (reviews.length === 0) {
    return { totalReviews: 0, averageRating: 0 };
  }
  const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
  return {
    totalReviews: reviews.length,
    averageRating: Math.round((sum / reviews.length) * 10) / 10,
  };
}

export function sanitizeOrderForPublic(order: OrderRecord) {
  return {
    id: order.id,
    invoiceCode: order.invoiceCode,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    serviceType: order.serviceType,
    status: order.status,
    robloxUsername: order.robloxUsername,
    robloxUserId: order.robloxUserId,
    robloxDisplayName: order.robloxDisplayName,
    robloxAvatarUrl: order.robloxAvatarUrl,
    robuxAmount: order.robuxAmount,
    gamepassPriceRequired: order.gamepassPriceRequired,
    gamepassUrl: order.gamepassUrl,
    itemId: order.itemId,
    itemName: order.itemName,
    gameName: order.gameName,
    subtotal: order.subtotal,
    paymentFee: order.paymentFee,
    totalAmount: order.totalAmount,
    paymentGateway: order.paymentGateway,
    paymentChannelCode: order.paymentChannelCode,
    paymentChannelName: order.paymentChannelName,
    paymentReference: order.paymentReference,
    paymentUrl: order.paymentUrl,
    paymentInstruction: order.paymentInstruction,
    paymentMode: order.paymentMode,
    paidAt: order.paidAt,
    completedAt: order.completedAt,
    dispatchLogs: order.dispatchLogs.map((l) => ({
      id: l.id,
      timestamp: l.timestamp,
      status: l.status,
      message: l.message,
    })),
  };
}
