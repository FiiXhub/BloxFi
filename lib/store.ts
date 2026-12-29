/**
 * BloxFi — PostgreSQL-backed store (migrasi penuh dari bloxfii-store.json).
 *
 * Prinsip desain:
 * - Nama fungsi ekspor identik dengan versi JSON lama agar route tidak perlu
 *   berubah logikanya (hanya menambah `await`).
 * - Rekaman lengkap OrderRecord/ReviewRecord disimpan lossless di kolom
 *   `data JSONB`; kolom mirror (invoice_code, status, dst.) dipertahankan
 *   untuk filter dan index.
 * - Semua konfigurasi toko disimpan per-key di tabel `store_config` sebagai
 *   JSONB, digabung dengan default kode saat dibaca (merge semantics sama
 *   seperti pembacaan file JSON lama).
 * - writeDatabase melakukan sinkronisasi snapshot penuh di dalam satu
 *   transaksi yang dijaga pg_advisory_xact_lock agar dua request paralel
 *   tidak menulis salinan yang saling menimpa.
 */
import { Pool, type PoolClient } from 'pg';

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
import { DEFAULT_OPERATING_SCHEDULE } from './schedule';
import { fetchTripayLiveChannels } from './tripay-channels';
import type {
  OrderRecord,
  PublicReview,
  PublicStorefrontData,
  ReviewRecord,
  ReviewSummary,
  StoreSettings,
} from './types';

export interface PersistedDatabase {
  settings: StoreSettings;
  orders: OrderRecord[];
  reviews: ReviewRecord[];
}

// ─── Koneksi PostgreSQL ──────────────────────────────────────────────────────

let _pool: Pool | null = null;

function getStorePool(): Pool {
  if (_pool) return _pool;
  const connectionString =
    process.env.STORE_DATABASE_URL ||
    process.env.DATABASE_URL ||
    process.env.ROBUX_DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      '[BloxFi] STORE_DATABASE_URL / DATABASE_URL / ROBUX_DATABASE_URL belum diset.'
    );
  }
  _pool = new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    ssl: false,
  });
  _pool.on('error', (err) => {
    console.error('[BloxFi] Store PostgreSQL pool error:', err.message);
  });
  return _pool;
}

// ─── Default settings (sama seperti createDefaultDatabase versi JSON) ────────

const DEFAULT_MONITORED_PACKAGES = [
  'com.shopee.merchant.id',
  'com.shopeepay.merchant.id',
  'com.shopee.food.merchant.id',
  'com.airpay.indonesia',
  'com.shopeepay.id',
  'com.shopee.id',
  'com.gopay.app',
  'com.gopay.merchant',
  'com.gojek.app',
  'com.gojek.partner',
  'id.dana',
  'id.dana.merchant',
  'com.ovo.app',
  'com.bca.merchant',
  'id.co.bri.brimerchant',
  'id.co.bankmandiri.merchant',
  'com.ovo.merchant',
  'id.co.bri.brimo',
  'com.bca',
  'com.bca.mybca.omni.android',
  'id.co.bankmandiri.livin',
  'id.bni.wondr',
  'com.seabank.indonesia',
];

