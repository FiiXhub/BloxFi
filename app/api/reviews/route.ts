import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { lookupRobloxUser } from '@/lib/roblox-fulfillment';
import {
  computeReviewSummary,
  readDatabase,
  sanitizeReviewForPublic,
  writeDatabase,
} from '@/lib/store';
import type { OrderStatus, ReviewRecord, ServiceType } from '@/lib/types';

export const dynamic = 'force-dynamic';

const ELIGIBLE_ORDER_STATUSES: ReadonlySet<OrderStatus> = new Set([
  'paid',
  'processing',
  'completed',
]);

const VALID_SERVICE_FILTERS: ReadonlySet<ServiceType> = new Set([
  'robux_username',
  'robux_5hari',
  'robux_instan',
  'item_game',
]);

function normalizeUsernameInput(raw: string): string {
  return raw.trim().replace(/^@+/, '');
}

function sanitizeComment(raw: string): string {
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export async function GET(req: NextRequest) {
  const db = await readDatabase();
  const serviceParam = req.nextUrl.searchParams.get('service') || '';

  const filtered = VALID_SERVICE_FILTERS.has(serviceParam as ServiceType)
    ? db.reviews.filter((r) => r.serviceType === serviceParam)
    : db.reviews;

  return NextResponse.json({
    reviews: filtered.slice(0, 36).map(sanitizeReviewForPublic),
    summary: computeReviewSummary(db.reviews),
  });
}

export async function POST(req: NextRequest) {
  const rate = checkRateLimit('buyer-reviews', getClientIp(req), 20, 10 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `Terlalu banyak percobaan kirim ulasan. Silakan coba lagi dalam ${rate.retryAfterSeconds} detik.`,
      },
      { status: 429 }
    );
  }

  let body: {
    action?: 'verify' | 'submit';
    invoiceCode?: unknown;
    robloxUsername?: unknown;
    rating?: unknown;
    comment?: unknown;
  };

  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { error: 'Format permintaan tidak valid.' },
      { status: 400 }
    );
  }

  const action = body.action === 'verify' ? 'verify' : 'submit';
  const rawInvoice =
    typeof body.invoiceCode === 'string' ? body.invoiceCode.trim().toUpperCase() : '';
  const rawUsername =
    typeof body.robloxUsername === 'string'
      ? normalizeUsernameInput(body.robloxUsername)
      : '';

  if (
    !rawInvoice ||
    rawInvoice.length > 48 ||
    !rawUsername ||
    rawUsername.length > 40
  ) {
    return NextResponse.json(
      {
        error:
          'Masukkan Kode Invoice dan Username Roblox yang digunakan saat pembelian.',
      },
      { status: 400 }
    );
  }

  const db = await readDatabase();
  const order = db.orders.find(
    (o) =>
      o.invoiceCode.toUpperCase() === rawInvoice &&
      o.robloxUsername.toLowerCase() === rawUsername.toLowerCase()
  );

  if (!order) {
    return NextResponse.json(
      {
        error:
          'Kombinasi Kode Invoice dan Username Roblox tidak ditemukan. Pastikan menggunakan username persis saat pembelian.',
      },
      { status: 404 }
    );
  }

  if (!ELIGIBLE_ORDER_STATUSES.has(order.status)) {
    const statusReason =
      order.status === 'pending_payment'
        ? 'Pesanan ini masih menunggu pembayaran. Ulasan hanya dapat dikirim setelah pembayaran terkonfirmasi.'
        : 'Pesanan dengan status dibatalkan atau gagal tidak dapat diberikan ulasan.';
    return NextResponse.json({ error: statusReason }, { status: 400 });
  }

  // Ensure buyer's live Roblox avatar is captured even if missing on older orders
  let resolvedAvatarUrl = order.robloxAvatarUrl;
  let resolvedDisplayName = order.robloxDisplayName;
  if (!resolvedAvatarUrl) {
    try {
      const lookup = await lookupRobloxUser(order.robloxUsername);
      if (lookup.found && lookup.avatarUrl) {
        resolvedAvatarUrl = lookup.avatarUrl;
        order.robloxAvatarUrl = lookup.avatarUrl;
        if (!resolvedDisplayName && lookup.displayName) {
          resolvedDisplayName = lookup.displayName;
          order.robloxDisplayName = lookup.displayName;
        }
        await writeDatabase(db);
      }
    } catch {
      // Non-fatal: UI falls back gracefully if Roblox thumbnail API is temporarily unreachable
    }
  }

  const existingReview = db.reviews.find(
    (r) => r.invoiceCode.toUpperCase() === order.invoiceCode.toUpperCase()
  );

  if (action === 'verify') {
    return NextResponse.json({
      eligible: !existingReview,
      alreadyReviewed: Boolean(existingReview),
      existingReview: existingReview
        ? sanitizeReviewForPublic(existingReview)
        : null,
      preview: {
        invoiceCode: order.invoiceCode,
        robloxUsername: order.robloxUsername,
        robloxDisplayName: resolvedDisplayName,
        robloxAvatarUrl: resolvedAvatarUrl,
        serviceType: order.serviceType,
        robuxAmount: order.robuxAmount,
        itemName: order.itemName,
        gameName: order.gameName,
        status: order.status,
      },
    });
  }

  if (existingReview) {
    return NextResponse.json(
      {
        error: 'Pesanan ini sudah pernah diberikan ulasan sebelumnya.',
        existingReview: sanitizeReviewForPublic(existingReview),
      },
      { status: 409 }
    );
  }

  const parsedRating =
    typeof body.rating === 'number'
      ? body.rating
      : typeof body.rating === 'string'
        ? Number.parseInt(body.rating, 10)
        : NaN;

  if (!Number.isInteger(parsedRating) || parsedRating < 1 || parsedRating > 5) {
    return NextResponse.json(
      { error: 'Pilih rating bintang antara 1 sampai 5 terlebih dahulu.' },
      { status: 400 }
    );
  }

  const cleanComment =
    typeof body.comment === 'string' ? sanitizeComment(body.comment) : '';

  if (cleanComment.length < 5) {
    return NextResponse.json(
      { error: 'Tulis ulasan minimal 5 karakter agar membantu pembeli lain.' },
      { status: 400 }
    );
  }

  if (cleanComment.length > 400) {
    return NextResponse.json(
      { error: 'Ulasan maksimal 400 karakter.' },
      { status: 400 }
    );
  }

  const newReview: ReviewRecord = {
    id: crypto.randomUUID(),
    orderId: order.id,
    invoiceCode: order.invoiceCode,
    robloxUsername: order.robloxUsername,
    robloxDisplayName: resolvedDisplayName,
    robloxAvatarUrl: resolvedAvatarUrl,
    serviceType: order.serviceType,
    robuxAmount: order.robuxAmount,
    itemName: order.itemName,
    gameName: order.gameName,
    rating: parsedRating,
    comment: cleanComment,
    createdAt: new Date().toISOString(),
  };

  db.reviews.unshift(newReview);
  await writeDatabase(db);

  return NextResponse.json(
    {
      review: sanitizeReviewForPublic(newReview),
      summary: computeReviewSummary(db.reviews),
    },
    { status: 201 }
  );
}
