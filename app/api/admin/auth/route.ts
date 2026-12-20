import { NextRequest, NextResponse } from 'next/server';
import {
  createAdminToken,
  hashPassword,
  timingSafeStringCompare,
  verifyPassword,
} from '@/lib/crypto';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { readDatabase, writeDatabase } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function GET() {
  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  const db = await readDatabase();
  const hasStoredHash = Boolean(
    db.settings.adminPasswordHash && db.settings.adminPasswordSalt
  );

  return NextResponse.json({
    envConfigured: Boolean(envPasscode),
    needsInitialSetup: !envPasscode && !hasStoredHash,
  });
}

export async function POST(req: NextRequest) {
  const rate = checkRateLimit('admin-auth', getClientIp(req), 8, 15 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `Terlalu banyak percobaan login. Silakan tunggu ${rate.retryAfterSeconds} detik sebelum mencoba lagi.`,
      },
      { status: 429 }
    );
  }

  try {
    const body = (await req.json()) as {
      action?: 'login' | 'setup';
      password?: string;
    };

    const password = (body.password || '').trim();
    if (password.length < 6) {
      return NextResponse.json(
        { error: 'Password minimal 6 karakter.' },
        { status: 400 }
      );
    }

    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    const db = await readDatabase();
    const hasStoredHash = Boolean(
      db.settings.adminPasswordHash && db.settings.adminPasswordSalt
    );

    if (body.action === 'setup') {
      if (envPasscode || hasStoredHash) {
        return NextResponse.json(
          { error: 'Setup awal sudah terkunci. Silakan masuk dengan password admin.' },
          { status: 403 }
        );
      }

      const { hash, salt } = hashPassword(password);
      db.settings.adminPasswordHash = hash;
      db.settings.adminPasswordSalt = salt;
      await writeDatabase(db);

      const token = createAdminToken();
      return NextResponse.json({ token, mode: 'setup_complete' });
    }

    // Login path: env ADMIN_PASSCODE always takes precedence if set
    if (envPasscode) {
      if (!timingSafeStringCompare(password, envPasscode)) {
        return NextResponse.json(
          { error: 'Password admin salah.' },
          { status: 401 }
        );
      }
      return NextResponse.json({ token: createAdminToken(), mode: 'env' });
    }

    if (!hasStoredHash) {
      return NextResponse.json(
        { error: 'Belum ada password admin. Lakukan setup awal terlebih dahulu.' },
        { status: 400 }
      );
    }

    const valid = verifyPassword(
      password,
      db.settings.adminPasswordHash!,
      db.settings.adminPasswordSalt!
    );
    if (!valid) {
      return NextResponse.json(
        { error: 'Password admin salah.' },
        { status: 401 }
      );
    }

    return NextResponse.json({ token: createAdminToken(), mode: 'stored' });
  } catch {
    return NextResponse.json(
      { error: 'Gagal memproses autentikasi admin.' },
      { status: 500 }
    );
  }
}