function buildDefaultSettings(): StoreSettings {
  return {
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
    rateDisplayMode: 'auto',
    rateDisplayCustomText: '',
    packages: {
      robux_username: DEFAULT_USERNAME_PACKAGES.map((p) => ({ ...p })),
      robux_5hari: DEFAULT_GAMEPASS_PACKAGES.map((p) => ({ ...p })),
      robux_instan: DEFAULT_INSTAN_PACKAGES.map((p) => ({ ...p })),
    },
    gameItems: DEFAULT_GAME_ITEMS.map((item) => ({ ...item })),
    gameCategories: [],
    itemGameRate: {
      ratePerRobux: 110,
      regionalRatePerRobux: 110,
      pricingMode: 'global',
    },
    operatingSchedule: { ...DEFAULT_OPERATING_SCHEDULE },
    directQris: {
      enabled: false,
      staticQrisString: '',
      merchantName: '',
      merchantCity: '',
      channelName: 'QRIS Langsung (0% Fee)',
      useUniqueCode: true,
    },
    androidListener: {
      enabled: false,
      encryptedApiKey: null,
      encryptedWebhookSecret: null,
      monitoredPackages: [...DEFAULT_MONITORED_PACKAGES],
      lastPingAt: null,
      lastWebhookAt: null,
      processedEventIds: [],
    },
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
    robuxStockAccounts: [],
    promoCodes: [],
    gateways: {
      tripayEnabled: true,
      tripayProduction: process.env.TRIPAY_IS_PRODUCTION === 'true',
      encryptedTripayApiKey: null,
      encryptedTripayPrivateKey: null,
      tripayMerchantCode: process.env.TRIPAY_MERCHANT_CODE || null,
    },
    adminPasswordHash: null,
    adminPasswordSalt: null,
  };
}

// ─── Pemetaan StoreSettings <-> baris store_config ───────────────────────────

type ConfigRowMap = Record<string, unknown>;

function mapSettingsToConfigRows(s: StoreSettings): Array<[string, unknown]> {
  const storeInfo = {
    storeName: s.storeName,
    domain: s.domain,
    announcement: s.announcement,
    whatsappUrl: s.whatsappUrl,
    whatsappAdminLogin: s.whatsappAdminLogin,
    whatsappAdminGamepass: s.whatsappAdminGamepass,
    operatingHours: s.operatingHours,
  };
  const rates = {
    usernameRates: s.usernameRates,
    gamepassRatePer100: s.gamepassRatePer100,
    instanRates: s.instanRates,
    rateDisplayMode: s.rateDisplayMode || 'auto',
    rateDisplayCustomText: s.rateDisplayCustomText || '',
  };
  const packages = {
    robux_username: s.packages.robux_username,
    robux_5hari: s.packages.robux_5hari,
    robux_instan: s.packages.robux_instan,
  };
  const adminCredentials = {
    adminPasswordHash: s.adminPasswordHash,
    adminPasswordSalt: s.adminPasswordSalt,
  };
  return [
    ['store_info', storeInfo],
    ['service_availability', s.serviceAvailability],
    ['rates', rates],
    ['packages', packages],
    ['game_items', s.gameItems],
    ['game_categories', s.gameCategories ?? []],
    ['item_game_rate', s.itemGameRate ?? { ratePerRobux: 110, regionalRatePerRobux: 110, pricingMode: 'global' }],
    ['operating_schedule', s.operatingSchedule ?? DEFAULT_OPERATING_SCHEDULE],
    ['direct_qris', s.directQris ?? { enabled: false, staticQrisString: '', merchantName: '', merchantCity: '', channelName: 'QRIS Langsung (0% Fee)', useUniqueCode: true }],
    ['android_listener', s.androidListener ?? { enabled: false, encryptedApiKey: null, encryptedWebhookSecret: null, monitoredPackages: DEFAULT_MONITORED_PACKAGES, lastPingAt: null, lastWebhookAt: null, processedEventIds: [] }],
    ['payment_channels', s.paymentChannels],
    ['roblox_account', s.robloxAccount],
    ['roblox_pool', s.robloxPool],
    ['robux_stock_accounts', s.robuxStockAccounts],
    ['promo_codes', s.promoCodes ?? []],
    ['gateways', s.gateways],
    ['admin_credentials', adminCredentials],
  ];
}

