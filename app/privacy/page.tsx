import { Metadata } from 'next';
import Link from 'next/link';
import { Lock, Eye, Database, Share2 } from 'lucide-react';
import LegalLayout, { LegalSection, LegalAlert } from '@/components/LegalLayout';

export const metadata: Metadata = {
  title: 'Kebijakan Privasi — BloxFi',
  description: 'Pelajari bagaimana BloxFi mengumpulkan, menggunakan, dan melindungi data pribadi kamu dengan standar keamanan tertinggi.',
};

export default function PrivacyPage() {
  return (
    <LegalLayout
      badge="Privasi & Keamanan"
      title="Kebijakan Privasi"
      subtitle="Privasi kamu adalah prioritas kami. Kebijakan ini menjelaskan secara transparan bagaimana kami mengelola data yang kamu percayakan kepada kami."
      lastUpdated="Desember 2026"
    >
      {/* Data summary cards */}
      <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { icon: <Lock className="h-4 w-4 text-[#16A34A]" />, label: 'AES-256-GCM', desc: 'Enkripsi data sensitif' },
          { icon: <Eye className="h-4 w-4 text-[#0047FF]" />, label: 'Transparan', desc: 'Tidak ada data tersembunyi' },
          { icon: <Database className="h-4 w-4 text-[#7C3AED]" />, label: 'Indonesia', desc: 'Server lokal Indonesia' },
          { icon: <Share2 className="h-4 w-4 text-[#D97706]" />, label: 'Tidak Dijual', desc: 'Data tidak diperjualbelikan' },
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-[#DCE4F0] bg-[#F8FAFD] p-3 text-center">
            <div className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCE4F0] bg-white">
              {item.icon}
            </div>
            <p className="text-xs font-bold text-[#0F172A]">{item.label}</p>
            <p className="mt-0.5 text-[11px] text-[#526075]">{item.desc}</p>
          </div>
        ))}
      </div>

      <LegalSection number={1} title="Data yang Kami Kumpulkan">
        <p>Kami hanya mengumpulkan data yang benar-benar diperlukan untuk menjalankan layanan:</p>
        <div className="mt-3 space-y-2">
          {[
            { name: 'Username Roblox', purpose: 'Untuk memproses pengiriman Robux ke akun tujuan.', required: true },
            { name: 'Nomor WhatsApp', purpose: 'Untuk mengirimkan notifikasi status pesanan.', required: true },
            { name: 'Alamat Email Orang Tua', purpose: 'Wajib hanya untuk akun pengguna di bawah 18 tahun (verifikasi parental).', required: false },
            { name: 'Data Transaksi', purpose: 'Nomor invoice, jumlah Robux, metode pembayaran, dan timestamp untuk keperluan audit.', required: true },
            { name: 'Data Teknis', purpose: 'Alamat IP dan informasi browser untuk keamanan dan pencegahan penipuan.', required: true },
          ].map((item) => (
            <div key={item.name} className="flex items-start gap-3 rounded-xl border border-[#DCE4F0] p-4">
              <div className="mt-0.5">
                <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${item.required ? 'bg-[#FEE2E2] text-[#991B1B]' : 'bg-[#E0F2FE] text-[#075985]'}`}>
                  {item.required ? 'Wajib' : 'Opsional'}
                </span>
              </div>
              <div className="flex-1">
                <p className="text-sm font-semibold text-[#0F172A]">{item.name}</p>
                <p className="mt-0.5 text-xs text-[#526075]">{item.purpose}</p>
              </div>
            </div>
          ))}
        </div>
        <LegalAlert type="info">
          Kami <strong>tidak pernah</strong> menyimpan nomor kartu kredit, detail rekening bank, atau informasi keuangan sensitif lainnya. Semua transaksi keuangan diproses langsung oleh Tripay.
        </LegalAlert>
      </LegalSection>

      <LegalSection number={2} title="Cara Kami Menggunakan Data">
        <p>Data yang kami kumpulkan digunakan secara ekslusif untuk:</p>
        <ul className="mt-2 space-y-2">
          {[
            'Memproses dan menyelesaikan pesanan Robux atau item game kamu.',
            'Mengirimkan notifikasi status pesanan (konfirmasi, proses, selesai) melalui WhatsApp.',
            'Mendeteksi dan mencegah aktivitas penipuan serta penyalahgunaan layanan.',
            'Memverifikasi identitas untuk keperluan kepatuhan usia (di bawah 18 tahun).',
            'Meningkatkan kualitas layanan dan pengalaman pengguna secara keseluruhan.',
            'Mematuhi kewajiban hukum dan regulasi yang berlaku di Indonesia.',
          ].map((item, i) => (
            <li key={i} className="flex items-start gap-2 text-sm">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0047FF]" />
              {item}
            </li>
          ))}
        </ul>
      </LegalSection>

      <LegalSection number={3} title="Keamanan Data">
        <p>
          Kami menerapkan standar keamanan industri untuk melindungi data kamu:
        </p>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {[
            { title: 'Enkripsi AES-256-GCM', desc: 'Semua data sensitif (password akun, cookie Roblox, API key) dienkripsi menggunakan standar militer AES-256-GCM sebelum disimpan.' },
            { title: 'HTTPS Wajib', desc: 'Semua komunikasi antara browser dan server menggunakan HTTPS dengan HSTS enforced untuk mencegah intersepsi.' },
            { title: 'Parameterized Query', desc: 'Semua query database menggunakan parameterized statements untuk mencegah SQL injection.' },
            { title: 'Rate Limiting', desc: 'Setiap endpoint dilindungi dengan rate limiting untuk mencegah brute force dan serangan DDoS.' },
          ].map((item) => (
            <div key={item.title} className="rounded-xl border border-[#DCE4F0] bg-[#F8FAFD] p-4">
              <p className="text-sm font-semibold text-[#0F172A]">{item.title}</p>
              <p className="mt-1 text-xs text-[#526075]">{item.desc}</p>
            </div>
          ))}
        </div>
        <p className="mt-3">
          Password akun Roblox (untuk layanan Via Login) dienkripsi saat diterima dan dihapus secara permanen setelah transaksi selesai. Kami <strong>tidak pernah</strong> menyimpan password lebih dari yang diperlukan.
        </p>
      </LegalSection>

      <LegalSection number={4} title="Berbagi Data dengan Pihak Ketiga">
        <p>
          Kami hanya berbagi data kamu dengan pihak ketiga yang memang diperlukan untuk menjalankan layanan:
        </p>
        <div className="mt-3 space-y-3">
          {[
            {
              name: 'Tripay',
              role: 'Gateway Pembayaran',
              data: 'Nama pengguna (username Roblox), nomor WhatsApp, nominal transaksi.',
              why: 'Diperlukan untuk memproses pembayaran dan verifikasi transaksi.',
            },
            {
              name: 'Roblox API',
              role: 'Platform Game',
              data: 'Username Roblox untuk verifikasi akun dan pengiriman Robux.',
              why: 'Diperlukan untuk memverifikasi keberadaan akun dan mengirimkan pesanan.',
            },
          ].map((party) => (
            <div key={party.name} className="rounded-xl border border-[#DCE4F0] p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-[#0F172A]">{party.name}</p>
                <span className="rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-xs font-medium text-[#0047FF]">{party.role}</span>
              </div>
              <p className="mt-2 text-xs text-[#526075]"><strong>Data yang dibagikan:</strong> {party.data}</p>
              <p className="mt-1 text-xs text-[#526075]"><strong>Alasan:</strong> {party.why}</p>
            </div>
          ))}
        </div>
        <LegalAlert type="success">
          Kami <strong>tidak pernah menjual, menyewakan, atau menukar</strong> data pribadi kamu kepada pihak ketiga manapun untuk tujuan pemasaran atau komersial.
        </LegalAlert>
      </LegalSection>

      <LegalSection number={5} title="Penyimpanan & Retensi Data">
        <p>Data transaksi disimpan selama minimal <strong>1 tahun</strong> untuk keperluan audit, dukungan pelanggan, dan kepatuhan hukum. Setelah periode ini, data secara berkala dianonimkan atau dihapus.</p>
        <p>Data teknis seperti log server disimpan maksimal 90 hari.</p>
      </LegalSection>

      <LegalSection number={6} title="Hak-Hak Kamu">
        <p>Kamu memiliki hak penuh atas data pribadi kamu:</p>
        <ul className="mt-2 space-y-2">
          {[
            { right: 'Hak Akses', desc: 'Meminta salinan data pribadi yang kami simpan tentang kamu.' },
            { right: 'Hak Koreksi', desc: 'Meminta perbaikan data yang tidak akurat atau tidak lengkap.' },
            { right: 'Hak Penghapusan', desc: 'Meminta penghapusan data kamu, dalam batas yang diizinkan oleh kewajiban hukum.' },
            { right: 'Hak Portabilitas', desc: 'Menerima data kamu dalam format yang dapat dibaca mesin.' },
          ].map((item) => (
            <li key={item.right} className="flex items-start gap-3 rounded-xl border border-[#DCE4F0] p-3">
              <span className="mt-0.5 h-5 w-5 shrink-0 flex items-center justify-center rounded-full bg-[#0047FF] text-white text-[10px] font-bold">✓</span>
              <div>
                <p className="text-sm font-semibold text-[#0F172A]">{item.right}</p>
                <p className="text-xs text-[#526075]">{item.desc}</p>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-3">
          Untuk menggunakan hak-hak di atas, hubungi kami melalui{' '}
          <Link href="/contact" className="font-semibold text-[#0047FF] hover:underline">halaman kontak</Link>.
        </p>
      </LegalSection>

      <LegalSection number={7} title="Cookie & Teknologi Pelacakan">
        <p>
          BloxFi menggunakan cookie teknis yang sangat terbatas, hanya untuk keperluan fungsional seperti menjaga sesi autentikasi admin. Kami tidak menggunakan cookie untuk pelacakan iklan atau analitik pihak ketiga.
        </p>
      </LegalSection>

      <LegalSection number={8} title="Perubahan Kebijakan">
        <p>
          Kami dapat memperbarui kebijakan privasi ini dari waktu ke waktu. Perubahan signifikan akan dikomunikasikan melalui halaman ini. Tanggal pembaruan terakhir selalu tertera di bagian atas dokumen.
        </p>
      </LegalSection>
    </LegalLayout>
  );
}
