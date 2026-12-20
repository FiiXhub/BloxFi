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
import type { OrderStatus } from '@/lib/types';

export const dynamic = 'force-dynamic';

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
  if (!verifyAdminToken(token)) {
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
      action?: 'update_status' | 'dispatch_roblox' | 'reveal_login_password';
      status?: OrderStatus;
      note?: string;
    };

    if (body.action === 'reveal_login_password') {
      const decrypted = decryptSecret(order.encryptedLoginPassword);
      return NextResponse.json({
        loginPassword: decrypted || null,
      });
    }

    if (body.action === 'dispatch_roblox') {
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

    if (body.status && VALID_STATUSES.includes(body.status)) {
      const now = new Date().toISOString();
      order.status = body.status;
      if (body.status === 'paid' && !order.paidAt) {
        order.paidAt = now;
      }
      if (body.status === 'completed') {
        order.completedAt = now;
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
