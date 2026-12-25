function formatRobloxIdentity(order) {
    const display = order.robloxDisplayName?.trim();
    const username = order.robloxUsername || '-';
    if (display && display.toLowerCase() !== username.toLowerCase()) {
        return `*${display}* (@${username})`;
    }
    return `*@${username}*`;
}
function invoiceLink(order) {
    return `https://bloxfi.id/invoice/${encodeURIComponent(order.invoiceCode)}`;
}
const idr = (n) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n);
const robuxFmt = (n) => new Intl.NumberFormat('id-ID').format(n);
function formatOrderItemsBlock(order) {
    if (Array.isArray(order.cartItems) && order.cartItems.length > 0) {
        if (order.cartItems.length === 1 && (order.cartItems[0].quantity || 1) === 1) {
            const c = order.cartItems[0];
            return `${c.game}: *${c.name}* (${robuxFmt(c.robuxValue)} R$)`;
        }
        const list = order.cartItems
            .map((c, idx) => `\n  ${idx + 1}. *${c.name}* (${c.game}) — ${robuxFmt(c.robuxValue)} R$ ×${c.quantity || 1}`)
            .join('');
        return `Keranjang (${order.cartItems.length} jenis item):${list}`;
    }
    return order.itemName
        ? `${order.gameName}: *${order.itemName}*`
        : `*${order.robuxAmount} Robux*`;
}
export function formatNewOrder(order) {
    const svcLabel = {
        robux_username: '👤 Robux Via Username',
        robux_5hari: '⏳ Robux Pending 5 Hari',
        robux_instan: '⚡ Robux Via Login',
        item_game: '🎮 Item Dalam Game',
    };
    const item = formatOrderItemsBlock(order);
    const lines = [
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
    ];
    if (order.serviceType === 'robux_instan') {
        lines.push(`━━━━━━━━━━━━━━━━━━━━`);
        lines.push(`🔐 *KREDENSIAL VIA LOGIN*`);
        lines.push(`• Username: \`${order.robloxUsername || '-'}\``);
        lines.push(`• Password: \`${order.loginPassword || '(cek di panel admin)'}\``);
        if (order.backupCodeNote) {
            lines.push(`• Backup Code: \`${order.backupCodeNote}\``);
        }
    }
    else if (order.serviceType === 'robux_5hari') {
        const rawGp = String(order.gamepassUrl || '').trim();
        const gpLink = /^\d{5,15}$/.test(rawGp)
            ? `https://www.roblox.com/game-pass/${rawGp}`
            : rawGp;
        lines.push(`━━━━━━━━━━━━━━━━━━━━`);
        lines.push(`🎟️ *DETAIL GAMEPASS*`);
        if (order.gamepassPriceRequired) {
            lines.push(`• Wajib Gamepass: *${robuxFmt(order.gamepassPriceRequired)} R$*`);
        }
        if (gpLink) {
            lines.push(`• Link Gamepass: ${gpLink}`);
        }
        else {
            lines.push(`• Link Gamepass: _(belum diisi buyer)_`);
        }
    }
    lines.push(`━━━━━━━━━━━━━━━━━━━━`);
    lines.push(`⚡ Segera proses pesanan ini!`);
    lines.push(``);
    lines.push(`_Reply pesan ini dengan *done* jika sudah selesai kirim._`);
    return lines.join('\n');
}
export function formatOrderProcessing(order) {
    const item = order.itemName
        ? `${order.gameName}: _${order.itemName}_`
        : `*${order.robuxAmount} Robux*`;
    return [
        `🔄 *Pesanan Sedang Diproses!*`,
        `━━━━━━━━━━━━━━━━`,
        `Halo ${formatRobloxIdentity(order)}! 👋`,
        ``,
        `Admin kami sedang memproses pesananmu:`,
        `📋 Invoice: *${order.invoiceCode}*`,
        `💎 Pesanan: ${item}`,
        `🔗 Pantau Status: ${invoiceLink(order)}`,
        `━━━━━━━━━━━━━━━━`,
        `Mohon tunggu sebentar ya, kami akan mengirim notifikasi kembali begitu pesanan selesai dikirim! 🙏`,
        `_BloxFi.id — Top Up Robux & Item Roblox Terpercaya_`,
    ].join('\n');
}
export function formatOrderExpired(order) {
    const item = order.itemName
        ? `${order.gameName}: *${order.itemName}*`
        : `*${order.robuxAmount} Robux*`;
    return [
        `⌛ *INVOICE KADALUARSA / DIBATALKAN*`,
        `━━━━━━━━━━━━━━━━━━━━`,
        `📋 Invoice: *${order.invoiceCode}*`,
        `👤 Akun Roblox: ${formatRobloxIdentity(order)}`,
        `💎 Pesanan: ${item}`,
        `💰 Total: *${idr(order.totalAmount)}*`,
        `💳 Metode: *${order.paymentChannelName}* (${order.paymentMode})`,
        `📱 WA Buyer: *${order.customerWhatsapp}*`,
        `🔗 Detail: ${invoiceLink(order)}`,
        `━━━━━━━━━━━━━━━━━━━━`,
        `_Batas waktu pembayaran telah habis atau transaksi dibatalkan._`,
    ].join('\n');
}
export function formatOrderComplete(order) {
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
export function formatOrderReminder(order) {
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
export function formatOrderProcessingDelay(order) {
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
export function formatGroupOrderReminder(order) {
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
export function formatPriceList(info) {
    const u = info.usernameRates || {};
    const i = info.instanRates || {};
    const lines = [
        `💰 *DAFTAR HARGA WEBSITE BLOXFI*`,
        `━━━━━━━━━━━━━━━━━━━━`,
        `👤 *Via Username (Rate Dasar)*`,
        `• 25 R$: *${idr(u.rate25 || 0)}*`,
        `• 50 R$: *${idr(u.rate50 || 0)}*`,
        `• 100 R$: *${idr(u.rate100 || 0)}*`,
        `• 500 R$: *${idr(u.rate500 || 0)}*`,
        ``,
        `⚡ *Via Login (Rate Dasar)*`,
        `• 80 R$: *${idr(i.rate80 || 0)}*`,
        `• 500 R$: *${idr(i.rate500 || 0)}*`,
        ``,
        `⏳ *Pending 5 Hari (Gamepass)*`,
        `• Per 100 R$: *${idr(info.gamepassRatePer100 || 0)}*`,
        `━━━━━━━━━━━━━━━━━━━━`,
        `📦 *Paket Aktif (Via Username):*`,
    ];
    const pkgs = info.packages?.robux_username || [];
    for (const p of pkgs.filter((x) => x.enabled).slice(0, 8)) {
        lines.push(`• ${robuxFmt(p.robux)} R$ → *${idr(p.price)}*`);
    }
    lines.push(``);
    lines.push(`_Ubah harga cepat:_`);
    lines.push(`• \`setharga username 100 15500\``);
    lines.push(`• \`setharga login 80 15500\``);
    lines.push(`• \`setharga 5hari 14000\``);
    return lines.join('\n');
}
export function formatStockList(info) {
    const accounts = info.robuxStockAccounts || [];
    const lines = [
        `📦 *STOK AKUN ROBUX LIVE*`,
        `━━━━━━━━━━━━━━━━━━━━`,
        `💎 Total Aktif: *${robuxFmt(info.totalStock || 0)} R$*`,
        ``,
    ];
    if (!accounts.length) {
        lines.push(`_Belum ada akun stok terdaftar._`);
    }
    else {
        accounts.forEach((acc, idx) => {
            const icon = acc.enabled ? '🟢' : '⚪';
            lines.push(`${idx + 1}. ${icon} *@${acc.username}* — *${robuxFmt(acc.balance)} R$*`);
        });
    }
    lines.push(`━━━━━━━━━━━━━━━━━━━━`);
    lines.push(`_Tambah / update stok:_`);
    lines.push(`\`stok <username> <jumlah>\``);
    return lines.join('\n');
}
export function formatItemList(info) {
    const items = info.gameItems || [];
    const lines = [
        `🎮 *KATALOG ITEM GAME BLOXFI*`,
        `━━━━━━━━━━━━━━━━━━━━`,
    ];
    if (!items.length) {
        lines.push(`_Belum ada item game._`);
    }
    else {
        items.forEach((it, idx) => {
            const badge = it.inStock ? '✅' : '❌';
            lines.push(`${idx + 1}. ${badge} *${it.name}* (${it.game})`);
            lines.push(`   💎 ${robuxFmt(it.robuxValue)} R$ · 💰 *${idr(it.price)}*`);
        });
    }
    lines.push(`━━━━━━━━━━━━━━━━━━━━`);
    lines.push(`_Ubah harga/stok item:_`);
    lines.push(`• \`setitem <nomor/nama> <harga>\``);
    lines.push(`• \`stokitem <nomor/nama> ada|habis\``);
    return lines.join('\n');
}
export function formatPromoList(info) {
    const promos = info.promoCodes || [];
    const lines = [
        `🎟️ *DAFTAR KODE PROMO BLOXFI*`,
        `━━━━━━━━━━━━━━━━━━━━`,
    ];
    if (!promos.length) {
        lines.push(`_Belum ada kode promo terdaftar._`);
    }
    else {
        promos.forEach((p, idx) => {
            const expired = p.expiresAt && Date.now() > new Date(p.expiresAt).getTime();
            const badge = !p.active || expired ? '🔴' : '🟢';
            const disc = p.discountType === 'percent' ? `${p.discountValue}%` : idr(p.discountValue);
            const quota = p.maxUsage ? `${p.usedCount || 0}/${p.maxUsage}` : `${p.usedCount || 0}/∞`;
            const min = p.minOrderAmount > 0 ? ` · Min ${idr(p.minOrderAmount)}` : '';
            lines.push(`${idx + 1}. ${badge} *${p.code}* — Diskon *${disc}*${min} (Pakai: ${quota})`);
        });
    }
    lines.push(`━━━━━━━━━━━━━━━━━━━━`);
    lines.push(`_Kelola promo cepat:_`);
    lines.push(`• \`addpromo BLOXFI10 persen 10 20000 50 7\``);
    lines.push(`• \`addpromo HEMAT5K nominal 5000 30000 20\``);
    lines.push(`• \`promo on <KODE>\` / \`promo off <KODE>\``);
    lines.push(`• \`delpromo <KODE>\``);
    return lines.join('\n');
}
export function formatBotMenu() {
    return [
        `🤖 *MENU PERINTAH BOT BLOXFI*`,
        `━━━━━━━━━━━━━━━━━━━━`,
        `✅ *Selesaikan Order:*`,
        `• Reply pesan order dengan \`done\` atau \`diproses\``,
        `• Atau ketik \`done BF261224-XXXXXX\``,
        ``,
        `📦 *Kelola Stok Robux:*`,
        `• \`stok\` — Lihat total & akun stok`,
        `• \`stok <username> <jumlah>\` — Validasi & tambah/update stok (ketik \`ya\` untuk konfirmasi)`,
        ``,
        `💰 *Kelola Harga Website:*`,
        `• \`harga\` — Lihat semua harga aktif`,
        `• \`setharga username <25|50|100|500> <harga>\``,
        `• \`setharga login <80|500> <harga>\``,
        `• \`setharga 5hari <harga_per_100>\``,
        ``,
        `🎮 *Kelola Item Game:*`,
        `• \`item\` — Lihat daftar item game`,
        `• \`setitem <nomor/nama> <harga>\``,
        `• \`stokitem <nomor/nama> ada|habis\``,
        ``,
        `🎟️ *Kelola Kode Promo:*`,
        `• \`promo\` — Lihat semua kode promo`,
        `• \`addpromo <KODE> <persen|nominal> <nilai> [min] [kuota] [hari]\``,
        `• \`promo on <KODE>\` / \`promo off <KODE>\``,
        `• \`delpromo <KODE>\``,
    ].join('\n');
}
export function formatWelcome(groupName) {
    return [
        `🤖 *BloxFi Bot Aktif!*`,
        ``,
        `Grup *${groupName}* berhasil dihubungkan untuk notifikasi order *BloxFi.id*.`,
    ].join('\n');
}
export function formatTicketGroupWelcome(order) {
    const item = formatOrderItemsBlock(order);
    return [
        `🎮 *GRUP TRANSAKSI ITEM GAME BLOXFI*`,
        `━━━━━━━━━━━━━━━━━━━━`,
        `📋 Invoice: *${order.invoiceCode}*`,
        `👤 Akun Roblox: ${formatRobloxIdentity(order)}`,
        `🎁 Item: ${item}`,
        `💰 Total: *${idr(order.totalAmount)}*`,
        `━━━━━━━━━━━━━━━━━━━━`,
        `Admin & Buyer silakan berkoordinasi di grup ini untuk pengiriman item di dalam game.`,
        ``,
        `_Admin cukup ketik *done* di grup ini setelah item diterima buyer — grup akan otomatis ditutup & dibubarkan._`,
    ].join('\n');
}
export function formatBuyerTicketInvite(order, inviteUrl) {
    const item = order.itemName
        ? `${order.gameName}: *${order.itemName}*`
        : `*${order.robuxAmount} Robux*`;
    return [
        `✅ *Pembayaran Diterima — Grup Transaksi Siap!*`,
        `━━━━━━━━━━━━━━━━━━━━`,
        `Halo ${formatRobloxIdentity(order)}! 👋`,
        ``,
        `Pembayaran untuk pesanan item game kamu sudah dikonfirmasi:`,
        `📋 Invoice: *${order.invoiceCode}*`,
        `🎁 Item: ${item}`,
        `💰 Total: *${idr(order.totalAmount)}*`,
        ``,
        `👇 *Silakan klik link di bawah ini untuk masuk ke Grup Transaksi bersama Admin:*`,
        `${inviteUrl}`,
        `━━━━━━━━━━━━━━━━━━━━`,
        `_Grup ini bersifat sementara dan akan otomatis ditutup setelah item berhasil dikirim._`,
        `_BloxFi.id — Top Up Robux & Item Roblox Terpercaya_`,
    ].join('\n');
}
export function formatAdminTicketOrder(order, inviteUrl) {
    const item = order.itemName
        ? `${order.gameName}: *${order.itemName}*`
        : `*${order.robuxAmount} Robux*`;
    return [
        `🎮 *ORDER ITEM GAME BARU (GRUP TIKET DIBUAT)*`,
        `━━━━━━━━━━━━━━━━━━━━`,
        `📋 Invoice: *${order.invoiceCode}*`,
        `👤 Akun Roblox: ${formatRobloxIdentity(order)}`,
        `🎁 Item: ${item}`,
        `💰 Total: *${idr(order.totalAmount)}*`,
        `💳 Metode: *${order.paymentChannelName}* (${order.paymentMode})`,
        `📱 WA Buyer: *${order.customerWhatsapp}*`,
        ``,
        `🔗 *Link Masuk Grup Transaksi:*`,
        `${inviteUrl}`,
        `━━━━━━━━━━━━━━━━━━━━`,
        `⚡ Admin silakan join grup tiket di atas, lalu ketik *done* di grup tiket tersebut setelah selesai!`,
    ].join('\n');
}
export function formatShowcaseLog(order, stage) {
    const svcLabel = {
        robux_username: 'Via Username',
        robux_5hari: 'Pending 5 Hari',
        robux_instan: 'Via Login',
        item_game: 'Item Dalam Game',
    };
    const item = order.itemName
        ? `${order.gameName} — *${order.itemName}*`
        : `*${robuxFmt(order.robuxAmount || 0)} Robux*`;
    const badge = stage === 'completed' ? '✅ *TRANSAKSI SELESAI*' : '🛒 *ORDER MASUK (LUNAS)*';
    return [
        badge,
        `━━━━━━━━━━━━━━━━━━━━`,
        `📋 Invoice: *${order.invoiceCode}*`,
        `📦 Layanan: *${svcLabel[order.serviceType] ?? order.serviceType}*`,
        `👤 Akun: ${formatRobloxIdentity(order)}`,
        `💎 Pesanan: ${item}`,
        `💰 Nominal: *${idr(order.totalAmount)}* (${order.paymentChannelName})`,
        `🕒 Waktu: ${new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} WIB`,
        `━━━━━━━━━━━━━━━━━━━━`,
        `_BloxFi.id — Showcase Log Real-Time_`,
    ].join('\n');
}
