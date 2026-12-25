import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken, verifyAdminToken } from '@/lib/crypto';
import { normalizePromoCode } from '@/lib/promo';
import { sanitizePlainText } from '@/lib/security';
import { readDatabase, writeDatabase } from '@/lib/store';
import type { PromoCode, ServiceType } from '@/lib/types';

export const dynamic = 'force-dynamic';

const ALL_SERVICES: ServiceType[] = [
  'robux_username',
  'robux_5hari',
  'robux_instan',
  'item_game',
];

function checkAuth(req: NextRequest): boolean {
  const token = extractBearerToken(req);
  return verifyAdminToken(token);
}

export async function GET(req: NextRequest) {
  if (!checkAuth(req)) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  }
  const db = await readDatabase();
  return NextResponse.json({ promos: db.settings.promoCodes ?? [] });
}

export async function POST(req: NextRequest) {
  if (!checkAuth(req)) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as Partial<PromoCode>;
    const code = normalizePromoCode(String(body.code || ''));
    if (code.length < 3 || code.length > 24) {
      return NextResponse.json(
        { error: 'Kode promo harus 3–24 karakter (huruf, angka, - atau _).' },
        { status: 400 }
      );
    }

    const discountType = body.discountType === 'percent' ? 'percent' : 'fixed';
    const discountValue = Math.round(Number(body.discountValue) || 0);
    if (discountValue <= 0) {
      return NextResponse.json({ error: 'Nilai diskon harus lebih dari 0.' }, { status: 400 });
    }
    if (discountType === 'percent' && discountValue > 90) {
      return NextResponse.json({ error: 'Diskon persen maksimal 90%.' }, { status: 400 });
    }

    const db = await readDatabase();
    if (!Array.isArray(db.settings.promoCodes)) db.settings.promoCodes = [];

    if (db.settings.promoCodes.some((p) => p.code.toUpperCase() === code)) {
      return NextResponse.json({ error: `Kode promo "${code}" sudah ada.` }, { status: 409 });
    }

    const services = Array.isArray(body.applicableServices)
      ? body.applicableServices.filter((s): s is ServiceType => ALL_SERVICES.includes(s))
      : [];

    const promo: PromoCode = {
      id: crypto.randomUUID(),
      code,
      description: sanitizePlainText(body.description, 120) || undefined,
      discountType,
      discountValue,
      maxDiscount:
        discountType === 'percent' && body.maxDiscount && Number(body.maxDiscount) > 0
          ? Math.round(Number(body.maxDiscount))
          : null,
      minOrderAmount: Math.max(0, Math.round(Number(body.minOrderAmount) || 0)),
      maxUsage:
        body.maxUsage && Number(body.maxUsage) > 0
          ? Math.round(Number(body.maxUsage))
          : null,
      usedCount: 0,
      applicableServices: services,
      expiresAt: body.expiresAt ? new Date(body.expiresAt).toISOString() : null,
      active: body.active !== false,
      createdAt: new Date().toISOString(),
    };

    db.settings.promoCodes.unshift(promo);
    await writeDatabase(db);

    return NextResponse.json({ promo, promos: db.settings.promoCodes }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Gagal membuat kode promo.' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  if (!checkAuth(req)) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as Partial<PromoCode> & { id?: string };
    const db = await readDatabase();
    if (!Array.isArray(db.settings.promoCodes)) db.settings.promoCodes = [];

    const idx = db.settings.promoCodes.findIndex((p) => p.id === body.id);
    if (idx === -1) {
      return NextResponse.json({ error: 'Kode promo tidak ditemukan.' }, { status: 404 });
    }

    const current = db.settings.promoCodes[idx];
    const nextCode = body.code ? normalizePromoCode(body.code) : current.code;
    if (
      nextCode !== current.code &&
      db.settings.promoCodes.some((p, i) => i !== idx && p.code.toUpperCase() === nextCode)
    ) {
      return NextResponse.json({ error: `Kode promo "${nextCode}" sudah digunakan.` }, { status: 409 });
    }

    const discountType =
      body.discountType === 'percent' || body.discountType === 'fixed'
        ? body.discountType
        : current.discountType;

    const updated: PromoCode = {
      ...current,
      code: nextCode,
      description:
        body.description !== undefined
          ? sanitizePlainText(body.description, 120) || undefined
          : current.description,
      discountType,
      discountValue:
        body.discountValue !== undefined
          ? Math.max(1, Math.round(Number(body.discountValue) || current.discountValue))
          : current.discountValue,
      maxDiscount:
        body.maxDiscount !== undefined
          ? body.maxDiscount && Number(body.maxDiscount) > 0
            ? Math.round(Number(body.maxDiscount))
            : null
          : current.maxDiscount,
      minOrderAmount:
        body.minOrderAmount !== undefined
          ? Math.max(0, Math.round(Number(body.minOrderAmount) || 0))
          : current.minOrderAmount,
      maxUsage:
        body.maxUsage !== undefined
          ? body.maxUsage && Number(body.maxUsage) > 0
            ? Math.round(Number(body.maxUsage))
            : null
          : current.maxUsage,
      applicableServices: Array.isArray(body.applicableServices)
        ? body.applicableServices.filter((s): s is ServiceType => ALL_SERVICES.includes(s))
        : current.applicableServices,
      expiresAt:
        body.expiresAt !== undefined
          ? body.expiresAt
            ? new Date(body.expiresAt).toISOString()
            : null
          : current.expiresAt,
      active: typeof body.active === 'boolean' ? body.active : current.active,
    };

    db.settings.promoCodes[idx] = updated;
    await writeDatabase(db);

    return NextResponse.json({ promo: updated, promos: db.settings.promoCodes });
  } catch {
    return NextResponse.json({ error: 'Gagal memperbarui kode promo.' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  if (!checkAuth(req)) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'ID promo wajib disertakan.' }, { status: 400 });
    }

    const db = await readDatabase();
    if (!Array.isArray(db.settings.promoCodes)) db.settings.promoCodes = [];

    const before = db.settings.promoCodes.length;
    db.settings.promoCodes = db.settings.promoCodes.filter((p) => p.id !== id);
    if (db.settings.promoCodes.length === before) {
      return NextResponse.json({ error: 'Kode promo tidak ditemukan.' }, { status: 404 });
    }

    await writeDatabase(db);
    return NextResponse.json({ deleted: true, promos: db.settings.promoCodes });
  } catch {
    return NextResponse.json({ error: 'Gagal menghapus kode promo.' }, { status: 500 });
  }
}
