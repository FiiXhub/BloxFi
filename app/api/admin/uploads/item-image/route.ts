import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken, verifyAdminToken } from '@/lib/crypto';
import { getPool } from '@/lib/robux/db';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import {
  detectImageMagicBytes,
  extToMime,
  type DetectedImageExt,
} from '@/lib/security';

const MAX_UPLOAD_BYTES = 3 * 1024 * 1024; // 3 MB
const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

export async function POST(req: NextRequest) {
  const token = extractBearerToken(req);
  if (!verifyAdminToken(token)) {
    return NextResponse.json(
      { error: 'Sesi admin tidak valid atau sudah kedaluwarsa.' },
      { status: 401 }
    );
  }

  const rate = checkRateLimit('admin-upload-item', getClientIp(req), 40, 10 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Terlalu banyak unggahan. Coba lagi dalam ${rate.retryAfterSeconds} detik.` },
      { status: 429 }
    );
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json(
      { error: 'Format permintaan unggahan tidak valid.' },
      { status: 400 }
    );
  }

  const file = formData.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: 'File gambar wajib dipilih.' },
      { status: 400 }
    );
  }

  if (file.size <= 0) {
    return NextResponse.json(
      { error: 'File gambar kosong.' },
      { status: 400 }
    );
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json(
      { error: 'Ukuran gambar maksimal 3 MB.' },
      { status: 400 }
    );
  }

  if (file.type && !ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
    return NextResponse.json(
      { error: 'Format gambar harus PNG, JPG, atau WebP.' },
      { status: 400 }
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  // Validasi signature file (magic bytes) agar script/HTML/SVG yang direname ditolak
  const detectedExt = detectImageMagicBytes(buffer);
  if (!detectedExt) {
    return NextResponse.json(
      { error: 'Isi file bukan gambar PNG, JPG, atau WebP yang valid.' },
      { status: 400 }
    );
  }

  const safeFilename = `${crypto.randomUUID()}.${detectedExt}`;
  const mime = extToMime(detectedExt as DetectedImageExt);

  try {
    // Simpan ke PostgreSQL (tabel item_images) agar tahan redeploy container.
    const pool = getPool();
    await pool.query(
      `INSERT INTO item_images (filename, mime, bytes, size)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (filename) DO NOTHING`,
      [safeFilename, mime, buffer, buffer.length]
    );
  } catch (err) {
    console.error('[BloxFi] Gagal menyimpan gambar item ke PostgreSQL:', err);
    return NextResponse.json(
      { error: 'Gagal menyimpan gambar item. Coba lagi beberapa saat.' },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    imageUrl: `/api/uploads/items/${safeFilename}`,
    filename: safeFilename,
    size: buffer.length,
  });
}
