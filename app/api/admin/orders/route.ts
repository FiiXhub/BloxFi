/**
 * DELETE /api/admin/orders — Hapus semua transaksi atau transaksi terpilih.
 * Body opsional: { ids: string[] } berisi daftar kode invoice yang dihapus.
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
  let count: number;
  let message: string;

  // Try to parse body for selective delete
  try {
    const body = (await req.json()) as { ids?: string[] };
    if (Array.isArray(body.ids) && body.ids.length > 0) {
      const idsSet = new Set(body.ids);
      const before = db.orders.length;
      db.orders = db.orders.filter((o) => !idsSet.has(o.invoiceCode));
      count = before - db.orders.length;
      message = `${count} transaksi terpilih berhasil dihapus.`;
    } else {
      count = db.orders.length;
      db.orders = [];
      message = `${count} transaksi berhasil dihapus dari database.`;
    }
  } catch {
    count = db.orders.length;
    db.orders = [];
    message = `${count} transaksi berhasil dihapus dari database.`;
  }

  await writeDatabase(db);
  return NextResponse.json({ deleted: true, count, message });
}
