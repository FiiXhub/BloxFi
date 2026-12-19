/**
 * BloxFi — Robux Transfer Worker
 * BullMQ worker yang memproses antrean pengiriman Robux Via Username.
 */
import 'dotenv/config';
import { Worker, Queue, Job } from 'bullmq';
import {
  pickBestAccount,
  markOrderProcessing,
  markOrderCompleted,
  markOrderFailed,
  markOrderPendingReview,
  requeueOrder,
  setAccountCooldown,
  deductAndUpdateLimits,
  setAccountStatus,
  setAccountChallenged,
  checkIdempotency,
} from './db';
import { decryptCookie } from './crypto';
import { fetchCsrfToken, executeRobuxTransfer } from './roblox-client';

// ─── Konfigurasi ──────────────────────────────────────────────────────────────

const REDIS_URL                      = process.env.ROBUX_REDIS_URL || 'redis://bloxfi-redis:6379';
const QUEUE_NAME                     = 'robux-transfer';
const MAX_ATTEMPTS                   = 3;
const COOLDOWN_AFTER_SUCCESS_SECONDS = 30;
const COOLDOWN_AFTER_RATE_LIMIT_SECONDS  = 300;  // 5 menit
const COOLDOWN_AFTER_CHALLENGE_SECONDS   = 600;  // 10 menit
const ALERT_WEBHOOK_URL              = process.env.ALERT_WEBHOOK_URL || '';

// ─── Queue & Connection ───────────────────────────────────────────────────────

const connection = {
  host: new URL(REDIS_URL).hostname,
  port: parseInt(new URL(REDIS_URL).port || '6379'),
};

export const robuxQueue = new Queue(QUEUE_NAME, { connection });

// ─── Alert helper ─────────────────────────────────────────────────────────────

async function sendAlert(message: string): Promise<void> {
  if (!ALERT_WEBHOOK_URL) return;
  try {
    await fetch(ALERT_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: `🚨 BloxFi Worker: ${message}` }),
    });
  } catch { /* alert tidak critical */ }
}

// ─── Job payload type ─────────────────────────────────────────────────────────

export interface RobuxTransferJob {
  orderId: number;
  invoiceCode: string;
  targetUserId: number;
  targetUsername: string;
  amountRobux: number;
  accountType: string;
}

// ─── Worker processor ─────────────────────────────────────────────────────────

