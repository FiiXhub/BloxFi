import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import { initTables, getConfig, updateConfig, listWaAdmins, upsertWaAdmin, deleteWaAdmin } from './db.js';
import { connect, disconnect, shutdown, sendNewOrder, sendOrderProcessing, sendOrderExpired, sendOrderComplete, sendPendingReminders, sendWelcome, getGroups, getGroupMembers, getStatus } from './bot.js';
process.on('uncaughtException', (err) => {
    console.error('[Bot] uncaughtException:', err?.message || err);
});
process.on('unhandledRejection', (err) => {
    console.error('[Bot] unhandledRejection:', err?.message || err);
});
const app = express();
app.use(express.json());
const PORT = parseInt(process.env.BOT_PORT || '3001', 10);
const INTERNAL_SECRET = process.env.INTERNAL_BOT_SECRET || 'bloxfi-bot-internal';
// Auth middleware (timing-safe comparison — anti timing attack)
function auth(req, res, next) {
    const secret = String(req.headers['x-bot-secret'] ||
        req.headers['authorization']?.replace('Bearer ', '') ||
        '');
    const a = Buffer.from(secret);
    const b = Buffer.from(INTERNAL_SECRET);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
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
        const admins = await listWaAdmins();
        res.json({
            ...runtime,
            botPhone: cfg.bot_phone,
            groupJid: cfg.group_jid,
            expiredGroupJid: cfg.expired_group_jid || null,
            logGroupJid: cfg.log_group_jid || null,
            notifyNewOrder: cfg.notify_new_order,
            notifyComplete: cfg.notify_complete,
            notifyExpired: cfg.notify_expired ?? true,
            notifyLog: cfg.notify_log ?? true,
            isConnected: cfg.is_connected,
            connectedAt: cfg.connected_at,
            admins,
        });
    }
    catch (e) {
        res.status(500).json({ error: e.message });
    }
});
// ─── Connect ──────────────────────────────────────────────────────────────────
app.post('/connect', auth, async (req, res) => {
    const { method, phone } = req.body;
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
    // Return langsung — frontend poll /status setiap 3 detik untuk dapat QR/pairing code
    res.json({ status: 'connecting', message: method === 'pairing' ? 'Menghubungkan, tunggu kode 8 digit...' : 'Menghubungkan, tunggu QR code...' });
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
app.get('/groups/members', auth, async (_req, res) => {
    const members = await getGroupMembers();
    res.json({ members });
});
app.post('/groups/select', auth, async (req, res) => {
    const { groupJid, groupName, groupType, notifyNewOrder, notifyComplete, notifyExpired, notifyLog } = req.body;
    if (!groupJid) {
        res.status(400).json({ error: 'groupJid diperlukan' });
        return;
    }
    if (groupType === 'expired') {
        await updateConfig({
            expired_group_jid: groupJid,
            ...(notifyExpired !== undefined && { notify_expired: notifyExpired }),
        });
    }
    else if (groupType === 'log') {
        await updateConfig({
            log_group_jid: groupJid,
            ...(notifyLog !== undefined && { notify_log: notifyLog }),
        });
    }
    else {
        await updateConfig({
            group_jid: groupJid,
            ...(notifyNewOrder !== undefined && { notify_new_order: notifyNewOrder }),
            ...(notifyComplete !== undefined && { notify_complete: notifyComplete }),
        });
        if (groupName)
            await sendWelcome(groupJid, groupName);
    }
    res.json({ saved: true });
});
// ─── Multi-Admin RBAC ─────────────────────────────────────────────────────────
app.get('/admins', auth, async (_req, res) => {
    const admins = await listWaAdmins();
    res.json({ admins });
});
app.post('/admins', auth, async (req, res) => {
    const { phone, name, role, permissions } = req.body;
    let digits = (phone || '').replace(/\D/g, '');
    if (digits.startsWith('0'))
        digits = `62${digits.slice(1)}`;
    if (!digits || digits.length < 7) {
        res.status(400).json({ error: 'Nomor WhatsApp tidak valid.' });
        return;
    }
    const cleanRole = role === 'super_admin' ? 'super_admin' : 'order_admin';
    const cleanPerms = cleanRole === 'super_admin'
        ? ['orders', 'stock', 'price', 'items']
        : Array.isArray(permissions) && permissions.length > 0
            ? permissions
            : ['orders'];
    await upsertWaAdmin({
        phone: digits,
        name: (name || 'Admin').trim(),
        role: cleanRole,
        permissions: cleanPerms,
    });
    const admins = await listWaAdmins();
    res.json({ saved: true, admins });
});
app.delete('/admins/:phone', auth, async (req, res) => {
    await deleteWaAdmin(req.params.phone);
    const admins = await listWaAdmins();
    res.json({ deleted: true, admins });
});
// ─── Notify ───────────────────────────────────────────────────────────────────
app.post('/notify/new-order', auth, async (req, res) => {
    await sendNewOrder(req.body);
    res.json({ sent: true });
});
app.post('/notify/order-processing', auth, async (req, res) => {
    await sendOrderProcessing(req.body);
    res.json({ sent: true });
});
app.post('/notify/order-expired', auth, async (req, res) => {
    await sendOrderExpired(req.body);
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
    // Cek order belum dibayar / belum selesai > 10 menit setiap 30 detik
    setTimeout(() => {
        void sendPendingReminders().catch((e) => console.error('[Bot] Reminder init error:', e));
    }, 10_000);
    setInterval(() => {
        void sendPendingReminders().catch((e) => console.error('[Bot] Reminder loop error:', e));
    }, 30_000);
}
main().catch(console.error);
process.on('SIGTERM', () => { shutdown(); process.exit(0); });
process.on('SIGINT', () => { shutdown(); process.exit(0); });
