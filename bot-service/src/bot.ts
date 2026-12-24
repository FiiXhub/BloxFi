import makeWASocket, {
  DisconnectReason,
  fetchLatestBaileysVersion,
  initAuthCreds,
  type WASocket,
  type ConnectionState,
} from '@whiskeysockets/baileys';
import { Boom } from '@hapi/boom';
import {
  getSessionKey, setSessionKey, deleteSessionKey,
  clearAllSessions, getConfig, updateConfig,
} from './db';
import { formatNewOrder, formatOrderComplete, formatWelcome } from './format';

// ─── State ────────────────────────────────────────────────────────────────────
let sock: WASocket | null = null;
let status: 'disconnected'|'connecting'|'connected'|'pairing_qr'|'pairing_code' = 'disconnected';
let currentQr: string | null = null;
let currentPairingCode: string | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let pairingCodePrinted = false;
const msgToInvoice = new Map<string, string>();

// ─── PostgreSQL auth state ─────────────────────────────────────────────────────
async function usePgAuthState() {
  const savedCreds = await getSessionKey('creds');
  const state: any = {
    creds: savedCreds ?? initAuthCreds(),
    keys: {
      get: async (type: string, ids: string[]) => {
        const data: any = {};
        await Promise.all(ids.map(async id => {
          const v = await getSessionKey(`key:${type}:${id}`);
          if (v !== null) data[id] = v;
        }));
        return data;
      },
      set: async (data: any) => {
        await Promise.all(
          Object.entries(data).flatMap(([type, entries]: any) =>
            Object.entries(entries).map(([id, val]: any) =>
              val == null
                ? deleteSessionKey(`key:${type}:${id}`)
                : setSessionKey(`key:${type}:${id}`, val)
            )
          )
        );
      },
    },
  };
  const saveCreds = async () => setSessionKey('creds', state.creds);
  return { state, saveCreds };
}

