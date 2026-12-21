import { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { ShieldCheck, Zap, Users, Star, Award, TrendingUp, Heart } from 'lucide-react';
import LegalLayout from '@/components/LegalLayout';

export const metadata: Metadata = {
  title: 'Tentang Kami — BloxFi',
  description: 'BloxFi adalah platform top-up Robux terpercaya di Indonesia. Legal, cepat, aman, dan transparan sejak awal.',
};

export default function AboutPage() {
  return (
    <LegalLayout
      badge="Profil Perusahaan"
      title="Tentang BloxFi"
      subtitle="Platform top-up Robux terpercaya di Indonesia — dibangun dengan prinsip transparansi, keamanan, dan kepuasan pelanggan sebagai fondasi utama."
      lastUpdated="Desember 2026"
    >
      {/* Stats */}
      <div className="mb-10 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { value: '10.000+', label: 'Transaksi Sukses', icon: <TrendingUp className="h-5 w-5" /> },
          { value: '99.8%', label: 'Tingkat Kepuasan', icon: <Star className="h-5 w-5" /> },
          { value: '24/7', label: 'Layanan Aktif', icon: <Zap className="h-5 w-5" /> },
          { value: '100%', label: 'Legal & Aman', icon: <Award className="h-5 w-5" /> },
        ].map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-[#DCE4F0] bg-gradient-to-br from-white to-[#F8FAFD] p-4 text-center">
            <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#0047FF]">
              {stat.icon}
            </div>
            <p className="font-display text-xl font-bold text-[#0F172A]">{stat.value}</p>
            <p className="mt-0.5 text-xs text-[#526075]">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Mission */}
      <div className="mb-8 overflow-hidden rounded-2xl border border-[#BFDBFE] bg-gradient-to-br from-[#EFF6FF] to-[#F8FAFD] p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0047FF]">
            <Heart className="h-5 w-5 text-white" />
          </div>
          <h2 className="font-display text-xl font-bold text-[#0F172A]">Misi Kami</h2>
        </div>
        <p className="text-base leading-relaxed text-[#334155]">
          Membuat top-up Robux menjadi pengalaman yang <strong>mudah, aman, transparan, dan terpercaya</strong> untuk semua pemain Roblox di Indonesia — tanpa kekhawatiran, tanpa biaya tersembunyi.
        </p>
      </div>

      {/* Values */}
      <h2 className="mb-4 font-display text-xl font-bold text-[#0F172A]">Nilai-Nilai Kami</h2>
      <div className="mb-10 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {[
          {
            icon: <ShieldCheck className="h-6 w-6" />,
            color: 'text-[#16A34A] bg-[#F0FDF4] border-[#BBF7D0]',
            title: 'Legal & Transparan',
            desc: 'Semua transaksi menggunakan metode resmi Roblox. Tidak ada biaya tersembunyi. Harga yang kamu lihat adalah harga yang kamu bayar.',
          },
          {
            icon: <Zap className="h-6 w-6" />,
            color: 'text-[#D97706] bg-[#FFFBEB] border-[#FDE68A]',
            title: 'Cepat & Efisien',
            desc: 'Tim berpengalaman memproses pesanan dalam hitungan menit. Sistem otomatis meminimalkan waktu tunggu kamu.',
          },
          {
            icon: <Users className="h-6 w-6" />,
            color: 'text-[#0047FF] bg-[#EFF6FF] border-[#BFDBFE]',
            title: 'CS yang Responsif',
            desc: 'Tim customer service aktif setiap hari pukul 08.00–23.00 WIB via WhatsApp. Pertanyaan kamu selalu dijawab dengan cepat dan ramah.',
          },
          {
            icon: <Star className="h-6 w-6" />,
            color: 'text-[#7C3AED] bg-[#F5F3FF] border-[#DDD6FE]',
            title: 'Harga Terjangkau',
            desc: 'Harga kompetitif dengan pilihan nominal dari 25 R$ hingga 10.000 R$. Cocok untuk semua jenis pemain Roblox.',
          },
        ].map((val) => (
          <div key={val.title} className={`rounded-2xl border p-5 ${val.color.split(' ').slice(1).join(' ')}`}>
            <div className={`mb-3 inline-flex h-11 w-11 items-center justify-center rounded-xl ${val.color.split(' ')[1]}`}>
              <span className={val.color.split(' ')[0]}>{val.icon}</span>
            </div>
            <h3 className="font-display text-base font-bold text-[#0F172A]">{val.title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[#526075]">{val.desc}</p>
          </div>
        ))}
      </div>

      {/* Story */}
      <div className="mb-8 rounded-2xl border border-[#DCE4F0] bg-white p-6 sm:p-8">
        <h2 className="mb-4 font-display text-xl font-bold text-[#0F172A]">Cerita di Balik BloxFi</h2>
        <div className="space-y-4 text-sm leading-relaxed text-[#334155]">
          <p>
            BloxFi lahir dari kebutuhan nyata komunitas gaming Indonesia. Kami memahami tantangan yang dihadapi pemain Roblox sehari-hari — mulai dari platform top-up yang tidak transparan soal harga, proses yang berbelit-belit, hingga kekhawatiran soal keamanan akun dan data pribadi.
          </p>
          <p>
            Dengan pengalaman di industri gaming dan teknologi keuangan, kami membangun BloxFi dengan prinsip sederhana: <strong>jadilah platform yang kamu sendiri ingin gunakan.</strong> Setiap fitur, setiap kebijakan, dan setiap keputusan bisnis kami didasarkan pada pertanyaan: "Apakah ini adil dan baik untuk pengguna kami?"
          </p>
          <p>
            Hari ini, BloxFi melayani ribuan transaksi dengan tingkat kepuasan yang konsisten tinggi. Kepercayaan pengguna adalah aset terbesar kami, dan kami tidak akan pernah mengambil risiko dengan kepercayaan tersebut.
          </p>
        </div>
      </div>

      {/* Legal compliance */}
      <div className="mb-8 rounded-2xl border border-[#DCE4F0] bg-[#F8FAFD] p-5">
        <h3 className="mb-3 font-display text-sm font-bold text-[#0F172A]">Kepatuhan & Legalitas</h3>
        <div className="space-y-2 text-xs text-[#526075]">
          <p>✓ Pembayaran diproses melalui Tripay — gateway berlisensi Bank Indonesia</p>
          <p>✓ Kebijakan privasi sesuai UU Perlindungan Data Pribadi Indonesia</p>
          <p>✓ Kebijakan perlindungan konsumen sesuai UU No. 8 Tahun 1999</p>
          <p>✓ Tidak berafiliasi dengan Roblox Corporation — beroperasi secara independen</p>
        </div>
      </div>

      {/* CTA */}
      <div className="rounded-2xl bg-gradient-to-r from-[#002EB8] via-[#0041E0] to-[#0052D4] p-6 sm:p-8 text-center">
        <h3 className="font-display text-xl font-bold text-white mb-2">Siap Top-Up Robux?</h3>
        <p className="text-sm text-blue-200 mb-5">Ribuan pemain sudah mempercayai BloxFi. Bergabunglah sekarang.</p>
        <Link
          href="/"
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-white px-6 font-display text-sm font-semibold text-[#0047FF] hover:bg-[#EFF6FF] transition-colors shadow-lg"
        >
          Mulai Top-Up Sekarang
        </Link>
      </div>
    </LegalLayout>
  );
}
