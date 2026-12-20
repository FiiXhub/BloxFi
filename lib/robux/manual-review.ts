/**
 * BloxFi — Alur semi-otomatis PENDING_MANUAL_REVIEW.
 *
 * Mendukung dua sumber akun pool:
 *
 * A) stock_accounts (tabel PostgreSQL) — akun dengan cookie, dipakai worker
 *    auto-send. Kuota daily_sent/monthly_sent dipotong secara atomik.
 *
 * B) roblox_pool (store_config JSONB) — akun manual tanpa cookie, hanya
 *    saldo awal yang dicatat admin. Kuota tidak dipotong dari stock_accounts;
 *    saldo di store_config diupdate setelah Mark as Sent.
 *
 * Cookie .ROBLOSECURITY tidak pernah keluar dari layer ini.
 */
import { getPool } from './db';
import type { Pool, PoolClient } from 'pg';

export const DAILY_LIMIT_ROBUX   = 5000;
export const MONTHLY_LIMIT_ROBUX = 10000;

export type ManualSentErrorCode =
  | 'NOT_FOUND'
  | 'ALREADY_COMPLETED'
  | 'INVALID_STATE'
  | 'NO_ACCOUNT'
  | 'LIMIT_DAILY'
  | 'LIMIT_MONTHLY';

export class ManualSentError extends Error {
  code: ManualSentErrorCode;
  detail: Record<string, unknown>;
  constructor(code: ManualSentErrorCode, message: string, detail: Record<string, unknown> = {}) {
    super(message);
    this.name = 'ManualSentError';
    this.code = code;
    this.detail = detail;
  }
}

export interface ManualReviewAccountInfo {
  /** null = akun dari roblox_pool (manual), angka = id di stock_accounts */
  id: number | null;
  source: 'stock_accounts' | 'roblox_pool';
  poolId?: string;           // UUID dari roblox_pool jika source=roblox_pool
  username: string;
  userId: number | null;
  robuxBalance: number;
  status: string;
  dailyRemaining: number;
  monthlyRemaining: number;
}

export interface ManualReviewEntry {
  invoiceCode: string;
  targetUsername: string;
  targetUserId: number | null;
  amountRobux: number;
  queuedAt: string | null;
  account: ManualReviewAccountInfo | null;
}

export interface ManualSentResult {
  invoiceCode: string;
  orderId: number;
  amountRobux: number;
  account: {
    id: number | null;
    poolId?: string;
    username: string;
    userId: number | null;
  };
  dailyRemaining: number;
  monthlyRemaining: number;
}

// ─── Helpers internal ─────────────────────────────────────────────────────────

const RESET_ONE_SQL = `
  UPDATE stock_accounts SET
    daily_sent       = CASE WHEN daily_reset_at   < NOW() - INTERVAL '24 hours' THEN 0 ELSE daily_sent END,
    daily_reset_at   = CASE WHEN daily_reset_at   < NOW() - INTERVAL '24 hours' THEN NOW() ELSE daily_reset_at END,
    monthly_sent     = CASE WHEN monthly_reset_at < NOW() - INTERVAL '30 days'  THEN 0 ELSE monthly_sent END,
    monthly_reset_at = CASE WHEN monthly_reset_at < NOW() - INTERVAL '30 days'  THEN NOW() ELSE monthly_reset_at END,
    updated_at = NOW()
  WHERE id = $1
`;

const RESET_ACTIVE_SQL = `
  UPDATE stock_accounts SET
    daily_sent       = CASE WHEN daily_reset_at   < NOW() - INTERVAL '24 hours' THEN 0 ELSE daily_sent END,
    daily_reset_at   = CASE WHEN daily_reset_at   < NOW() - INTERVAL '24 hours' THEN NOW() ELSE daily_reset_at END,
    monthly_sent     = CASE WHEN monthly_reset_at < NOW() - INTERVAL '30 days'  THEN 0 ELSE monthly_sent END,
    monthly_reset_at = CASE WHEN monthly_reset_at < NOW() - INTERVAL '30 days'  THEN NOW() ELSE monthly_reset_at END,
    updated_at = NOW()
  WHERE status = 'ACTIVE'
`;

