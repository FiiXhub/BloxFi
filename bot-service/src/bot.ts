import makeWASocket, {
  DisconnectReason,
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
const msgToInvoice = new Map<string, string>();

// ─── PostgreSQL auth state ─────────────────────────────────────────────────────
async function usePgAuthState() {
  const creds = await getSessionKey('creds');
  const state: any = {
    creds: creds ?? {},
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
        await sock.sendMessage(groupJid, { text: `✅ *Done!* Invoice *${invoiceCode}* (@${orJson.order.robloxUsername}) selesai diproses.` });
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
  const { state, saveCreds } = await usePgAuthState();
  const silentLogger = { level: 'silent', trace:()=>{}, debug:()=>{}, info:()=>{}, warn:()=>{}, error:()=>{}, fatal:()=>{}, child:()=>silentLogger } as any;

  sock = makeWASocket({
    auth: state,
    logger: silentLogger,
    printQRInTerminal: false,
    browser: ['BloxFi Bot', 'Chrome', '120.0.0'],
    connectTimeoutMs: 30_000,
    defaultQueryTimeoutMs: 20_000,
    keepAliveIntervalMs: 25_000,
    markOnlineOnConnect: false,
    syncFullHistory: false,
  });

  status = 'connecting';

  sock.ev.on('connection.update', async (update: Partial<ConnectionState>) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr && !opts?.usePairingCode) {
      currentQr = qr;
      status = 'pairing_qr';
      console.log('[Bot] QR tersedia');
    }

    if (connection === 'open') {
      status = 'connected';
      currentQr = null;
      currentPairingCode = null;
      const phone = (sock!.user?.id || '').split(':')[0];
      await updateConfig({ is_connected: true, bot_phone: phone, connected_at: new Date().toISOString() });
      console.log(`[Bot] ✅ Terhubung sebagai +${phone}`);
    }

    if (connection === 'close') {
      const code = (lastDisconnect?.error as Boom)?.output?.statusCode;
      status = 'disconnected';
      await updateConfig({ is_connected: false });
      if (code === DisconnectReason.loggedOut) {
        console.log('[Bot] Logged out — hapus session');
        await clearAllSessions();
      } else {
        console.log(`[Bot] Disconnect (${code}) — reconnect 5s...`);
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

  if (opts?.usePairingCode && opts.phone) {
    // Tunggu sampai socket siap (creds ter-generate) sebelum request pairing code
    // Baileys perlu melakukan handshake noise protocol dulu sebelum creds.noiseKey.public tersedia
    await new Promise<void>((resolve) => {
      let resolved = false;
      // Polling creds setiap 500ms, max 15 detik
      const interval = setInterval(() => {
        if (resolved) return;
        const creds = (sock as any)?.authState?.creds;
        if (creds?.noiseKey?.public && creds?.signedPreKey?.public) {
          resolved = true;
          clearInterval(interval);
          clearTimeout(timeout);
          resolve();
        }
      }, 500);
      // Fallback timeout 15 detik
      const timeout = setTimeout(() => {
        if (!resolved) {
          resolved = true;
          clearInterval(interval);
          resolve();
        }
      }, 15_000);
    });

    try {
      const phone = opts.phone.replace(/\D/g, '');
      const code = await (sock as any).requestPairingCode(phone);
      currentPairingCode = code;
      status = 'pairing_code';
      console.log(`[Bot] Pairing code: ${code}`);
    } catch (e) {
      console.error('[Bot] Gagal request pairing code:', e);
    }
  }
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
