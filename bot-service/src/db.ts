import { Pool } from 'pg';
import { BufferJSON } from '@whiskeysockets/baileys';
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
      notify_new_order BOOLEAN DEFAULT TRUE,
      notify_complete BOOLEAN DEFAULT TRUE,
      is_connected BOOLEAN DEFAULT FALSE,
      connected_at TIMESTAMPTZ,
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
      invoice_code TEXT PRIMARY KEY,
      sent_at TIMESTAMPTZ DEFAULT NOW()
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

export async function getPendingReminderOrders(): Promise<any[]> {
  try {
    const r = await getPool().query(`
      SELECT o.invoice_code, o.data
      FROM orders o
      LEFT JOIN wa_order_reminders r ON r.invoice_code = o.invoice_code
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

export async function markOrderReminderSent(invoiceCode: string): Promise<void> {
  await getPool().query(
    `INSERT INTO wa_order_reminders(invoice_code) VALUES($1) ON CONFLICT(invoice_code) DO NOTHING`,
    [invoiceCode]
  );
}

export async function getConfig(): Promise<any> {
  const r = await getPool().query('SELECT * FROM wa_config WHERE id=1');
  return r.rows[0] ?? {};
}

export async function updateConfig(patch: Record<string, any>): Promise<void> {
  const keys = Object.keys(patch);
  if (!keys.length) return;
  const sets = keys.map((k, i) => `${k}=$${i + 1}`).join(',');
  await getPool().query(`UPDATE wa_config SET ${sets},updated_at=NOW() WHERE id=1`, Object.values(patch));
}
