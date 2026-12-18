/**
 * BloxFi — PostgreSQL client untuk sistem Robux Via Username.
 * Menggunakan `pg` (node-postgres) dengan connection pool.
 */
import { Pool } from 'pg';

let _pool: Pool | null = null;

export function getPool(): Pool {
  if (_pool) return _pool;

  const connectionString = process.env.ROBUX_DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      '[BloxFi] ROBUX_DATABASE_URL belum diset di environment variables.'
    );
  }

  _pool = new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    ssl: false, // koneksi lokal dalam Docker network
  });

  _pool.on('error', (err) => {
    console.error('[BloxFi] PostgreSQL pool error:', err.message);
  });

  return _pool;
}

// ─── Type definitions ────────────────────────────────────────────────────────

export type AccountStatus = 'ACTIVE' | 'PAUSED' | 'NEED_RELOGIN';
export type AccountType   = '18_PLUS' | 'KIDS_SELECT';
export type PaymentGateway = 'MIDTRANS' | 'TRIPAY';
export type PaymentStatus  = 'PENDING' | 'PAID' | 'CANCELLED';
export type DeliveryStatus = 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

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
  created_at: Date;
  updated_at: Date;
}

export interface RobuxOrder {
  id: number;
  invoice_code: string;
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
  queued_at: Date | null;
  processing_at: Date | null;
  completed_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

// ─── Query helpers ────────────────────────────────────────────────────────────

/**
 * Pilih akun pengirim terbaik:
 * - Status ACTIVE
 * - Balance >= amount_robux
 * - Tidak dalam cooldown
 * - Urutan: last_used_at paling lama (Least Recently Used)
 */
export async function pickBestAccount(
  amountRobux: number
): Promise<StockAccount | null> {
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

/**
 * Tandai akun sebagai cooldown setelah sukses kirim.
 */
export async function setAccountCooldown(
  accountId: number,
  cooldownSeconds: number
): Promise<void> {
  const pool = getPool();
  await pool.query(
    `UPDATE stock_accounts
     SET last_used_at = NOW(),
         cooldown_until = NOW() + ($1 || ' seconds')::INTERVAL,
         updated_at = NOW()
     WHERE id = $2`,
    [cooldownSeconds, accountId]
  );
}

/**
 * Kurangi balance akun pengirim setelah sukses.
 */
export async function deductAccountBalance(
  accountId: number,
  amount: number
): Promise<void> {
  const pool = getPool();
  await pool.query(
    `UPDATE stock_accounts
     SET robux_balance = GREATEST(robux_balance - $1, 0),
         last_used_at = NOW(),
         updated_at = NOW()
     WHERE id = $2`,
    [amount, accountId]
  );
}

/**
 * Set status akun (NEED_RELOGIN / PAUSED / ACTIVE).
 */
export async function setAccountStatus(
  accountId: number,
  status: AccountStatus,
  reason?: string
): Promise<void> {
  const pool = getPool();
  await pool.query(
    `UPDATE stock_accounts
     SET status = $1, updated_at = NOW()
     WHERE id = $2`,
    [status, accountId]
  );
  if (reason) {
    console.warn(`[BloxFi] Account #${accountId} → ${status}: ${reason}`);
  }
}
