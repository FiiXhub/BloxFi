import { Metadata } from 'next';
import Link from 'next/link';
import { ShieldCheck, Zap, Users, Star } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Tentang Kami — BloxFi',
  description: 'BloxFi adalah platform top-up Robux terpercaya di Indonesia. Legal, cepat, dan aman.',
};

export default function AboutPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0047FF] hover:underline mb-6 block">
        ← Kembali ke Beranda
      </Link>

      <div className="space-y-10">
        {/* Hero */}
        <div className="text-center">
          <h1 className="font-display text-4xl font-bold text-[#0F172A] mb-3">
            Tentang BloxFi
          </h1>
          <p className="text-lg text-[#526075] max-w-xl mx-auto leading-relaxed">
            Platform top-up Robux terpercaya di Indonesia — legal, cepat, dan harga terjangkau.
          </p>
        </div>

        {/* Values */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {[
            {
              icon: ShieldCheck,
              title: 'Legal & Aman',
              desc: 'Semua transaksi menggunakan metode resmi Roblox. Data kamu terenkripsi dan tidak pernah disalahgunakan.',
              color: 'text-[#16A34A] bg-[#F0FDF4]',
            },
            {
              icon: Zap,
              title: 'Proses Cepat',
              desc: 'Pengiriman Robux diproses oleh tim berpengalaman dalam hitungan menit hingga 60 menit.',
              color: 'text-[#D97706] bg-[#FFFBEB]',
            },
            {
              icon: Users,
              title: 'Layanan Pelanggan',
              desc: 'CS aktif setiap hari pukul 08.00–23.00 WIB siap membantu kamu melalui WhatsApp.',
              color: 'text-[#0047FF] bg-[#EFF6FF]',
            },
            {
              icon: Star,
              title: 'Harga Terjangkau',
              desc: 'Harga Robux kompetitif dengan pilihan nominal mulai 25 R$ hingga 10.000 R$.',
              color: 'text-[#7C3AED] bg-[#F5F3FF]',
            },
          ].map(({ icon: Icon, title, desc, color }) => (
            <div key={title} className="rounded-2xl border border-[#DCE4F0] bg-white p-5">
              <div className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${color} mb-3`}>
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="font-display text-base font-bold text-[#0F172A] mb-1">{title}</h3>
              <p className="text-sm text-[#526075] leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>

        {/* Story */}
        <div className="rounded-2xl border border-[#DCE4F0] bg-white p-6">
          <h2 className="font-display text-xl font-bold text-[#0F172A] mb-3">Cerita Kami</h2>
          <p className="text-sm text-[#334155] leading-relaxed">
            BloxFi didirikan dengan satu misi: membuat top-up Robux menjadi mudah, aman, dan terpercaya untuk semua pemain Roblox di Indonesia. Kami memahami tantangan yang dihadapi pemain — mulai dari harga yang tidak transparan, proses yang rumit, hingga kekhawatiran soal keamanan akun.
          </p>
          <p className="mt-3 text-sm text-[#334155] leading-relaxed">
            Dengan tim yang berpengalaman dan sistem keamanan berlapis, kami hadir untuk memberikan pengalaman top-up yang menyenangkan dan tanpa khawatir. Kepercayaan Anda adalah prioritas utama kami.
          </p>
        </div>

        {/* CTA */}
        <div className="text-center">
          <Link
            href="/"
            className="inline-flex h-12 items-center gap-2 rounded-xl bg-[#0047FF] px-6 font-display font-semibold text-white hover:bg-[#0031B8] transition-colors"
          >
            Mulai Top-Up Sekarang
          </Link>
        </div>
      </div>
    </main>
  );
}
