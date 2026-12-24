/**
 * BloxFi — WhatsApp Bot Database Layer
 * Menyimpan session Baileys dan konfigurasi bot ke PostgreSQL.
 * Session disimpan di DB agar tidak hilang saat Docker restart.
 */

import { Pool } from 'pg';

let _pool: Pool | null = null;

function getPool(): Pool {
  if (_pool) return _pool;
  const connectionString =
    process.env.STORE_DATABASE_URL ||
    process.env.DATABASE_URL ||
    process.env.ROBUX_DATABASE_URL;
  if (!connectionString) throw new Error('[WA] DATABASE_URL tidak diset.');
  _pool = new Pool({ connectionString, max: 5, ssl: false });
  return _pool;
}

// ─── Init tables ──────────────────────────────────────────────────────────────

export async function initWaTables(): Promise<void> {
  const pool = getPool();
  await pool.query(`
    CREATE TABLE IF NOT EXISTS wa_session (
      key   TEXT PRIMARY KEY,
      value JSONB NOT NULL,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS wa_config (
      id              SERIAL PRIMARY KEY,
      bot_phone       TEXT,
      group_jid       TEXT,
      notify_new_order    BOOLEAN DEFAULT TRUE,
      notify_complete     BOOLEAN DEFAULT TRUE,
      is_connected        BOOLEAN DEFAULT FALSE,
      connected_at        TIMESTAMPTZ,
      updated_at          TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  // Insert default row jika belum ada
  await pool.query(`
    INSERT INTO wa_config (id) VALUES (1) ON CONFLICT (id) DO NOTHING
  `);
}

// ─── Session CRUD ─────────────────────────────────────────────────────────────

export async function getSessionKey(key: string): Promise<unknown | null> {
  const pool = getPool();
  const res = await pool.query<{ value: unknown }>(
    'SELECT value FROM wa_session WHERE key = $1', [key]
  );
  return res.rows[0]?.value ?? null;
}

export async function setSessionKey(key: string, value: unknown): Promise<void> {
  const pool = getPool();
  await pool.query(
    `INSERT INTO wa_session (key, value, updated_at)
     VALUES ($1, $2::jsonb, NOW())
     ON CONFLICT (key) DO UPDATE SET value = $2::jsonb, updated_at = NOW()`,
    [key, JSON.stringify(value)]
  );
}

export async function deleteSessionKey(key: string): Promise<void> {
  const pool = getPool();
  await pool.query('DELETE FROM wa_session WHERE key = $1', [key]);
}

export async function clearAllSessions(): Promise<void> {
  const pool = getPool();
  await pool.query('DELETE FROM wa_session');
}

export async function getAllSessionKeys(): Promise<string[]> {
  const pool = getPool();
  const res = await pool.query<{ key: string }>('SELECT key FROM wa_session');
  return res.rows.map(r => r.key);
}

// ─── Config CRUD ──────────────────────────────────────────────────────────────

export interface WaConfig {
  bot_phone: string | null;
  group_jid: string | null;
  notify_new_order: boolean;
  notify_complete: boolean;
  is_connected: boolean;
  connected_at: string | null;
}

export async function getWaConfig(): Promise<WaConfig> {
  const pool = getPool();
  const res = await pool.query<WaConfig>(
    'SELECT bot_phone, group_jid, notify_new_order, notify_complete, is_connected, connected_at FROM wa_config WHERE id = 1'
  );
  return res.rows[0] ?? {
    bot_phone: null,
    group_jid: null,
    notify_new_order: true,
    notify_complete: true,
    is_connected: false,
    connected_at: null,
  };
}

export async function updateWaConfig(patch: Partial<WaConfig>): Promise<void> {
  const pool = getPool();
  const fields = Object.entries(patch)
    .map(([k], i) => `${k} = $${i + 1}`)
    .join(', ');
  const values = Object.values(patch);
  await pool.query(
    `UPDATE wa_config SET ${fields}, updated_at = NOW() WHERE id = 1`,
    values
  );
}

export async function setConnected(botPhone: string): Promise<void> {
  await updateWaConfig({
    is_connected: true,
    bot_phone: botPhone,
    connected_at: new Date().toISOString(),
  });
}

export async function setDisconnected(): Promise<void> {
  await updateWaConfig({ is_connected: false });
}
