function formatRobloxIdentity(order: any): string {
  const display = order.robloxDisplayName?.trim();
  const username = order.robloxUsername || '-';
  if (display && display.toLowerCase() !== username.toLowerCase()) {
    return `*${display}* (@${username})`;
  }
  return `*@${username}*`;
}

function invoiceLink(order: any): string {
  return `https://bloxfi.id/invoice/${encodeURIComponent(order.invoiceCode)}`;
}

export function formatNewOrder(order: any): string {
  const svcLabel: Record<string, string> = {
    robux_username: '👤 Robux Via Username',
    robux_5hari: '⏳ Robux Pending 5 Hari',
    robux_instan: '⚡ Robux Via Login',
    item_game: '🎮 Item Dalam Game',
  };
  const item = order.itemName
    ? `${order.gameName}: *${order.itemName}*`
    : `*${order.robuxAmount} Robux*`;
  const idr = (n: number) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n);
  return [
    `🛍️ *ORDER BARU MASUK*`,
    `━━━━━━━━━━━━━━━━━━━━`,
    `📋 Invoice: *${order.invoiceCode}*`,
    `${svcLabel[order.serviceType] ?? '📦 ' + order.serviceType}`,
    `👤 Akun Roblox: ${formatRobloxIdentity(order)}`,
    `💎 Pesanan: ${item}`,
    `💰 Total: *${idr(order.totalAmount)}*`,
    `💳 Metode: *${order.paymentChannelName}* (${order.paymentMode})`,
    `📱 WA Buyer: *${order.customerWhatsapp}*`,
    `🔗 Detail: ${invoiceLink(order)}`,
    `━━━━━━━━━━━━━━━━━━━━`,
    `⚡ Segera proses pesanan ini!`,
    ``,
    `_Reply pesan ini dengan *done* jika sudah selesai kirim._`,
  ].join('\n');
}

export function formatOrderComplete(order: any): string {
  const item = order.itemName
    ? `${order.gameName}: _${order.itemName}_`
    : `*${order.robuxAmount} Robux*`;
  return [
    `✅ *Transaksi Berhasil!*`,
    `━━━━━━━━━━━━━━━━`,
    `Halo ${formatRobloxIdentity(order)}! 👋`,
    ``,
    `Pesananmu di *BloxFi* sudah selesai diproses.`,
    ``,
    `📋 Invoice: *${order.invoiceCode}*`,
    `💎 ${item} sudah dikirim ke akun *@${order.robloxUsername}*`,
    `🔗 Invoice: ${invoiceLink(order)}`,
    `━━━━━━━━━━━━━━━━`,
    `Terima kasih sudah belanja di *BloxFi*! 🎮`,
    `_BloxFi.id — Top Up Robux & Item Roblox Terpercaya_`,
  ].join('\n');
}

export function formatOrderReminder(order: any): string {
  const idr = (n: number) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n);
  const item = order.itemName
    ? `${order.gameName}: _${order.itemName}_`
    : `*${order.robuxAmount} Robux*`;
  return [
    `⏰ *Pengingat Pembayaran BloxFi*`,
    `━━━━━━━━━━━━━━━━`,
    `Halo ${formatRobloxIdentity(order)}! 👋`,
    ``,
    `Pesananmu masih menunggu pembayaran nih:`,
    `📋 Invoice: *${order.invoiceCode}*`,
    `💎 Pesanan: ${item}`,
    `💰 Total: *${idr(order.totalAmount)}*`,
    `💳 Metode: *${order.paymentChannelName}*`,
    ``,
    `Klik link di bawah ini untuk menyelesaikan pembayaran:`,
    `🔗 ${invoiceLink(order)}`,
    `━━━━━━━━━━━━━━━━`,
    `_Abaikan pesan ini jika kamu sudah membayar._`,
  ].join('\n');
}

export function formatOrderProcessingDelay(order: any): string {
  const item = order.itemName
    ? `${order.gameName}: _${order.itemName}_`
    : `*${order.robuxAmount} Robux*`;
  return [
    `⏳ *Pesanan Sedang Diproses*`,
    `━━━━━━━━━━━━━━━━`,
    `Halo ${formatRobloxIdentity(order)}! 👋`,
    ``,
    `Pembayaran untuk pesananmu sudah kami terima dan saat ini sedang dalam antrean proses admin:`,
    `📋 Invoice: *${order.invoiceCode}*`,
    `💎 Pesanan: ${item}`,
    `🔗 Pantau Status: ${invoiceLink(order)}`,
    ``,
    `Mohon tunggu sebentar ya, kami akan segera mengirimkan pesananmu dan mengirim notifikasi kembali setelah selesai! 🙏`,
    `━━━━━━━━━━━━━━━━`,
    `_BloxFi.id — Top Up Robux & Item Roblox Terpercaya_`,
  ].join('\n');
}

export function formatGroupOrderReminder(order: any): string {
  const item = order.itemName
    ? `${order.gameName}: *${order.itemName}*`
    : `*${order.robuxAmount} Robux*`;
  return [
    `⏰ *PENGINGAT ORDER (> 10 MENIT)*`,
    `━━━━━━━━━━━━━━━━━━━━`,
    `📋 Invoice: *${order.invoiceCode}*`,
    `👤 Akun Roblox: ${formatRobloxIdentity(order)}`,
    `💎 Pesanan: ${item}`,
    `📱 WA Buyer: *${order.customerWhatsapp}*`,
    `🔗 Detail: ${invoiceLink(order)}`,
    `━━━━━━━━━━━━━━━━━━━━`,
    `_Pesanan ini sudah dibayar > 10 menit dan belum ditandai selesai._`,
    `_Reply pesan order dengan *done* jika sudah dikirim._`,
  ].join('\n');
}

export function formatWelcome(groupName: string): string {
  return [
    `🤖 *BloxFi Bot Aktif!*`,
    ``,
    `Bot notifikasi BloxFi sudah terhubung ke grup *${groupName}*.`,
    ``,
    `📌 *Cara Pakai:*`,
    `• Order baru otomatis dikirim ke sini`,
    `• Reply pesan order dengan *done* untuk selesaikan transaksi`,
    `• Buyer akan otomatis menerima notifikasi`,
  ].join('\n');
}
