import 'dotenv/config';
import express from 'express';
import { initTables, getConfig, updateConfig } from './db';
import { connect, disconnect, sendNewOrder, sendOrderComplete, sendWelcome, getGroups, getStatus } from './bot';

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

  // Poll getStatus() sampai qrCode atau pairingCode tersedia, max 20 detik
  const maxWait = method === 'pairing' ? 20_000 : 15_000;
  const pollInterval = 500;
  let elapsed = 0;
  let s = getStatus();

  while (elapsed < maxWait) {
    s = getStatus();
    if (method === 'pairing' && s.pairingCode) break;
    if (method === 'qr' && s.qrCode) break;
    if (s.status === 'connected') break;
    await new Promise(r => setTimeout(r, pollInterval));
    elapsed += pollInterval;
  }

  s = getStatus();
  res.json({ ...s, message: method === 'pairing' ? 'Masukkan kode 8 digit di WhatsApp → Perangkat Tertaut' : 'Scan QR Code dengan WhatsApp' });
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
}

main().catch(console.error);

process.on('SIGTERM', async () => { await disconnect(); process.exit(0); });
process.on('SIGINT',  async () => { await disconnect(); process.exit(0); });
