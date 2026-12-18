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
}

export async function pickBestAccount(amountRobux: number): Promise<StockAccount | null> {
  const pool = getPool();
  const { rows } = await pool.query<StockAccount>(
    `SELECT * FROM stock_accounts
     WHERE status = 'ACTIVE'
       AND robux_balance >= $1
       AND (cooldown_until IS NULL OR cooldown_until < NOW())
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
    `UPDATE robux_orders
     SET delivery_status = 'PROCESSING',
         stock_account_id = $1,
         processing_at = NOW(),
         worker_attempts = worker_attempts + 1,
         updated_at = NOW()
     WHERE id = $2`,
    [accountId, orderId]
  );
}

export async function markOrderCompleted(orderId: number): Promise<void> {
  const pool = getPool();
  await pool.query(
    `UPDATE robux_orders
     SET delivery_status = 'COMPLETED',
         completed_at = NOW(),
         updated_at = NOW()
     WHERE id = $1`,
    [orderId]
  );
}

export async function markOrderFailed(orderId: number, reason: string): Promise<void> {
  const pool = getPool();
  await pool.query(
    `UPDATE robux_orders
     SET delivery_status = 'FAILED',
         last_error = $1,
         updated_at = NOW()
     WHERE id = $2`,
    [reason, orderId]
  );
}

export async function requeueOrder(orderId: number, reason: string): Promise<void> {
  const pool = getPool();
  await pool.query(
    `UPDATE robux_orders
     SET delivery_status = 'QUEUED',
         stock_account_id = NULL,
         last_error = $1,
         updated_at = NOW()
     WHERE id = $2`,
    [reason, orderId]
  );
}

export async function setAccountCooldown(accountId: number, seconds: number): Promise<void> {
  const pool = getPool();
  await pool.query(
    `UPDATE stock_accounts
     SET last_used_at = NOW(),
         cooldown_until = NOW() + ($1 || ' seconds')::INTERVAL,
         updated_at = NOW()
     WHERE id = $2`,
    [seconds, accountId]
  );
}

export async function deductBalance(accountId: number, amount: number): Promise<void> {
  const pool = getPool();
  await pool.query(
    `UPDATE stock_accounts
     SET robux_balance = GREATEST(robux_balance - $1, 0),
         updated_at = NOW()
     WHERE id = $2`,
    [amount, accountId]
  );
}

export async function setAccountStatus(
  accountId: number,
  status: 'ACTIVE' | 'PAUSED' | 'NEED_RELOGIN'
): Promise<void> {
  const pool = getPool();
  await pool.query(
    `UPDATE stock_accounts SET status = $1, updated_at = NOW() WHERE id = $2`,
    [status, accountId]
  );
}
