/**
 * POST /api/admin/whatsapp/send-welcome — Kirim pesan sambutan ke grup
 */
import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken, verifyAdminToken } from '@/lib/crypto';
import { formatWelcomeMessage } from '@/lib/whatsapp/format';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const token = extractBearerToken(req);
  if (!verifyAdminToken(token)) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 401 });
  }

  const { groupJid, groupName } = (await req.json()) as {
    groupJid?: string;
    groupName?: string;
  };

  if (!groupJid) {
    return NextResponse.json({ error: 'groupJid diperlukan.' }, { status: 400 });
  }

  const { isWaConnected } = await import('@/lib/whatsapp/client');
  if (!isWaConnected()) {
    return NextResponse.json({ error: 'Bot belum terhubung.' }, { status: 400 });
  }

  try {
    // Dynamic import untuk avoid circular dependency
    const waModule = await import('@/lib/whatsapp/client');
    // Kirim via fungsi sendMessage yang ada di sock
    // Workaround: expose sendMessage sebagai fungsi exported
    await waModule.sendWelcomeToGroup(groupJid, groupName ?? 'Grup BloxFi');
    return NextResponse.json({ sent: true });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
