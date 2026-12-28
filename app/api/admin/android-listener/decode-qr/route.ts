import { NextRequest, NextResponse } from 'next/server';
import sharp from 'sharp';
import jsQR from 'jsqr';
import { extractBearerToken, verifyAdminToken } from '@/lib/crypto';
import { parseAndValidateQris } from '@/lib/qris-emvco';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * Validasi magic bytes gambar (PNG, JPEG, WebP, GIF) untuk mencegah upload malware / SVG / script.
 */
function hasValidImageMagicBytes(buf: Buffer): boolean {
  if (buf.length < 12) return false;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return true;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
  // WebP: RIFF....WEBP
  if (
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return true;
  }
  // GIF: GIF87a / GIF89a
  if (buf.toString('ascii', 0, 4) === 'GIF8') return true;
  return false;
}

async function decodeBufferWithPasses(buf: Buffer): Promise<string | null> {
  // Pass 1: Normal resized <= 1200px RGBA
  const passes: Array<(img: ReturnType<typeof sharp>) => ReturnType<typeof sharp>> = [
    (img) =>
      img
        .rotate()
        .resize({ width: 1200, height: 1200, fit: 'inside', withoutEnlargement: true })
        .ensureAlpha()
        .raw(),
    // Pass 2: Grayscale + normalize contrast (helpful for photos/screenshots with tint)
    (img) =>
      img
        .rotate()
        .resize({ width: 1000, height: 1000, fit: 'inside', withoutEnlargement: true })
        .grayscale()
        .normalize()
        .ensureAlpha()
        .raw(),
    // Pass 3: Higher contrast threshold for printed stand QRIS photos
    (img) =>
      img
        .rotate()
        .resize({ width: 900, height: 900, fit: 'inside', withoutEnlargement: true })
        .grayscale()
        .linear(1.4, -40)
        .ensureAlpha()
        .raw(),
  ];

  for (const transform of passes) {
    try {
      const { data, info } = await transform(
        sharp(buf, { limitInputPixels: 25_000_000 })
      ).toBuffer({
        resolveWithObject: true,
      });
      const clamped = new Uint8ClampedArray(data.buffer, data.byteOffset, data.byteLength);
      const code = jsQR(clamped, info.width, info.height, {
        inversionAttempts: 'attemptBoth',
      });
      if (code?.data?.trim()) {
        return code.data.trim();
      }
    } catch {
      // try next pass
    }
  }
  return null;
}

export async function POST(req: NextRequest) {
  const token = extractBearerToken(req);
  if (!verifyAdminToken(token)) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  }
  const rate = checkRateLimit('decode-qr', getClientIp(req), 25, 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json({ error: 'Terlalu banyak permintaan decode QR.' }, { status: 429 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: 'Pilih file gambar QRIS (PNG/JPG/WebP) terlebih dahulu.' },
        { status: 400 }
      );
    }

    if (file.size > 6 * 1024 * 1024) {
      return NextResponse.json(
        { error: 'Ukuran gambar maksimal 6 MB.' },
        { status: 400 }
      );
    }

    const buf = Buffer.from(await file.arrayBuffer());
    if (!hasValidImageMagicBytes(buf)) {
      return NextResponse.json(
        { error: 'File tidak valid. Hanya gambar PNG, JPG, WebP, atau GIF asli yang diizinkan.' },
        { status: 400 }
      );
    }
    const decoded = await decodeBufferWithPasses(buf);
    if (!decoded) {
      return NextResponse.json(
        {
          error:
            'QR Code tidak ditemukan pada gambar tersebut. Pastikan kotak QRIS terlihat jelas, tidak terpotong, dan tidak buram.',
        },
        { status: 400 }
      );
    }

    const parsed = parseAndValidateQris(decoded);
    if (!parsed.valid) {
      return NextResponse.json(
        { error: parsed.error || 'Gambar QR bukan format QRIS EMVCo yang valid.' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      ok: true,
      qrString: parsed.normalizedStatic,
      merchantName: parsed.merchantName,
      merchantCity: parsed.merchantCity,
      acquirerName: parsed.acquirerName,
      acquirerCode: parsed.acquirerCode,
      nmid: parsed.nmid,
      recommendedPackages: parsed.recommendedPackages,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Gagal membaca gambar QRIS di server.' },
      { status: 500 }
    );
  }
}
