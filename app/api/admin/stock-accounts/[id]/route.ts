/**
 * PATCH /api/admin/stock-accounts/[id]  — Update status akun
 * DELETE /api/admin/stock-accounts/[id] — Hapus akun pengirim
 */
import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken, verifyAdminToken } from '@/lib/crypto';
import { getPool } from '@/lib/robux/db';
import type { AccountStatus } from '@/lib/robux/db';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, ctx: RouteContext) {
  const token = extractBearerToken(req);
  if (!verifyAdminToken(token)) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  }

  const { id: rawId } = await ctx.params;
  const id = parseInt(rawId);
  if (isNaN(id)) {
    return NextResponse.json({ error: 'ID tidak valid.' }, { status: 400 });
  }

  try {
    const body = (await req.json()) as { status?: AccountStatus };
    const validStatuses: AccountStatus[] = ['ACTIVE', 'PAUSED', 'NEED_RELOGIN'];

    if (!body.status || !validStatuses.includes(body.status)) {
      return NextResponse.json(
        { error: 'Status harus salah satu dari: ACTIVE, PAUSED, NEED_RELOGIN' },
        { status: 400 }
      );
    }

    const pool = getPool();
    const { rows } = await pool.query(
      `UPDATE stock_accounts
       SET status = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING id, username, status`,
      [body.status, id]
    );

    if (rows.length === 0) {
      return NextResponse.json({ error: 'Akun tidak ditemukan.' }, { status: 404 });
    }

    return NextResponse.json({
      message: `Status akun @${rows[0].username} diubah ke ${body.status}.`,
      account: rows[0],
    });
  } catch (err) {
    console.error('[BloxFi] PATCH stock-accounts error:', err);
    return NextResponse.json(
      { error: 'Gagal mengubah status akun.' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest, ctx: RouteContext) {
  const token = extractBearerToken(req);
  if (!verifyAdminToken(token)) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  }

  const { id: rawId } = await ctx.params;
  const id = parseInt(rawId);
  if (isNaN(id)) {
    return NextResponse.json({ error: 'ID tidak valid.' }, { status: 400 });
  }

  try {
    const pool = getPool();
    const { rows } = await pool.query(
      `DELETE FROM stock_accounts WHERE id = $1 RETURNING username`,
      [id]
    );

    if (rows.length === 0) {
      return NextResponse.json({ error: 'Akun tidak ditemukan.' }, { status: 404 });
    }

    return NextResponse.json({
      message: `Akun @${rows[0].username} berhasil dihapus.`,
    });
  } catch (err) {
    console.error('[BloxFi] DELETE stock-accounts error:', err);
    return NextResponse.json(
      { error: 'Gagal menghapus akun.' },
      { status: 500 }
    );
  }
}
