/**
 * BloxFi — Redis queue helper untuk push order ke worker.
 * Dipakai oleh webhook Midtrans & Tripay setelah pembayaran lunas.
 *
 * bullmq di-import secara runtime-only (bukan compile-time) karena
 * merupakan Node.js-only package yang tidak bisa di-bundle webpack Next.js.
 */

const QUEUE_NAME = 'robux-transfer';

// Runtime-only reference — tidak di-resolve TypeScript saat build
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let _queue: any = null;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function getQueue(): Promise<any> {
  if (_queue) return _queue;

  const redisUrl = process.env.ROBUX_REDIS_URL;
  if (!redisUrl) {
    throw new Error('[BloxFi] ROBUX_REDIS_URL belum diset di environment variables.');
  }

  // eslint-disable-next-line @typescript-eslint/no-var-requires, @typescript-eslint/no-require-imports
  const bullmq = require('bullmq') as { Queue: new (...args: unknown[]) => unknown };
  const url = new URL(redisUrl);

  _queue = new bullmq.Queue(QUEUE_NAME, {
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
  const queue = await getQueue();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const job = await (queue as any).add('transfer', data, {
    jobId: `order-${data.orderId}`,
    delay: 2_000,
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (job as any).id ?? `order-${data.orderId}`;
}
