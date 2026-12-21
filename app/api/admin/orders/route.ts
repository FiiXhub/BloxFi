/**
 * DELETE /api/admin/orders — Hapus semua transaksi dari database.
 */
import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken, verifyAdminToken } from '@/lib/crypto';
import { readDatabase, writeDatabase } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function DELETE(req: NextRequest) {
  const token = extractBearerToken(req);
  if (!verifyAdminToken(token)) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  }

  const db = await readDatabase();
  const count = db.orders.length;
  db.orders = [];
  await writeDatabase(db);

  return NextResponse.json({
    deleted: true,
    count,
    message: `${count} transaksi berhasil dihapus dari database.`,
  });
}
