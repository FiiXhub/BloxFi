import { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Kebijakan Privasi — BloxFi',
  description: 'Kebijakan privasi BloxFi. Pelajari bagaimana kami mengumpulkan dan melindungi data Anda.',
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0047FF] hover:underline mb-6 block">
        ← Kembali ke Beranda
      </Link>

      <article className="prose prose-slate max-w-none">
        <h1 className="font-display text-3xl font-bold text-[#0F172A]">Kebijakan Privasi</h1>
        <p className="text-sm text-[#526075]">Terakhir diperbarui: Desember 2026</p>

        <p>BloxFi ("<strong>Kami</strong>") berkomitmen untuk melindungi privasi Anda. Kebijakan ini menjelaskan bagaimana kami mengumpulkan, menggunakan, dan melindungi informasi Anda saat menggunakan layanan di <strong>bloxfi.id</strong>.</p>

        <h2>1. Informasi yang Kami Kumpulkan</h2>
        <ul>
          <li><strong>Username Roblox</strong> — untuk memproses pengiriman Robux.</li>
          <li><strong>Nomor WhatsApp</strong> — untuk notifikasi status pesanan.</li>
          <li><strong>Alamat Email</strong> — opsional, untuk verifikasi orang tua jika akun di bawah 18 tahun.</li>
          <li><strong>Data transaksi</strong> — nomor invoice, jumlah Robux, metode pembayaran, timestamp.</li>
        </ul>

        <h2>2. Cara Kami Menggunakan Data</h2>
        <ul>
          <li>Memproses dan menyelesaikan pesanan Anda.</li>
          <li>Mengirim notifikasi status pesanan melalui WhatsApp.</li>
          <li>Mencegah penipuan dan penyalahgunaan layanan.</li>
          <li>Meningkatkan kualitas layanan kami.</li>
        </ul>

        <h2>3. Keamanan Data</h2>
        <p>Semua data sensitif (kredensial pembayaran, password akun) dienkripsi menggunakan AES-256-GCM. Kami tidak menyimpan password akun Roblox lebih dari yang diperlukan untuk menyelesaikan transaksi. Data disimpan di server yang berlokasi di Indonesia.</p>

        <h2>4. Berbagi Data dengan Pihak Ketiga</h2>
        <p>Kami hanya berbagi data yang diperlukan dengan:</p>
        <ul>
          <li><strong>Tripay</strong> — gateway pembayaran untuk memproses transaksi keuangan.</li>
          <li><strong>Roblox API</strong> — untuk verifikasi username dan pengiriman Robux.</li>
        </ul>
        <p>Kami tidak menjual data Anda kepada pihak ketiga manapun.</p>

        <h2>5. Penyimpanan Data</h2>
        <p>Data transaksi disimpan selama minimal 1 tahun untuk keperluan audit dan dukungan pelanggan. Anda dapat meminta penghapusan data dengan menghubungi tim support kami.</p>

        <h2>6. Hak Anda</h2>
        <ul>
          <li>Meminta akses ke data pribadi Anda.</li>
          <li>Meminta koreksi data yang tidak akurat.</li>
          <li>Meminta penghapusan data (dalam batas yang diizinkan hukum).</li>
        </ul>

        <h2>7. Hubungi Kami</h2>
        <p>Untuk pertanyaan privasi, hubungi kami melalui <Link href="/contact" className="text-[#0047FF] hover:underline">halaman kontak</Link>.</p>
      </article>
    </main>
  );
}