// ─── Handle reply "done" ───────────────────────────────────────────────────────
async function handleDone(msg: any, groupJid: string) {
  const text = (
    msg.message?.conversation ||
    msg.message?.extendedTextMessage?.text || ''
  ).trim().toLowerCase();
  if (text !== 'done') return;

  const quotedId = msg.message?.extendedTextMessage?.contextInfo?.quotedMessageId;
  if (!quotedId) return;

  const invoiceCode = msgToInvoice.get(quotedId);
  if (!invoiceCode) return;

  console.log(`[Bot] Admin reply "done" → invoice ${invoiceCode}`);

  const appUrl = process.env.APP_URL || 'https://bloxfi.id';
  const secret = process.env.INTERNAL_BOT_SECRET || 'bloxfi-bot-internal';

  try {
    const r = await fetch(`${appUrl}/api/admin/orders/${encodeURIComponent(invoiceCode)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'X-Internal-Secret': secret },
      body: JSON.stringify({ action: 'mark_sent', note: 'Ditandai selesai via WhatsApp Bot' }),
    });
    const json: any = await r.json();

    if (r.ok && json.marked) {
      const orRes = await fetch(`${appUrl}/api/orders/${encodeURIComponent(invoiceCode)}`);
      const orJson: any = await orRes.json();
      if (orJson.order && sock) {
        await sock.sendMessage(groupJid, {
          text: `✅ *Done!* Invoice *${invoiceCode}* (@${orJson.order.robloxUsername}) selesai diproses.`,
        });
        const cfg = await getConfig();
        if (cfg.notify_complete && orJson.order.customerWhatsapp) {
          const jid = `${orJson.order.customerWhatsapp.replace(/\D/g, '')}@s.whatsapp.net`;
          await sock.sendMessage(jid, { text: formatOrderComplete(orJson.order) });
          console.log(`[Bot] Notif selesai → ${jid}`);
        }
      }
    } else {
      console.warn('[Bot] Gagal mark_sent:', json.error);
    }
  } catch (e) {
    console.error('[Bot] handleDone error:', e);
  }
}

// ─── Connect ──────────────────────────────────────────────────────────────────
export async function connect(opts?: { usePairingCode?: boolean; phone?: string }): Promise<void> {
  // Reset pairing flag setiap kali connect baru
  pairingCodePrinted = false;
  currentQr = null;
  currentPairingCode = null;

  const { state, saveCreds } = await usePgAuthState();

  // Fetch versi Baileys terbaru — seperti di LoyalPeace index.js
  const { version } = await fetchLatestBaileysVersion();

  const silentLogger = {
    level: 'silent',
    trace: () => {}, debug: () => {}, info: () => {},
    warn: () => {}, error: () => {}, fatal: () => {},
    child: () => silentLogger,
  } as any;

  sock = makeWASocket({
    version,
    auth: state,
    logger: silentLogger,
    printQRInTerminal: false,
    // Tidak set browser custom — biarkan Baileys pakai default
    connectTimeoutMs: 30_000,
    defaultQueryTimeoutMs: 20_000,
    keepAliveIntervalMs: 25_000,
    markOnlineOnConnect: false,
    syncFullHistory: false,
  });

  status = 'connecting';

  sock.ev.on('connection.update', async (update: Partial<ConnectionState>) => {
    const { connection, lastDisconnect, qr } = update;

    // ── QR muncul: tampilkan QR ATAU request pairing code
    // Pola ini persis sama dengan LoyalPeace index.js:
    // "if (qr && !sock.authState.creds.registered && !pairingCodePrinted)"
    if (qr && !(state.creds as any).registered && !pairingCodePrinted) {
      pairingCodePrinted = true;

      if (opts?.usePairingCode && opts.phone) {
        // Mode pairing code: request SEGERA saat QR event — tidak ada delay
        // Window untuk request pairing code sangat sempit sebelum WhatsApp disconnect
        status = 'connecting';
        console.log('[Bot] QR event diterima, request pairing code segera...');
        const phone = opts.phone!.replace(/\D/g, '');
        try {
          const code = await (sock as any).requestPairingCode(phone);
          currentPairingCode = code;
          status = 'pairing_code';
          console.log(`[Bot] Pairing code: ${code}`);
          // Auto-retry setelah 60 detik jika belum connected
          setTimeout(() => {
            if (status !== 'connected') {
              pairingCodePrinted = false;
              console.log('[Bot] Pairing belum berhasil, siap untuk kode baru...');
            }
          }, 60_000);
        } catch (e: any) {
          console.error('[Bot] Gagal request pairing code:', e.message);
          pairingCodePrinted = false;
          status = 'disconnected';
        }
      } else {
        // Mode QR code
        currentQr = qr;
        status = 'pairing_qr';
        console.log('[Bot] QR tersedia');
      }
    }

    if (connection === 'open') {
      status = 'connected';
      currentQr = null;
      currentPairingCode = null;
      pairingCodePrinted = false;
      const phone = (sock!.user?.id || '').split(':')[0];
      await updateConfig({ is_connected: true, bot_phone: phone, connected_at: new Date().toISOString() });
      console.log(`[Bot] ✅ Terhubung sebagai +${phone}`);
    }

    if (connection === 'close') {
      const code = (lastDisconnect?.error as Boom)?.output?.statusCode;
      status = 'disconnected';
      currentQr = null;
      await updateConfig({ is_connected: false });

      if (code === DisconnectReason.loggedOut) {
        console.log('[Bot] Logged out — hapus session');
        await clearAllSessions();
        pairingCodePrinted = false;
      } else if (opts?.usePairingCode) {
        // Saat pairing, jangan auto-reconnect — biarkan user coba lagi manual
        console.log(`[Bot] Disconnect (${code}) saat pairing — tunggu user coba lagi`);
        sock = null;
        pairingCodePrinted = false;
      } else {
        // Reconnect normal (setelah sudah pernah connected)
        console.log(`[Bot] Disconnect (${code}) — reconnect 5s...`);
        pairingCodePrinted = false;
        if (reconnectTimer) clearTimeout(reconnectTimer);
        reconnectTimer = setTimeout(() => connect(opts), 5_000);
      }
    }
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('messages.upsert', async ({ messages, type }: any) => {
    if (type !== 'notify') return;
    const cfg = await getConfig();
    if (!cfg.group_jid) return;
    for (const msg of messages) {
      if (!msg.message || msg.key.fromMe) continue;
      if (msg.key.remoteJid !== cfg.group_jid) continue;
      await handleDone(msg, cfg.group_jid);
    }
  });
}

// ─── Disconnect ───────────────────────────────────────────────────────────────
export async function disconnect(): Promise<void> {
  if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
  if (sock) {
    try { await sock.logout(); } catch {}
    sock.end(undefined as any);
    sock = null;
  }
  await clearAllSessions();
  await updateConfig({ is_connected: false });
  status = 'disconnected';
  currentQr = null;
  currentPairingCode = null;
  pairingCodePrinted = false;
  msgToInvoice.clear();
  console.log('[Bot] Disconnected + session dihapus');
}

// ─── Send notifications ───────────────────────────────────────────────────────
export async function sendNewOrder(order: any): Promise<void> {
  if (status !== 'connected' || !sock) return;
  const cfg = await getConfig();
  if (!cfg.notify_new_order || !cfg.group_jid) return;
  try {
    const sent = await sock.sendMessage(cfg.group_jid, { text: formatNewOrder(order) });
    if (sent?.key?.id) {
      msgToInvoice.set(sent.key.id, order.invoiceCode);
      setTimeout(() => msgToInvoice.delete(sent.key!.id!), 2 * 60 * 60 * 1000);
    }
    console.log(`[Bot] Notif order baru ${order.invoiceCode} → grup`);
  } catch (e) { console.error('[Bot] Gagal kirim notif:', e); }
}

export async function sendOrderComplete(order: any): Promise<void> {
  if (status !== 'connected' || !sock || !order.customerWhatsapp) return;
  const cfg = await getConfig();
  if (!cfg.notify_complete) return;
  try {
    const jid = `${order.customerWhatsapp.replace(/\D/g, '')}@s.whatsapp.net`;
    await sock.sendMessage(jid, { text: formatOrderComplete(order) });
    console.log(`[Bot] Notif selesai → ${jid}`);
  } catch (e) { console.error('[Bot] Gagal kirim notif selesai:', e); }
}

export async function sendWelcome(groupJid: string, groupName: string): Promise<void> {
  if (status !== 'connected' || !sock) return;
  await sock.sendMessage(groupJid, { text: formatWelcome(groupName) });
}

export async function getGroups(): Promise<{ jid: string; name: string }[]> {
  if (status !== 'connected' || !sock) return [];
  try {
    const all = await (sock as any).groupFetchAllParticipating();
    return Object.entries(all).map(([jid, meta]: any) => ({ jid, name: meta.subject }));
  } catch { return []; }
}

export function getStatus() {
  return { status, qrCode: currentQr, pairingCode: currentPairingCode };
}
