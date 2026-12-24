import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  initAuthCreds,
  makeCacheableSignalKeyStore,
  proto,
  type WASocket,
  type ConnectionState,
} from '@whiskeysockets/baileys';
type BoomError = { output?: { statusCode?: number }; message?: string };
import {
  getSessionKey,
  setSessionKey,
  deleteSessionKey,
  clearAllSessions,
  saveOrderMessage,
  getInvoiceByMessageId,
  saveSentMessage,
  getSentMessage,
  getPendingReminderOrders,
  getPaidUnfinishedReminderOrders,
  markOrderReminderSent,
  getConfig,
  updateConfig,
} from './db.js';
import {
  formatNewOrder,
  formatOrderComplete,
  formatOrderReminder,
  formatOrderProcessingDelay,
  formatGroupOrderReminder,
  formatWelcome,
} from './format.js';

// ─── State ────────────────────────────────────────────────────────────────────
let sock: WASocket | null = null;
let status: 'disconnected' | 'connecting' | 'connected' | 'pairing_qr' | 'pairing_code' = 'disconnected';
let currentQr: string | null = null;
let currentPairingCode: string | null = null;
let lastError: string | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let connectGen = 0;
const msgToInvoice = new Map<string, string>();
const sentMessages = new Map<string, any>();
const groupMetaCache = new Map<string, { meta: any; exp: number }>();

const retryStore = new Map<string, { val: number; exp: number }>();
const msgRetryCounterCache = {
  get: <T>(key: string): T | undefined => {
    const item = retryStore.get(key);
    if (!item) return undefined;
    if (Date.now() > item.exp) {
      retryStore.delete(key);
      return undefined;
    }
    return item.val as unknown as T;
  },
  set: <T>(key: string, value: T): boolean => {
    retryStore.set(key, { val: Number(value), exp: Date.now() + 10 * 60 * 1000 });
    return true;
  },
  del: (key: string): void => {
    retryStore.delete(key);
  },
  flushAll: (): void => {
    retryStore.clear();
  },
};

function rememberSentMessage(sent: any): void {
  if (sent?.key?.id && sent?.message) {
    sentMessages.set(sent.key.id, sent.message);
    if (sentMessages.size > 500) {
      const firstKey = sentMessages.keys().next().value;
      if (firstKey) sentMessages.delete(firstKey);
    }
    void saveSentMessage(sent.key.id, sent.message).catch(() => null);
  }
}

async function resolveBuyerJid(rawPhone: string): Promise<{ jid: string | null; checked: boolean }> {
  const phone = normalizePhone(rawPhone);
  const fallback = `${phone}@s.whatsapp.net`;
  if (!sock || !phone) return { jid: null, checked: true };
  try {
    const results = await sock.onWhatsApp(phone);
    const hit = Array.isArray(results) ? results.find((r: any) => r?.exists) : null;
    if (hit?.jid) return { jid: hit.jid, checked: true };
    return { jid: null, checked: true };
  } catch {
    return { jid: fallback, checked: false };
  }
}

const baileyLogger = {
  level: 'warn',
  trace: () => {},
  debug: () => {},
  info: () => {},
  warn: (...args: any[]) => console.warn('[Baileys WARN]', ...args),
  error: (...args: any[]) => console.error('[Baileys ERR]', ...args),
  fatal: (...args: any[]) => console.error('[Baileys FATAL]', ...args),
  child: () => baileyLogger,
} as any;

function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  return digits;
}

function closeSocketOnly(): void {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (sock) {
    try {
      sock.ev.removeAllListeners('connection.update');
      sock.ev.removeAllListeners('creds.update');
      sock.ev.removeAllListeners('messages.upsert');
      sock.end(undefined as any);
    } catch {}
    sock = null;
  }
}

