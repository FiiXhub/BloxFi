/**
 * BloxFi — PostgreSQL client untuk sistem Robux Via Username.
 */
import { Pool } from 'pg';

let _pool: Pool | null = null;

export function getPool(): Pool {
  if (_pool) return _pool;
  const connectionString = process.env.ROBUX_DATABASE_URL;
  if (!connectionString) {
    throw new Error('[BloxFi] ROBUX_DATABASE_URL belum diset.');
  }
  _pool = new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    ssl: false,
  });
  _pool.on('error', (err) => {
    console.error('[BloxFi] PostgreSQL pool error:', err.message);
  });
  return _pool;
}

// ─── Type definitions ────────────────────────────────────────────────────────

export type AccountStatus  = 'ACTIVE' | 'PAUSED' | 'NEED_RELOGIN';
export type AccountType    = '18_PLUS' | 'KIDS_SELECT';
export type PaymentGateway = 'MIDTRANS' | 'TRIPAY';
export type PaymentStatus  = 'PENDING' | 'PAID' | 'CANCELLED';
export type DeliveryStatus =
  | 'QUEUED'
  | 'PROCESSING'
  | 'COMPLETED'
  | 'FAILED'
  | 'PENDING_MANUAL_REVIEW';

export interface StockAccount {
  id: number;
  username: string;
  user_id: number | null;
  encrypted_cookie: string;
  robux_balance: number;
  is_premium: boolean;
  proxy_url: string | null;
  status: AccountStatus;
  cooldown_until: Date | null;
  last_used_at: Date | null;
  // Limit tracking
  daily_sent: number;
  monthly_sent: number;
  daily_reset_at: Date;
  monthly_reset_at: Date;
  pause_reason: string | null;
  last_challenge_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface RobuxOrder {
  id: number;
  invoice_code: string;
  idempotency_key: string | null;
  target_username: string;
  target_user_id: number | null;
  account_type: AccountType;
  amount_robux: number;
  price_idr: number;
  payment_gateway: PaymentGateway;
  payment_status: PaymentStatus;
  delivery_status: DeliveryStatus;
  stock_account_id: number | null;
  worker_attempts: number;
  last_error: string | null;
  audit_log: Array<Record<string, unknown>>;
  queued_at: Date | null;
  processing_at: Date | null;
  dispatched_at: Date | null;
  completed_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

// ─── Idempotency check ───────────────────────────────────────────────────────

/**
 * Cek apakah order sudah pernah diproses (idempotency guard).
 * Mencegah double-send jika webhook fired dua kali.
 */
export async function checkIdempotency(invoiceCode: string): Promise<boolean> {
  const pool = getPool();
  const { rows } = await pool.query<{ delivery_status: DeliveryStatus }>(
    `SELECT delivery_status FROM robux_orders
     WHERE idempotency_key = $1
       AND delivery_status IN ('PROCESSING','COMPLETED','PENDING_MANUAL_REVIEW')
     LIMIT 1`,
    [invoiceCode]
  );
  return rows.length > 0; // true = sudah diproses, skip
}

// ─── Pilih akun terbaik dengan lock atomik ───────────────────────────────────

/**
 * Pilih akun pengirim terbaik menggunakan fungsi PostgreSQL atomik.
 * Reset limit harian/bulanan dijalankan di dalam fungsi PostgreSQL.
 * Menggunakan FOR UPDATE SKIP LOCKED untuk race condition safety.
 */
export async function pickBestAccount(
  amountRobux: number
): Promise<StockAccount | null> {
  const pool = getPool();

  // Panggil fungsi PostgreSQL yang sudah handle reset + LRU + limit check
  const { rows } = await pool.query<StockAccount>(
    `SELECT * FROM stock_accounts
     WHERE status = 'ACTIVE'
       AND robux_balance >= $1
       AND (cooldown_until IS NULL OR cooldown_until < NOW())
       AND (
         CASE WHEN daily_reset_at < NOW() - INTERVAL '24 hours'
              THEN 0 ELSE daily_sent END
         + $1
       ) <= 5000
       AND (
         CASE WHEN monthly_reset_at < NOW() - INTERVAL '30 days'
              THEN 0 ELSE monthly_sent END
         + $1
       ) <= 10000
     ORDER BY last_used_at NULLS FIRST
     LIMIT 1
     FOR UPDATE SKIP LOCKED`,
    [amountRobux]
  );

  if (!rows[0]) return null;

  // Reset limit akun yang dipilih via fungsi atomik
  await pool.query('SELECT reset_account_limits($1)', [rows[0].id]);

  // Ambil ulang data terbaru setelah reset
  const { rows: fresh } = await pool.query<StockAccount>(
    'SELECT * FROM stock_accounts WHERE id = $1',
    [rows[0].id]
  );
  return fresh[0] ?? null;
}

// ─── Order status updates ────────────────────────────────────────────────────

export async function markOrderProcessing(
  orderId: number,
  accountId: number
): Promise<void> {
  const pool = getPool();
  await pool.query(
    `UPDATE robux_orders
     SET delivery_status  = 'PROCESSING',
         stock_account_id = $1,
         processing_at    = NOW(),
         worker_attempts  = worker_attempts + 1,
         updated_at       = NOW()
     WHERE id = $2`,
    [accountId, orderId]
  );
}

export async function markOrderCompleted(orderId: number): Promise<void> {
  const pool = getPool();
  await pool.query(
    `UPDATE robux_orders
     SET delivery_status = 'COMPLETED',
         completed_at    = NOW(),
         updated_at      = NOW()
     WHERE id = $1`,
    [orderId]
  );
}

export async function markOrderFailed(
  orderId: number,
  reason: string
): Promise<void> {
  const pool = getPool();
  await pool.query(
    `UPDATE robux_orders
     SET delivery_status = 'FAILED',
         last_error      = $1,
         updated_at      = NOW()
     WHERE id = $2`,
    [reason, orderId]
  );
}

export async function markOrderPendingReview(
  orderId: number,
  reason: string
): Promise<void> {
  const pool = getPool();
  await pool.query(
    `UPDATE robux_orders
     SET delivery_status = 'PENDING_MANUAL_REVIEW',
         last_error      = $1,
         updated_at      = NOW()
     WHERE id = $2`,
    [reason, orderId]
  );
}

export async function requeueOrder(
  orderId: number,
  reason: string
): Promise<void> {
  const pool = getPool();
  await pool.query(
    `UPDATE robux_orders
     SET delivery_status  = 'QUEUED',
         stock_account_id = NULL,
         last_error       = $1,
         updated_at       = NOW()
     WHERE id = $2`,
    [reason, orderId]
  );
}

// ─── Account updates ─────────────────────────────────────────────────────────

/**
 * Deduct balance + update limit secara atomik via fungsi PostgreSQL.
 */
export async function deductAndUpdateLimits(
  accountId: number,
  amount: number,
  orderId: number
): Promise<void> {
  const pool = getPool();
  await pool.query(
    'SELECT deduct_and_update_limits($1, $2, $3)',
    [accountId, amount, orderId]
  );
}

export async function setAccountCooldown(
  accountId: number,
  seconds: number
): Promise<void> {
  const pool = getPool();
  await pool.query(
    `UPDATE stock_accounts
     SET last_used_at   = NOW(),
         cooldown_until = NOW() + ($1 || ' seconds')::INTERVAL,
         updated_at     = NOW()
     WHERE id = $2`,
    [seconds, accountId]
  );
}

export async function setAccountStatus(
  accountId: number,
  status: AccountStatus,
  reason?: string
): Promise<void> {
  const pool = getPool();
  await pool.query(
    `UPDATE stock_accounts
     SET status       = $1,
         pause_reason = $2,
         updated_at   = NOW()
     WHERE id = $3`,
    [status, reason ?? null, accountId]
  );
}

export async function setAccountChallenged(
  accountId: number,
  reason: string
): Promise<void> {
  const pool = getPool();
  await pool.query(
    `UPDATE stock_accounts
     SET status            = 'PAUSED',
         pause_reason      = $1,
         last_challenge_at = NOW(),
         updated_at        = NOW()
     WHERE id = $2`,
    [reason, accountId]
  );
}