interface AccountRow {
  id: number;
  username: string;
  user_id: number | null;
  robux_balance: number;
  status: string;
  daily_sent: number;
  monthly_sent: number;
}

interface PoolAccountJson {
  id: string;
  label: string;
  accountUsername: string | null;
  accountUserId: number | null;
  accountBalance: number | null;
  enabled: boolean;
  encryptedCookie: string;
  lastUsedAt: string | null;
  lastError: string | null;
}

/** Ambil semua akun roblox_pool dari store_config (tidak termasuk field cookie). */
async function getRobloxPool(pg: Pool): Promise<PoolAccountJson[]> {
  const { rows } = await pg.query<{ value: PoolAccountJson[] }>(
    `SELECT value FROM store_config WHERE key = 'roblox_pool' LIMIT 1`
  );
  const val = rows[0]?.value;
  return Array.isArray(val) ? val : [];
}

// ─── Overview antrean PENDING_MANUAL_REVIEW ───────────────────────────────────

export async function getManualReviewOverview(): Promise<ManualReviewEntry[]> {
  const pg = getPool();

  // 1. Ambil semua order PENDING_MANUAL_REVIEW + join ke stock_accounts
  const { rows } = await pg.query<{
    invoice_code: string;
    target_username: string;
    target_user_id: number | null;
    amount_robux: number;
    queued_at: Date | null;
    stock_account_id: number | null;
    // dari JOIN (mungkin null jika akun manual)
    sa_id: number | null;
    sa_username: string | null;
    sa_user_id: number | null;
    sa_balance: number | null;
    sa_status: string | null;
    sa_daily: number | null;
    sa_monthly: number | null;
  }>(
    `SELECT ro.invoice_code, ro.target_username, ro.target_user_id,
            ro.amount_robux, ro.queued_at, ro.stock_account_id,
            sa.id          AS sa_id,
            sa.username    AS sa_username,
            sa.user_id     AS sa_user_id,
            sa.robux_balance AS sa_balance,
            sa.status      AS sa_status,
            sa.daily_sent  AS sa_daily,
            sa.monthly_sent AS sa_monthly
     FROM robux_orders ro
     LEFT JOIN stock_accounts sa ON sa.id = ro.stock_account_id
     WHERE ro.delivery_status = 'PENDING_MANUAL_REVIEW'
     ORDER BY ro.created_at ASC`
  );

  // 2. Ambil roblox_pool sekali untuk lookup akun manual
  const poolAccounts = await getRobloxPool(pg);

  return rows.map((r) => {
    // Kasus A: akun ada di stock_accounts
    if (r.sa_id !== null) {
      return {
        invoiceCode: r.invoice_code,
        targetUsername: r.target_username,
        targetUserId: r.target_user_id,
        amountRobux: r.amount_robux,
        queuedAt: r.queued_at ? new Date(r.queued_at).toISOString() : null,
        account: {
          id: r.sa_id,
          source: 'stock_accounts' as const,
          username: r.sa_username ?? '(tidak diketahui)',
          userId: r.sa_user_id,
          robuxBalance: r.sa_balance ?? 0,
          status: r.sa_status ?? 'UNKNOWN',
          dailyRemaining: Math.max(0, DAILY_LIMIT_ROBUX - (r.sa_daily ?? 0)),
          monthlyRemaining: Math.max(0, MONTHLY_LIMIT_ROBUX - (r.sa_monthly ?? 0)),
        },
      };
    }

    // Kasus B: tidak ada di stock_accounts — cari di roblox_pool berdasarkan
    // invoice_code atau target_username (worker menyimpan rekomendasi di
    // robux_orders.last_error mengandung "@username" atau cukup cari manual
    // by username matching).
    const poolAcc = poolAccounts.find(
      (a) =>
        a.enabled &&
        (a.accountUsername?.toLowerCase() === r.target_username.toLowerCase() ||
          // fallback: cari akun aktif pertama yang saldo-nya cukup
          (a.accountBalance !== null && a.accountBalance >= r.amount_robux))
    ) ?? (poolAccounts.find((a) => a.enabled) ?? null);

    if (poolAcc) {
      return {
        invoiceCode: r.invoice_code,
        targetUsername: r.target_username,
        targetUserId: r.target_user_id,
        amountRobux: r.amount_robux,
        queuedAt: r.queued_at ? new Date(r.queued_at).toISOString() : null,
        account: {
          id: null,
          source: 'roblox_pool' as const,
          poolId: poolAcc.id,
          username: poolAcc.accountUsername ?? poolAcc.label,
          userId: poolAcc.accountUserId,
          robuxBalance: poolAcc.accountBalance ?? 0,
          status: 'ACTIVE',
          // Akun manual tidak punya tracking kuota harian/bulanan di DB;
          // tampilkan saldo tersisa sebagai "remaining" (informatif saja)
          dailyRemaining: Math.max(0, Math.min(
            DAILY_LIMIT_ROBUX,
            poolAcc.accountBalance ?? 0
          )),
          monthlyRemaining: Math.max(0, Math.min(
            MONTHLY_LIMIT_ROBUX,
            poolAcc.accountBalance ?? 0
          )),
        },
      };
    }

    return {
      invoiceCode: r.invoice_code,
      targetUsername: r.target_username,
      targetUserId: r.target_user_id,
      amountRobux: r.amount_robux,
      queuedAt: r.queued_at ? new Date(r.queued_at).toISOString() : null,
      account: null,
    };
  });
}

