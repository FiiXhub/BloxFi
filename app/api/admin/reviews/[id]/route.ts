import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken, verifyAdminToken } from '@/lib/crypto';
import { readDatabase, writeDatabase } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const token = extractBearerToken(req);
  if (!verifyAdminToken(token)) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  }

  const { id } = await context.params;
  const cleanId = decodeURIComponent(id).trim();
  if (!cleanId) {
    return NextResponse.json(
      { error: 'ID ulasan tidak valid.' },
      { status: 400 }
    );
  }

  const db = await readDatabase();
  const idx = db.reviews.findIndex((r) => r.id === cleanId);
  if (idx === -1) {
    return NextResponse.json(
      { error: 'Ulasan tidak ditemukan.' },
      { status: 404 }
    );
  }

  db.reviews.splice(idx, 1);
  await writeDatabase(db);

  return NextResponse.json({ deleted: true, id: cleanId });
}
