/**
 * BloxFi — Redis queue helper untuk push order ke worker.
 * Dipakai oleh webhook Midtrans & Tripay setelah pembayaran lunas.
 */
import { Queue } from 'bullmq';

const QUEUE_NAME = 'robux-transfer';

let _queue: Queue | null = null;

function getQueue(): Queue {
  if (_queue) return _queue;

  const redisUrl = process.env.ROBUX_REDIS_URL;
  if (!redisUrl) {
    throw new Error('[BloxFi] ROBUX_REDIS_URL belum diset di environment variables.');
  }

  const url = new URL(redisUrl);
  _queue = new Queue(QUEUE_NAME, {
    connection: {
      host: url.hostname,
      port: parseInt(url.port || '6379'),
    },
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: 'exponential', delay: 15_000 },
      removeOnComplete: 100,
      removeOnFail: 500,
    },
  });

  return _queue;
}

export interface RobuxTransferJobData {
  orderId: number;
  invoiceCode: string;
  targetUserId: number;
  targetUsername: string;
  amountRobux: number;
  accountType: string;
}

/**
 * Push order ke antrean Redis untuk diproses worker.
 */
export async function enqueueRobuxTransfer(data: RobuxTransferJobData): Promise<string> {
  const queue = getQueue();
  const job = await queue.add('transfer', data, {
    jobId: `order-${data.orderId}`,
    // Delay 2 detik untuk pastikan DB sudah ter-commit
    delay: 2_000,
  });
  return job.id ?? `order-${data.orderId}`;
}