// ─── Mark as Sent ─────────────────────────────────────────────────────────────

interface RobuxOrderRow {
  id: number;
  amount_robux: number;
  delivery_status: string;
  stock_account_id: number | null;
}

export async function markManualSent(
  invoiceCode: string,
  note?: string
): Promise<ManualSentResult> {
  const pg = getPool();
  const client: PoolClient = await pg.connect();

  try {
    await client.query('BEGIN');

    // 1. Kunci baris robux_orders
    const orderRes = await client.query<RobuxOrderRow>(
      `SELECT id, amount_robux, delivery_status, stock_account_id
       FROM robux_orders WHERE invoice_code = $1 FOR UPDATE`,
      [invoiceCode]
    );
    const order = orderRes.rows[0];
    if (!order) {
      throw new ManualSentError(
        'NOT_FOUND',
        `Invoice ${invoiceCode} tidak ditemukan di antrean pengiriman.`
      );
    }

    // 2. Idempoten: tolak jika sudah COMPLETED
    if (order.delivery_status === 'COMPLETED') {
      throw new ManualSentError(
        'ALREADY_COMPLETED',
        `Invoice ${invoiceCode} sudah ditandai terkirim sebelumnya. Kuota tidak dipotong ulang.`
      );
    }
    if (order.delivery_status !== 'PENDING_MANUAL_REVIEW') {
      throw new ManualSentError(
        'INVALID_STATE',
        `Status antrean invoice ${invoiceCode} adalah ${order.delivery_status}; hanya PENDING_MANUAL_REVIEW yang bisa ditandai terkirim manual.`
      );
    }

    const amount = order.amount_robux;

    // 3. Coba resolve akun dari stock_accounts
    let stockAccountId = order.stock_account_id;
    let stockAccount: AccountRow | null = null;

    if (stockAccountId !== null) {
      const res = await client.query<AccountRow>(
        `SELECT id, username, user_id, robux_balance, status, daily_sent, monthly_sent
         FROM stock_accounts WHERE id = $1 FOR UPDATE`,
        [stockAccountId]
      );
      stockAccount = res.rows[0] ?? null;
      if (!stockAccount) stockAccountId = null;
    }

    // Jika tidak ada di stock_accounts, coba pilih dari stock_accounts aktif
    if (!stockAccount) {
      await client.query(RESET_ACTIVE_SQL);
      const candidateRes = await client.query<AccountRow>(
        `SELECT id, username, user_id, robux_balance, status, daily_sent, monthly_sent
         FROM stock_accounts
         WHERE status = 'ACTIVE'
           AND (cooldown_until IS NULL OR cooldown_until < NOW())
           AND (daily_sent   + $1) <= $2
           AND (monthly_sent + $1) <= $3
         ORDER BY last_used_at NULLS FIRST LIMIT 1 FOR UPDATE SKIP LOCKED`,
        [amount, DAILY_LIMIT_ROBUX, MONTHLY_LIMIT_ROBUX]
      );
      stockAccount = candidateRes.rows[0] ?? null;
      stockAccountId = stockAccount?.id ?? null;
    }

    // 4A. JALUR STOCK_ACCOUNTS: potong kuota atomik
    if (stockAccount && stockAccountId !== null) {
      await client.query(RESET_ONE_SQL, [stockAccountId]);
      const freshRes = await client.query<AccountRow>(
        `SELECT id, username, user_id, robux_balance, status, daily_sent, monthly_sent
         FROM stock_accounts WHERE id = $1 FOR UPDATE`,
        [stockAccountId]
      );
      const acc = freshRes.rows[0];
      if (!acc) throw new ManualSentError('NO_ACCOUNT', 'Akun tidak ditemukan saat konfirmasi.');

      if (acc.daily_sent + amount > DAILY_LIMIT_ROBUX) {
        throw new ManualSentError(
          'LIMIT_DAILY',
          `Kuota harian @${acc.username} tidak cukup (sisa ${Math.max(0, DAILY_LIMIT_ROBUX - acc.daily_sent)} R$ untuk ${amount} R$).`,
          { dailyRemaining: DAILY_LIMIT_ROBUX - acc.daily_sent }
        );
      }
      if (acc.monthly_sent + amount > MONTHLY_LIMIT_ROBUX) {
        throw new ManualSentError(
          'LIMIT_MONTHLY',
          `Kuota bulanan @${acc.username} tidak cukup (sisa ${Math.max(0, MONTHLY_LIMIT_ROBUX - acc.monthly_sent)} R$).`,
          { monthlyRemaining: MONTHLY_LIMIT_ROBUX - acc.monthly_sent }
        );
      }

      await client.query(
        `UPDATE stock_accounts SET
           daily_sent   = daily_sent   + $2,
           monthly_sent = monthly_sent + $2,
           robux_balance = GREATEST(0, robux_balance - $2),
           last_used_at = NOW(), updated_at = NOW()
         WHERE id = $1`,
        [stockAccountId, amount]
      );

      const auditEntry = {
        event: 'MANUAL_SENT', at: new Date().toISOString(), actor: 'admin',
        note: note?.trim() || null, account_id: stockAccountId,
        account_username: acc.username, amount_robux: amount,
        invoice_code: invoiceCode, source: 'stock_accounts',
      };
      await client.query(
        `UPDATE robux_orders SET
           delivery_status = 'COMPLETED', completed_at = NOW(),
           stock_account_id = $2, last_error = NULL,
           audit_log = COALESCE(audit_log, '[]'::jsonb) || $3::jsonb,
           updated_at = NOW()
         WHERE id = $1`,
        [order.id, stockAccountId, JSON.stringify(auditEntry)]
      );
      await client.query('COMMIT');

      return {
        invoiceCode, orderId: order.id, amountRobux: amount,
        account: { id: stockAccountId, username: acc.username, userId: acc.user_id },
        dailyRemaining: DAILY_LIMIT_ROBUX - (acc.daily_sent + amount),
        monthlyRemaining: MONTHLY_LIMIT_ROBUX - (acc.monthly_sent + amount),
      };
    }

    // 4B. JALUR ROBLOX_POOL MANUAL: tidak ada stock_accounts → update store_config
    const poolAccountsRes = await client.query<{ value: PoolAccountJson[] }>(
      `SELECT value FROM store_config WHERE key = 'roblox_pool' FOR UPDATE`
    );
    const poolAccounts: PoolAccountJson[] = Array.isArray(poolAccountsRes.rows[0]?.value)
      ? poolAccountsRes.rows[0].value
      : [];

    const enabledPool = poolAccounts.filter((a) => a.enabled);
    if (enabledPool.length === 0) {
      throw new ManualSentError(
        'NO_ACCOUNT',
        'Tidak ada akun pool aktif. Tambahkan akun di tab Akun Roblox Pool, lalu coba lagi.'
      );
    }

    // Pilih akun: saldo cukup + LRU (lastUsedAt terlama)
    const eligible = enabledPool.filter(
      (a) => (a.accountBalance ?? 0) >= amount
    ).sort((a, b) => {
      const ta = a.lastUsedAt ? new Date(a.lastUsedAt).getTime() : 0;
      const tb = b.lastUsedAt ? new Date(b.lastUsedAt).getTime() : 0;
      return ta - tb;
    });

    const chosenPool = eligible[0] ?? enabledPool.sort((a, b) =>
      (b.accountBalance ?? 0) - (a.accountBalance ?? 0)
    )[0];

    if (!chosenPool) {
      throw new ManualSentError(
        'NO_ACCOUNT',
        'Tidak ada akun pool aktif yang bisa dipilih.'
      );
    }

    const now = new Date().toISOString();
    const chosenIdx = poolAccounts.findIndex((a) => a.id === chosenPool.id);
    if (chosenIdx !== -1) {
      poolAccounts[chosenIdx] = {
        ...poolAccounts[chosenIdx],
        accountBalance: Math.max(0, (chosenPool.accountBalance ?? 0) - amount),
        lastUsedAt: now,
        lastError: null,
      };
    }

    await client.query(
      `UPDATE store_config SET value = $1::jsonb, updated_at = NOW() WHERE key = 'roblox_pool'`,
      [JSON.stringify(poolAccounts)]
    );

    // Sinkronisasi saldo ke stock_accounts juga (agar worker punya data terbaru)
    try {
      await client.query(
        `UPDATE stock_accounts SET
           robux_balance = GREATEST(0, robux_balance - $2),
           last_used_at = NOW(),
           updated_at = NOW()
         WHERE LOWER(username) = LOWER($1)`,
        [chosenPool.accountUsername ?? chosenPool.label, amount]
      );
    } catch (syncErr) {
      console.error('[BloxFi] Gagal sync stock_accounts setelah mark-manual-sent:', syncErr);
      // non-fatal
    }

    const auditEntry = {
      event: 'MANUAL_SENT', at: now, actor: 'admin',
      note: note?.trim() || null, pool_id: chosenPool.id,
      account_username: chosenPool.accountUsername ?? chosenPool.label,
      amount_robux: amount, invoice_code: invoiceCode, source: 'roblox_pool',
    };
    await client.query(
      `UPDATE robux_orders SET
         delivery_status = 'COMPLETED', completed_at = NOW(),
         last_error = NULL,
         audit_log = COALESCE(audit_log, '[]'::jsonb) || $2::jsonb,
         updated_at = NOW()
       WHERE id = $1`,
      [order.id, JSON.stringify(auditEntry)]
    );
    await client.query('COMMIT');

    const accUsername = chosenPool.accountUsername ?? chosenPool.label;
    const newBal = Math.max(0, (chosenPool.accountBalance ?? 0) - amount);
    return {
      invoiceCode, orderId: order.id, amountRobux: amount,
      account: {
        id: null,
        poolId: chosenPool.id,
        username: accUsername,
        userId: chosenPool.accountUserId,
      },
      dailyRemaining: Math.max(0, Math.min(DAILY_LIMIT_ROBUX, newBal)),
      monthlyRemaining: Math.max(0, Math.min(MONTHLY_LIMIT_ROBUX, newBal)),
    };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}