// ─── PostgreSQL auth state (with BufferJSON + CacheableSignalKeyStore) ────────
async function usePgAuthState() {
  const savedCreds = await getSessionKey('creds');
  const rawKeys = {
    get: async (type: string, ids: string[]) => {
      const data: any = {};
      await Promise.all(
        ids.map(async (id) => {
          let v = await getSessionKey(`key:${type}:${id}`);
          if (v !== null) {
            if (type === 'app-state-sync-key') {
              v = proto.Message.AppStateSyncKeyData.fromObject(v);
            }
            data[id] = v;
          }
        })
      );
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
  };
  const state: any = {
    creds: savedCreds ?? initAuthCreds(),
    keys: makeCacheableSignalKeyStore(rawKeys as any, baileyLogger),
  };
  const saveCreds = async () => setSessionKey('creds', state.creds);
  return { state, saveCreds };
}

// ─── Handle reply "done" ───────────────────────────────────────────────────────
async function extractInvoiceFromQuoted(msg: any): Promise<string | null> {
  const ctx = msg.message?.extendedTextMessage?.contextInfo;
  const quotedId = ctx?.stanzaId || ctx?.quotedMessageId;
  if (quotedId) {
    const cached = msgToInvoice.get(quotedId);
    if (cached) return cached;
    const fromDb = await getInvoiceByMessageId(quotedId);
    if (fromDb) return fromDb;
  }
  // Fallback: extract invoice code from quoted message text
  const qm = ctx?.quotedMessage;
  const quotedText =
    qm?.conversation ||
    qm?.extendedTextMessage?.text ||
    qm?.imageMessage?.caption ||
    '';
  const match = quotedText.match(/\b(BF\d{6}-[A-Z0-9]+)\b/i);
  return match ? match[1].toUpperCase() : null;
}

async function handleDone(msg: any, groupJid: string) {
  const rawText = (
    msg.message?.conversation ||
    msg.message?.extendedTextMessage?.text ||
    ''
  ).trim();
  const lower = rawText.toLowerCase();
  const directMatch = lower.match(/^done\s+(bf\d{6}-[a-z0-9]+)$/i);
  if (lower !== 'done' && !directMatch) return;

  const invoiceCode = directMatch
    ? directMatch[1].toUpperCase()
    : await extractInvoiceFromQuoted(msg);
  if (!invoiceCode) {
    console.warn('[Bot] Reply "done" terdeteksi tapi invoice code tidak ditemukan');
    return;
  }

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
      // Note: PATCH /api/admin/orders/[code] already triggers notifyOrderComplete(order)
      if (sock) {
        const sent = await sock.sendMessage(groupJid, {
          text: `✅ *Done!* Invoice *${invoiceCode}* berhasil ditandai selesai & notifikasi telah dikirim ke buyer.`,
        });
        rememberSentMessage(sent);
      }
    } else {
      console.warn('[Bot] Gagal mark_sent:', json.error);
      if (sock) {
        const sent = await sock.sendMessage(groupJid, {
          text: `⚠️ Gagal menandai *${invoiceCode}*: ${json.error || 'Unknown error'}`,
        });
        rememberSentMessage(sent);
      }
    }
  } catch (e) {
    console.error('[Bot] handleDone error:', e);
  }
}

