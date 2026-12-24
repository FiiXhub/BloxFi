/**
 * BloxFi — WhatsApp Message Formatter
 * Format pesan notifikasi yang mewah dan profesional.
 */

import type { OrderRecord } from '@/lib/types';

const SERVICE_EMOJI: Record<string, string> = {
  robux_username: '👤',
  robux_5hari:    '⏳',
  robux_instan:   '⚡',
  item_game:      '🎮',
};

const SERVICE_LABEL: Record<string, string> = {
  robux_username: 'Robux Via Username',
  robux_5hari:    'Robux Pending 5 Hari',
  robux_instan:   'Robux Via Login (Instan)',
  item_game:      'Item Dalam Game',
};

function formatIDR(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency', currency: 'IDR', maximumFractionDigits: 0,
  }).format(amount);
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString('id-ID', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

/**
 * Pesan ke grup admin saat order baru masuk (status = paid)
 */
export function formatNewOrderMessage(order: OrderRecord): string {
  const svcEmoji = SERVICE_EMOJI[order.serviceType] ?? '📦';
  const svcLabel = SERVICE_LABEL[order.serviceType] ?? order.serviceType;
  const item = order.itemName
    ? `${order.gameName}: *${order.itemName}*`
    : `*${order.robuxAmount} Robux*`;

  return [
    `🛍️ *ORDER BARU MASUK*`,
    `━━━━━━━━━━━━━━━━━━━━`,
    `📋 Invoice: *${order.invoiceCode}*`,
    `${svcEmoji} Layanan: *${svcLabel}*`,
    `👤 Username: *@${order.robloxUsername}*`,
    `💎 Pesanan: ${item}`,
    `💰 Total: *${formatIDR(order.totalAmount)}*`,
    `💳 Metode: *${order.paymentChannelName}* (${order.paymentMode})`,
    `📱 WA Buyer: *${order.customerWhatsapp}*`,
    `🕐 Waktu: ${formatDate(order.createdAt)}`,
    `━━━━━━━━━━━━━━━━━━━━`,
    `⚡ Segera proses pesanan ini!`,
    ``,
    `_Reply pesan ini dengan *done* jika sudah selesai kirim._`,
    `_Atau buka panel: https://bloxfi.id/panel.control.bloxfi_`,
  ].join('\n');
}

/**
 * Pesan ke buyer saat order selesai
 */
export function formatOrderCompleteMessage(order: OrderRecord): string {
  const svcLabel = SERVICE_LABEL[order.serviceType] ?? order.serviceType;
  const item = order.itemName
    ? `${order.gameName}: _${order.itemName}_`
    : `*${order.robuxAmount} Robux*`;

  return [
    `✅ *Transaksi Berhasil!*`,
    `━━━━━━━━━━━━━━━━`,
    `Halo *${order.robloxUsername}*! 👋`,
    ``,
    `Pesananmu di *BloxFi* sudah selesai diproses.`,
    ``,
    `📋 Invoice: *${order.invoiceCode}*`,
    `💎 ${item} sudah dikirim ke akun *@${order.robloxUsername}*`,
    `🛍️ Layanan: _${svcLabel}_`,
    `━━━━━━━━━━━━━━━━`,
    `Terima kasih sudah belanja di *BloxFi*! 🎮`,
    `Simpan kode invoice ini sebagai bukti transaksi.`,
    ``,
    `_BloxFi.id — Top Up Robux & Item Roblox Terpercaya_`,
  ].join('\n');
}

/**
 * Pesan ke grup admin saat admin reply "done" berhasil diproses
 */
export function formatDoneAckMessage(invoiceCode: string, username: string): string {
  return [
    `✅ *Order Selesai*`,
    `Invoice *${invoiceCode}* (@${username}) telah ditandai selesai.`,
    `Notifikasi sudah dikirim ke buyer.`,
  ].join('\n');
}

/**
 * Pesan sambutan saat bot pertama connect
 */
export function formatWelcomeMessage(groupName: string): string {
  return [
    `🤖 *BloxFi Bot Aktif!*`,
    ``,
    `Bot notifikasi BloxFi sudah terhubung ke grup *${groupName}*.`,
    ``,
    `📌 *Cara Pakai:*`,
    `• Order baru otomatis dikirim ke sini`,
    `• Reply pesan order dengan *done* untuk selesaikan transaksi`,
    `• Buyer akan otomatis menerima notifikasi`,
    ``,
    `_Jangan reply dengan kata lain — bot hanya merespons "done"._`,
  ].join('\n');
}
