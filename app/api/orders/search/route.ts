/**
 * GET /api/orders/search?username=HAAZZZ14
 *
 * Mencari order aktif (pending_payment, paid, processing) berdasarkan
 * username Roblox. Hanya status aktif yang dikembalikan untuk privasi.
 */
import { NextRequest, NextResponse } from 'next/server';
import { readDatabase, sanitizeOrderForPublic } from '@/lib/store';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

const ACTIVE_STATUSES = ['pending_payment', 'paid', 'processing'] as const;
const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,20}$/;

export async function GET(req: NextRequest) {
  // Rate limit: 20 req/menit per IP
  const rate = checkRateLimit('order-search-username', getClientIp(req), 20, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Terlalu banyak permintaan. Coba lagi dalam ${rate.retryAfterSeconds} detik.` },
      { status: 429 }
    );
  }

  const username = (req.nextUrl.searchParams.get('username') || '').trim();
  if (!username) {
    return NextResponse.json({ error: 'Masukkan username Roblox.' }, { status: 400 });
  }
  if (!USERNAME_REGEX.test(username)) {
    return NextResponse.json({ error: 'Format username tidak valid.' }, { status: 400 });
  }

  const db = await readDatabase();

  // Cari order aktif milik username ini (case-insensitive)
  const activeOrders = db.orders
    .filter(o =>
      o.robloxUsername.toLowerCase() === username.toLowerCase() &&
      (ACTIVE_STATUSES as readonly string[]).includes(o.status)
    )
    .slice(0, 5); // maks 5 order aktif

  if (activeOrders.length === 0) {
    return NextResponse.json({
      orders: [],
      message: `Tidak ada pesanan aktif untuk username @${username}. Pesanan yang sudah selesai atau dibatalkan tidak ditampilkan.`,
    });
  }

  return NextResponse.json({
    orders: activeOrders.map(o => sanitizeOrderForPublic(o)),
    username,
  });
}