// ─── Connect ──────────────────────────────────────────────────────────────────
export async function connect(opts?: { usePairingCode?: boolean; phone?: string }): Promise<void> {
  const gen = ++connectGen;
  closeSocketOnly();

  currentQr = null;
  currentPairingCode = null;
  lastError = null;
  status = 'connecting';

  // Jika user memulai pairing baru saat belum terdaftar, bersihkan session lama yang mungkin korup
  if (opts) {
    const existingCreds = await getSessionKey('creds');
    if (!existingCreds?.registered) {
      await clearAllSessions();
    }
  }

  const { state, saveCreds } = await usePgAuthState();

  let version: [number, number, number] = [2, 3000, 1060042243];
  try {
    const latest = await fetchLatestBaileysVersion();
    version = latest.version;
  } catch (e: any) {
    console.warn('[Bot] fetchLatestBaileysVersion fallback:', e?.message);
  }

  if (gen !== connectGen) return;

  const newSock = makeWASocket({
    version,
    browser: Browsers.ubuntu('Chrome'),
    auth: state,
    logger: baileyLogger,
    printQRInTerminal: false,
    connectTimeoutMs: 30_000,
    defaultQueryTimeoutMs: 20_000,
    keepAliveIntervalMs: 25_000,
    markOnlineOnConnect: false,
    syncFullHistory: false,
    msgRetryCounterCache,
    cachedGroupMetadata: async (jid: string) => {
      const cached = groupMetaCache.get(jid);
      if (cached && Date.now() < cached.exp) return cached.meta;
      try {
        const meta = await newSock.groupMetadata(jid);
        groupMetaCache.set(jid, { meta, exp: Date.now() + 5 * 60 * 1000 });
        return meta;
      } catch {
        return undefined;
      }
    },
    getMessage: async (key: any) => {
      if (!key?.id) return undefined;
      const inMem = sentMessages.get(key.id);
      if (inMem) return inMem;
      return getSentMessage(key.id).catch(() => undefined);
    },
  });
  sock = newSock;

  let pairingAsked = false;

  newSock.ev.on('connection.update', async (update: Partial<ConnectionState>) => {
    if (gen !== connectGen) return;
    const { connection, lastDisconnect, qr } = update;

    if (qr && !(state.creds as any).registered && !pairingAsked) {
      pairingAsked = true;

      if (opts?.usePairingCode && opts.phone) {
        const phone = normalizePhone(opts.phone);
        console.log(`[Bot] QR event diterima, request pairing code untuk ${phone}...`);
        try {
          const code = await newSock.requestPairingCode(phone);
          if (gen !== connectGen) return;
          currentPairingCode = code;
          status = 'pairing_code';
          lastError = null;
          console.log(`[Bot] Pairing code: ${code}`);
        } catch (e: any) {
          console.error('[Bot] Gagal request pairing code:', e?.message);
          lastError = e?.message || 'Gagal meminta pairing code';
          status = 'disconnected';
        }
      } else {
        currentQr = qr;
        status = 'pairing_qr';
        lastError = null;
        console.log('[Bot] QR tersedia');
      }
    } else if (qr && !opts?.usePairingCode) {
      // Refresh QR otomatis setiap ~20 detik
      currentQr = qr;
      status = 'pairing_qr';
    }

    if (connection === 'open') {
      status = 'connected';
      currentQr = null;
      currentPairingCode = null;
      lastError = null;
      const phone = (newSock.user?.id || '').split(':')[0];
      await updateConfig({
        is_connected: true,
        bot_phone: phone,
        connected_at: new Date().toISOString(),
      });
      console.log(`[Bot] ✅ Terhubung sebagai +${phone}`);
    }

    if (connection === 'close') {
      const boomErr = lastDisconnect?.error as BoomError | undefined;
      const code = boomErr?.output?.statusCode;
      const reasonMsg = boomErr?.message || (lastDisconnect?.error as any)?.message || '';
      currentQr = null;

      if (code === DisconnectReason.loggedOut) {
        console.log('[Bot] Logged out — hapus session');
        status = 'disconnected';
        currentPairingCode = null;
        lastError = 'Sesi WhatsApp telah keluar (logged out). Silakan hubungkan ulang.';
        await clearAllSessions();
        await updateConfig({ is_connected: false, bot_phone: null, connected_at: null });
        return;
      }

      const isRegistered = Boolean((state.creds as any).registered);

      // Stream restart (515) setelah scan QR / pairing code → wajib reconnect agar handshake selesai
      if (code === DisconnectReason.restartRequired || isRegistered) {
        status = 'connecting';
        console.log(`[Bot] Disconnect (${code}) — reconnect 3s...`);
        reconnectTimer = setTimeout(() => {
          if (gen === connectGen) void connect();
        }, 3_000);
        return;
      }

      // Belum registered dan bukan 515 → berhenti agar user bisa coba ulang
      status = 'disconnected';
      currentPairingCode = null;
      lastError = reasonMsg ? `Koneksi terputus (${code ?? 'unknown'}): ${reasonMsg}` : `Koneksi terputus (${code ?? 'unknown'})`;
      await updateConfig({ is_connected: false });
      console.log(`[Bot] Disconnect (${code}) saat pairing — ${reasonMsg}`);
    }
  });

  newSock.ev.on('creds.update', saveCreds);

  newSock.ev.on('messages.upsert', async ({ messages, type }: any) => {
    if (gen !== connectGen || type !== 'notify') return;
    const cfg = await getConfig();
    if (!cfg.group_jid) return;
    for (const msg of messages) {
      if (!msg.message) continue;
      if (msg.key.fromMe && sentMessages.has(msg.key.id)) continue;
      if (msg.key.remoteJid !== cfg.group_jid) continue;
      await handleDone(msg, cfg.group_jid);
    }
  });
}

