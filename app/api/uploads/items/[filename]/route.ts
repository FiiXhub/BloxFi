import { NextRequest, NextResponse } from 'next/server';
import { getPool } from '@/lib/robux/db';

const SAFE_FILENAME_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp)$/i;

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;
  const normalized = (filename || '').trim();

  const match = SAFE_FILENAME_RE.exec(normalized);
  if (!match) {
    return NextResponse.json({ error: 'File tidak ditemukan.' }, { status: 404 });
  }

  try {
    const pool = getPool();
    const { rows } = await pool.query<{ mime: string; bytes: Buffer }>(
      `SELECT mime, bytes FROM item_images WHERE filename = $1 LIMIT 1`,
      [normalized.toLowerCase()]
    );
    const row = rows[0];
    if (!row) {
      return NextResponse.json({ error: 'File tidak ditemukan.' }, { status: 404 });
    }

    const body = new Uint8Array(row.bytes);
    return new NextResponse(body, {
      status: 200,
      headers: {
        'Content-Type': row.mime,
        'Content-Length': String(row.bytes.length),
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'public, max-age=86400',
        'Content-Disposition': `inline; filename="${normalized}"`,
      },
    });
  } catch (err) {
    console.error('[BloxFi] Gagal membaca gambar item dari PostgreSQL:', err);
    return NextResponse.json({ error: 'File tidak ditemukan.' }, { status: 404 });
  }
}
