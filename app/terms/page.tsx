import { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Ketentuan Layanan — BloxFi',
  description: 'Ketentuan layanan platform top-up Robux BloxFi. Baca sebelum melakukan pembelian.',
};

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0047FF] hover:underline mb-6 block">
        ← Kembali ke Beranda
      </Link>

      <article className="prose prose-slate max-w-none">
        <h1 className="font-display text-3xl font-bold text-[#0F172A]">Ketentuan Layanan</h1>
        <p className="text-sm text-[#526075]">Terakhir diperbarui: Desember 2026</p>

        <p>Selamat datang di <strong>BloxFi</strong> ("Kami", "Layanan"). Dengan mengakses atau menggunakan layanan kami di <strong>bloxfi.id</strong>, Anda menyetujui ketentuan-ketentuan berikut ini. Jika Anda tidak menyetujui, harap tidak menggunakan layanan kami.</p>

        <h2>1. Deskripsi Layanan</h2>
        <p>BloxFi adalah platform top-up Robux (mata uang dalam game Roblox) yang beroperasi secara legal. Kami menyediakan layanan pengiriman Robux melalui metode resmi yang sesuai dengan ketentuan Roblox Corporation.</p>

        <h2>2. Syarat Penggunaan</h2>
        <ul>
          <li>Pengguna harus berusia minimal 13 tahun atau mendapatkan izin dari orang tua/wali untuk melakukan transaksi.</li>
          <li>Pengguna bertanggung jawab atas keakuratan informasi akun Roblox yang diberikan.</li>
          <li>Pengguna wajib mengaktifkan Verifikasi 2 Langkah (2FA) di akun Roblox sebelum melakukan order.</li>
          <li>Pengguna tidak diperbolehkan menggunakan layanan ini untuk tujuan penipuan atau aktivitas ilegal.</li>
        </ul>

        <h2>3. Proses Pembelian</h2>
        <p>Setelah pembayaran dikonfirmasi oleh gateway pembayaran (Tripay), pesanan akan diproses oleh tim BloxFi. Estimasi waktu pengiriman bergantung pada jenis layanan yang dipilih. Kami tidak bertanggung jawab atas keterlambatan yang disebabkan oleh gangguan server Roblox atau Tripay.</p>

        <h2>4. Pembatasan Layanan</h2>
        <ul>
          <li>BloxFi berhak menolak atau membatalkan pesanan yang terindikasi penipuan.</li>
          <li>Penyalahgunaan layanan, termasuk chargeback yang tidak valid, dapat mengakibatkan pemblokiran akun.</li>
          <li>Kami berhak mengubah harga, paket, atau ketersediaan layanan tanpa pemberitahuan sebelumnya.</li>
        </ul>

        <h2>5. Tanggung Jawab</h2>
        <p>BloxFi tidak berafiliasi, disponsori, atau didukung oleh Roblox Corporation. "Roblox" dan "Robux" adalah merek dagang terdaftar dari Roblox Corporation. Semua transaksi yang dilakukan adalah tanggung jawab pengguna sepenuhnya.</p>

        <h2>6. Perubahan Ketentuan</h2>
        <p>Kami berhak memperbarui ketentuan ini kapan saja. Perubahan akan berlaku segera setelah dipublikasikan di halaman ini. Penggunaan layanan setelah perubahan berarti Anda menyetujui ketentuan terbaru.</p>

        <h2>7. Hubungi Kami</h2>
        <p>Jika Anda memiliki pertanyaan tentang ketentuan ini, hubungi kami melalui halaman <Link href="/contact" className="text-[#0047FF] hover:underline">Kontak Support</Link>.</p>
      </article>
    </main>
  );
}