// ─── Disconnect (manual oleh admin — hapus seluruh session) ───────────────────
export async function disconnect(): Promise<void> {
  connectGen++;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (sock) {
    try {
      await sock.logout();
    } catch {}
    closeSocketOnly();
  }
  await clearAllSessions();
  await updateConfig({ is_connected: false, bot_phone: null, connected_at: null });
  status = 'disconnected';
  currentQr = null;
  currentPairingCode = null;
  lastError = null;
  msgToInvoice.clear();
  console.log('[Bot] Disconnected + session dihapus');
}

// ─── Graceful Shutdown (container restart/redeploy — PERTAHANKAN session) ─────
export function shutdown(): void {
  connectGen++;
  closeSocketOnly();
  console.log('[Bot] Graceful shutdown (session dipertahankan)');
}

// ─── Send notifications ───────────────────────────────────────────────────────
async function sendWithOptionalAvatar(jid: string, text: string, avatarUrl?: string | null) {
  if (!sock) return null;
  if (avatarUrl && /^https?:\/\//i.test(avatarUrl)) {
    try {
      const sent = await sock.sendMessage(jid, {
        image: { url: avatarUrl },
        caption: text,
      });
      rememberSentMessage(sent);
      return sent;
    } catch (e: any) {
      console.warn('[Bot] Gagal kirim dengan gambar avatar, fallback ke teks:', e?.message || e);
    }
  }
  const sent = await sock.sendMessage(jid, { text });
  rememberSentMessage(sent);
  return sent;
}

export async function sendNewOrder(order: any): Promise<void> {
  if (status !== 'connected' || !sock) return;
  const cfg = await getConfig();
  if (!cfg.notify_new_order || !cfg.group_jid) return;
  try {
    await sock.groupMetadata(cfg.group_jid).catch(() => null);
    const sent = await sendWithOptionalAvatar(cfg.group_jid, formatNewOrder(order), order.robloxAvatarUrl);
    if (sent?.key?.id) {
      msgToInvoice.set(sent.key.id, order.invoiceCode);
      await saveOrderMessage(sent.key.id, order.invoiceCode).catch(() => null);
    }
    console.log(`[Bot] Notif order baru ${order.invoiceCode} → grup`);
  } catch (e) {
    console.error('[Bot] Gagal kirim notif:', e);
  }
}

export async function sendOrderComplete(order: any): Promise<void> {
  if (status !== 'connected' || !sock || !order.customerWhatsapp) return;
  const cfg = await getConfig();
  if (!cfg.notify_complete) return;
  try {
    const { jid } = await resolveBuyerJid(String(order.customerWhatsapp));
    if (!jid) {
      console.warn(`[Bot] Nomor WA buyer tidak terdaftar: ${order.customerWhatsapp}`);
      return;
    }
    await sendWithOptionalAvatar(jid, formatOrderComplete(order), order.robloxAvatarUrl);
    console.log(`[Bot] Notif selesai → ${jid}`);
  } catch (e) {
    console.error('[Bot] Gagal kirim notif selesai:', e);
  }
}

