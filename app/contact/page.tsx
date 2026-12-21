import { Metadata } from 'next';
import Link from 'next/link';
import { MessageCircle, Mail, Clock, MapPin } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Kontak Support — BloxFi',
  description: 'Hubungi tim support BloxFi untuk bantuan top-up Robux, refund, atau pertanyaan lainnya.',
};

export default function ContactPage() {
  const waCs = process.env.NEXT_PUBLIC_WA_CS || 'https://wa.me/6281200000000';
  const waLogin = 'https://wa.me/6285157736502';
  const waGamepass = 'https://wa.me/6281239327759';

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0047FF] hover:underline mb-6 block">
        ← Kembali ke Beranda
      </Link>

      <div className="space-y-8">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#0F172A] mb-2">Kontak Support</h1>
          <p className="text-[#526075]">
            Tim kami siap membantu kamu. Pilih saluran komunikasi yang paling mudah.
          </p>
        </div>

        {/* Contact cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <a
            href={waCs}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-start gap-4 rounded-2xl border border-[#BBF7D0] bg-[#F0FDF4] p-5 hover:border-[#16A34A] transition-colors"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#16A34A] text-white">
              <MessageCircle className="h-5 w-5" />
            </div>
            <div>
              <p className="font-semibold text-[#0F172A]">WhatsApp CS Utama</p>
              <p className="text-sm text-[#526075] mt-0.5">Pertanyaan umum, cek status pesanan</p>
              <p className="text-xs text-[#16A34A] font-medium mt-1">Klik untuk chat →</p>
            </div>
          </a>

          <a
            href={waLogin}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-start gap-4 rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] p-5 hover:border-[#0047FF] transition-colors"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0047FF] text-white">
              <MessageCircle className="h-5 w-5" />
            </div>
            <div>
              <p className="font-semibold text-[#0F172A]">CS Robux Via Login</p>
              <p className="text-sm text-[#526075] mt-0.5">Bantuan khusus layanan Via Login</p>
              <p className="text-xs text-[#0047FF] font-medium mt-1">Klik untuk chat →</p>
            </div>
          </a>

          <a
            href={waGamepass}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-start gap-4 rounded-2xl border border-[#DDD6FE] bg-[#F5F3FF] p-5 hover:border-[#7C3AED] transition-colors"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#7C3AED] text-white">
              <MessageCircle className="h-5 w-5" />
            </div>
            <div>
              <p className="font-semibold text-[#0F172A]">CS Gift Gamepass</p>
              <p className="text-sm text-[#526075] mt-0.5">Bantuan layanan Pending 5 Hari & Gift</p>
              <p className="text-xs text-[#7C3AED] font-medium mt-1">Klik untuk chat →</p>
            </div>
          </a>

          <div className="flex items-start gap-4 rounded-2xl border border-[#DCE4F0] bg-[#FAFBFD] p-5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F1F5F9] text-[#334155]">
              <Mail className="h-5 w-5" />
            </div>
            <div>
              <p className="font-semibold text-[#0F172A]">Email</p>
              <p className="text-sm text-[#526075] mt-0.5">support@bloxfi.id</p>
              <p className="text-xs text-[#94A3B8] mt-1">Respon dalam 1×24 jam kerja</p>
            </div>
          </div>
        </div>

        {/* Info */}
        <div className="rounded-2xl border border-[#DCE4F0] bg-white p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#0047FF]" />
            <span className="text-sm font-semibold text-[#0F172A]">Jam Operasional CS</span>
          </div>
          <p className="text-sm text-[#526075]">Senin – Minggu, 08.00 – 23.00 WIB</p>

          <div className="flex items-center gap-2 mt-3">
            <MapPin className="h-4 w-4 text-[#0047FF]" />
            <span className="text-sm font-semibold text-[#0F172A]">Lokasi Operasional</span>
          </div>
          <p className="text-sm text-[#526075]">Indonesia</p>
        </div>

        {/* Legal links */}
        <div className="flex flex-wrap gap-4 text-sm text-[#526075]">
          <Link href="/terms" className="hover:text-[#0047FF] hover:underline">Ketentuan Layanan</Link>
          <Link href="/privacy" className="hover:text-[#0047FF] hover:underline">Kebijakan Privasi</Link>
          <Link href="/refund" className="hover:text-[#0047FF] hover:underline">Kebijakan Refund</Link>
          <Link href="/about" className="hover:text-[#0047FF] hover:underline">Tentang Kami</Link>
        </div>
      </div>
    </main>
  );
}
