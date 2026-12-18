import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken, verifyAdminToken } from '@/lib/crypto';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { detectImageMagicBytes } from '@/lib/security';

const MAX_UPLOAD_BYTES = 3 * 1024 * 1024; // 3 MB
const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

function getUploadBaseDir(): string {
  const dataDir = process.env.DATA_DIR || 'data';
  return path.resolve(process.cwd(), dataDir, 'uploads', 'items');
}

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
      { error: 'Format permintaan unggah tidak valid.' },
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

  // Validate actual file signature (magic bytes) so renamed scripts/HTML/SVG cannot be uploaded
  const detectedExt = detectImageMagicBytes(buffer);
  if (!detectedExt) {
    return NextResponse.json(
      { error: 'Isi file bukan gambar PNG, JPG, atau WebP yang valid.' },
      { status: 400 }
    );
  }

  const baseDir = getUploadBaseDir();
  await fs.mkdir(baseDir, { recursive: true });

  const safeFilename = `${crypto.randomUUID()}.${detectedExt}`;
  const targetPath = path.resolve(baseDir, safeFilename);
  if (!targetPath.startsWith(baseDir + path.sep)) {
    return NextResponse.json(
      { error: 'Path penyimpanan tidak valid.' },
      { status: 400 }
    );
  }

  await fs.writeFile(targetPath, buffer, { mode: 0o644 });

  return NextResponse.json({
    ok: true,
    imageUrl: `/api/uploads/items/${safeFilename}`,
    filename: safeFilename,
    size: buffer.length,
  });
}
