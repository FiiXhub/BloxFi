import { Metadata } from 'next';
import Link from 'next/link';
import { MessageCircle, Mail, Clock, MapPin, ArrowRight, Phone } from 'lucide-react';
import LegalLayout from '@/components/LegalLayout';

export const metadata: Metadata = {
  title: 'Kontak Support — BloxFi',
  description: 'Hubungi tim support BloxFi 24 jam via WhatsApp. Kami siap membantu pertanyaan, refund, dan kendala transaksi kamu.',
};

export default function ContactPage() {
  const waCs = 'https://wa.me/6281200000000';
  const waLogin = 'https://wa.me/6285157736502';
  const waGamepass = 'https://wa.me/6281239327759';

  return (
    <LegalLayout
      badge="Dukungan Pelanggan"
      title="Kontak Support"
      subtitle="Tim kami siap membantu kamu 7 hari seminggu. Pilih saluran yang paling nyaman untukmu."
      lastUpdated="Desember 2026"
    >
      {/* Response time banner */}
      <div className="mb-8 flex items-center gap-3 rounded-2xl border border-[#BBF7D0] bg-[#F0FDF4] p-4">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#16A34A] text-white">
          <Clock className="h-4 w-4" />
        </div>
        <div>
          <p className="text-sm font-semibold text-[#0F172A]">Waktu Respon Rata-rata: &lt; 10 Menit</p>
          <p className="text-xs text-[#526075]">CS aktif setiap hari, Senin–Minggu pukul 08.00–23.00 WIB</p>
        </div>
      </div>

      {/* WhatsApp channels */}
      <h2 className="mb-4 font-display text-lg font-bold text-[#0F172A]">WhatsApp Customer Service</h2>
      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          {
            href: waCs,
            color: 'from-[#16A34A] to-[#15803D]',
            bg: 'border-[#BBF7D0] hover:border-[#16A34A]',
            icon: <MessageCircle className="h-5 w-5 text-white" />,
            title: 'CS Utama',
            desc: 'Pertanyaan umum, cek status pesanan, informasi layanan',
            tag: 'Semua Pertanyaan',
          },
          {
            href: waLogin,
            color: 'from-[#0047FF] to-[#0031B8]',
            bg: 'border-[#BFDBFE] hover:border-[#0047FF]',
            icon: <MessageCircle className="h-5 w-5 text-white" />,
            title: 'CS Via Login',
            desc: 'Bantuan khusus untuk layanan Robux Via Login (Instan)',
            tag: 'Via Login',
          },
          {
            href: waGamepass,
            color: 'from-[#7C3AED] to-[#5B21B6]',
            bg: 'border-[#DDD6FE] hover:border-[#7C3AED]',
            icon: <MessageCircle className="h-5 w-5 text-white" />,
            title: 'CS Gift Gamepass',
            desc: 'Bantuan untuk layanan Robux Pending 5 Hari & Gift Item',
            tag: 'Pending 5 Hari',
          },
        ].map((cs) => (
          <a
            key={cs.href}
            href={cs.href}
            target="_blank"
            rel="noopener noreferrer"
            className={`group relative flex flex-col rounded-2xl border bg-white p-5 transition-all hover:shadow-md hover:-translate-y-0.5 ${cs.bg}`}
          >
            <div className={`mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${cs.color} shadow-sm`}>
              {cs.icon}
            </div>
            <span className="mb-1 inline-flex w-fit items-center rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-semibold text-[#334155]">
              {cs.tag}
            </span>
            <h3 className="font-display text-base font-bold text-[#0F172A]">{cs.title}</h3>
            <p className="mt-1 text-xs leading-relaxed text-[#526075]">{cs.desc}</p>
            <div className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#0047FF] group-hover:gap-2 transition-all">
              Chat Sekarang <ArrowRight className="h-3 w-3" />
            </div>
          </a>
        ))}
      </div>

      {/* Email & other */}
      <h2 className="mb-4 font-display text-lg font-bold text-[#0F172A]">Saluran Lainnya</h2>
      <div className="mb-8 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex items-start gap-4 rounded-2xl border border-[#DCE4F0] bg-[#F8FAFD] p-5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#DCE4F0] bg-white">
            <Mail className="h-5 w-5 text-[#0047FF]" />
          </div>
          <div>
            <p className="font-semibold text-[#0F172A]">Email Support</p>
            <p className="mt-0.5 text-sm text-[#0047FF]">support@bloxfi.id</p>
            <p className="mt-1 text-xs text-[#94A3B8]">Respon dalam 1×24 jam hari kerja</p>
          </div>
        </div>
        <div className="flex items-start gap-4 rounded-2xl border border-[#DCE4F0] bg-[#F8FAFD] p-5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#DCE4F0] bg-white">
            <MapPin className="h-5 w-5 text-[#0047FF]" />
          </div>
          <div>
            <p className="font-semibold text-[#0F172A]">Wilayah Operasional</p>
            <p className="mt-0.5 text-sm text-[#334155]">Indonesia</p>
            <p className="mt-1 text-xs text-[#94A3B8]">Melayani seluruh Indonesia</p>
          </div>
        </div>
      </div>

      {/* Operating hours detail */}
      <div className="mb-8 overflow-hidden rounded-2xl border border-[#DCE4F0] bg-white">
        <div className="border-b border-[#EEF2F7] bg-[#F8FAFD] px-5 py-3">
          <p className="font-display text-sm font-bold text-[#0F172A]">Jam Operasional Detail</p>
        </div>
        <div className="divide-y divide-[#EEF2F7]">
          {[
            { day: 'Senin – Jumat', hours: '08.00 – 23.00 WIB', status: 'Aktif' },
            { day: 'Sabtu – Minggu', hours: '08.00 – 23.00 WIB', status: 'Aktif' },
            { day: 'Hari Libur Nasional', hours: '10.00 – 20.00 WIB', status: 'Terbatas' },
          ].map((row) => (
            <div key={row.day} className="flex items-center justify-between px-5 py-3">
              <div>
                <p className="text-sm font-medium text-[#0F172A]">{row.day}</p>
                <p className="text-xs text-[#526075]">{row.hours}</p>
              </div>
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                row.status === 'Aktif' ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-[#FEF9C3] text-[#854D0E]'
              }`}>
                {row.status}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* FAQ link */}
      <div className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-display text-sm font-bold text-[#0F172A]">Punya pertanyaan umum?</p>
            <p className="mt-1 text-xs text-[#526075]">Cek halaman FAQ kami — mungkin pertanyaanmu sudah terjawab di sana.</p>
          </div>
          <Link
            href="/faq"
            className="shrink-0 inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#0047FF] px-4 text-xs font-semibold text-white hover:bg-[#0031B8] transition-colors"
          >
            Lihat FAQ <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </LegalLayout>
  );
}
