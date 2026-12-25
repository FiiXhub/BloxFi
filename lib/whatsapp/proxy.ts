/**
 * BloxFi — WhatsApp Bot Service Proxy
 *
 * Next.js tidak bisa jalankan Baileys langsung (Node.js native modules).
 * Semua komunikasi lewat HTTP ke bot-service yang berjalan terpisah.
 */

import { decryptSecret } from '@/lib/crypto';

const BOT_URL = process.env.BOT_SERVICE_URL || 'http://bloxfi-bot:3001';
const SECRET  = process.env.INTERNAL_BOT_SECRET || 'bloxfi-bot-internal';

const headers = {
  'Content-Type': 'application/json',
  'X-Bot-Secret': SECRET,
};

async function botFetch(path: string, init?: RequestInit, timeoutMs = 15_000): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${BOT_URL}${path}`, {
      ...init,
      headers: { ...headers, ...(init?.headers ?? {}) },
      signal: controller.signal,
    });
    return res.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function getWaBotStatus() {
  try { return await botFetch('/status'); }
  catch { return { status: 'disconnected', error: 'Bot service tidak dapat dihubungi' }; }
}

export async function connectWaBot(method: 'qr'|'pairing', phone?: string) {
  return botFetch('/connect', {
    method: 'POST',
    body: JSON.stringify({ method, phone }),
  }, 25_000);
}

export async function disconnectWaBot() {
  return botFetch('/disconnect', { method: 'DELETE' });
}

export async function getWaBotGroups() {
  try { return await botFetch('/groups'); }
  catch { return { groups: [] }; }
}

export async function getWaBotGroupMembers() {
  try { return await botFetch('/groups/members'); }
  catch { return { members: [] }; }
}

export async function selectWaBotGroup(
  groupJid: string,
  groupName?: string,
  groupType: 'order' | 'expired' | 'log' = 'order'
) {
  return botFetch('/groups/select', {
    method: 'POST',
    body: JSON.stringify({
      groupJid,
      groupName,
      groupType,
      notifyNewOrder: true,
      notifyComplete: true,
      notifyExpired: true,
      notifyLog: true,
    }),
  });
}

export async function getWaBotAdmins() {
  try { return await botFetch('/admins'); }
  catch { return { admins: [] }; }
}

export async function saveWaBotAdmin(admin: {
  phone: string;
  name: string;
  role: 'super_admin' | 'order_admin';
  permissions: string[];
}) {
  return botFetch('/admins', {
    method: 'POST',
    body: JSON.stringify(admin),
  });
}

export async function deleteWaBotAdmin(phone: string) {
  return botFetch(`/admins/${encodeURIComponent(phone)}`, { method: 'DELETE' });
}

export async function notifyNewOrder(order: unknown) {
  try {
    const rec = order as Record<string, any>;
    const payload = { ...rec };
    if (rec?.serviceType === 'robux_instan' && rec?.encryptedLoginPassword) {
      const decrypted = decryptSecret(rec.encryptedLoginPassword);
      if (decrypted) payload.loginPassword = decrypted;
    }
    await botFetch('/notify/new-order', { method: 'POST', body: JSON.stringify(payload) });
  }
  catch (e) { console.warn('[WA Proxy] Gagal notif order baru:', e); }
}

export async function notifyOrderProcessing(order: unknown) {
  try { await botFetch('/notify/order-processing', { method: 'POST', body: JSON.stringify(order) }); }
  catch (e) { console.warn('[WA Proxy] Gagal notif order diproses:', e); }
}

export async function notifyOrderExpired(order: unknown) {
  try { await botFetch('/notify/order-expired', { method: 'POST', body: JSON.stringify(order) }); }
  catch (e) { console.warn('[WA Proxy] Gagal notif order kadaluarsa:', e); }
}

export async function notifyOrderComplete(order: unknown) {
  try { await botFetch('/notify/order-complete', { method: 'POST', body: JSON.stringify(order) }); }
  catch (e) { console.warn('[WA Proxy] Gagal notif order selesai:', e); }
}
