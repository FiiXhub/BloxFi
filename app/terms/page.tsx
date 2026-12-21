import { Metadata } from 'next';
import Link from 'next/link';
import { ShieldCheck, AlertTriangle, Scale, FileText } from 'lucide-react';
import LegalLayout, { LegalSection, LegalAlert } from '@/components/LegalLayout';

export const metadata: Metadata = {
  title: 'Ketentuan Layanan — BloxFi',
  description: 'Baca ketentuan layanan BloxFi sebelum menggunakan platform top-up Robux kami. Transparansi penuh untuk keamanan transaksi kamu.',
};

export default function TermsPage() {
  return (
    <LegalLayout
      badge="Dokumen Legal"
      title="Ketentuan Layanan"
      subtitle="Harap baca ketentuan ini dengan seksama sebelum menggunakan layanan BloxFi. Dengan melakukan transaksi, kamu menyetujui seluruh ketentuan di bawah ini."
      lastUpdated="Desember 2026"
    >
      {/* Quick summary */}
      <div className="mb-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          { icon: <ShieldCheck className="h-4 w-4 text-[#16A34A]" />, label: 'Platform Legal', desc: 'Beroperasi sesuai ketentuan Roblox' },
          { icon: <Scale className="h-4 w-4 text-[#0047FF]" />, label: 'Transparan', desc: 'Harga & biaya ditampilkan jelas' },
          { icon: <FileText className="h-4 w-4 text-[#D97706]" />, label: 'Perlindungan', desc: 'Kebijakan refund tersedia' },
        ].map((item) => (
          <div key={item.label} className="flex items-center gap-3 rounded-xl border border-[#DCE4F0] bg-[#F8FAFD] p-4">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DCE4F0] bg-white">
              {item.icon}
            </div>
            <div>
              <p className="text-xs font-bold text-[#0F172A]">{item.label}</p>
              <p className="text-xs text-[#526075]">{item.desc}</p>
            </div>
          </div>
        ))}
      </div>

      <LegalSection number={1} title="Tentang BloxFi">
        <p>
          <strong>BloxFi</strong> ("Kami", "Platform") adalah platform top-up Robux yang beroperasi secara independen di Indonesia, dapat diakses di <strong>bloxfi.id</strong>. Kami menyediakan layanan pembelian Robux (mata uang virtual dalam game Roblox) melalui metode yang sesuai dengan ketentuan Roblox Corporation.
        </p>
        <LegalAlert type="info">
          <strong>Penting:</strong> BloxFi tidak berafiliasi, disponsori, atau didukung oleh Roblox Corporation. "Roblox" dan "Robux" adalah merek dagang terdaftar dari Roblox Corporation.
        </LegalAlert>
      </LegalSection>

      <LegalSection number={2} title="Penerimaan Ketentuan">
        <p>
          Dengan mengakses atau menggunakan layanan BloxFi, kamu menyatakan telah membaca, memahami, dan menyetujui ketentuan layanan ini. Jika kamu tidak menyetujui ketentuan ini, harap tidak menggunakan layanan kami.
        </p>
        <p>
          Ketentuan ini berlaku untuk semua pengguna layanan BloxFi, termasuk browser, pembeli, dan pihak lain yang mengakses platform.
        </p>
      </LegalSection>

      <LegalSection number={3} title="Kelayakan Pengguna">
        <p>Untuk menggunakan layanan BloxFi, kamu harus memenuhi syarat berikut:</p>
        <ul className="mt-2 space-y-2">
          {[
            'Berusia minimal 13 tahun, atau mendapatkan persetujuan tertulis dari orang tua/wali yang sah.',
            'Pengguna di bawah 18 tahun wajib melampirkan email orang tua/wali untuk keperluan verifikasi parental.',
            'Memiliki akun Roblox yang aktif dan sah.',
            'Mengaktifkan Verifikasi 2 Langkah (2FA) di akun Roblox sebelum melakukan order.',
            'Tidak berada di wilayah yang dilarang oleh hukum setempat untuk melakukan transaksi digital.',
          ].map((item, i) => (
            <li key={i} className="flex items-start gap-2">
              <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0047FF]" />
              {item}
            </li>
          ))}
        </ul>
      </LegalSection>

      <LegalSection number={4} title="Deskripsi Layanan">
        <p>BloxFi menyediakan beberapa jenis layanan top-up Robux:</p>
        <div className="mt-3 space-y-2">
          {[
            { name: 'Robux Via Username', desc: 'Pengiriman Robux langsung ke username Roblox kamu tanpa perlu memberikan password.' },
            { name: 'Robux Pending 5 Hari (Gamepass)', desc: 'Pengiriman Robux melalui mekanisme pembelian Gamepass. Dana tersedia setelah 5 hari proses Roblox.' },
            { name: 'Robux Via Login (Instan)', desc: 'Pengiriman Robux dengan akses sementara ke akun. Proses instan 1–10 menit.' },
            { name: 'Item Dalam Game', desc: 'Pengiriman item game, Gamepass, atau aksesoris Roblox secara gift.' },
          ].map((svc) => (
            <div key={svc.name} className="rounded-xl border border-[#DCE4F0] bg-[#F8FAFD] p-4">
              <p className="font-semibold text-[#0F172A]">{svc.name}</p>
              <p className="mt-0.5 text-[#526075]">{svc.desc}</p>
            </div>
          ))}
        </div>
      </LegalSection>

      <LegalSection number={5} title="Proses Transaksi & Pembayaran">
        <p>
          Semua pembayaran diproses melalui <strong>Tripay</strong>, gateway pembayaran resmi yang telah terdaftar dan diawasi. Kami menerima berbagai metode pembayaran termasuk QRIS, e-wallet (ShopeePay, DANA, OVO), dan transfer bank.
        </p>
        <p>
          Setelah pembayaran dikonfirmasi oleh Tripay, pesanan akan segera diproses oleh tim BloxFi. Estimasi waktu pengiriman bergantung pada jenis layanan yang dipilih.
        </p>
        <LegalAlert type="warning">
          <strong>Perhatian:</strong> Pastikan detail akun Roblox yang dimasukkan sudah benar sebelum melakukan pembayaran. BloxFi tidak bertanggung jawab atas kesalahan informasi yang diinput oleh pengguna.
        </LegalAlert>
      </LegalSection>

      <LegalSection number={6} title="Pembatasan & Larangan">
        <p>Pengguna dilarang untuk:</p>
        <ul className="mt-2 space-y-2">
          {[
            'Menggunakan layanan untuk tujuan penipuan, money laundering, atau aktivitas ilegal lainnya.',
            'Melakukan chargeback tidak valid atau pembalikan pembayaran yang tidak berdasar.',
            'Menyalahgunakan sistem dengan membuat pesanan fiktif atau melakukan manipulasi harga.',
            'Menggunakan bot, skrip otomatis, atau alat pihak ketiga untuk mengakses layanan.',
            'Memindahtangankan atau menjual kembali layanan BloxFi tanpa izin tertulis.',
          ].map((item, i) => (
            <li key={i} className="flex items-start gap-2">
              <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#EF4444]" />
              {item}
            </li>
          ))}
        </ul>
        <p className="mt-3">
          Pelanggaran terhadap ketentuan di atas dapat mengakibatkan pemblokiran akun, pembatalan transaksi, dan/atau tindakan hukum sesuai peraturan yang berlaku.
        </p>
      </LegalSection>

      <LegalSection number={7} title="Tanggung Jawab & Batasan Kewajiban">
        <p>
          BloxFi berupaya memberikan layanan terbaik, namun tidak dapat menjamin ketersediaan layanan 100% tanpa gangguan. Kami tidak bertanggung jawab atas:
        </p>
        <ul className="mt-2 space-y-2">
          {[
            'Keterlambatan atau kegagalan yang disebabkan oleh gangguan server Roblox di luar kendali kami.',
            'Kerugian tidak langsung atau insidental akibat penggunaan layanan.',
            'Perubahan kebijakan dari pihak Roblox Corporation yang mempengaruhi proses pengiriman.',
          ].map((item, i) => (
            <li key={i} className="flex items-start gap-2">
              <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D97706]" />
              {item}
            </li>
          ))}
        </ul>
      </LegalSection>

      <LegalSection number={8} title="Perubahan Ketentuan">
        <p>
          BloxFi berhak memperbarui ketentuan layanan ini kapan saja tanpa pemberitahuan sebelumnya. Perubahan akan berlaku segera setelah dipublikasikan di halaman ini. Tanggal pembaruan terakhir selalu ditampilkan di bagian atas dokumen ini.
        </p>
        <p>
          Penggunaan layanan BloxFi setelah perubahan ketentuan dipublikasikan dianggap sebagai persetujuan terhadap ketentuan terbaru.
        </p>
      </LegalSection>

      <LegalSection number={9} title="Hukum yang Berlaku">
        <p>
          Ketentuan layanan ini diatur oleh dan ditafsirkan sesuai dengan hukum yang berlaku di Republik Indonesia. Setiap sengketa yang timbul akan diselesaikan melalui mekanisme penyelesaian yang disepakati bersama.
        </p>
      </LegalSection>

      <LegalSection number={10} title="Hubungi Kami">
        <p>
          Jika kamu memiliki pertanyaan tentang ketentuan layanan ini, silakan hubungi tim kami melalui:{' '}
          <Link href="/contact" className="font-semibold text-[#0047FF] hover:underline">
            Halaman Kontak Support
          </Link>
        </p>
      </LegalSection>

      <div className="mt-8 rounded-2xl border border-[#DCE4F0] bg-[#F8FAFD] p-5 flex flex-wrap gap-4">
        {[
          { href: '/privacy', label: 'Kebijakan Privasi →' },
          { href: '/refund', label: 'Kebijakan Refund →' },
          { href: '/faq', label: 'FAQ →' },
        ].map((link) => (
          <Link key={link.href} href={link.href} className="text-sm font-semibold text-[#0047FF] hover:underline">
            {link.label}
          </Link>
        ))}
      </div>
    </LegalLayout>
  );
}
