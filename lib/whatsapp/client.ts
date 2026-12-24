/**
 * BloxFi — WhatsApp Bot Client (Baileys)
 *
 * Singleton connection yang:
 * - Simpan session ke PostgreSQL (tahan Docker restart)
 * - Support QR code dan Pairing Code
 * - Auto-reconnect jika disconnect
 * - Deteksi reply "done" dari grup admin
 */

import {
  makeWASocket,
  DisconnectReason,
  type WASocket,
  type ConnectionState,
  type proto,
  type AuthenticationCreds,
} from '@whiskeysockets/baileys';
import { Boom } from '@hapi/boom';
import {
  getSessionKey, setSessionKey, deleteSessionKey,
  getAllSessionKeys, clearAllSessions,
  getWaConfig, setConnected, setDisconnected,
  initWaTables,
} from './db';
import {
  formatNewOrderMessage,
  formatOrderCompleteMessage,
  formatDoneAckMessage,
} from './format';
import type { OrderRecord } from '@/lib/types';

// ─── State global ─────────────────────────────────────────────────────────────

let _sock: WASocket | null = null;
let _qrCode: string | null = null;
let _pairingCode: string | null = null;
let _status: 'disconnected' | 'connecting' | 'connected' | 'pairing_qr' | 'pairing_code' = 'disconnected';
let _onQrUpdate: ((qr: string) => void) | null = null;
let _onStatusChange: ((s: typeof _status) => void) | null = null;
let _reconnectTimer: ReturnType<typeof setTimeout> | null = null;

// Map dari message ID → invoice code (untuk deteksi reply "done")
const _messageToInvoice = new Map<string, string>();

// ─── PostgreSQL-backed auth state ─────────────────────────────────────────────

async function usePostgresAuthState() {
  const creds = await getSessionKey('creds') as AuthenticationCreds | null;

  const state = {
    creds: creds ?? {} as AuthenticationCreds,
    keys: {
      get: async (type: string, ids: string[]) => {
        const data: Record<string, unknown> = {};
        await Promise.all(
          ids.map(async (id) => {
            const val = await getSessionKey(`key:${type}:${id}`);
            if (val !== null) data[id] = val;
          })
        );
        return data;
      },
      set: async (data: Record<string, Record<string, unknown>>) => {
        await Promise.all(
          Object.entries(data).flatMap(([type, entries]) =>
            Object.entries(entries).map(([id, val]) => {
              if (val === null || val === undefined) {
                return deleteSessionKey(`key:${type}:${id}`);
              }
              return setSessionKey(`key:${type}:${id}`, val);
            })
          )
        );
      },
    },
  };

  const saveCreds = async () => {
    await setSessionKey('creds', state.creds);
  };

  return { state, saveCreds };
}

// ─── Handle reply "done" ───────────────────────────────────────────────────────