function mergeSettingsFromConfig(cfg: ConfigRowMap): StoreSettings {
  const d = buildDefaultSettings();

  const storeInfo = (cfg.store_info ?? null) as Record<string, unknown> | null;
  const rates = (cfg.rates ?? null) as Record<string, unknown> | null;
  const packages = (cfg.packages ?? null) as Record<string, unknown> | null;
  const adminCreds = (cfg.admin_credentials ?? null) as Record<string, unknown> | null;
  const serviceAvail = (cfg.service_availability ?? null) as Record<string, unknown> | null;
  const ratesUsername = (rates?.usernameRates ?? null) as Record<string, unknown> | null;
  const ratesInstan = (rates?.instanRates ?? null) as Record<string, unknown> | null;
  const robloxAccount = (cfg.roblox_account ?? null) as Record<string, unknown> | null;
  const gateways = (cfg.gateways ?? null) as Record<string, unknown> | null;

  const rawStoreName = typeof storeInfo?.storeName === 'string' ? storeInfo.storeName : '';
  const rawDomain = typeof storeInfo?.domain === 'string' ? storeInfo.domain : '';

  const settings: StoreSettings = {
    ...d,
    storeName:
      !rawStoreName || rawStoreName === 'Bloxfii' ? 'BloxFi' : rawStoreName,
    domain: !rawDomain || rawDomain === 'bloxfii.id' ? 'bloxfi.id' : rawDomain,
    announcement:
      typeof storeInfo?.announcement === 'string' && storeInfo.announcement
        ? storeInfo.announcement
        : d.announcement,
    whatsappUrl:
      typeof storeInfo?.whatsappUrl === 'string' && storeInfo.whatsappUrl
        ? storeInfo.whatsappUrl
        : d.whatsappUrl,
    whatsappAdminLogin:
      typeof storeInfo?.whatsappAdminLogin === 'string' && storeInfo.whatsappAdminLogin
        ? storeInfo.whatsappAdminLogin
        : d.whatsappAdminLogin,
    whatsappAdminGamepass:
      typeof storeInfo?.whatsappAdminGamepass === 'string' && storeInfo.whatsappAdminGamepass
        ? storeInfo.whatsappAdminGamepass
        : d.whatsappAdminGamepass,
    operatingHours:
      typeof storeInfo?.operatingHours === 'string' && storeInfo.operatingHours
        ? storeInfo.operatingHours
        : d.operatingHours,
    serviceAvailability: {
      ...d.serviceAvailability,
      ...(serviceAvail || {}),
    } as StoreSettings['serviceAvailability'],
    usernameRates: {
      ...d.usernameRates,
      ...(ratesUsername || {}),
    } as StoreSettings['usernameRates'],
    gamepassRatePer100:
      typeof rates?.gamepassRatePer100 === 'number' && rates.gamepassRatePer100 > 0
        ? rates.gamepassRatePer100
        : d.gamepassRatePer100,
    instanRates: {
      ...d.instanRates,
      ...(ratesInstan || {}),
    } as StoreSettings['instanRates'],
    rateDisplayMode: (typeof rates?.rateDisplayMode === 'string'
      ? rates.rateDisplayMode
      : d.rateDisplayMode) as StoreSettings['rateDisplayMode'],
    rateDisplayCustomText:
      typeof rates?.rateDisplayCustomText === 'string'
        ? rates.rateDisplayCustomText
        : d.rateDisplayCustomText,
    packages: {
      robux_username: (Array.isArray(packages?.robux_username)
        ? (packages!.robux_username as StoreSettings['packages']['robux_username'])
        : d.packages.robux_username),
      robux_5hari: (Array.isArray(packages?.robux_5hari)
        ? (packages!.robux_5hari as StoreSettings['packages']['robux_5hari'])
        : d.packages.robux_5hari),
      robux_instan: (Array.isArray(packages?.robux_instan)
        ? (packages!.robux_instan as StoreSettings['packages']['robux_instan'])
        : d.packages.robux_instan),
    },
    gameItems: Array.isArray(cfg.game_items)
      ? (cfg.game_items as StoreSettings['gameItems'])
      : d.gameItems,
    gameCategories: (() => {
      if (Array.isArray(cfg.game_categories) && (cfg.game_categories as unknown[]).length > 0) {
        return cfg.game_categories as NonNullable<StoreSettings['gameCategories']>;
      }
      // Auto-seed kategori dari daftar game yang sudah ada di katalog agar kompatibel 100%
      const items = Array.isArray(cfg.game_items)
        ? (cfg.game_items as StoreSettings['gameItems'])
        : d.gameItems;
      const seen = new Set<string>();
      const seeded: NonNullable<StoreSettings['gameCategories']> = [];
      for (const it of items) {
        const key = it.game.trim().toLowerCase();
        if (!key || seen.has(key)) continue;
        seen.add(key);
        seeded.push({
          id: `cat-${key.replace(/[^a-z0-9]+/g, '-')}`,
          name: it.game.trim(),
          slug: key.replace(/[^a-z0-9]+/g, '-'),
          imageUrl: it.imageUrl || null,
          subtitle: 'Gift Gamepass & Item In-Game',
          badge: seeded.length === 0 ? 'Populer' : undefined,
          sortOrder: seeded.length,
          active: true,
          createdAt: new Date().toISOString(),
        });
      }
      return seeded;
    })(),
    itemGameRate: (() => {
      const r = (cfg.item_game_rate ?? null) as Record<string, unknown> | null;
      return {
        ratePerRobux: typeof r?.ratePerRobux === 'number' && r.ratePerRobux > 0 ? r.ratePerRobux : 110,
        regionalRatePerRobux: typeof r?.regionalRatePerRobux === 'number' && r.regionalRatePerRobux > 0 ? r.regionalRatePerRobux : 110,
        pricingMode: r?.pricingMode === 'regional' ? 'regional' : 'global',
      };
    })(),
    operatingSchedule: (() => {
      const sc = (cfg.operating_schedule ?? null) as Record<string, unknown> | null;
      if (!sc) return { ...DEFAULT_OPERATING_SCHEDULE };
      return {
        enabled: Boolean(sc.enabled),
        dailyEnabled: sc.dailyEnabled !== false,
        openTime: typeof sc.openTime === 'string' && /^\d{1,2}:\d{2}$/.test(sc.openTime) ? sc.openTime : '08:00',
        closeTime: typeof sc.closeTime === 'string' && /^\d{1,2}:\d{2}$/.test(sc.closeTime) ? sc.closeTime : '23:00',
        activeDays: Array.isArray(sc.activeDays) ? (sc.activeDays as number[]) : [0, 1, 2, 3, 4, 5, 6],
        closedDateRanges: Array.isArray(sc.closedDateRanges)
          ? (sc.closedDateRanges as NonNullable<StoreSettings['operatingSchedule']>['closedDateRanges'])
          : [],
        applyToServices: Array.isArray(sc.applyToServices)
          ? (sc.applyToServices as NonNullable<StoreSettings['operatingSchedule']>['applyToServices'])
          : ['robux_username', 'robux_5hari', 'robux_instan', 'item_game'],
        closedMessage:
          typeof sc.closedMessage === 'string' && sc.closedMessage.trim()
            ? sc.closedMessage
            : DEFAULT_OPERATING_SCHEDULE.closedMessage,
      };
    })(),
    promoCodes: Array.isArray(cfg.promo_codes)
      ? (cfg.promo_codes as StoreSettings['promoCodes'])
      : [],
    directQris: (() => {
      const dq = (cfg.direct_qris ?? null) as Record<string, unknown> | null;
      const rawProfiles = Array.isArray(dq?.profiles)
        ? (dq.profiles as NonNullable<StoreSettings['directQris']>['profiles']) || []
        : [];
      const legacyStatic = typeof dq?.staticQrisString === 'string' ? dq.staticQrisString : '';
      let profiles = [...rawProfiles];
      if (profiles.length === 0 && legacyStatic.trim()) {
        profiles = [
          {
            id: 'qris-default',
            label: typeof dq?.merchantName === 'string' && dq.merchantName ? dq.merchantName : 'QRIS Utama',
            staticQrisString: legacyStatic,
            merchantName: typeof dq?.merchantName === 'string' ? dq.merchantName : 'Merchant QRIS',
            merchantCity: typeof dq?.merchantCity === 'string' ? dq.merchantCity : 'Indonesia',
            acquirerName: typeof dq?.acquirerName === 'string' && dq.acquirerName ? dq.acquirerName : 'QRIS Merchant Nasional',
            acquirerCode: typeof dq?.acquirerCode === 'string' && dq.acquirerCode ? dq.acquirerCode : 'qris',
            nmid: typeof dq?.nmid === 'string' ? dq.nmid : '',
            recommendedPackages: [],
            createdAt: new Date().toISOString(),
          },
        ];
      }
      const rawActiveId = typeof dq?.activeProfileId === 'string' ? dq.activeProfileId : null;
      const activeProfile =
        profiles.find((p) => p.id === rawActiveId) || profiles[0] || null;

      return {
        enabled: Boolean(dq?.enabled),
        staticQrisString: activeProfile?.staticQrisString || legacyStatic,
        merchantName: activeProfile?.merchantName || (typeof dq?.merchantName === 'string' ? dq.merchantName : ''),
        merchantCity: activeProfile?.merchantCity || (typeof dq?.merchantCity === 'string' ? dq.merchantCity : ''),
        acquirerName: activeProfile?.acquirerName || (typeof dq?.acquirerName === 'string' ? dq.acquirerName : ''),
        acquirerCode: activeProfile?.acquirerCode || (typeof dq?.acquirerCode === 'string' ? dq.acquirerCode : 'qris'),
        nmid: activeProfile?.nmid || (typeof dq?.nmid === 'string' ? dq.nmid : ''),
        channelName:
          typeof dq?.channelName === 'string' && dq.channelName.trim()
            ? dq.channelName.trim()
            : 'QRIS Langsung (0% Fee)',
        useUniqueCode: dq?.useUniqueCode !== false,
        profiles,
        activeProfileId: activeProfile?.id || null,
      };
    })(),
    androidListener: (() => {
      const al = (cfg.android_listener ?? null) as Record<string, unknown> | null;
      return {
        enabled: Boolean(al?.enabled),
        encryptedApiKey: typeof al?.encryptedApiKey === 'string' ? al.encryptedApiKey : null,
        encryptedWebhookSecret: typeof al?.encryptedWebhookSecret === 'string' ? al.encryptedWebhookSecret : null,
        monitoredPackages:
          Array.isArray(al?.monitoredPackages) && al.monitoredPackages.length > 0
            ? (al.monitoredPackages as string[])
            : [...DEFAULT_MONITORED_PACKAGES],
        lastPingAt: typeof al?.lastPingAt === 'string' ? al.lastPingAt : null,
        lastWebhookAt: typeof al?.lastWebhookAt === 'string' ? al.lastWebhookAt : null,
        processedEventIds: Array.isArray(al?.processedEventIds)
          ? (al.processedEventIds as string[]).slice(-300)
          : [],
      };
    })(),
    paymentChannels: Array.isArray(cfg.payment_channels) && (cfg.payment_channels as unknown[]).length > 0
      ? (cfg.payment_channels as StoreSettings['paymentChannels']).map((ch) => ({
        ...ch,
        feeMin: typeof ch.feeMin === 'number' ? ch.feeMin : 0,
        minAmount: typeof ch.minAmount === 'number'
          ? ch.minAmount
          : ch.group === 'Virtual Account' ? 10000 : 0,
      }))
      : d.paymentChannels,
    robloxAccount: {
      ...d.robloxAccount,
      ...(robloxAccount || {}),
    } as StoreSettings['robloxAccount'],
    robloxPool: Array.isArray(cfg.roblox_pool)
      ? (cfg.roblox_pool as StoreSettings['robloxPool'])
      : [],
    robuxStockAccounts: Array.isArray(cfg.robux_stock_accounts)
      ? (cfg.robux_stock_accounts as StoreSettings['robuxStockAccounts'])
      : [],
    gateways: {
      ...d.gateways,
      ...(gateways || {}),
    } as StoreSettings['gateways'],
    adminPasswordHash:
      typeof adminCreds?.adminPasswordHash === 'string'
        ? adminCreds.adminPasswordHash
        : null,
    adminPasswordSalt:
      typeof adminCreds?.adminPasswordSalt === 'string'
        ? adminCreds.adminPasswordSalt
        : null,
  };

  return settings;
}

