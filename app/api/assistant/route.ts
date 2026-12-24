import { NextRequest, NextResponse } from 'next/server';
import { formatIDR, formatRobux } from '@/lib/pricing';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { isBodySizeAcceptable, sanitizePlainText } from '@/lib/security';
import { readDatabase } from '@/lib/store';

export const dynamic = 'force-dynamic';

const STATUS_LABELS: Record<string, string> = {
  pending_payment: 'Menunggu Pembayaran',
  paid: 'Sudah Dibayar (Menunggu Antrean Admin)',
  processing: 'Sedang Diproses Admin',
  completed: 'Selesai & Sudah Dikirim',
  failed: 'Gagal',
  cancelled: 'Dibatalkan / Kadaluarsa',
};

export async function POST(req: NextRequest) {
  if (!isBodySizeAcceptable(req, 8 * 1024)) {
    return NextResponse.json({ error: 'Permintaan terlalu besar.' }, { status: 413 });
  }
  const rate = checkRateLimit('assistant-chat', getClientIp(req), 30, 5 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Terlalu banyak pesan. Coba lagi dalam ${rate.retryAfterSeconds} detik.` },
      { status: 429 }
    );
  }

  try {
    const body = (await req.json()) as { message?: string };
    const query = sanitizePlainText(body.message, 400);
    if (!query) {
      return NextResponse.json({ error: 'Pesan tidak boleh kosong.' }, { status: 400 });
    }

    const db = await readDatabase();
    const s = db.settings;
    const lower = query.toLowerCase();

    // 1. Cek status invoice jika user menyebut kode invoice (BFxxxxxx-XXXXXX)
    const invMatch = query.match(/\b(BF\d{6}-[A-Z0-9]+)\b/i);
    if (invMatch) {
      const code = invMatch[1].toUpperCase();
      const order = db.orders.find((o) => o.invoiceCode.toUpperCase() === code);
      if (!order) {
        return NextResponse.json({
          reply: `Invoice **${code}** tidak ditemukan di sistem BloxFi. Pastikan kode invoice yang kamu masukkan sudah benar ya!`,
        });
      }
      const itemText = order.itemName
        ? `${order.gameName} - ${order.itemName}`
        : `${formatRobux(order.robuxAmount)} Robux`;
      return NextResponse.json({
        reply: [
          `Status Invoice **${order.invoiceCode}**:`,
          `• Status: **${STATUS_LABELS[order.status] || order.status}**`,
          `• Akun Roblox: **@${order.robloxUsername}**`,
          `• Pesanan: **${itemText}**`,
          `• Total: **${formatIDR(order.totalAmount)}** (${order.paymentChannelName})`,
          `• Link Invoice: https://bloxfi.id/invoice/${encodeURIComponent(order.invoiceCode)}`,
        ].join('\n'),
      });
    }

    const totalStock = (s.robuxStockAccounts ?? [])
      .filter((a) => a.enabled)
      .reduce((sum, a) => sum + a.balance, 0);

    // 2. Harga & Stok Live
    if (
      lower.includes('harga') ||
      lower.includes('stok') ||
      lower.includes('stock') ||
      lower.includes('berapa') ||
      lower.includes('tarif')
    ) {
      return NextResponse.json({
        reply: [
          `Berikut informasi **Harga & Stok Live BloxFi** saat ini:`,
          `• **Stok Live Robux:** ${formatRobux(totalStock)} R$ siap kirim`,
          `• **Via Username:** mulai ${formatIDR(s.usernameRates.rate25)} (25 R$) · ${formatIDR(s.usernameRates.rate100)} (100 R$)`,
          `• **Pending 5 Hari (Gamepass):** ${formatIDR(s.gamepassRatePer100)} / 100 R$`,
          `• **Via Login:** mulai ${formatIDR(s.instanRates.rate80)} (80 R$) · ${formatIDR(s.instanRates.rate500)} (500 R$)`,
          `• **Item Game:** ${s.gameItems.filter((i) => i.inStock).length} item tersedia di katalog.`,
          `\nKamu bisa langsung pilih produk di halaman utama dan masukkan username Roblox kamu.`,
        ].join('\n'),
      });
    }

    // 3. Cara beli / perbedaan layanan
    if (
      lower.includes('cara beli') ||
      lower.includes('via username') ||
      lower.includes('gamepass') ||
      lower.includes('5 hari') ||
      lower.includes('pending') ||
      lower.includes('bedanya')
    ) {
      return NextResponse.json({
        reply: [
          `Di BloxFi tersedia 3 cara isi Robux + Item Game:`,
          `1. **Robux Via Username:** Cukup masukkan username Roblox tanpa password, proses cepat.`,
          `2. **Robux Pending 5 Hari (Gamepass):** Lebih hemat! Kamu cukup buat Gamepass sesuai nominal yang muncul di form, lalu sistem/admin beli otomatis (masuk dalam 5 hari sesuai aturan Roblox).`,
          `3. **Robux Via Login:** Pengiriman instan ke akun (data login terenkripsi AES-256-GCM dan hanya dipakai untuk proses top up).`,
          `4. **Item Dalam Game:** Gift/Trade item langsung di dalam game (Blox Fruits, dll).`,
        ].join('\n'),
      });
    }

    // 4. Keamanan Via Login
    if (lower.includes('aman') || lower.includes('login') || lower.includes('password') || lower.includes('2fa')) {
      return NextResponse.json({
        reply: [
          `Ya, transaksi di BloxFi **100% aman**:`,
          `• Password akun untuk layanan **Via Login** dienkripsi dengan standar **AES-256-GCM** di server dan tidak pernah ditampilkan ke publik.`,
          `• Jika tidak ingin memberikan password, kamu tetap bisa memilih layanan **Via Username** atau **Pending 5 Hari (Gamepass)** yang sama sekali tidak membutuhkan password.`,
          `• Setelah pesanan selesai, kamu disarankan mengganti password atau mengecek notifikasi WhatsApp resmi dari BloxFi.`,
        ].join('\n'),
      });
    }

    // 5. Pembayaran
    if (
      lower.includes('bayar') ||
      lower.includes('pembayaran') ||
      lower.includes('qris') ||
      lower.includes('dana') ||
      lower.includes('ovo') ||
      lower.includes('va') ||
      lower.includes('metode')
    ) {
      const activeChannels = s.paymentChannels.filter((c) => c.enabled).map((c) => c.name);
      return NextResponse.json({
        reply: [
          `Pembayaran di BloxFi diproses otomatis 24 jam via **Tripay**:`,
          `• Metode aktif: ${activeChannels.slice(0, 6).join(', ')}${activeChannels.length > 6 ? ', dan lainnya' : ''}.`,
          `• Setelah transfer berhasil, status invoice otomatis berubah menjadi **Dibayar** dan admin langsung menerima notifikasi di WhatsApp untuk memproses pesananmu.`,
        ].join('\n'),
      });
    }

    // 6. Cek status pesanan umum
    if (lower.includes('status') || lower.includes('cek') || lower.includes('invoice') || lower.includes('pesanan')) {
      return NextResponse.json({
        reply: [
          `Untuk mengecek status pesananmu secara real-time:`,
          `• Ketik langsung kode invoice kamu di chat ini (contoh: **BF261224-XXXXXX**), atau`,
          `• Klik menu **Cek Pesanan** di bagian atas halaman dan masukkan kode invoice kamu.`,
          `• Kamu juga akan otomatis menerima notifikasi di **WhatsApp** saat pesanan diproses dan selesai dikirim!`,
        ].join('\n'),
      });
    }

    // 7. Default fallback
    return NextResponse.json({
      reply: [
        `Halo! Saya **Asisten BloxFi**. Saya bisa membantu menjawab seputar:`,
        `• **Harga & Stok Robux Live** (saat ini tersedia ${formatRobux(totalStock)} R$)`,
        `• **Panduan Via Username, Gamepass 5 Hari, Via Login, & Item Game**`,
        `• **Cek Status Pesanan** (ketik kode invoice kamu, misal: \`BF261224-XXXXXX\`)`,
        `• **Metode Pembayaran QRIS / E-Wallet / VA**`,
        `\nJam operasional admin: **${s.operatingHours || 'Setiap Hari'}**. Jika butuh bantuan langsung, klik tombol **WhatsApp** di bawah ya!`,
      ].join('\n'),
    });
  } catch {
    return NextResponse.json(
      { error: 'Maaf, asisten sedang sibuk. Silakan coba lagi sebentar.' },
      { status: 500 }
    );
  }
}
