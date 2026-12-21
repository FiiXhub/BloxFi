import { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Kebijakan Refund — BloxFi',
  description: 'Kebijakan pengembalian dana BloxFi. Pelajari kondisi refund yang berlaku.',
};

export default function RefundPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0047FF] hover:underline mb-6 block">
        ← Kembali ke Beranda
      </Link>

      <article className="prose prose-slate max-w-none">
        <h1 className="font-display text-3xl font-bold text-[#0F172A]">Kebijakan Refund</h1>
        <p className="text-sm text-[#526075]">Terakhir diperbarui: Desember 2026</p>

        <p>BloxFi berkomitmen memberikan layanan terbaik. Jika terjadi masalah dengan pesanan Anda, berikut adalah kebijakan refund yang berlaku.</p>

        <h2>1. Kondisi Refund Disetujui</h2>
        <ul>
          <li>Robux <strong>tidak terkirim</strong> dalam waktu 24 jam setelah pembayaran dikonfirmasi.</li>
          <li>Terjadi <strong>kesalahan teknis</strong> dari pihak BloxFi (misalnya: Robux terkirim ke akun yang salah karena kesalahan sistem kami).</li>
          <li>Pesanan <strong>dibatalkan sebelum diproses</strong> (hanya jika status masih "Menunggu Bayar" atau "Dibayar").</li>
        </ul>

        <h2>2. Kondisi Refund TIDAK Disetujui</h2>
        <ul>
          <li>Pengguna memasukkan <strong>username Roblox yang salah</strong> saat checkout.</li>
          <li>Akun Roblox tujuan <strong>dibanned atau dinonaktifkan</strong> setelah Robux terkirim.</li>
          <li>Pengguna <strong>berubah pikiran</strong> setelah Robux berhasil dikirim.</li>
          <li>Keterlambatan pengiriman akibat gangguan server Roblox di luar kendali kami.</li>
          <li>Pembelian item game atau Gamepass yang sudah berhasil dikonfirmasi.</li>
        </ul>

        <h2>3. Proses Pengajuan Refund</h2>
        <ol>
          <li>Hubungi CS BloxFi melalui WhatsApp dalam waktu <strong>maksimal 24 jam</strong> setelah batas estimasi pengiriman.</li>
          <li>Sertakan: <strong>Nomor Invoice</strong>, bukti pembayaran, dan keterangan masalah.</li>
          <li>Tim kami akan meninjau dalam 1×24 jam kerja.</li>
          <li>Jika disetujui, refund dikirim ke rekening/e-wallet yang Anda daftarkan dalam 3–5 hari kerja.</li>
        </ol>

        <h2>4. Metode Pengembalian Dana</h2>
        <p>Refund akan dikembalikan melalui metode pembayaran yang sama yang digunakan saat transaksi (via Tripay). Biaya admin yang telah dibayarkan tidak dapat dikembalikan.</p>

        <h2>5. Hubungi Kami</h2>
        <p>Untuk pengajuan refund atau pertanyaan, hubungi kami di <Link href="/contact" className="text-[#0047FF] hover:underline">halaman kontak</Link> atau WhatsApp CS kami.</p>
      </article>
    </main>
  );
}
