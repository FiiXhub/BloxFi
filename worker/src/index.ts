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
  requeueOrder,
  setAccountCooldown,
  deductBalance,
  setAccountStatus,
} from './db';
import { decryptCookie } from './crypto';
import { fetchCsrfToken, executeRobuxTransfer } from './roblox-client';

// ─── Konfigurasi ──────────────────────────────────────────────────────────────

const REDIS_URL = process.env.ROBUX_REDIS_URL || 'redis://bloxfi-redis:6379';
const QUEUE_NAME = 'robux-transfer';
const MAX_ATTEMPTS = 3;
const COOLDOWN_AFTER_SUCCESS_SECONDS = 30;    // jeda 30 detik antar pengiriman per akun
const COOLDOWN_AFTER_RATE_LIMIT_SECONDS = 300; // jeda 5 menit jika rate limit
const COOLDOWN_AFTER_CHALLENGE_SECONDS = 600;  // jeda 10 menit jika captcha challenge
const ALERT_WEBHOOK_URL = process.env.ALERT_WEBHOOK_URL || '';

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
  } catch {
    // Alert gagal tidak critical
  }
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
  const { orderId, invoiceCode, targetUserId, targetUsername, amountRobux, accountType } =
    job.data;

  console.log(
    `[Worker] Memproses job #${job.id} — ` +
    `Invoice ${invoiceCode}: ${amountRobux}R$ → @${targetUsername}`
  );

  // 1. Pilih akun pengirim terbaik (LRU, balance cukup, tidak cooldown)
  const account = await pickBestAccount(amountRobux);

  if (!account) {
    // Tidak ada akun tersedia saat ini — requeue dan coba lagi nanti
    console.warn(`[Worker] Tidak ada akun aktif untuk ${amountRobux}R$. Requeue...`);
    await requeueOrder(orderId, 'Tidak ada akun pengirim aktif yang tersedia.');
    throw new Error('NO_ACCOUNT_AVAILABLE');
  }

  // 2. Tandai order sedang diproses
  await markOrderProcessing(orderId, account.id);

  // 3. Dekripsi cookie akun pengirim
  let cookie: string;
  try {
    cookie = decryptCookie(account.encrypted_cookie);
  } catch {
    await setAccountStatus(account.id, 'NEED_RELOGIN');
    await requeueOrder(orderId, 'Gagal dekripsi cookie akun pengirim.');
    throw new Error('DECRYPT_FAILED');
  }

  // 4. Ambil X-CSRF-TOKEN
  let csrfToken: string;
  try {
    csrfToken = await fetchCsrfToken(cookie, account.proxy_url);
  } catch {
    await setAccountStatus(account.id, 'NEED_RELOGIN');
    await sendAlert(`Akun @${account.username} gagal ambil CSRF token — kemungkinan cookie mati.`);
    await requeueOrder(orderId, 'Gagal ambil CSRF token dari Roblox.');
    throw new Error('CSRF_FAILED');
  }

  // 5. Eksekusi pengiriman dengan circuit breaker
  try {
    const result = await executeRobuxTransfer(
      {
        id: account.id,
        cookie,
        proxyUrl: account.proxy_url,
        userId: account.user_id,
        username: account.username,
      },
      {
        id: orderId,
        invoiceCode,
        targetUserId,
        targetUsername,
        amountRobux,
        accountType,
      },
      csrfToken
    );

    if (!result.success) {
      // Gagal non-fatal — tandai failed
      await markOrderFailed(orderId, result.reason ?? 'Pengiriman gagal.');
      return;
    }

    // 6. Sukses — update balance, cooldown, dan status order
    await deductBalance(account.id, amountRobux);
    await setAccountCooldown(account.id, COOLDOWN_AFTER_SUCCESS_SECONDS);
    await markOrderCompleted(orderId);

    console.log(
      `[Worker] ✅ Sukses: ${amountRobux}R$ → @${targetUsername} ` +
      `(via @${account.username}, invoice: ${invoiceCode})`
    );

  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);

    // ── Circuit breaker ──────────────────────────────────────────────────
    if (msg === 'COOKIE_INVALID') {
      await setAccountStatus(account.id, 'NEED_RELOGIN');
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
      await setAccountStatus(account.id, 'PAUSED');
      await setAccountCooldown(account.id, COOLDOWN_AFTER_CHALLENGE_SECONDS);
      await sendAlert(`Akun @${account.username} dapat captcha challenge — PAUSED 10 menit.`);
      await requeueOrder(orderId, `Challenge/captcha pada akun @${account.username}.`);
      throw new Error('CHALLENGE');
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
    concurrency: 3,          // proses max 3 order bersamaan
    attempts: MAX_ATTEMPTS,
    backoff: {
      type: 'exponential',
      delay: 15_000,         // retry pertama 15 detik, berikutnya 30, 60...
    },
  }
);

worker.on('completed', (job) => {
  console.log(`[Worker] Job #${job.id} selesai.`);
});

worker.on('failed', (job, err) => {
  console.error(`[Worker] Job #${job?.id} gagal: ${err.message}`);
});

worker.on('error', (err) => {
  console.error('[Worker] Worker error:', err.message);
});

console.log(`[Worker] 🚀 BloxFi Robux Worker aktif — Redis: ${REDIS_URL}`);
console.log(`[Worker] Queue: ${QUEUE_NAME} | Concurrency: 3`);

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('[Worker] Menerima SIGTERM, shutdown...');
  await worker.close();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('[Worker] Menerima SIGINT, shutdown...');
  await worker.close();
  process.exit(0);
});
