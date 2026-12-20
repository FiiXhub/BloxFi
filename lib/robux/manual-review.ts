/**
 * BloxFi — Alur semi-otomatis PENDING_MANUAL_REVIEW.
 *
 * Worker (AUTO_SEND_ENABLED=false) hanya merekomendasikan akun pool pengirim;
 * pengiriman sesungguhnya dilakukan admin via Roblox Game Client, lalu
 * dikonfirmasi lewat endpoint mark-manual-sent yang memotong kuota
 * (daily_sent/monthly_sent) secara atomic dalam SATU transaksi PostgreSQL.
 *
 * Cookie .ROBLOSECURITY tidak pernah keluar dari layer ini.
 */
import { getPool } from './db';

export const DAILY_LIMIT_ROBUX = 5000;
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

  constructor(
    code: ManualSentErrorCode,
    message: string,
    detail: Record<string, unknown> = {}
  ) {
    super(message);
    this.name = 'ManualSentError';
    this.code = code;
    this.detail = detail;
  }
}

export interface ManualReviewAccountInfo {
  id: number;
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
    id: number;
    username: string;
    userId: number | null;
  };
  dailyRemaining: number;
  monthlyRemaining: number;
}

// ─── Reset limit basi untuk satu baris akun (dipakai di dalam transaksi) ────

const RESET_ACCOUNT_LIMITS_SQL = `
  UPDATE stock_accounts SET
    daily_sent     = CASE WHEN daily_reset_at   < NOW() - INTERVAL '24 hours' THEN 0 ELSE daily_sent END,
    daily_reset_at = CASE WHEN daily_reset_at   < NOW() - INTERVAL '24 hours' THEN NOW() ELSE daily_reset_at END,
    monthly_sent   = CASE WHEN monthly_reset_at < NOW() - INTERVAL '30 days'  THEN 0 ELSE monthly_sent END,
    monthly_reset_at = CASE WHEN monthly_reset_at < NOW() - INTERVAL '30 days' THEN NOW() ELSE monthly_reset_at END,
    updated_at = NOW()
  WHERE id = $1
`;

