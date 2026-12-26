import { Pool } from 'pg';
import { BufferJSON, proto } from '@whiskeysockets/baileys';
import 'dotenv/config';

let _pool: Pool | null = null;

export function getPool(): Pool {
  if (_pool) return _pool;
  const cs = process.env.STORE_DATABASE_URL || process.env.DATABASE_URL || '';
  if (!cs) throw new Error('[WA-Bot] DATABASE_URL tidak diset');
  _pool = new Pool({ connectionString: cs, max: 5, ssl: false });
  return _pool;
}

export async function initTables(): Promise<void> {
  const pool = getPool();
  await pool.query(`
    CREATE TABLE IF NOT EXISTS wa_session (
      key TEXT PRIMARY KEY,
      value JSONB NOT NULL,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS wa_config (
      id SERIAL PRIMARY KEY,
      bot_phone TEXT,
      group_jid TEXT,
      expired_group_jid TEXT,
      notify_new_order BOOLEAN DEFAULT TRUE,
      notify_complete BOOLEAN DEFAULT TRUE,
      notify_expired BOOLEAN DEFAULT TRUE,
      is_connected BOOLEAN DEFAULT FALSE,
      connected_at TIMESTAMPTZ,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  await pool.query(`
    ALTER TABLE wa_config ADD COLUMN IF NOT EXISTS expired_group_jid TEXT;
    ALTER TABLE wa_config ADD COLUMN IF NOT EXISTS notify_expired BOOLEAN DEFAULT TRUE;
    ALTER TABLE wa_config ADD COLUMN IF NOT EXISTS log_group_jid TEXT;
    ALTER TABLE wa_config ADD COLUMN IF NOT EXISTS notify_log BOOLEAN DEFAULT TRUE;
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS wa_ticket_groups (
      group_jid TEXT PRIMARY KEY,
      invoice_code TEXT NOT NULL,
      buyer_phone TEXT,
      status TEXT NOT NULL DEFAULT 'open',
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS wa_admins (
      phone TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'order_admin',
      permissions JSONB NOT NULL DEFAULT '["orders"]'::jsonb,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS wa_order_messages (
      message_id TEXT PRIMARY KEY,
      invoice_code TEXT NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS wa_order_reminders (
      invoice_code TEXT NOT NULL,
      reminder_type TEXT NOT NULL DEFAULT 'unpaid_10m',
      sent_at TIMESTAMPTZ DEFAULT NOW(),
      PRIMARY KEY (invoice_code, reminder_type)
    )
  `);
  // Migrasi aman jika tabel lama hanya punya PK (invoice_code) tanpa reminder_type
  await pool.query(`
    ALTER TABLE wa_order_reminders ADD COLUMN IF NOT EXISTS reminder_type TEXT NOT NULL DEFAULT 'unpaid_10m';
    DO $$ BEGIN
      IF EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'wa_order_reminders'::regclass
          AND contype = 'p'
          AND array_length(conkey, 1) = 1
      ) THEN
        ALTER TABLE wa_order_reminders DROP CONSTRAINT wa_order_reminders_pkey;
        ALTER TABLE wa_order_reminders ADD PRIMARY KEY (invoice_code, reminder_type);
      END IF;
    END $$;
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS wa_sent_messages (
      message_id TEXT PRIMARY KEY,
      message JSONB NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS wa_sent_notifications (
      invoice_code TEXT NOT NULL,
      event_type TEXT NOT NULL,
      sent_at TIMESTAMPTZ DEFAULT NOW(),
      PRIMARY KEY (invoice_code, event_type)
    )
  `);
  await pool.query(`INSERT INTO wa_config (id) VALUES (1) ON CONFLICT (id) DO NOTHING`);
}

export async function getSessionKey(key: string): Promise<any> {
  const r = await getPool().query('SELECT value FROM wa_session WHERE key=$1', [key]);
  if (!r.rows[0]?.value) return null;
  return JSON.parse(JSON.stringify(r.rows[0].value), BufferJSON.reviver);
}

export async function setSessionKey(key: string, value: any): Promise<void> {
  const serialized = JSON.stringify(value, BufferJSON.replacer);
  await getPool().query(
    `INSERT INTO wa_session(key,value,updated_at) VALUES($1,$2::jsonb,NOW())
     ON CONFLICT(key) DO UPDATE SET value=$2::jsonb,updated_at=NOW()`,
    [key, serialized]
  );
}

export async function deleteSessionKey(key: string): Promise<void> {
  await getPool().query('DELETE FROM wa_session WHERE key=$1', [key]);
}

export async function clearAllSessions(): Promise<void> {
  await getPool().query('DELETE FROM wa_session');
}

export async function saveOrderMessage(messageId: string, invoiceCode: string): Promise<void> {
  await getPool().query(
    `INSERT INTO wa_order_messages(message_id, invoice_code) VALUES($1, $2)
     ON CONFLICT(message_id) DO UPDATE SET invoice_code=$2`,
    [messageId, invoiceCode]
  );
}

export async function getInvoiceByMessageId(messageId: string): Promise<string | null> {
  const r = await getPool().query('SELECT invoice_code FROM wa_order_messages WHERE message_id=$1', [messageId]);
  return r.rows[0]?.invoice_code ?? null;
}

export async function saveSentMessage(messageId: string, message: any): Promise<void> {
  if (!messageId || !message) return;
  const serialized = JSON.stringify(message, BufferJSON.replacer);
  await getPool().query(
    `INSERT INTO wa_sent_messages(message_id, message) VALUES($1, $2::jsonb)
     ON CONFLICT(message_id) DO UPDATE SET message=$2::jsonb`,
    [messageId, serialized]
  );
  // Bersihkan pesan lebih dari 24 jam secara acak agar tabel tetap ringan
  if (Math.random() < 0.05) {
    await getPool().query(`DELETE FROM wa_sent_messages WHERE created_at < NOW() - INTERVAL '24 hours'`).catch(() => null);
  }
}

export async function getSentMessage(messageId: string): Promise<any> {
  const r = await getPool().query('SELECT message FROM wa_sent_messages WHERE message_id=$1', [messageId]);
  if (!r.rows[0]?.message) return undefined;
  const raw = JSON.parse(JSON.stringify(r.rows[0].message), BufferJSON.reviver);
  return proto.Message.fromObject(raw);
}

export async function getPendingReminderOrders(): Promise<any[]> {
  try {
    const r = await getPool().query(`
      SELECT o.invoice_code, o.data
      FROM orders o
      LEFT JOIN wa_order_reminders r
        ON r.invoice_code = o.invoice_code AND r.reminder_type = 'unpaid_10m'
      WHERE o.status = 'pending_payment'
        AND r.invoice_code IS NULL
        AND o.created_at <= NOW() - INTERVAL '10 minutes'
        AND o.created_at >= NOW() - INTERVAL '2 hours'
      LIMIT 10
    `);
    return r.rows.map((row) => row.data).filter(Boolean);
  } catch {
    return [];
  }
}

export async function getPaidUnfinishedReminderOrders(): Promise<any[]> {
  try {
    const r = await getPool().query(`
      SELECT o.invoice_code, o.data
      FROM orders o
      LEFT JOIN wa_order_reminders r
        ON r.invoice_code = o.invoice_code AND r.reminder_type = 'processing_10m'
      WHERE o.status IN ('paid', 'processing')
        AND r.invoice_code IS NULL
        AND COALESCE(NULLIF(o.data->>'paidAt', '')::timestamptz, o.created_at) <= NOW() - INTERVAL '10 minutes'
        AND o.created_at >= NOW() - INTERVAL '6 hours'
      LIMIT 10
    `);
    return r.rows.map((row) => row.data).filter(Boolean);
  } catch {
    return [];
  }
}

export async function markOrderReminderSent(
  invoiceCode: string,
  reminderType: 'unpaid_10m' | 'processing_10m' = 'unpaid_10m'
): Promise<void> {
  await getPool().query(
    `INSERT INTO wa_order_reminders(invoice_code, reminder_type) VALUES($1, $2)
     ON CONFLICT(invoice_code, reminder_type) DO NOTHING`,
    [invoiceCode, reminderType]
  );
}

/**
 * Atomic PostgreSQL deduplication lock: mengembalikan true HANYA untuk pemanggilan
 * pertama kali bagi pasangan (invoiceCode, eventType). Mencegah notifikasi terkirim 2x.
 */
export async function claimNotificationSlot(
  invoiceCode: string,
  eventType: string
): Promise<boolean> {
  if (!invoiceCode || !eventType) return true;
  try {
    const r = await getPool().query(
      `INSERT INTO wa_sent_notifications(invoice_code, event_type)
       VALUES($1, $2)
       ON CONFLICT(invoice_code, event_type) DO NOTHING
       RETURNING invoice_code`,
      [invoiceCode.toUpperCase(), eventType]
    );
    return (r.rowCount ?? 0) > 0;
  } catch {
    return true;
  }
}

export async function getConfig(): Promise<any> {
  const r = await getPool().query('SELECT * FROM wa_config WHERE id=1');
  return r.rows[0] ?? {};
}

const ALLOWED_CONFIG_COLUMNS = new Set([
  'bot_phone',
  'group_jid',
  'expired_group_jid',
  'log_group_jid',
  'notify_new_order',
  'notify_complete',
  'notify_expired',
  'notify_log',
  'is_connected',
  'connected_at',
]);

export async function updateConfig(patch: Record<string, any>): Promise<void> {
  const entries = Object.entries(patch).filter(([k]) => ALLOWED_CONFIG_COLUMNS.has(k));
  if (!entries.length) return;
  const sets = entries.map(([k], i) => `${k}=$${i + 1}`).join(',');
  await getPool().query(
    `UPDATE wa_config SET ${sets},updated_at=NOW() WHERE id=1`,
    entries.map(([, v]) => v)
  );
}

export interface WaAdminRecord {
  phone: string;
  name: string;
  role: 'super_admin' | 'order_admin';
  permissions: string[];
  updated_at?: string;
}

export async function listWaAdmins(): Promise<WaAdminRecord[]> {
  const r = await getPool().query('SELECT phone, name, role, permissions, updated_at FROM wa_admins ORDER BY updated_at ASC');
  return r.rows;
}

export async function getWaAdminByPhone(phone: string): Promise<WaAdminRecord | null> {
  const r = await getPool().query('SELECT phone, name, role, permissions FROM wa_admins WHERE phone=$1', [phone]);
  return r.rows[0] ?? null;
}

export async function upsertWaAdmin(admin: WaAdminRecord): Promise<void> {
  await getPool().query(
    `INSERT INTO wa_admins(phone, name, role, permissions, updated_at)
     VALUES($1, $2, $3, $4::jsonb, NOW())
     ON CONFLICT(phone) DO UPDATE SET name=$2, role=$3, permissions=$4::jsonb, updated_at=NOW()`,
    [admin.phone, admin.name, admin.role, JSON.stringify(admin.permissions)]
  );
}

export async function deleteWaAdmin(phone: string): Promise<void> {
  await getPool().query('DELETE FROM wa_admins WHERE phone=$1', [phone]);
}

export async function saveTicketGroup(groupJid: string, invoiceCode: string, buyerPhone: string): Promise<void> {
  await getPool().query(
    `INSERT INTO wa_ticket_groups(group_jid, invoice_code, buyer_phone, status, created_at)
     VALUES($1, $2, $3, 'open', NOW())
     ON CONFLICT(group_jid) DO UPDATE SET invoice_code=$2, buyer_phone=$3, status='open'`,
    [groupJid, invoiceCode, buyerPhone]
  );
}

export async function getTicketGroupByJid(groupJid: string): Promise<{ group_jid: string; invoice_code: string; buyer_phone: string | null; status: string } | null> {
  const r = await getPool().query(
    `SELECT group_jid, invoice_code, buyer_phone, status FROM wa_ticket_groups WHERE group_jid=$1 AND status='open'`,
    [groupJid]
  );
  return r.rows[0] ?? null;
}

export async function closeTicketGroup(groupJid: string): Promise<void> {
  await getPool().query(`UPDATE wa_ticket_groups SET status='closed' WHERE group_jid=$1`, [groupJid]);
}
