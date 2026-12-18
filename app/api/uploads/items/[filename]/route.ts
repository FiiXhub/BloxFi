import fs from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { DetectedImageExt, extToMime } from '@/lib/security';

const SAFE_FILENAME_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp)$/i;

function getUploadBaseDir(): string {
  const dataDir = process.env.DATA_DIR || 'data';
  return path.resolve(process.cwd(), dataDir, 'uploads', 'items');
}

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

  const ext = match[1].toLowerCase() as DetectedImageExt;
  const baseDir = getUploadBaseDir();
  const targetPath = path.resolve(baseDir, normalized);

  if (!targetPath.startsWith(baseDir + path.sep)) {
    return NextResponse.json({ error: 'File tidak ditemukan.' }, { status: 404 });
  }

  try {
    const fileBuffer = await fs.readFile(targetPath);
    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': extToMime(ext),
        'Content-Length': String(fileBuffer.length),
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'public, max-age=31536000, immutable',
        'Content-Disposition': `inline; filename="${normalized}"`,
      },
    });
  } catch {
    return NextResponse.json({ error: 'File tidak ditemukan.' }, { status: 404 });
  }
}