// ─── Validasi UUID ────────────────────────────────────────────────────────────

const UUID_REGEX = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

function assertUuid(value: string, label: string): string {
  if (!UUID_REGEX.test(value)) {
    throw new Error(`[BloxFi] ${label} bukan UUID valid: ${value.slice(0, 12)}…`);
  }
  return value;
}

// ─── readDatabase ──────────────────────────────────────────────────────────────

export async function readDatabase(): Promise<PersistedDatabase> {
  const pool = getStorePool();

  let cfgRows: Array<{ key: string; value: unknown }>;
  let orderRows: Array<{ data: unknown }>;
  let reviewRows: Array<{ data: unknown }>;

  try {
    const [cfgRes, ordersRes, reviewsRes] = await Promise.all([
      pool.query('SELECT key, value FROM store_config'),
      pool.query('SELECT data FROM orders ORDER BY created_at DESC'),
      pool.query('SELECT data FROM reviews ORDER BY created_at DESC'),
    ]);
    cfgRows = cfgRes.rows as Array<{ key: string; value: unknown }>;
    orderRows = ordersRes.rows as Array<{ data: unknown }>;
    reviewRows = reviewsRes.rows as Array<{ data: unknown }>;
  } catch (err) {
    console.error('[BloxFi] CRITICAL: readDatabase (PostgreSQL) gagal.', err);
    throw new Error('Database tidak dapat dibaca. Periksa log server segera.');
  }

  const cfg: ConfigRowMap = {};
  for (const row of cfgRows) {
    cfg[row.key] = row.value;
  }

  return {
    settings: mergeSettingsFromConfig(cfg),
    orders: orderRows.map((r) => r.data as OrderRecord),
    reviews: reviewRows.map((r) => r.data as ReviewRecord),
  };
}

