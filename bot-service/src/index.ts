import 'dotenv/config';
import express from 'express';
import { initTables, getConfig, updateConfig } from './db.js';
import { connect, disconnect, shutdown, sendNewOrder, sendOrderComplete, sendPendingReminders, sendWelcome, getGroups, getStatus } from './bot.js';

process.on('uncaughtException', (err) => {
  console.error('[Bot] uncaughtException:', err?.message || err);
});
process.on('unhandledRejection', (err: any) => {
  console.error('[Bot] unhandledRejection:', err?.message || err);
});

const app = express();
app.use(express.json());

const PORT = parseInt(process.env.BOT_PORT || '3001', 10);
const INTERNAL_SECRET = process.env.INTERNAL_BOT_SECRET || 'bloxfi-bot-internal';

// Auth middleware
function auth(req: express.Request, res: express.Response, next: express.NextFunction) {
  const secret = req.headers['x-bot-secret'] || req.headers['authorization']?.replace('Bearer ', '');
  if (secret !== INTERNAL_SECRET) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  next();
}

// ─── Health ───────────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => res.json({ ok: true }));

// ─── Status ───────────────────────────────────────────────────────────────────
app.get('/status', auth, async (_req, res) => {
  try {
    const runtime = getStatus();
    const cfg = await getConfig();
    res.json({
      ...runtime,
      botPhone: cfg.bot_phone,
      groupJid: cfg.group_jid,
      notifyNewOrder: cfg.notify_new_order,
      notifyComplete: cfg.notify_complete,
      isConnected: cfg.is_connected,
      connectedAt: cfg.connected_at,
    });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ─── Connect ──────────────────────────────────────────────────────────────────
app.post('/connect', auth, async (req, res) => {
  const { method, phone } = req.body as { method?: string; phone?: string };
  if (!method || !['qr', 'pairing'].includes(method)) {
    res.status(400).json({ error: 'method harus qr atau pairing' });
    return;
  }
  if (method === 'pairing' && !phone) {
    res.status(400).json({ error: 'phone wajib untuk pairing code' });
    return;
  }

  void connect({
    usePairingCode: method === 'pairing',
    phone: phone?.replace(/\D/g, ''),
  });

  // Return langsung — frontend poll /status setiap 3 detik untuk dapat QR/pairing code
  res.json({ status: 'connecting', message: method === 'pairing' ? 'Menghubungkan, tunggu kode 8 digit...' : 'Menghubungkan, tunggu QR code...' });
});

// ─── Disconnect ───────────────────────────────────────────────────────────────
app.delete('/disconnect', auth, async (_req, res) => {
  await disconnect();
  res.json({ disconnected: true });
});

// ─── Groups ───────────────────────────────────────────────────────────────────
app.get('/groups', auth, async (_req, res) => {
  const groups = await getGroups();
  res.json({ groups });
});

app.post('/groups/select', auth, async (req, res) => {
  const { groupJid, groupName, notifyNewOrder, notifyComplete } = req.body;
  if (!groupJid) { res.status(400).json({ error: 'groupJid diperlukan' }); return; }
  await updateConfig({
    group_jid: groupJid,
    ...(notifyNewOrder !== undefined && { notify_new_order: notifyNewOrder }),
    ...(notifyComplete !== undefined && { notify_complete: notifyComplete }),
  });
  if (groupName) await sendWelcome(groupJid, groupName);
  res.json({ saved: true });
});

// ─── Notify ───────────────────────────────────────────────────────────────────
app.post('/notify/new-order', auth, async (req, res) => {
  await sendNewOrder(req.body);
  res.json({ sent: true });
});

app.post('/notify/order-complete', auth, async (req, res) => {
  await sendOrderComplete(req.body);
  res.json({ sent: true });
});

// ─── Start ────────────────────────────────────────────────────────────────────
async function main() {
  await initTables();
  console.log('[Bot] Tabel DB siap');

  // Auto-reconnect jika session ada di DB
  const cfg = await getConfig();
  if (cfg.bot_phone) {
    console.log(`[Bot] Session ditemukan untuk +${cfg.bot_phone}, reconnect...`);
    void connect();
  }

  app.listen(PORT, () => {
    console.log(`[Bot] Service berjalan di port ${PORT}`);
  });

  // Cek order belum dibayar / belum selesai > 10 menit setiap 30 detik
  setTimeout(() => {
    void sendPendingReminders().catch((e) => console.error('[Bot] Reminder init error:', e));
  }, 10_000);
  setInterval(() => {
    void sendPendingReminders().catch((e) => console.error('[Bot] Reminder loop error:', e));
  }, 30_000);
}

main().catch(console.error);

process.on('SIGTERM', () => { shutdown(); process.exit(0); });
process.on('SIGINT',  () => { shutdown(); process.exit(0); });