export async function sendWelcome(groupJid: string, groupName: string): Promise<void> {
  if (status !== 'connected' || !sock) return;
  await sock.groupMetadata(groupJid).catch(() => null);
  const sent = await sock.sendMessage(groupJid, { text: formatWelcome(groupName) });
  rememberSentMessage(sent);
}

export async function sendPendingReminders(): Promise<void> {
  if (status !== 'connected' || !sock) return;
  const cfg = await getConfig();

  // 1. Order belum dibayar >= 10 menit → pengingat pembayaran ke WA buyer
  const unpaidOrders = await getPendingReminderOrders();
  for (const order of unpaidOrders) {
    if (!order?.customerWhatsapp || !order?.invoiceCode) continue;
    try {
      const { jid } = await resolveBuyerJid(String(order.customerWhatsapp));
      if (!jid) {
        console.warn(`[Bot] Skip reminder unpaid ${order.invoiceCode}: nomor ${order.customerWhatsapp} tidak terdaftar WA`);
        await markOrderReminderSent(order.invoiceCode, 'unpaid_10m');
        continue;
      }
      const sent = await sendWithOptionalAvatar(jid, formatOrderReminder(order), order.robloxAvatarUrl);
      await markOrderReminderSent(order.invoiceCode, 'unpaid_10m');
      console.log(`[Bot] ⏰ Reminder unpaid 10 menit terkirim → ${order.invoiceCode} (${jid})`);
    } catch (e: any) {
      console.error(`[Bot] Gagal kirim reminder unpaid ${order.invoiceCode}:`, e?.message || e);
      if (e?.data === 400) {
        await markOrderReminderSent(order.invoiceCode, 'unpaid_10m').catch(() => null);
      }
    }
  }

  // 2. Order sudah dibayar (paid/processing) >= 10 menit tapi belum completed → notif ke buyer + grup admin
  const processingOrders = await getPaidUnfinishedReminderOrders();
  for (const order of processingOrders) {
    if (!order?.invoiceCode) continue;
    try {
      if (order.customerWhatsapp) {
        const { jid } = await resolveBuyerJid(String(order.customerWhatsapp));
        if (jid) {
          const sentBuyer = await sock.sendMessage(jid, { text: formatOrderProcessingDelay(order) });
          rememberSentMessage(sentBuyer);
        } else {
          console.warn(`[Bot] Skip WA buyer proses ${order.invoiceCode}: nomor ${order.customerWhatsapp} tidak terdaftar WA`);
        }
      }
      if (cfg.group_jid) {
        await sock.groupMetadata(cfg.group_jid).catch(() => null);
        const sentGroup = await sock.sendMessage(cfg.group_jid, { text: formatGroupOrderReminder(order) });
        rememberSentMessage(sentGroup);
        if (sentGroup?.key?.id) {
          msgToInvoice.set(sentGroup.key.id, order.invoiceCode);
          await saveOrderMessage(sentGroup.key.id, order.invoiceCode).catch(() => null);
        }
      }
      await markOrderReminderSent(order.invoiceCode, 'processing_10m');
      console.log(`[Bot] ⏰ Reminder proses >10 menit terkirim → ${order.invoiceCode}`);
    } catch (e: any) {
      console.error(`[Bot] Gagal kirim reminder proses ${order.invoiceCode}:`, e?.message || e);
      if (e?.data === 400) {
        await markOrderReminderSent(order.invoiceCode, 'processing_10m').catch(() => null);
      }
    }
  }
}

export async function getGroups(): Promise<{ jid: string; name: string }[]> {
  if (status !== 'connected' || !sock) return [];
  try {
    const all = await sock.groupFetchAllParticipating();
    return Object.entries(all).map(([jid, meta]: any) => ({ jid, name: meta.subject }));
  } catch {
    return [];
  }
}

export function getStatus() {
  return { status, qrCode: currentQr, pairingCode: currentPairingCode, error: lastError };
}