// ─── writeDatabase ─────────────────────────────────────────────────────────────

// Kunci advisory tetap — semua penulis snapshot store memakai kunci yang sama.
const STORE_ADVISORY_LOCK_KEY = 918273645;

export async function writeDatabase(db: PersistedDatabase): Promise<void> {
  const pool = getStorePool();
  const client: PoolClient = await pool.connect();

  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock($1)', [
      STORE_ADVISORY_LOCK_KEY,
    ]);

    // 1. Upsert seluruh baris konfigurasi toko.
    for (const [key, value] of mapSettingsToConfigRows(db.settings)) {
      await client.query(
        `INSERT INTO store_config (key, value, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (key) DO UPDATE
           SET value = EXCLUDED.value,
               updated_at = NOW()`,
        [key, JSON.stringify(value ?? null)]
      );
    }

    // 2. Sinkronisasi snapshot orders (upsert + hapus baris yang tidak ada lagi).
    const orderIds = db.orders.map((o) => assertUuid(o.id, 'order.id'));
    await client.query(
      `DELETE FROM orders WHERE id <> ALL($1::uuid[])`,
      [orderIds]
    );
    for (const o of db.orders) {
      await client.query(
        `INSERT INTO orders (
           id, invoice_code, service_type, status, roblox_username,
           robux_amount, created_at, updated_at, data
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb)
         ON CONFLICT (id) DO UPDATE SET
           invoice_code    = EXCLUDED.invoice_code,
           service_type    = EXCLUDED.service_type,
           status          = EXCLUDED.status,
           roblox_username = EXCLUDED.roblox_username,
           robux_amount    = EXCLUDED.robux_amount,
           created_at      = EXCLUDED.created_at,
           updated_at      = EXCLUDED.updated_at,
           data            = EXCLUDED.data`,
        [
          assertUuid(o.id, 'order.id'),
          o.invoiceCode,
          o.serviceType,
          o.status,
          o.robloxUsername,
          o.robuxAmount,
          o.createdAt,
          o.updatedAt,
          JSON.stringify(o),
        ]
      );
    }

    // 3. Sinkronisasi snapshot reviews.
    const reviewIds = db.reviews.map((r) => assertUuid(r.id, 'review.id'));
    await client.query(
      `DELETE FROM reviews WHERE id <> ALL($1::uuid[])`,
      [reviewIds]
    );
    for (const r of db.reviews) {
      const orderId =
        r.orderId && UUID_REGEX.test(r.orderId) ? r.orderId : null;
      await client.query(
        `INSERT INTO reviews (
           id, invoice_code, order_id, rating, created_at, data
         ) VALUES ($1,$2,$3,$4,$5,$6::jsonb)
         ON CONFLICT (id) DO UPDATE SET
           invoice_code = EXCLUDED.invoice_code,
           order_id     = EXCLUDED.order_id,
           rating       = EXCLUDED.rating,
           created_at   = EXCLUDED.created_at,
           data         = EXCLUDED.data`,
        [
          assertUuid(r.id, 'review.id'),
          r.invoiceCode,
          orderId,
          r.rating,
          r.createdAt,
          JSON.stringify(r),
        ]
      );
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    console.error('[BloxFi] CRITICAL: writeDatabase (PostgreSQL) gagal.', err);
    throw err;
  } finally {
    client.release();
  }
}