async function handleDoneReply(
  msg: proto.IWebMessageInfo,
  groupJid: string
) {
  const text = (
    msg.message?.conversation ||
    msg.message?.extendedTextMessage?.text ||
    ''
  ).trim().toLowerCase();

  if (text !== 'done') return;

  // Ambil quoted message ID
  const quotedId = msg.message?.extendedTextMessage?.contextInfo?.stachedQuotedMessage
    ? msg.message.extendedTextMessage.contextInfo.quotedMessageId
    : msg.message?.extendedTextMessage?.contextInfo?.quotedMessageId;

  if (!quotedId) return;

  // Cari invoice code dari quoted message
  const invoiceCode = _messageToInvoice.get(quotedId);
  if (!invoiceCode) return;

  console.log(`[WA Bot] Admin reply "done" untuk invoice ${invoiceCode}`);

  // Hit API internal untuk mark_sent
  try {
    const appUrl = process.env.APP_URL || 'https://bloxfi.id';
    const res = await fetch(
      `${appUrl}/api/admin/orders/${encodeURIComponent(invoiceCode)}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          // Gunakan internal secret agar tidak butuh admin token
          'X-Internal-Secret': process.env.INTERNAL_BOT_SECRET || 'bloxfi-bot-internal',
        },
        body: JSON.stringify({
          action: 'mark_sent',
          note: 'Ditandai selesai via WhatsApp Bot (reply done)',
        }),
      }
    );

    const json = (await res.json()) as { marked?: boolean; error?: string; status?: string };

    if (res.ok && json.marked) {
      // Ambil data order untuk kirim notif ke buyer
      const orderRes = await fetch(
        `${appUrl}/api/orders/${encodeURIComponent(invoiceCode)}`
      );
      const orderJson = (await orderRes.json()) as { order?: OrderRecord };

      if (orderJson.order && _sock) {
        // Kirim ack ke grup
        const ackMsg = formatDoneAckMessage(invoiceCode, orderJson.order.robloxUsername);
        await _sock.sendMessage(groupJid, { text: ackMsg });

        // Kirim notif ke buyer
        const cfg = await getWaConfig();
        if (cfg.notify_complete && orderJson.order.customerWhatsapp) {
          const buyerJid = `${orderJson.order.customerWhatsapp.replace(/[^\d]/g, '')}@s.whatsapp.net`;
          const buyerMsg = formatOrderCompleteMessage(orderJson.order);
          await _sock.sendMessage(buyerJid, { text: buyerMsg });
          console.log(`[WA Bot] Notif selesai terkirim ke buyer ${buyerJid}`);
        }
      }
    } else {
      console.warn(`[WA Bot] Gagal mark_sent ${invoiceCode}:`, json.error);
    }
  } catch (err) {
    console.error('[WA Bot] Error saat handle done reply:', err);
  }
}

// ─── Connect ──────────────────────────────────────────────────────────────────

export async function connectWa(options?: {
  usePairingCode?: boolean;
  phoneNumber?: string;
  onQr?: (qr: string) => void;
  onStatus?: (s: typeof _status) => void;
}): Promise<void> {
  await initWaTables();

  if (_onQrUpdate && options?.onQr) _onQrUpdate = options.onQr;
  if (options?.onQr) _onQrUpdate = options.onQr;
  if (options?.onStatus) _onStatusChange = options.onStatus;

  const { state, saveCreds } = await usePostgresAuthState();

  const logger = { level: 'silent', trace: () => {}, debug: () => {}, info: () => {}, warn: () => {}, error: () => {}, fatal: () => {}, child: () => logger } as unknown as Parameters<typeof makeWASocket>[0]['logger'];

  _sock = makeWASocket({
    auth: state,
    logger,
    printQRInTerminal: false,
    browser: ['BloxFi Bot', 'Chrome', '120.0.0'],
    connectTimeoutMs: 30_000,
    defaultQueryTimeoutMs: 20_000,
    keepAliveIntervalMs: 25_000,
    markOnlineOnConnect: false,
    syncFullHistory: false,
  });

  _status = 'connecting';
  _onStatusChange?.(_status);

  // ── Connection updates ──────────────────────────────────────────────────
  _sock.ev.on('connection.update', async (update: Partial<ConnectionState>) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr && !options?.usePairingCode) {
      _qrCode = qr;
      _status = 'pairing_qr';
      _onStatusChange?.(_status);
      _onQrUpdate?.(qr);
      console.log('[WA Bot] QR code baru tersedia');
    }

    if (connection === 'open') {
      _status = 'connected';
      _qrCode = null;
      _pairingCode = null;
      _onStatusChange?.(_status);

      const phone = _sock!.user?.id?.split(':')[0] || 'unknown';
      await setConnected(phone);
      console.log(`[WA Bot] ✅ Terhubung sebagai ${phone}`);
    }

    if (connection === 'close') {
      const statusCode = (lastDisconnect?.error as Boom)?.output?.statusCode;
      const shouldReconnect = statusCode !== DisconnectReason.loggedOut;

      _status = 'disconnected';
      _onStatusChange?.(_status);
      await setDisconnected();

      if (statusCode === DisconnectReason.loggedOut) {
        console.log('[WA Bot] Logged out — hapus session');
        await clearAllSessions();
      } else if (shouldReconnect) {
        console.log(`[WA Bot] Disconnect (${statusCode}) — reconnect dalam 5 detik...`);
        if (_reconnectTimer) clearTimeout(_reconnectTimer);
        _reconnectTimer = setTimeout(() => void connectWa(options), 5_000);
      }
    }
  });

  // ── Save credentials ────────────────────────────────────────────────────
  _sock.ev.on('creds.update', saveCreds);

  // ── Message handler ─────────────────────────────────────────────────────
  _sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;

    const cfg = await getWaConfig();
    if (!cfg.group_jid) return;

    for (const msg of messages) {
      if (!msg.message) continue;
      if (msg.key.fromMe) continue; // ignore pesan dari bot sendiri
      if (msg.key.remoteJid !== cfg.group_jid) continue; // hanya dari grup admin

      await handleDoneReply(msg, cfg.group_jid);
    }
  });

  // ── Pairing code request ────────────────────────────────────────────────
  if (options?.usePairingCode && options.phoneNumber) {
    // Tunggu sebentar agar socket siap
    await new Promise(r => setTimeout(r, 2500));
    try {
      const phone = options.phoneNumber.replace(/[^\d]/g, '');
      const code = await _sock.requestPairingCode(phone);
      _pairingCode = code;
      _status = 'pairing_code';
      _onStatusChange?.(_status);
      console.log(`[WA Bot] Pairing code: ${code}`);
    } catch (err) {
      console.error('[WA Bot] Gagal request pairing code:', err);
    }
  }
}

// ─── Disconnect ───────────────────────────────────────────────────────────────

export async function disconnectWa(): Promise<void> {
  if (_reconnectTimer) {
    clearTimeout(_reconnectTimer);
    _reconnectTimer = null;
  }
  if (_sock) {
    try {
      await _sock.logout();
    } catch { /* ignore */ }
    _sock.end(undefined);
    _sock = null;
  }
  await clearAllSessions();
  await setDisconnected();
  _status = 'disconnected';
  _qrCode = null;
  _pairingCode = null;
  _messageToInvoice.clear();
  console.log('[WA Bot] Disconnected dan session dihapus');
}

// ─── Send notification ────────────────────────────────────────────────────────

export async function sendNewOrderNotification(order: OrderRecord): Promise<void> {
  if (_status !== 'connected' || !_sock) return;

  const cfg = await getWaConfig();
  if (!cfg.notify_new_order || !cfg.group_jid) return;

  try {
    const text = formatNewOrderMessage(order);
    const sent = await _sock.sendMessage(cfg.group_jid, { text });

    // Simpan mapping message ID → invoice code untuk deteksi reply "done"
    if (sent?.key?.id) {
      _messageToInvoice.set(sent.key.id, order.invoiceCode);
      // Bersihkan setelah 2 jam (order expired)
      setTimeout(() => _messageToInvoice.delete(sent.key!.id!), 2 * 60 * 60 * 1000);
    }

    console.log(`[WA Bot] Notif order baru ${order.invoiceCode} terkirim ke grup`);
  } catch (err) {
    console.error('[WA Bot] Gagal kirim notif order baru:', err);
  }
}

export async function sendOrderCompleteNotification(order: OrderRecord): Promise<void> {
  if (_status !== 'connected' || !_sock) return;
  if (!order.customerWhatsapp) return;

  const cfg = await getWaConfig();
  if (!cfg.notify_complete) return;

  try {
    const buyerJid = `${order.customerWhatsapp.replace(/[^\d]/g, '')}@s.whatsapp.net`;
    const text = formatOrderCompleteMessage(order);
    await _sock.sendMessage(buyerJid, { text });
    console.log(`[WA Bot] Notif selesai terkirim ke ${buyerJid}`);
  } catch (err) {
    console.error('[WA Bot] Gagal kirim notif selesai:', err);
  }
}

// ─── Getters ──────────────────────────────────────────────────────────────────

export function getWaStatus() {
  return { status: _status, qr: _qrCode, pairingCode: _pairingCode };
}

export async function getWaGroups(): Promise<Array<{ jid: string; name: string }>> {
  if (_status !== 'connected' || !_sock) return [];
  try {
    const groups = await _sock.groupFetchAllParticipating();
    return Object.entries(groups).map(([jid, meta]) => ({
      jid,
      name: meta.subject,
    }));
  } catch {
    return [];
  }
}

export function isWaConnected(): boolean {
  return _status === 'connected';
}

export async function sendWelcomeToGroup(groupJid: string, groupName: string): Promise<void> {
  if (_status !== 'connected' || !_sock) return;
  const { formatWelcomeMessage } = await import('./format');
  const text = formatWelcomeMessage(groupName);
  await _sock.sendMessage(groupJid, { text });
  console.log(`[WA Bot] Welcome message terkirim ke ${groupName}`);
}
