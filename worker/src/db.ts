import { Pool } from 'pg';

let _pool: Pool | null = null;

export function getPool(): Pool {
  if (_pool) return _pool;
  const connectionString = process.env.ROBUX_DATABASE_URL;
  if (!connectionString) throw new Error('[Worker] ROBUX_DATABASE_URL belum diset.');
  _pool = new Pool({ connectionString, max: 5, ssl: false });
  _pool.on('error', (err) => console.error('[Worker] DB error:', err.message));
  return _pool;
}

export type AccountStatus = 'ACTIVE' | 'PAUSED' | 'NEED_RELOGIN';

export interface StockAccount {
  id: number;
  username: string;
  user_id: number | null;
  encrypted_cookie: string;
  robux_balance: number;
  is_premium: boolean;
  proxy_url: string | null;
  status: string;
  cooldown_until: Date | null;
  last_used_at: Date | null;
  daily_sent: number;
  monthly_sent: number;
  daily_reset_at: Date;
  monthly_reset_at: Date;
  pause_reason: string | null;
  last_challenge_at: Date | null;
}

/** Idempotency guard: cek apakah order sudah diproses */
export async function checkIdempotency(invoiceCode: string): Promise<boolean> {
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT 1 FROM robux_orders
     WHERE idempotency_key = $1
       AND delivery_status IN ('PROCESSING','COMPLETED','PENDING_MANUAL_REVIEW')
     LIMIT 1`,
    [invoiceCode]
  );
  return rows.length > 0;
}

/** Pilih akun LRU terbaik dengan reset limit atomik */
export async function pickBestAccount(amountRobux: number): Promise<StockAccount | null> {
  const pool = getPool();

  // Reset limits semua akun aktif dulu
  await pool.query(`
    UPDATE stock_accounts SET
      daily_sent     = CASE WHEN daily_reset_at    < NOW() - INTERVAL '24 hours' THEN 0 ELSE daily_sent   END,
      daily_reset_at = CASE WHEN daily_reset_at    < NOW() - INTERVAL '24 hours' THEN NOW() ELSE daily_reset_at  END,
      monthly_sent   = CASE WHEN monthly_reset_at  < NOW() - INTERVAL '30 days'  THEN 0 ELSE monthly_sent END,
      monthly_reset_at = CASE WHEN monthly_reset_at < NOW() - INTERVAL '30 days' THEN NOW() ELSE monthly_reset_at END
    WHERE status = 'ACTIVE'
  `);

  const { rows } = await pool.query<StockAccount>(`
    SELECT * FROM stock_accounts
    WHERE status = 'ACTIVE'
      AND robux_balance    >= $1
      AND (cooldown_until IS NULL OR cooldown_until < NOW())
      AND (daily_sent   + $1) <= 5000
      AND (monthly_sent + $1) <= 10000
    ORDER BY last_used_at NULLS FIRST
    LIMIT 1
    FOR UPDATE SKIP LOCKED`,
    [amountRobux]
  );
  return rows[0] ?? null;
}

export async function markOrderProcessing(orderId: number, accountId: number): Promise<void> {
  const pool = getPool();
  await pool.query(
    `UPDATE robux_orders SET delivery_status='PROCESSING', stock_account_id=$1,
     processing_at=NOW(), worker_attempts=worker_attempts+1, updated_at=NOW() WHERE id=$2`,
    [accountId, orderId]
  );
}

export async function markOrderCompleted(orderId: number): Promise<void> {
  const pool = getPool();
  await pool.query(
    `UPDATE robux_orders SET delivery_status='COMPLETED', completed_at=NOW(), updated_at=NOW() WHERE id=$1`,
    [orderId]
  );
}

export async function markOrderFailed(orderId: number, reason: string): Promise<void> {
  const pool = getPool();
  await pool.query(
    `UPDATE robux_orders SET delivery_status='FAILED', last_error=$1, updated_at=NOW() WHERE id=$2`,
    [reason, orderId]
  );
}

export async function markOrderPendingReview(orderId: number, reason: string): Promise<void> {
  const pool = getPool();
  await pool.query(
    `UPDATE robux_orders SET delivery_status='PENDING_MANUAL_REVIEW', last_error=$1, updated_at=NOW() WHERE id=$2`,
    [reason, orderId]
  );
}

export async function requeueOrder(orderId: number, reason: string): Promise<void> {
  const pool = getPool();
  await pool.query(
    `UPDATE robux_orders SET delivery_status='QUEUED', stock_account_id=NULL, last_error=$1, updated_at=NOW() WHERE id=$2`,
    [reason, orderId]
  );
}

/** Deduct balance + update limit secara atomik */
export async function deductAndUpdateLimits(accountId: number, amount: number, orderId: number): Promise<void> {
  const pool = getPool();
  await pool.query('SELECT deduct_and_update_limits($1, $2, $3)', [accountId, amount, orderId]);
}

export async function setAccountCooldown(accountId: number, seconds: number): Promise<void> {
  const pool = getPool();
  await pool.query(
    `UPDATE stock_accounts SET last_used_at=NOW(),
     cooldown_until=NOW()+($1||' seconds')::INTERVAL, updated_at=NOW() WHERE id=$2`,
    [seconds, accountId]
  );
}

export async function setAccountStatus(accountId: number, status: AccountStatus, reason?: string): Promise<void> {
  const pool = getPool();
  await pool.query(
    `UPDATE stock_accounts SET status=$1, pause_reason=$2, updated_at=NOW() WHERE id=$3`,
    [status, reason ?? null, accountId]
  );
}

export async function setAccountChallenged(accountId: number, reason: string): Promise<void> {
  const pool = getPool();
  await pool.query(
    `UPDATE stock_accounts SET status='PAUSED', pause_reason=$1,
     last_challenge_at=NOW(), updated_at=NOW() WHERE id=$2`,
    [reason, accountId]
  );
}