// ─── Public storefront projection ──────────────────────────────────────────────

function maskUsername(username: string): string {
  const clean = username.trim();
  if (clean.length <= 3) return `${clean.slice(0, 1)}***`;
  return `${clean.slice(0, Math.min(4, clean.length - 2))}***`;
}

export async function getPublicStorefrontData(): Promise<PublicStorefrontData> {
  const db = await readDatabase();
  const s = db.settings;

  // ── Kanal Pembayaran: auto-fetch dari Tripay API (realtime) ──────────────
  // Jika credential Tripay sudah diisi, ambil langsung dari Tripay sehingga
  // apapun yang aktif/nonaktif di dashboard Tripay langsung merefleksi di checkout.
  // Jika gagal (timeout, belum diisi, sandbox), fallback ke data DB, lalu ke default.
  let activeChannels: StoreSettings['paymentChannels'] = [];

  if (s.gateways.tripayEnabled) {
    const liveTripay = await fetchTripayLiveChannels(s);
    if (liveTripay && liveTripay.length > 0) {
      activeChannels = liveTripay;
    } else {
      const dbChannels = s.paymentChannels.filter((c) => c.enabled);
      activeChannels = dbChannels.length > 0 ? dbChannels : DEFAULT_PAYMENT_CHANNELS;
    }
  }

  // Jika QRIS Statis -> Dinamis (Merchant Sendiri) aktif, tampilkan di urutan teratas QR Code
  if (s.directQris?.enabled && s.directQris.staticQrisString?.trim()) {
    const directChannel: StoreSettings['paymentChannels'][number] = {
      code: 'QRIS_DIRECT',
      name: s.directQris.channelName || 'QRIS Langsung (0% Fee)',
      group: 'QRIS & E-Wallet',
      gateway: 'qris_direct',
      feeFlat: 0,
      feePercent: 0,
      feeMin: 0,
      minAmount: 0,
      enabled: true,
    };
    activeChannels = [
      directChannel,
      ...activeChannels.filter((c) => c.code !== 'QRIS_DIRECT'),
    ];
  }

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
    // Prioritas: robuxStockAccounts (sistem baru)
    s.robuxStockAccounts && s.robuxStockAccounts.length > 0
      ? s.robuxStockAccounts
        .filter((a) => a.enabled)
        .reduce((sum, a) => sum + (a.balance ?? 0), 0)
      // Fallback ke robloxPool (kompatibilitas lama)
      : s.robloxPool.length > 0
        ? enabledPoolWithBalance.length > 0
          ? enabledPoolWithBalance.reduce(
            (sum, acc) => sum + (acc.accountBalance ?? 0),
            0
          )
          : null
        : s.robloxAccount.accountBalance;

  // Hitung total unit terjual REAL per itemId dari semua order lunas (single item + multi-item cart)
  const itemRealSold = new Map<string, number>();
  for (const o of db.orders) {
    if (!['paid', 'processing', 'completed'].includes(o.status)) continue;
    if (o.serviceType !== 'item_game') continue;
    if (Array.isArray(o.cartItems) && o.cartItems.length > 0) {
      for (const ci of o.cartItems) {
        if (!ci.itemId) continue;
        itemRealSold.set(
          ci.itemId,
          (itemRealSold.get(ci.itemId) || 0) + Math.max(1, ci.quantity || 1)
        );
      }
    } else if (o.itemId) {
      itemRealSold.set(o.itemId, (itemRealSold.get(o.itemId) || 0) + 1);
    }
  }

  // Hitung rating per nama item dari ulasan terverifikasi (fallback ke rata-rata toko / 5.0)
  const itemRatingAcc = new Map<string, { sum: number; count: number }>();
  for (const r of db.reviews) {
    if (r.serviceType !== 'item_game' || !r.itemName) continue;
    const key = r.itemName.trim().toLowerCase();
    const cur = itemRatingAcc.get(key) || { sum: 0, count: 0 };
    cur.sum += r.rating;
    cur.count += 1;
    itemRatingAcc.set(key, cur);
  }
  const fallbackRating = reviewSummary.totalReviews > 0 ? reviewSummary.averageRating : 5.0;

  const enrichedGameItems = s.gameItems.map((it) => {
    const offset = typeof it.soldCountOffset === 'number' && it.soldCountOffset > 0 ? Math.round(it.soldCountOffset) : 0;
    const real = itemRealSold.get(it.id) || 0;
    const rStats = itemRatingAcc.get(it.name.trim().toLowerCase());
    const rating = rStats && rStats.count > 0
      ? Math.round((rStats.sum / rStats.count) * 10) / 10
      : fallbackRating;
    return {
      ...it,
      soldCount: offset + real,
      rating,
    };
  });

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
    rateDisplayMode: s.rateDisplayMode || 'auto',
    rateDisplayCustomText: s.rateDisplayCustomText || '',
    packages: {
      robux_username: s.packages.robux_username.filter((p) => p.enabled),
      robux_5hari: s.packages.robux_5hari.filter((p) => p.enabled),
      robux_instan: s.packages.robux_instan.filter((p) => p.enabled),
    },
    gameItems: enrichedGameItems,
    gameCategories: (s.gameCategories ?? [])
      .filter((c) => c.active)
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)),
    itemGameRate: s.itemGameRate ?? {
      ratePerRobux: 110,
      regionalRatePerRobux: 110,
      pricingMode: 'global',
    },
    operatingSchedule: s.operatingSchedule ?? { ...DEFAULT_OPERATING_SCHEDULE },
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
    cartItems: order.cartItems,
    subtotal: order.subtotal,
    uniqueCode: order.uniqueCode,
    promoCode: order.promoCode,
    discountAmount: order.discountAmount,
    paymentFee: order.paymentFee,
    totalAmount: order.totalAmount,
    paymentGateway: order.paymentGateway,
    paymentChannelCode: order.paymentChannelCode,
    paymentChannelName: order.paymentChannelName,
    paymentReference: order.paymentReference,
    paymentUrl: order.paymentUrl,
    paymentQrUrl: order.paymentQrUrl ?? null,
    paymentQrString: order.paymentQrString ?? null,
    paymentPayCode: order.paymentPayCode ?? null,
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
