import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  decryptSecret,
  extractBearerToken,
  verifyAdminToken,
} from '@/lib/crypto';
import { executeAutoRobuxDispatch } from '@/lib/roblox-fulfillment';
import { sanitizePlainText } from '@/lib/security';
import { readDatabase, writeDatabase } from '@/lib/store';
import type { PersistedDatabase } from '@/lib/store';
import type { OrderStatus } from '@/lib/types';

export const dynamic = 'force-dynamic';

/** Kurangi saldo stok Robux akun aktif, dari yang pertama dulu. */
function deductRobuxStock(db: PersistedDatabase, robuxAmount: number): void {
  if (!robuxAmount || robuxAmount <= 0) return;
  const accounts = db.settings.robuxStockAccounts ?? [];
  let remaining = robuxAmount;
  for (const acc of accounts) {
    if (!acc.enabled || remaining <= 0) continue;
    const deduct = Math.min(acc.balance, remaining);
    acc.balance = Math.max(0, acc.balance - deduct);
    acc.lastUpdatedAt = new Date().toISOString();
    remaining -= deduct;
    if (remaining <= 0) break;
  }
}

const VALID_STATUSES: OrderStatus[] = [
  'pending_payment',
  'paid',
  'processing',
  'completed',
  'failed',
  'cancelled',
];

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const token = extractBearerToken(req);
  // Izinkan akses via internal bot secret (untuk WhatsApp bot reply "done")
  const internalSecret = req.headers.get('x-internal-secret');
  const validInternal = internalSecret &&
    internalSecret === (process.env.INTERNAL_BOT_SECRET || 'bloxfi-bot-internal');

  if (!verifyAdminToken(token) && !validInternal) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  }

  const { code } = await context.params;
  let decodedCode = code;
  try {
    decodedCode = decodeURIComponent(code);
  } catch {
    return NextResponse.json(
      { error: 'Format kode invoice tidak valid.' },
      { status: 400 }
    );
  }
  const normalized = decodedCode.trim().toUpperCase();
  const db = await readDatabase();
  const order = db.orders.find(
    (o) => o.invoiceCode.toUpperCase() === normalized
  );

  if (!order) {
    return NextResponse.json(
      { error: 'Pesanan tidak ditemukan.' },
      { status: 404 }
    );
  }

  try {
    const body = (await req.json()) as {
      action?: 'update_status' | 'mark_sent' | 'dispatch_5hari' | 'reveal_login_password';
      status?: OrderStatus;
      note?: string;
    };

    // ── Lihat password akun buyer (robux_instan) ──────────────────────────────
    if (body.action === 'reveal_login_password') {
      const decrypted = decryptSecret(order.encryptedLoginPassword);
      return NextResponse.json({ loginPassword: decrypted || null });
    }

    // ── Tandai Selesai (Via Username & Via Login) ─────────────────────────────
    if (body.action === 'mark_sent') {
      if (order.status === 'completed') {
        return NextResponse.json({
          marked: true,
          alreadyCompleted: true,
          status: order.status,
          log: order.dispatchLogs[order.dispatchLogs.length - 1],
        });
      }
      const now = new Date().toISOString();
      order.status = 'completed';
      order.completedAt = now;
      order.updatedAt = now;
      order.dispatchLogs.push({
        id: crypto.randomUUID(),
        timestamp: now,
        status: 'success',
        message:
          sanitizePlainText(body.note, 200) ||
          'Admin BloxFi telah mengirim pesanan kamu. Terima kasih telah berbelanja di BloxFi!',
      });

      // Kurangi stok Robux dari akun aktif
      deductRobuxStock(db, order.robuxAmount);

      await writeDatabase(db);

      // Kirim notifikasi WhatsApp ke buyer (non-blocking)
      void import('@/lib/whatsapp/proxy').then(({ notifyOrderComplete }) =>
        notifyOrderComplete(order).catch(() => null)
      );

      return NextResponse.json({
        marked: true,
        status: order.status,
        log: order.dispatchLogs[order.dispatchLogs.length - 1],
      });
    }

    // ── Kirim Otomatis Gamepass 5 Hari via cookie .ROBLOSECURITY ─────────────
    if (body.action === 'dispatch_5hari') {
      if (order.serviceType !== 'robux_5hari') {
        return NextResponse.json(
          { error: 'Aksi dispatch otomatis hanya untuk layanan Robux 5 Hari.' },
          { status: 400 }
        );
      }
      const result = await executeAutoRobuxDispatch(order, db.settings);
      order.status = result.nextStatus;
      order.dispatchLogs.push(result.log);
      if (result.delivered) {
        order.completedAt = new Date().toISOString();
      }
      order.updatedAt = new Date().toISOString();
      await writeDatabase(db);
      return NextResponse.json({
        dispatched: result.delivered,
        log: result.log,
        status: order.status,
      });
    }

    // ── Update status manual (dropdown) ──────────────────────────────────────
    if (body.status && VALID_STATUSES.includes(body.status)) {
      const now = new Date().toISOString();
      const wasPaid = order.status === 'paid';
      const wasProcessing = order.status === 'processing';
      const wasCompleted = order.status === 'completed';
      order.status = body.status;
      if (body.status === 'paid' && !order.paidAt) {
        order.paidAt = now;
      }
      if (body.status === 'completed') {
        order.completedAt = now;
        // Kurangi stok hanya jika sebelumnya belum completed
        if (!wasCompleted) deductRobuxStock(db, order.robuxAmount);
      }
      order.updatedAt = now;
      order.dispatchLogs.push({
        id: crypto.randomUUID(),
        timestamp: now,
        status:
          body.status === 'completed'
            ? 'success'
            : body.status === 'failed'
              ? 'failed'
              : 'queued',
        message:
          sanitizePlainText(body.note, 200) ||
          `Admin memperbarui status pesanan menjadi ${body.status}.`,
      });
      await writeDatabase(db);

      if (body.status === 'paid' && !wasPaid) {
        void import('@/lib/whatsapp/proxy').then(({ notifyNewOrder }) =>
          notifyNewOrder(order).catch(() => null)
        );
      } else if (body.status === 'processing' && !wasProcessing) {
        void import('@/lib/whatsapp/proxy').then(({ notifyOrderProcessing }) =>
          notifyOrderProcessing(order).catch(() => null)
        );
      } else if (body.status === 'completed' && !wasCompleted) {
        void import('@/lib/whatsapp/proxy').then(({ notifyOrderComplete }) =>
          notifyOrderComplete(order).catch(() => null)
        );
      }

      return NextResponse.json({ updated: true, status: order.status });
    }

    return NextResponse.json({ error: 'Aksi tidak valid.' }, { status: 400 });
  } catch {
    return NextResponse.json(
      { error: 'Gagal memperbarui pesanan.' },
      { status: 500 }
    );
  }
}