const RESET_ACTIVE_ACCOUNT_LIMITS_SQL = `
  UPDATE stock_accounts SET
    daily_sent     = CASE WHEN daily_reset_at   < NOW() - INTERVAL '24 hours' THEN 0 ELSE daily_sent END,
    daily_reset_at = CASE WHEN daily_reset_at   < NOW() - INTERVAL '24 hours' THEN NOW() ELSE daily_reset_at END,
    monthly_sent   = CASE WHEN monthly_reset_at < NOW() - INTERVAL '30 days'  THEN 0 ELSE monthly_sent END,
    monthly_reset_at = CASE WHEN monthly_reset_at < NOW() - INTERVAL '30 days' THEN NOW() ELSE monthly_reset_at END,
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

// ─── Overview antrean pending manual review ──────────────────────────────────

export async function getManualReviewOverview(): Promise<ManualReviewEntry[]> {
  const pool = getPool();
  const { rows } = await pool.query<{
    invoice_code: string;
    target_username: string;
    target_user_id: number | null;
    amount_robux: number;
    queued_at: Date | null;
    account_id: number | null;
    account_username: string | null;
    account_user_id: number | null;
    account_balance: number | null;
    account_status: string | null;
    daily_sent: number | null;
    monthly_sent: number | null;
  }>(
    `SELECT ro.invoice_code, ro.target_username, ro.target_user_id,
            ro.amount_robux, ro.queued_at,
            sa.id AS account_id, sa.username AS account_username,
            sa.user_id AS account_user_id, sa.robux_balance AS account_balance,
            sa.status AS account_status,
            sa.daily_sent, sa.monthly_sent
     FROM robux_orders ro
     LEFT JOIN stock_accounts sa ON sa.id = ro.stock_account_id
     WHERE ro.delivery_status = 'PENDING_MANUAL_REVIEW'
     ORDER BY ro.created_at ASC`
  );

  return rows.map((r) => ({
    invoiceCode: r.invoice_code,
    targetUsername: r.target_username,
    targetUserId: r.target_user_id,
    amountRobux: r.amount_robux,
    queuedAt: r.queued_at ? new Date(r.queued_at).toISOString() : null,
    account:
      r.account_id !== null
        ? {
            id: r.account_id,
            username: r.account_username ?? '(tidak diketahui)',
            userId: r.account_user_id,
            robuxBalance: r.account_balance ?? 0,
            status: r.account_status ?? 'UNKNOWN',
            dailyRemaining: Math.max(
              0,
              DAILY_LIMIT_ROBUX - (r.daily_sent ?? 0)
            ),
            monthlyRemaining: Math.max(
              0,
              MONTHLY_LIMIT_ROBUX - (r.monthly_sent ?? 0)
            ),
          }
        : null,
  }));
}

// ─── Mark as Sent: satu transaksi PostgreSQL ─────────────────────────────────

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
  const pool = getPool();
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // 1. Kunci baris robux_orders untuk invoice ini.
    const orderRes = await client.query<RobuxOrderRow>(
      `SELECT id, amount_robux, delivery_status, stock_account_id
       FROM robux_orders
       WHERE invoice_code = $1
       FOR UPDATE`,
      [invoiceCode]
    );
    const order = orderRes.rows[0];
    if (!order) {
      throw new ManualSentError(
        'NOT_FOUND',
        `Invoice ${invoiceCode} tidak ditemukan di antrean pengiriman.`
      );
    }

    // 2. Idempotensi: tolak bila sudah COMPLETED (mis. double-click admin).
    if (order.delivery_status === 'COMPLETED') {
      throw new ManualSentError(
        'ALREADY_COMPLETED',
        `Invoice ${invoiceCode} sudah ditandai terkirim sebelumnya. Kuota akun tidak dipotong ulang.`
      );
    }
    if (order.delivery_status !== 'PENDING_MANUAL_REVIEW') {
      throw new ManualSentError(
        'INVALID_STATE',
        `Status antrean invoice ${invoiceCode} adalah ${order.delivery_status}; hanya pesanan PENDING_MANUAL_REVIEW yang bisa ditandai terkirim manual.`
      );
    }

    const amount = order.amount_robux;

    // 3. Resolve akun pool (rekomendasi worker; fallback pilih otomatis).
    let accountId = order.stock_account_id;

    let accountRes = accountId
      ? await client.query<AccountRow>(
          `SELECT id, username, user_id, robux_balance, status, daily_sent, monthly_sent
           FROM stock_accounts WHERE id = $1 FOR UPDATE`,
          [accountId]
        )
      : { rows: [] as AccountRow[] };

    if (accountRes.rows.length === 0) {
      // Rekomendasi hilang/terhapus → pilih kandidat aktif (kuota + saldo cukup).
      await client.query(RESET_ACTIVE_ACCOUNT_LIMITS_SQL);
      const candidateRes = await client.query<AccountRow>(
        `SELECT id, username, user_id, robux_balance, status, daily_sent, monthly_sent
         FROM stock_accounts
         WHERE status = 'ACTIVE'
           AND (cooldown_until IS NULL OR cooldown_until < NOW())
           AND (daily_sent   + $1) <= $2
           AND (monthly_sent + $1) <= $3
         ORDER BY last_used_at NULLS FIRST
         LIMIT 1
         FOR UPDATE SKIP LOCKED`,
        [amount, DAILY_LIMIT_ROBUX, MONTHLY_LIMIT_ROBUX]
      );
      accountRes = candidateRes;
      accountId = candidateRes.rows[0]?.id ?? null;
    }

    if (!accountId || accountRes.rows.length === 0) {
      throw new ManualSentError(
        'NO_ACCOUNT',
        'Tidak ada akun pool pengirim yang aktif dan sisa kuotanya cukup untuk nominal ini. Tambahkan/aktifkan akun di tab Akun Pengirim Robux, lalu ulangi Mark as Sent.'
      );
    }

    // 4. Reset kuota basi lalu validasi limit untuk baris yang terkunci.
    await client.query(RESET_ACCOUNT_LIMITS_SQL, [accountId]);

    const freshRes = await client.query<AccountRow>(
      `SELECT id, username, user_id, robux_balance, status, daily_sent, monthly_sent
       FROM stock_accounts WHERE id = $1 FOR UPDATE`,
      [accountId]
    );
    const account = freshRes.rows[0];
    if (!account) {
      throw new ManualSentError(
        'NO_ACCOUNT',
        'Akun pool pengirim tidak ditemukan saat konfirmasi.'
      );
    }

    if (account.daily_sent + amount > DAILY_LIMIT_ROBUX) {
      throw new ManualSentError(
        'LIMIT_DAILY',
        `Kuota harian akun @${account.username} tidak cukup (sisa ${Math.max(0, DAILY_LIMIT_ROBUX - account.daily_sent)} R$ untuk nominal ${amount} R$). Tandai akun lain atau tunggu reset berikutnya.`,
        { dailyRemaining: DAILY_LIMIT_ROBUX - account.daily_sent }
      );
    }
    if (account.monthly_sent + amount > MONTHLY_LIMIT_ROBUX) {
      throw new ManualSentError(
        'LIMIT_MONTHLY',
        `Kuota bulanan akun @${account.username} tidak cukup (sisa ${Math.max(0, MONTHLY_LIMIT_ROBUX - account.monthly_sent)} R$ untuk nominal ${amount} R$).`,
        { monthlyRemaining: MONTHLY_LIMIT_ROBUX - account.monthly_sent }
      );
    }

    // 5. Increment kuota + kurangi saldo akun (atomic, baris terkunci).
    await client.query(
      `UPDATE stock_accounts SET
         daily_sent   = daily_sent   + $2,
         monthly_sent = monthly_sent + $2,
         robux_balance = GREATEST(0, robux_balance - $2),
         last_used_at = NOW(),
         updated_at   = NOW()
       WHERE id = $1`,
      [accountId, amount]
    );

    // 6. Selesaikan robux_orders + audit log lengkap.
    const auditEntry = {
      event: 'MANUAL_SENT',
      at: new Date().toISOString(),
      actor: 'admin',
      note: note?.trim() || null,
      account_id: accountId,
      account_username: account.username,
      amount_robux: amount,
      invoice_code: invoiceCode,
    };
    await client.query(
      `UPDATE robux_orders SET
         delivery_status = 'COMPLETED',
         completed_at   = NOW(),
         stock_account_id = $2,
         last_error     = NULL,
         audit_log      = COALESCE(audit_log, '[]'::jsonb) || $3::jsonb,
         updated_at     = NOW()
       WHERE id = $1`,
      [order.id, accountId, JSON.stringify(auditEntry)]
    );

    await client.query('COMMIT');

    return {
      invoiceCode,
      orderId: order.id,
      amountRobux: amount,
      account: {
        id: accountId,
        username: account.username,
        userId: account.user_id,
      },
      dailyRemaining: DAILY_LIMIT_ROBUX - (account.daily_sent + amount),
      monthlyRemaining: MONTHLY_LIMIT_ROBUX - (account.monthly_sent + amount),
    };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}
