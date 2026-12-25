import makeWASocket, { Browsers, DisconnectReason, fetchLatestBaileysVersion, initAuthCreds, makeCacheableSignalKeyStore, proto, } from '@whiskeysockets/baileys';
import { getSessionKey, setSessionKey, deleteSessionKey, clearAllSessions, saveOrderMessage, getInvoiceByMessageId, saveSentMessage, getSentMessage, getPendingReminderOrders, getPaidUnfinishedReminderOrders, markOrderReminderSent, claimNotificationSlot, getConfig, updateConfig, listWaAdmins, saveTicketGroup, getTicketGroupByJid, closeTicketGroup, } from './db.js';
import { formatNewOrder, formatOrderProcessing, formatOrderExpired, formatOrderComplete, formatOrderReminder, formatOrderProcessingDelay, formatGroupOrderReminder, formatTicketGroupWelcome, formatBuyerTicketInvite, formatAdminTicketOrder, formatShowcaseLog, formatPriceList, formatStockList, formatItemList, formatPromoList, formatBotMenu, formatWelcome, } from './format.js';
// ─── State ────────────────────────────────────────────────────────────────────
let sock = null;
let status = 'disconnected';
let currentQr = null;
let currentPairingCode = null;
let lastError = null;
let reconnectTimer = null;
let connectGen = 0;
let isRunningReminders = false;
const msgToInvoice = new Map();
const sentMessages = new Map();
const processedInboundMsgIds = new Set();
const groupMetaCache = new Map();
const pendingStockConfirm = new Map();
const retryStore = new Map();
const msgRetryCounterCache = {
    get: (key) => {
        const item = retryStore.get(key);
        if (!item)
            return undefined;
        if (Date.now() > item.exp) {
            retryStore.delete(key);
            return undefined;
        }
        return item.val;
    },
    set: (key, value) => {
        retryStore.set(key, { val: Number(value), exp: Date.now() + 10 * 60 * 1000 });
        return true;
    },
    del: (key) => {
        retryStore.delete(key);
    },
    flushAll: () => {
        retryStore.clear();
    },
};
function rememberSentMessage(sent) {
    if (sent?.key?.id && sent?.message) {
        sentMessages.set(sent.key.id, sent.message);
        if (sentMessages.size > 500) {
            const firstKey = sentMessages.keys().next().value;
            if (firstKey)
                sentMessages.delete(firstKey);
        }
        void saveSentMessage(sent.key.id, sent.message).catch(() => null);
    }
}
async function resolveBuyerJid(rawPhone) {
    const phone = normalizePhone(rawPhone);
    const fallback = `${phone}@s.whatsapp.net`;
    if (!sock || !phone)
        return { jid: null, checked: true };
    try {
        const results = await sock.onWhatsApp(phone);
        const hit = Array.isArray(results) ? results.find((r) => r?.exists) : null;
        if (hit?.jid)
            return { jid: hit.jid, checked: true };
        return { jid: null, checked: true };
    }
    catch {
        return { jid: fallback, checked: false };
    }
}
const baileyLogger = {
    level: 'warn',
    trace: () => { },
    debug: () => { },
    info: () => { },
    warn: (...args) => console.warn('[Baileys WARN]', ...args),
    error: (...args) => console.error('[Baileys ERR]', ...args),
    fatal: (...args) => console.error('[Baileys FATAL]', ...args),
    child: () => baileyLogger,
};
function normalizePhone(raw) {
    const trimmed = (raw || '').trim();
    const hasPlus = trimmed.startsWith('+');
    let digits = trimmed.replace(/\D/g, '');
    if (!digits)
        return '';
    if (!hasPlus && digits.startsWith('00') && digits.length > 8)
        digits = digits.slice(2);
    if (digits.startsWith('0'))
        return `62${digits.slice(1)}`;
    if (digits.startsWith('620') && digits.length >= 11)
        return `62${digits.slice(3)}`;
    if (!hasPlus && digits.startsWith('8') && digits.length >= 9 && digits.length <= 13)
        return `62${digits}`;
    return digits;
}
function closeSocketOnly() {
    if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
    }
    if (sock) {
        try {
            sock.ev.removeAllListeners('connection.update');
            sock.ev.removeAllListeners('creds.update');
            sock.ev.removeAllListeners('messages.upsert');
            sock.end(undefined);
        }
        catch { }
        sock = null;
    }
}
// ─── PostgreSQL auth state (with BufferJSON + CacheableSignalKeyStore) ────────
async function usePgAuthState() {
    const savedCreds = await getSessionKey('creds');
    const rawKeys = {
        get: async (type, ids) => {
            const data = {};
            await Promise.all(ids.map(async (id) => {
                let v = await getSessionKey(`key:${type}:${id}`);
                if (v !== null) {
                    if (type === 'app-state-sync-key') {
                        v = proto.Message.AppStateSyncKeyData.fromObject(v);
                    }
                    data[id] = v;
                }
            }));
            return data;
        },
        set: async (data) => {
            await Promise.all(Object.entries(data).flatMap(([type, entries]) => Object.entries(entries).map(([id, val]) => val == null
                ? deleteSessionKey(`key:${type}:${id}`)
                : setSessionKey(`key:${type}:${id}`, val))));
        },
    };
    const state = {
        creds: savedCreds ?? initAuthCreds(),
        keys: makeCacheableSignalKeyStore(rawKeys, baileyLogger),
    };
    const saveCreds = async () => setSessionKey('creds', state.creds);
    return { state, saveCreds };
}
// ─── Handle reply "done" ───────────────────────────────────────────────────────
async function extractInvoiceFromQuoted(msg) {
    const ctx = msg.message?.extendedTextMessage?.contextInfo;
    const quotedId = ctx?.stanzaId || ctx?.quotedMessageId;
    if (quotedId) {
        const cached = msgToInvoice.get(quotedId);
        if (cached)
            return cached;
        const fromDb = await getInvoiceByMessageId(quotedId);
        if (fromDb)
            return fromDb;
    }
    // Fallback: extract invoice code from quoted message text
    const qm = ctx?.quotedMessage;
    const quotedText = qm?.conversation ||
        qm?.extendedTextMessage?.text ||
        qm?.imageMessage?.caption ||
        '';
    const match = quotedText.match(/\b(BF\d{6}-[A-Z0-9]+)\b/i);
    return match ? match[1].toUpperCase() : null;
}
async function callInternalBotApi(path, method, body) {
    const appUrl = process.env.APP_URL || 'https://bloxfi.id';
    const secret = process.env.INTERNAL_BOT_SECRET || 'bloxfi-bot-internal';
    const res = await fetch(`${appUrl}${path}`, {
        method,
        headers: { 'Content-Type': 'application/json', 'X-Internal-Secret': secret },
        ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const json = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, json };
}
async function resolveSenderPhone(msg) {
    const rawJid = msg?.key?.participant || msg?.participant || msg?.key?.remoteJid || '';
    if (!rawJid)
        return '';
    if (rawJid.endsWith('@lid') && sock) {
        try {
            const lidUser = rawJid.split('@')[0].split(':')[0];
            const mapped = await sock.signalRepository?.lidMapping?.getPNForLID?.(rawJid)
                || await getSessionKey(`key:lid-mapping:${lidUser}_reverse`);
            if (mapped)
                return normalizePhone(String(mapped).split('@')[0].split(':')[0]);
        }
        catch { }
    }
    return normalizePhone(rawJid.split('@')[0].split(':')[0]);
}
async function hasPermission(msg, perm) {
    const admins = await listWaAdmins();
    // Jika belum ada admin yang didaftarkan di panel, izinkan agar tidak terkunci
    if (!admins.length)
        return true;
    const senderPhone = await resolveSenderPhone(msg);
    if (!senderPhone)
        return false;
    const found = admins.find((a) => normalizePhone(a.phone) === senderPhone);
    if (!found)
        return false;
    if (found.role === 'super_admin')
        return true;
    const perms = Array.isArray(found.permissions) ? found.permissions : [];
    return perms.includes(perm);
}
async function handleGroupCommands(msg, groupJid) {
    const rawText = (msg.message?.conversation ||
        msg.message?.extendedTextMessage?.text ||
        '').trim();
    if (!rawText || !sock)
        return false;
    const lower = rawText.toLowerCase();
    // 1. Konfirmasi "ya" untuk pending stok Robux
    if (lower === 'ya' || lower === 'yes') {
        const pending = pendingStockConfirm.get(groupJid);
        if (!pending)
            return false;
        if (!(await hasPermission(msg, 'stock'))) {
            await sendWithOptionalAvatar(groupJid, '⛔ Anda tidak memiliki izin *Kelola Stok*.');
            return true;
        }
        if (Date.now() > pending.expiresAt) {
            pendingStockConfirm.delete(groupJid);
            await sendWithOptionalAvatar(groupJid, '⏰ Konfirmasi stok sudah kedaluwarsa. Ulangi perintah `stok <username> <jumlah>`.');
            return true;
        }
        pendingStockConfirm.delete(groupJid);
        const { ok, json } = await callInternalBotApi('/api/internal/bot', 'POST', {
            action: 'upsert_stock',
            username: pending.username,
            balance: pending.balance,
            userId: pending.userId,
            avatarUrl: pending.avatarUrl,
        });
        if (ok && json.saved) {
            await sendWithOptionalAvatar(groupJid, [
                `✅ *Stok Robux Tersimpan!*`,
                `• Akun: *${pending.displayName}* (@${pending.username})`,
                `• Saldo Akun: *${new Intl.NumberFormat('id-ID').format(pending.balance)} R$*`,
                `• Total Stok Live Website: *${new Intl.NumberFormat('id-ID').format(json.totalStock)} R$*`,
            ].join('\n'), pending.avatarUrl);
        }
        else {
            await sendWithOptionalAvatar(groupJid, `❌ Gagal menyimpan stok: ${json.error || 'Unknown error'}`);
        }
        return true;
    }
    // 2. Menu / Help
    if (lower === 'menu' || lower === 'help' || lower === '!menu') {
        await sendWithOptionalAvatar(groupJid, formatBotMenu());
        return true;
    }
    // 3. Cek harga website
    if (lower === 'harga' || lower === 'cekharga') {
        if (!(await hasPermission(msg, 'price'))) {
            await sendWithOptionalAvatar(groupJid, '⛔ Anda tidak memiliki izin *Kelola Harga*.');
            return true;
        }
        const { ok, json } = await callInternalBotApi('/api/internal/bot', 'GET');
        await sendWithOptionalAvatar(groupJid, ok ? formatPriceList(json) : `❌ Gagal mengambil harga: ${json.error || 'Error'}`);
        return true;
    }
    // 4. Ubah harga: setharga <username|login|5hari> ...
    const setHargaMatch = rawText.match(/^setharga\s+(username|login|5hari)\s+(.+)$/i);
    if (setHargaMatch) {
        if (!(await hasPermission(msg, 'price'))) {
            await sendWithOptionalAvatar(groupJid, '⛔ Anda tidak memiliki izin *Kelola Harga*.');
            return true;
        }
        const svc = setHargaMatch[1].toLowerCase();
        const args = setHargaMatch[2].trim().split(/\s+/);
        let tier;
        let price = 0;
        if (svc === '5hari') {
            price = Number(args[0]?.replace(/\D/g, ''));
        }
        else {
            tier = Number(args[0]?.replace(/\D/g, ''));
            price = Number(args[1]?.replace(/\D/g, ''));
        }
        if (!price || price < 100) {
            await sendWithOptionalAvatar(groupJid, '⚠️ Format salah. Contoh:\n• `setharga username 100 15500`\n• `setharga login 80 15500`\n• `setharga 5hari 14000`');
            return true;
        }
        const { ok, json } = await callInternalBotApi('/api/internal/bot', 'POST', {
            action: 'set_price',
            service: svc,
            tier,
            price,
        });
        if (ok && json.saved) {
            const infoRes = await callInternalBotApi('/api/internal/bot', 'GET');
            await sendWithOptionalAvatar(groupJid, `✅ *Harga ${svc.toUpperCase()} diperbarui & tersinkron ke website!*\n\n${infoRes.ok ? formatPriceList(infoRes.json) : ''}`);
        }
        else {
            await sendWithOptionalAvatar(groupJid, `❌ Gagal ubah harga: ${json.error || 'Unknown error'}`);
        }
        return true;
    }
    // 5. Cek stok
    if (lower === 'stok' || lower === 'stock' || lower === 'cekstok') {
        if (!(await hasPermission(msg, 'stock'))) {
            await sendWithOptionalAvatar(groupJid, '⛔ Anda tidak memiliki izin *Kelola Stok*.');
            return true;
        }
        const { ok, json } = await callInternalBotApi('/api/internal/bot', 'GET');
        await sendWithOptionalAvatar(groupJid, ok ? formatStockList(json) : `❌ Gagal mengambil stok: ${json.error || 'Error'}`);
        return true;
    }
    // 6. Tambah/update stok: stok <username> <jumlah>
    const stokMatch = rawText.match(/^(?:stok|stock)\s+@?([a-zA-Z0-9_]{3,20})\s+(\d+)$/i);
    if (stokMatch) {
        if (!(await hasPermission(msg, 'stock'))) {
            await sendWithOptionalAvatar(groupJid, '⛔ Anda tidak memiliki izin *Kelola Stok*.');
            return true;
        }
        const username = stokMatch[1];
        const balance = parseInt(stokMatch[2], 10);
        const { ok, json } = await callInternalBotApi('/api/internal/bot', 'POST', {
            action: 'validate_stock',
            username,
            balance,
        });
        if (!ok || !json.profile) {
            await sendWithOptionalAvatar(groupJid, `❌ ${json.error || 'Akun Roblox tidak ditemukan.'}`);
            return true;
        }
        const p = json.profile;
        pendingStockConfirm.set(groupJid, {
            username: p.username,
            displayName: p.displayName || p.username,
            userId: p.userId ?? null,
            avatarUrl: p.avatarUrl ?? null,
            balance,
            expiresAt: Date.now() + 3 * 60 * 1000,
        });
        await sendWithOptionalAvatar(groupJid, [
            `🔍 *VALIDASI AKUN ROBLOX*`,
            `━━━━━━━━━━━━━━━━━━━━`,
            `👤 Display Name: *${p.displayName}*`,
            `🆔 Username: *@${p.username}*`,
            `💎 Saldo Baru: *${new Intl.NumberFormat('id-ID').format(balance)} R$*`,
            `━━━━━━━━━━━━━━━━━━━━`,
            `Jika akun sudah benar, ketik *ya* untuk menyimpan ke stok live website.`,
        ].join('\n'), p.avatarUrl);
        return true;
    }
    // 7. Katalog Item Game
    if (lower === 'item' || lower === 'items' || lower === 'cekitem') {
        if (!(await hasPermission(msg, 'items'))) {
            await sendWithOptionalAvatar(groupJid, '⛔ Anda tidak memiliki izin *Kelola Item*.');
            return true;
        }
        const { ok, json } = await callInternalBotApi('/api/internal/bot', 'GET');
        await sendWithOptionalAvatar(groupJid, ok ? formatItemList(json) : `❌ Gagal mengambil item: ${json.error || 'Error'}`);
        return true;
    }
    const setItemMatch = rawText.match(/^setitem\s+(.+)\s+(\d+)$/i);
    if (setItemMatch) {
        if (!(await hasPermission(msg, 'items'))) {
            await sendWithOptionalAvatar(groupJid, '⛔ Anda tidak memiliki izin *Kelola Item*.');
            return true;
        }
        const query = setItemMatch[1].trim();
        const price = parseInt(setItemMatch[2], 10);
        const { ok, json } = await callInternalBotApi('/api/internal/bot', 'POST', {
            action: 'update_item',
            query,
            price,
        });
        if (ok && json.saved) {
            await sendWithOptionalAvatar(groupJid, `✅ Harga *${json.item.name}* diubah menjadi *${new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(json.item.price)}* (tersinkron ke website).`);
        }
        else {
            await sendWithOptionalAvatar(groupJid, `❌ ${json.error || 'Gagal ubah harga item.'}`);
        }
        return true;
    }
    const stokItemMatch = rawText.match(/^stokitem\s+(.+)\s+(ada|habis)$/i);
    if (stokItemMatch) {
        if (!(await hasPermission(msg, 'items'))) {
            await sendWithOptionalAvatar(groupJid, '⛔ Anda tidak memiliki izin *Kelola Item*.');
            return true;
        }
        const query = stokItemMatch[1].trim();
        const inStock = stokItemMatch[2].toLowerCase() === 'ada';
        const { ok, json } = await callInternalBotApi('/api/internal/bot', 'POST', {
            action: 'update_item',
            query,
            inStock,
        });
        if (ok && json.saved) {
            await sendWithOptionalAvatar(groupJid, `✅ Status stok *${json.item.name}* diubah menjadi *${inStock ? 'Stok Ada' : 'Habis'}* (tersinkron ke website).`);
        }
        else {
            await sendWithOptionalAvatar(groupJid, `❌ ${json.error || 'Gagal ubah stok item.'}`);
        }
        return true;
    }
    // 8. Kelola Kode Promo
    if (lower === 'promo' || lower === 'cekpromo' || lower === 'promos') {
        if (!(await hasPermission(msg, 'price'))) {
            await sendWithOptionalAvatar(groupJid, '⛔ Anda tidak memiliki izin *Kelola Harga/Promo*.');
            return true;
        }
        const { ok, json } = await callInternalBotApi('/api/internal/bot', 'GET');
        await sendWithOptionalAvatar(groupJid, ok ? formatPromoList(json) : `❌ Gagal mengambil promo: ${json.error || 'Error'}`);
        return true;
    }
    const addPromoMatch = rawText.match(/^addpromo\s+([a-zA-Z0-9_-]{3,24})\s+(persen|percent|nominal|fixed)\s+(\d+)(?:\s+(\d+))?(?:\s+(\d+))?(?:\s+(\d+))?$/i);
    if (addPromoMatch) {
        if (!(await hasPermission(msg, 'price'))) {
            await sendWithOptionalAvatar(groupJid, '⛔ Anda tidak memiliki izin *Kelola Harga/Promo*.');
            return true;
        }
        const code = addPromoMatch[1].toUpperCase();
        const rawType = addPromoMatch[2].toLowerCase();
        const discountType = rawType === 'persen' || rawType === 'percent' ? 'percent' : 'fixed';
        const discountValue = parseInt(addPromoMatch[3], 10);
        const minOrderAmount = addPromoMatch[4] ? parseInt(addPromoMatch[4], 10) : 0;
        const maxUsage = addPromoMatch[5] ? parseInt(addPromoMatch[5], 10) : 0;
        const validDays = addPromoMatch[6] ? parseInt(addPromoMatch[6], 10) : 0;
        const { ok, json } = await callInternalBotApi('/api/internal/bot', 'POST', {
            action: 'add_promo',
            code,
            discountType,
            discountValue,
            minOrderAmount,
            maxUsage: maxUsage > 0 ? maxUsage : null,
            validDays: validDays > 0 ? validDays : null,
        });
        if (ok && json.saved) {
            const discText = discountType === 'percent'
                ? `${discountValue}%`
                : new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(discountValue);
            await sendWithOptionalAvatar(groupJid, [
                `🎟️ *Kode Promo ${json.updatedExisting ? 'Diperbarui' : 'Dibuat'}!*`,
                `━━━━━━━━━━━━━━━━━━━━`,
                `🏷️ Kode: *${code}*`,
                `💸 Diskon: *${discText}*`,
                `🛒 Min. Belanja: *${minOrderAmount > 0 ? new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(minOrderAmount) : 'Tanpa Min.'}*`,
                `👥 Kuota: *${maxUsage > 0 ? `${maxUsage}x` : 'Unlimited'}*`,
                `⏳ Masa Berlaku: *${validDays > 0 ? `${validDays} hari` : 'Selamanya'}*`,
                `━━━━━━━━━━━━━━━━━━━━`,
                `_Sudah aktif & bisa langsung dipakai buyer di halaman Checkout._`,
            ].join('\n'));
        }
        else {
            await sendWithOptionalAvatar(groupJid, `❌ Gagal buat promo: ${json.error || 'Unknown error'}`);
        }
        return true;
    }
    const togglePromoMatch = rawText.match(/^promo\s+(on|off)\s+([a-zA-Z0-9_-]{3,24})$/i);
    if (togglePromoMatch) {
        if (!(await hasPermission(msg, 'price'))) {
            await sendWithOptionalAvatar(groupJid, '⛔ Anda tidak memiliki izin *Kelola Harga/Promo*.');
            return true;
        }
        const active = togglePromoMatch[1].toLowerCase() === 'on';
        const code = togglePromoMatch[2].toUpperCase();
        const { ok, json } = await callInternalBotApi('/api/internal/bot', 'POST', {
            action: 'toggle_promo',
            code,
            active,
        });
        if (ok && json.saved) {
            await sendWithOptionalAvatar(groupJid, `✅ Kode promo *${code}* berhasil *${active ? 'DIAKTIFKAN' : 'DINONAKTIFKAN'}*.`);
        }
        else {
            await sendWithOptionalAvatar(groupJid, `❌ ${json.error || 'Gagal ubah status promo.'}`);
        }
        return true;
    }
    const delPromoMatch = rawText.match(/^delpromo\s+([a-zA-Z0-9_-]{3,24})$/i);
    if (delPromoMatch) {
        if (!(await hasPermission(msg, 'price'))) {
            await sendWithOptionalAvatar(groupJid, '⛔ Anda tidak memiliki izin *Kelola Harga/Promo*.');
            return true;
        }
        const code = delPromoMatch[1].toUpperCase();
        const { ok, json } = await callInternalBotApi('/api/internal/bot', 'POST', {
            action: 'delete_promo',
            code,
        });
        if (ok && json.saved) {
            await sendWithOptionalAvatar(groupJid, `🗑️ Kode promo *${code}* berhasil dihapus permanen.`);
        }
        else {
            await sendWithOptionalAvatar(groupJid, `❌ ${json.error || 'Gagal menghapus promo.'}`);
        }
        return true;
    }
    return false;
}
async function closeAndDissolveTicketGroup(groupJid, invoiceCode) {
    if (!sock)
        return;
    try {
        await sock.sendMessage(groupJid, {
            text: `✅ *Transaksi ${invoiceCode} Selesai!*\nTerima kasih sudah berbelanja di *BloxFi.id* 🎮\nGrup transaksi ini akan otomatis ditutup & dibubarkan dalam 4 detik...`,
        });
    }
    catch { }
    setTimeout(async () => {
        try {
            if (!sock)
                return;
            const meta = await sock.groupMetadata(groupJid).catch(() => null);
            const botBase = (sock.user?.id || '').split(':')[0].split('@')[0];
            const toKick = (meta?.participants || [])
                .map((p) => p.id)
                .filter((id) => id && !id.startsWith(botBase));
            if (toKick.length > 0) {
                await sock.groupParticipantsUpdate(groupJid, toKick, 'remove').catch(() => null);
            }
            await sock.groupLeave(groupJid).catch(() => null);
            await closeTicketGroup(groupJid).catch(() => null);
            console.log(`[Bot] Grup tiket ${groupJid} (${invoiceCode}) berhasil dikick & dibubarkan.`);
        }
        catch (e) {
            console.error('[Bot] Gagal bubarkan grup tiket:', e);
        }
    }, 4000);
}
async function handleDone(msg, groupJid, ticketInvoiceCode) {
    const rawText = (msg.message?.conversation ||
        msg.message?.extendedTextMessage?.text ||
        '').trim();
    const lower = rawText.toLowerCase();
    const doneDirect = lower.match(/^done\s+(bf\d{6}-[a-z0-9]+)$/i);
    const procDirect = lower.match(/^(?:diproses|di\s+proses|proses)\s+(bf\d{6}-[a-z0-9]+)$/i);
    const isDone = lower === 'done' || Boolean(doneDirect);
    const isProcessing = lower === 'diproses' || lower === 'di proses' || lower === 'proses' || Boolean(procDirect);
    if (!isDone && !isProcessing)
        return;
    if (!(await hasPermission(msg, 'orders'))) {
        await sendWithOptionalAvatar(groupJid, '⛔ Anda tidak memiliki izin *Proses Order*.');
        return;
    }
    const invoiceCode = doneDirect
        ? doneDirect[1].toUpperCase()
        : procDirect
            ? procDirect[1].toUpperCase()
            : ticketInvoiceCode || (await extractInvoiceFromQuoted(msg));
    if (!invoiceCode) {
        console.warn(`[Bot] Reply "${lower}" terdeteksi tapi invoice code tidak ditemukan`);
        return;
    }
    console.log(`[Bot] Admin reply "${lower}" → invoice ${invoiceCode}`);
    const appUrl = process.env.APP_URL || 'https://bloxfi.id';
    const secret = process.env.INTERNAL_BOT_SECRET || 'bloxfi-bot-internal';
    const payload = isDone
        ? { action: 'mark_sent', note: 'Ditandai selesai via WhatsApp Bot' }
        : { action: 'update_status', status: 'processing', note: 'Sedang diproses admin via WhatsApp Bot' };
    try {
        const r = await fetch(`${appUrl}/api/admin/orders/${encodeURIComponent(invoiceCode)}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', 'X-Internal-Secret': secret },
            body: JSON.stringify(payload),
        });
        const json = await r.json();
        if (r.ok && (json.marked || json.updated)) {
            if (isDone && ticketInvoiceCode) {
                await closeAndDissolveTicketGroup(groupJid, invoiceCode);
            }
            else if (sock) {
                const sent = await sock.sendMessage(groupJid, {
                    text: isDone
                        ? `✅ *Done!* Invoice *${invoiceCode}* berhasil ditandai selesai & notifikasi telah dikirim ke buyer.`
                        : `🔄 *Diproses!* Invoice *${invoiceCode}* ditandai sedang diproses & notifikasi telah dikirim ke buyer.`,
                });
                rememberSentMessage(sent);
            }
        }
        else {
            console.warn('[Bot] Gagal update order:', json.error);
            if (sock) {
                const sent = await sock.sendMessage(groupJid, {
                    text: `⚠️ Gagal memperbarui *${invoiceCode}*: ${json.error || 'Unknown error'}`,
                });
                rememberSentMessage(sent);
            }
        }
    }
    catch (e) {
        console.error('[Bot] handleDone error:', e);
    }
}
// ─── Connect ──────────────────────────────────────────────────────────────────
export async function connect(opts) {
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
    let version = [2, 3000, 1060042243];
    try {
        const latest = await fetchLatestBaileysVersion();
        version = latest.version;
    }
    catch (e) {
        console.warn('[Bot] fetchLatestBaileysVersion fallback:', e?.message);
    }
    if (gen !== connectGen)
        return;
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
        cachedGroupMetadata: async (jid) => {
            const cached = groupMetaCache.get(jid);
            if (cached && Date.now() < cached.exp)
                return cached.meta;
            try {
                const meta = await newSock.groupMetadata(jid);
                groupMetaCache.set(jid, { meta, exp: Date.now() + 5 * 60 * 1000 });
                return meta;
            }
            catch {
                return undefined;
            }
        },
        getMessage: async (key) => {
            if (!key?.id)
                return undefined;
            const inMem = sentMessages.get(key.id);
            if (inMem)
                return inMem;
            return getSentMessage(key.id).catch(() => undefined);
        },
    });
    sock = newSock;
    let pairingAsked = false;
    newSock.ev.on('connection.update', async (update) => {
        if (gen !== connectGen)
            return;
        const { connection, lastDisconnect, qr } = update;
        if (qr && !state.creds.registered && !pairingAsked) {
            pairingAsked = true;
            if (opts?.usePairingCode && opts.phone) {
                const phone = normalizePhone(opts.phone);
                console.log(`[Bot] QR event diterima, request pairing code untuk ${phone}...`);
                try {
                    const code = await newSock.requestPairingCode(phone);
                    if (gen !== connectGen)
                        return;
                    currentPairingCode = code;
                    status = 'pairing_code';
                    lastError = null;
                    console.log(`[Bot] Pairing code: ${code}`);
                }
                catch (e) {
                    console.error('[Bot] Gagal request pairing code:', e?.message);
                    lastError = e?.message || 'Gagal meminta pairing code';
                    status = 'disconnected';
                }
            }
            else {
                currentQr = qr;
                status = 'pairing_qr';
                lastError = null;
                console.log('[Bot] QR tersedia');
            }
        }
        else if (qr && !opts?.usePairingCode) {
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
            const boomErr = lastDisconnect?.error;
            const code = boomErr?.output?.statusCode;
            const reasonMsg = boomErr?.message || lastDisconnect?.error?.message || '';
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
            const isRegistered = Boolean(state.creds.registered);
            // Stream restart (515) setelah scan QR / pairing code → wajib reconnect agar handshake selesai
            if (code === DisconnectReason.restartRequired || isRegistered) {
                status = 'connecting';
                console.log(`[Bot] Disconnect (${code}) — reconnect 3s...`);
                reconnectTimer = setTimeout(() => {
                    if (gen === connectGen)
                        void connect();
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
    newSock.ev.on('messages.upsert', async ({ messages, type }) => {
        if (gen !== connectGen || type !== 'notify')
            return;
        const cfg = await getConfig();
        for (const msg of messages) {
            if (!msg.message)
                continue;
            const msgId = msg.key?.id;
            if (msgId) {
                if (processedInboundMsgIds.has(msgId))
                    continue;
                processedInboundMsgIds.add(msgId);
                if (processedInboundMsgIds.size > 500) {
                    const oldest = processedInboundMsgIds.values().next().value;
                    if (oldest)
                        processedInboundMsgIds.delete(oldest);
                }
            }
            if (msg.key.fromMe && sentMessages.has(msg.key.id))
                continue;
            const remoteJid = msg.key.remoteJid;
            if (!remoteJid)
                continue;
            if (cfg.group_jid && remoteJid === cfg.group_jid) {
                const handled = await handleGroupCommands(msg, cfg.group_jid);
                if (!handled) {
                    await handleDone(msg, cfg.group_jid);
                }
            }
            else if (remoteJid.endsWith('@g.us')) {
                const ticket = await getTicketGroupByJid(remoteJid);
                if (ticket) {
                    await handleDone(msg, remoteJid, ticket.invoice_code);
                }
            }
        }
    });
}
// ─── Disconnect (manual oleh admin — hapus seluruh session) ───────────────────
export async function disconnect() {
    connectGen++;
    if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
    }
    if (sock) {
        try {
            await sock.logout();
        }
        catch { }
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
export function shutdown() {
    connectGen++;
    closeSocketOnly();
    console.log('[Bot] Graceful shutdown (session dipertahankan)');
}
// ─── Send notifications ───────────────────────────────────────────────────────
async function sendWithOptionalAvatar(jid, text, avatarUrl) {
    if (!sock)
        return null;
    if (avatarUrl && /^https?:\/\//i.test(avatarUrl)) {
        try {
            const sent = await sock.sendMessage(jid, {
                image: { url: avatarUrl },
                caption: text,
            });
            rememberSentMessage(sent);
            return sent;
        }
        catch (e) {
            console.warn('[Bot] Gagal kirim dengan gambar avatar, fallback ke teks:', e?.message || e);
        }
    }
    const sent = await sock.sendMessage(jid, { text });
    rememberSentMessage(sent);
    return sent;
}
async function sendShowcaseLog(order, stage) {
    if (status !== 'connected' || !sock)
        return;
    try {
        const cfg = await getConfig();
        if (!cfg.log_group_jid || cfg.notify_log === false)
            return;
        // Cegah double-post jika Grup Log Showcase diset sama dengan Grup Order utama
        if (cfg.log_group_jid === cfg.group_jid)
            return;
        const allowed = await claimNotificationSlot(order.invoiceCode, `log_${stage}`);
        if (!allowed)
            return;
        await sock.groupMetadata(cfg.log_group_jid).catch(() => null);
        await sendWithOptionalAvatar(cfg.log_group_jid, formatShowcaseLog(order, stage), order.robloxAvatarUrl);
        console.log(`[Bot] Showcase log (${stage}) ${order.invoiceCode} → ${cfg.log_group_jid}`);
    }
    catch (e) {
        console.error('[Bot] Gagal kirim showcase log:', e);
    }
}
export async function sendNewOrder(order) {
    if (status !== 'connected' || !sock)
        return;
    const claimed = await claimNotificationSlot(order.invoiceCode, 'new_order');
    if (!claimed) {
        console.log(`[Bot] Skip duplikat notif new_order untuk ${order.invoiceCode}`);
        return;
    }
    const cfg = await getConfig();
    void sendShowcaseLog(order, 'paid');
    if (!cfg.notify_new_order || !cfg.group_jid)
        return;
    // Alur khusus Item Dalam Game: Buat grup tiket otomatis + kirim invite ke buyer & admin
    if (order.serviceType === 'item_game') {
        try {
            const admins = await listWaAdmins();
            const firstAdminPhone = admins.find((a) => a.role === 'super_admin')?.phone || admins[0]?.phone;
            const initialParticipants = firstAdminPhone ? [`${firstAdminPhone}@s.whatsapp.net`] : [];
            const subject = `BloxFi #${order.invoiceCode}`.slice(0, 60);
            const created = await sock.groupCreate(subject, initialParticipants);
            if (created?.id) {
                const inviteCode = await sock.groupInviteCode(created.id);
                const inviteUrl = `https://chat.whatsapp.com/${inviteCode}`;
                await saveTicketGroup(created.id, order.invoiceCode, String(order.customerWhatsapp || ''));
                await sendWithOptionalAvatar(created.id, formatTicketGroupWelcome(order), order.robloxAvatarUrl);
                if (order.customerWhatsapp) {
                    const { jid: buyerJid } = await resolveBuyerJid(String(order.customerWhatsapp));
                    if (buyerJid) {
                        await sendWithOptionalAvatar(buyerJid, formatBuyerTicketInvite(order, inviteUrl), order.robloxAvatarUrl);
                    }
                }
                await sock.groupMetadata(cfg.group_jid).catch(() => null);
                const sentAdmin = await sendWithOptionalAvatar(cfg.group_jid, formatAdminTicketOrder(order, inviteUrl), order.robloxAvatarUrl);
                if (sentAdmin?.key?.id) {
                    msgToInvoice.set(sentAdmin.key.id, order.invoiceCode);
                    await saveOrderMessage(sentAdmin.key.id, order.invoiceCode).catch(() => null);
                }
                console.log(`[Bot] Grup tiket ${created.id} dibuat untuk ${order.invoiceCode}`);
                return;
            }
        }
        catch (e) {
            console.error('[Bot] Gagal buat grup tiket item_game, fallback ke notif grup standar:', e);
        }
    }
    try {
        await sock.groupMetadata(cfg.group_jid).catch(() => null);
        const sent = await sendWithOptionalAvatar(cfg.group_jid, formatNewOrder(order), order.robloxAvatarUrl);
        if (sent?.key?.id) {
            msgToInvoice.set(sent.key.id, order.invoiceCode);
            await saveOrderMessage(sent.key.id, order.invoiceCode).catch(() => null);
        }
        console.log(`[Bot] Notif order baru ${order.invoiceCode} → grup`);
    }
    catch (e) {
        console.error('[Bot] Gagal kirim notif:', e);
    }
}
export async function sendOrderProcessing(order) {
    if (status !== 'connected' || !sock || !order.customerWhatsapp)
        return;
    const claimed = await claimNotificationSlot(order.invoiceCode, 'processing');
    if (!claimed)
        return;
    try {
        const { jid } = await resolveBuyerJid(String(order.customerWhatsapp));
        if (!jid)
            return;
        await sendWithOptionalAvatar(jid, formatOrderProcessing(order), order.robloxAvatarUrl);
        console.log(`[Bot] Notif diproses → ${jid}`);
    }
    catch (e) {
        console.error('[Bot] Gagal kirim notif diproses:', e);
    }
}
export async function sendOrderExpired(order) {
    if (status !== 'connected' || !sock)
        return;
    const claimed = await claimNotificationSlot(order.invoiceCode, 'expired');
    if (!claimed)
        return;
    const cfg = await getConfig();
    const targetGroup = cfg.expired_group_jid || cfg.group_jid;
    if (!cfg.notify_expired || !targetGroup)
        return;
    try {
        await sock.groupMetadata(targetGroup).catch(() => null);
        await sendWithOptionalAvatar(targetGroup, formatOrderExpired(order), order.robloxAvatarUrl);
        console.log(`[Bot] Notif kadaluarsa ${order.invoiceCode} → grup ${targetGroup}`);
    }
    catch (e) {
        console.error('[Bot] Gagal kirim notif kadaluarsa:', e);
    }
}
export async function sendOrderComplete(order) {
    if (status !== 'connected' || !sock)
        return;
    const claimed = await claimNotificationSlot(order.invoiceCode, 'complete');
    if (!claimed) {
        console.log(`[Bot] Skip duplikat notif complete untuk ${order.invoiceCode}`);
        return;
    }
    void sendShowcaseLog(order, 'completed');
    if (!order.customerWhatsapp)
        return;
    const cfg = await getConfig();
    if (!cfg.notify_complete)
        return;
    try {
        const { jid } = await resolveBuyerJid(String(order.customerWhatsapp));
        if (!jid) {
            console.warn(`[Bot] Nomor WA buyer tidak terdaftar: ${order.customerWhatsapp}`);
            return;
        }
        await sendWithOptionalAvatar(jid, formatOrderComplete(order), order.robloxAvatarUrl);
        console.log(`[Bot] Notif selesai → ${jid}`);
    }
    catch (e) {
        console.error('[Bot] Gagal kirim notif selesai:', e);
    }
}
export async function sendWelcome(groupJid, groupName) {
    if (status !== 'connected' || !sock)
        return;
    await sock.groupMetadata(groupJid).catch(() => null);
    const sent = await sock.sendMessage(groupJid, { text: formatWelcome(groupName) });
    rememberSentMessage(sent);
}
export async function sendPendingReminders() {
    if (status !== 'connected' || !sock || isRunningReminders)
        return;
    isRunningReminders = true;
    try {
        const cfg = await getConfig();
        // 1. Order belum dibayar >= 10 menit → pengingat pembayaran ke WA buyer
        const unpaidOrders = await getPendingReminderOrders();
        for (const order of unpaidOrders) {
            if (!order?.customerWhatsapp || !order?.invoiceCode)
                continue;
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
            }
            catch (e) {
                console.error(`[Bot] Gagal kirim reminder unpaid ${order.invoiceCode}:`, e?.message || e);
                if (e?.data === 400) {
                    await markOrderReminderSent(order.invoiceCode, 'unpaid_10m').catch(() => null);
                }
            }
        }
        // 2. Order sudah dibayar (paid/processing) >= 10 menit tapi belum completed → notif ke buyer + grup admin
        const processingOrders = await getPaidUnfinishedReminderOrders();
        for (const order of processingOrders) {
            if (!order?.invoiceCode)
                continue;
            try {
                if (order.customerWhatsapp) {
                    const { jid } = await resolveBuyerJid(String(order.customerWhatsapp));
                    if (jid) {
                        const sentBuyer = await sock.sendMessage(jid, { text: formatOrderProcessingDelay(order) });
                        rememberSentMessage(sentBuyer);
                    }
                    else {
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
            }
            catch (e) {
                console.error(`[Bot] Gagal kirim reminder proses ${order.invoiceCode}:`, e?.message || e);
                if (e?.data === 400) {
                    await markOrderReminderSent(order.invoiceCode, 'processing_10m').catch(() => null);
                }
            }
        }
    }
    finally {
        isRunningReminders = false;
    }
}
export async function getGroups() {
    if (status !== 'connected' || !sock)
        return [];
    try {
        const all = await sock.groupFetchAllParticipating();
        return Object.entries(all).map(([jid, meta]) => ({ jid, name: meta.subject }));
    }
    catch {
        return [];
    }
}
export async function getGroupMembers() {
    if (status !== 'connected' || !sock)
        return [];
    const cfg = await getConfig();
    if (!cfg.group_jid)
        return [];
    try {
        const meta = await sock.groupMetadata(cfg.group_jid);
        const participants = Array.isArray(meta?.participants) ? meta.participants : [];
        const results = [];
        const seen = new Set();
        for (const p of participants) {
            const rawId = String(p.phoneNumber || p.id || '');
            let phone = '';
            if (rawId.endsWith('@lid')) {
                try {
                    const lidUser = rawId.split('@')[0].split(':')[0];
                    const mapped = (await sock.signalRepository?.lidMapping?.getPNForLID?.(rawId)) ||
                        (await getSessionKey(`key:lid-mapping:${lidUser}_reverse`));
                    if (mapped)
                        phone = normalizePhone(String(mapped).split('@')[0].split(':')[0]);
                }
                catch { }
            }
            else {
                phone = normalizePhone(rawId.split('@')[0].split(':')[0]);
            }
            if (!phone || seen.has(phone))
                continue;
            seen.add(phone);
            results.push({
                phone,
                name: String(p.notify || p.name || `+${phone}`),
                isGroupAdmin: p.admin === 'admin' || p.admin === 'superadmin',
            });
        }
        return results;
    }
    catch {
        return [];
    }
}
export function getStatus() {
    return { status, qrCode: currentQr, pairingCode: currentPairingCode, error: lastError };
}