async function processRobuxTransfer(job: Job<RobuxTransferJob>): Promise<void> {
  const { orderId, invoiceCode, targetUserId, targetUsername, amountRobux, accountType } = job.data;

  console.log(
    `[Worker] Job #${job.id} — Invoice ${invoiceCode}: ${amountRobux}R$ → @${targetUsername}`
  );

  // ── 1. Idempotency check: cegah double-send ──────────────────────────────
  const alreadyProcessed = await checkIdempotency(invoiceCode);
  if (alreadyProcessed) {
    console.log(`[Worker] Invoice ${invoiceCode} sudah diproses sebelumnya, skip.`);
    return;
  }

  // ── 2. Pilih akun pengirim terbaik (LRU + limit check atomik) ────────────
  const account = await pickBestAccount(amountRobux);

  if (!account) {
    console.warn(`[Worker] Tidak ada akun aktif yang tersedia untuk ${amountRobux}R$.`);
    await requeueOrder(orderId, 'Tidak ada akun pengirim aktif yang tersedia.');
    throw new Error('NO_ACCOUNT_AVAILABLE');
  }

  // ── 3. Tandai order sedang diproses ──────────────────────────────────────
  await markOrderProcessing(orderId, account.id);

  // ── 4. Dekripsi cookie — TIDAK PERNAH di-log ────────────────────────────
  let cookie: string;
  try {
    cookie = decryptCookie(account.encrypted_cookie);
  } catch {
    await setAccountStatus(account.id, 'NEED_RELOGIN', 'Gagal dekripsi cookie');
    await requeueOrder(orderId, 'Gagal dekripsi cookie akun pengirim.');
    throw new Error('DECRYPT_FAILED');
  }

  // ── 5. Ambil X-CSRF-TOKEN ────────────────────────────────────────────────
  let csrfToken: string;
  try {
    csrfToken = await fetchCsrfToken(cookie, account.proxy_url);
  } catch {
    await setAccountStatus(account.id, 'NEED_RELOGIN', 'Gagal ambil CSRF token');
    await sendAlert(`Akun @${account.username} gagal ambil CSRF token — kemungkinan cookie mati.`);
    await requeueOrder(orderId, 'Gagal ambil CSRF token.');
    throw new Error('CSRF_FAILED');
  }

  // ── 6. Eksekusi transfer dengan circuit breaker ──────────────────────────
  try {
    const result = await executeRobuxTransfer(
      {
        id:           account.id,
        cookie,
        proxyUrl:     account.proxy_url,
        userId:       account.user_id,
        username:     account.username,
        dailySent:    account.daily_sent,
        monthlySent:  account.monthly_sent,
      },
      { id: orderId, invoiceCode, targetUserId, targetUsername, amountRobux, accountType },
      csrfToken
    );

    if (!result.success) {
      await markOrderFailed(orderId, result.reason ?? 'Pengiriman gagal.');
      return;
    }

    // ── Sukses: deduct balance + update limit atomik + cooldown ─────────────
    await deductAndUpdateLimits(account.id, amountRobux, orderId);
    await setAccountCooldown(account.id, COOLDOWN_AFTER_SUCCESS_SECONDS);
    await markOrderCompleted(orderId);

    console.log(
      `[Worker] ✅ SUKSES — ${amountRobux}R$ → @${targetUsername} ` +
      `via @${account.username} (invoice: ${invoiceCode})`
    );

  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);

    // ── Circuit breaker ──────────────────────────────────────────────────
    if (msg === 'PENDING_MANUAL_REVIEW') {
      await markOrderPendingReview(orderId,
        'AUTO_SEND_ENABLED=false atau endpoint belum dikonfigurasi. Order menunggu review manual.'
      );
      console.log(`[Worker] 📋 PENDING_MANUAL_REVIEW — Invoice ${invoiceCode}`);
      return; // Tidak throw — tidak dihitung sebagai failed job
    }

    if (msg === 'COOKIE_INVALID') {
      await setAccountStatus(account.id, 'NEED_RELOGIN', 'Cookie tidak valid');
      await sendAlert(`Akun @${account.username} cookie mati — perlu re-login.`);
      await requeueOrder(orderId, `Cookie akun @${account.username} tidak valid.`);
      throw new Error('COOKIE_INVALID');
    }

    if (msg === 'RATE_LIMITED') {
      await setAccountCooldown(account.id, COOLDOWN_AFTER_RATE_LIMIT_SECONDS);
      await sendAlert(`Akun @${account.username} kena rate limit — cooldown 5 menit.`);
      await requeueOrder(orderId, `Rate limit pada akun @${account.username}.`);
      throw new Error('RATE_LIMITED');
    }

    if (msg === 'CHALLENGE') {
      await setAccountChallenged(account.id,
        `Challenge/captcha terdeteksi saat transfer ke @${targetUsername}`
      );
      await setAccountCooldown(account.id, COOLDOWN_AFTER_CHALLENGE_SECONDS);
      await sendAlert(
        `Akun @${account.username} dapat challenge — PAUSED 10 menit. ` +
        `Invoice: ${invoiceCode}`
      );
      await requeueOrder(orderId, `Challenge pada akun @${account.username}.`);
      throw new Error('CHALLENGE');
    }

    if (msg === 'LIMIT_DAILY' || msg === 'LIMIT_MONTHLY') {
      // Skip akun ini, requeue untuk dicoba akun lain
      await requeueOrder(orderId,
        `${msg} tercapai pada akun @${account.username}.`
      );
      throw new Error(msg);
    }

    // Error tidak dikenal
    console.error(`[Worker] Error tidak dikenal pada job #${job.id}:`, msg);
    await markOrderFailed(orderId, msg);
    throw err;
  }
}

// ─── Start worker ─────────────────────────────────────────────────────────────

const worker = new Worker<RobuxTransferJob>(
  QUEUE_NAME,
  processRobuxTransfer,
  {
    connection,
    concurrency: 3,
  }
);

worker.on('completed', (job) => {
  console.log(`[Worker] Job #${job.id} selesai.`);
});

worker.on('failed', (job, err) => {
  // PENDING_MANUAL_REVIEW tidak dianggap gagal
  if (err.message !== 'PENDING_MANUAL_REVIEW') {
    console.error(`[Worker] Job #${job?.id} gagal: ${err.message}`);
  }
});

worker.on('error', (err) => {
  console.error('[Worker] Worker error:', err.message);
});

console.log(`[Worker] 🚀 BloxFi Robux Worker aktif`);
console.log(`[Worker] Queue: ${QUEUE_NAME} | Concurrency: 3`);
console.log(`[Worker] AUTO_SEND_ENABLED: ${process.env.AUTO_SEND_ENABLED ?? 'false'}`);

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('[Worker] SIGTERM — shutdown...');
  await worker.close();
  process.exit(0);
});
process.on('SIGINT', async () => {
  console.log('[Worker] SIGINT — shutdown...');
  await worker.close();
  process.exit(0);
});
