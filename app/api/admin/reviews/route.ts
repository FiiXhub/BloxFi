/**
 * DELETE /api/admin/reviews — Hapus semua ulasan dari database.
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
  const count = db.reviews.length;
  db.reviews = [];
  await writeDatabase(db);

  return NextResponse.json({
    deleted: true,
    count,
    message: `${count} ulasan berhasil dihapus dari database.`,
  });
}
