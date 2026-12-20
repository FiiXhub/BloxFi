/**
 * BloxFi — Migrasi data bloxfii-store.json -> PostgreSQL.
 *
 * Pemakaian:
 *   node scripts/migrate-json-to-pg.mjs <path-ke-bloxfii-store.json>
 *
 * Environment:
 *   DATABASE_URL — connection string PostgreSQL tujuan.
 *
 * Skema tujuan: orders / reviews / store_config (lihat lib/store.ts).
 * Script ini idempotent: upsert berdasarkan id/invoice_code, sehingga
 * aman dijalankan ulang.
 */
import fs from 'node:fs';
import pg from 'pg';

const jsonPath = process.argv[2];
if (!jsonPath) {
  console.error('Pemakaian: node scripts/migrate-json-to-pg.mjs <bloxfii-store.json>');
  process.exit(1);
}
const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error('DATABASE_URL belum diset.');
  process.exit(1);
}

const UUID_RE = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

const raw = fs.readFileSync(jsonPath, 'utf8');
const parsed = JSON.parse(raw);
const settings = parsed.settings || {};
const orders = Array.isArray(parsed.orders) ? parsed.orders : [];
const reviews = Array.isArray(parsed.reviews) ? parsed.reviews : [];

function pick(obj, keys) {
  const out = {};
  for (const k of keys) if (obj && obj[k] !== undefined) out[k] = obj[k];
  return out;
}

const configRows = [
  ['store_info', pick(settings, [
    'storeName', 'domain', 'announcement', 'whatsappUrl',
    'whatsappAdminLogin', 'whatsappAdminGamepass', 'operatingHours',
  ])],
  ['service_availability', settings.serviceAvailability ?? {}],
  ['rates', {
    usernameRates: settings.usernameRates ?? {},
    gamepassRatePer100: settings.gamepassRatePer100 ?? null,
    instanRates: settings.instanRates ?? {},
  }],
  ['packages', settings.packages ?? {}],
  ['game_items', settings.gameItems ?? []],
  ['payment_channels', settings.paymentChannels ?? []],
  ['roblox_account', settings.robloxAccount ?? {}],
  ['roblox_pool', settings.robloxPool ?? []],
  ['gateways', settings.gateways ?? {}],
  ['admin_credentials', {
    adminPasswordHash: settings.adminPasswordHash ?? null,
    adminPasswordSalt: settings.adminPasswordSalt ?? null,
  }],
];

const pool = new pg.Pool({
  connectionString,
  max: 4,
  ssl: false,
});

async function main() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    for (const [key, value] of configRows) {
      await client.query(
        `INSERT INTO store_config (key, value, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (key) DO UPDATE
           SET value = EXCLUDED.value, updated_at = NOW()`,
        [key, JSON.stringify(value ?? null)]
      );
      console.log(`[config] ${key}: ok`);
    }

    let orderCount = 0;
    for (const o of orders) {
      if (!UUID_RE.test(String(o.id))) {
        console.warn(`[orders] SKIP id tidak valid: ${o.id}`);
        continue;
      }
      await client.query(
        `INSERT INTO orders (
           id, invoice_code, service_type, status, roblox_username,
           robux_amount, created_at, updated_at, data
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb)
         ON CONFLICT (id) DO UPDATE SET
           invoice_code = EXCLUDED.invoice_code,
           service_type = EXCLUDED.service_type,
           status = EXCLUDED.status,
           roblox_username = EXCLUDED.roblox_username,
           robux_amount = EXCLUDED.robux_amount,
           created_at = EXCLUDED.created_at,
           updated_at = EXCLUDED.updated_at,
           data = EXCLUDED.data`,
        [
          o.id, o.invoiceCode, o.serviceType, o.status, o.robloxUsername,
          o.robuxAmount, o.createdAt, o.updatedAt, JSON.stringify(o),
        ]
      );
      orderCount += 1;
    }
    console.log(`[orders] dimigrasikan: ${orderCount}/${orders.length}`);

    let reviewCount = 0;
    for (const r of reviews) {
      if (!UUID_RE.test(String(r.id))) {
        console.warn(`[reviews] SKIP id tidak valid: ${r.id}`);
        continue;
      }
      const orderId = r.orderId && UUID_RE.test(String(r.orderId)) ? r.orderId : null;
      await client.query(
        `INSERT INTO reviews (
           id, invoice_code, order_id, rating, created_at, data
         ) VALUES ($1,$2,$3,$4,$5,$6::jsonb)
         ON CONFLICT (id) DO UPDATE SET
           invoice_code = EXCLUDED.invoice_code,
           order_id = EXCLUDED.order_id,
           rating = EXCLUDED.rating,
           created_at = EXCLUDED.created_at,
           data = EXCLUDED.data`,
        [
          r.id, r.invoiceCode, orderId, r.rating, r.createdAt, JSON.stringify(r),
        ]
      );
      reviewCount += 1;
    }
    console.log(`[reviews] dimigrasikan: ${reviewCount}/${reviews.length}`);

    await client.query('COMMIT');

    const check = await client.query(
      `SELECT (SELECT COUNT(*) FROM orders) AS orders,
              (SELECT COUNT(*) FROM reviews) AS reviews,
              (SELECT COUNT(*) FROM store_config) AS config`
    );
    console.log('[verify] final counts:', check.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error('MIGRASI GAGAL:', err);
  process.exit(1);
});
