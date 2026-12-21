'use client';

import { useState } from 'react';
import { ChevronDown, MessageCircle, ArrowRight, FileText, ShoppingCart, Zap, Wrench, Shield } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import Link from 'next/link';
import LegalLayout from '@/components/LegalLayout';

const FAQ_CATEGORIES = [
  {
    id: 'umum',
    label: 'Umum',
    icon: FileText,
    items: [
      {
        q: 'Apa itu BloxFi?',
        a: 'BloxFi adalah platform top-up Robux terpercaya di Indonesia. Kami menyediakan layanan pembelian Robux (mata uang virtual dalam game Roblox) dengan proses yang cepat, aman, dan transparan melalui berbagai metode pembayaran resmi.',
      },
      {
        q: 'Apakah BloxFi legal dan aman?',
        a: 'Ya, BloxFi beroperasi secara legal di Indonesia. Semua transaksi keuangan diproses melalui Tripay, gateway pembayaran berlisensi Bank Indonesia. Data kamu dienkripsi menggunakan standar AES-256-GCM. BloxFi adalah platform independen dan tidak berafiliasi langsung dengan Roblox Corporation.',
      },
      {
        q: 'Berapa lama pengiriman Robux?',
        a: 'Estimasi waktu tergantung jenis layanan: Via Username (1–60 menit), Pending 5 Hari via Gamepass (5–8 hari setelah pembayaran), Robux Instan Via Login (1–10 menit). Tim kami aktif 08.00–23.00 WIB setiap hari.',
      },
      {
        q: 'Apakah akun Roblox saya aman?',
        a: 'Untuk layanan Via Username, kamu tidak perlu memberikan password sama sekali — cukup username saja. Untuk layanan Via Login, password dienkripsi dan dihapus permanen setelah transaksi selesai. Kami juga tidak pernah mengubah password, email, atau data akun kamu.',
      },
    ],
  },
  {
    id: 'pembelian',
    label: 'Pembelian',
    icon: ShoppingCart,
    items: [
      {
        q: 'Berapa nominal Robux minimum yang bisa dibeli?',
        a: 'Minimum pembelian adalah 25 Robux (Rp 4.500). Tersedia pilihan nominal dari 25 R$ hingga 10.000 R$, dengan opsi custom kelipatan 25 untuk nominal khusus.',
      },
      {
        q: 'Metode pembayaran apa yang tersedia?',
        a: 'Kami menerima pembayaran melalui Tripay: QRIS (semua e-wallet & mobile banking), ShopeePay, DANA, OVO, Mandiri Virtual Account, dan Alfamart/Alfamidi. Semua pembayaran aman dan terverifikasi.',
      },
      {
        q: 'Apa itu Verifikasi 2 Langkah (2FA) dan mengapa wajib?',
        a: 'Verifikasi 2 Langkah (2FA) adalah fitur keamanan Roblox yang menambahkan lapisan perlindungan ekstra ke akun kamu. Aktifkan di Pengaturan Roblox → Keamanan → Tautkan ke Gmail atau Authenticator. 2FA wajib untuk semua order Via Username guna melindungi keamanan akun kamu selama dan setelah proses pengiriman.',
      },
      {
        q: 'Apakah ada biaya tambahan?',
        a: 'Ya, setiap metode pembayaran memiliki biaya admin yang berbeda (tercantum jelas di halaman checkout). Tidak ada biaya tersembunyi. Biaya yang kamu lihat sebelum konfirmasi adalah total yang harus dibayar.',
      },
      {
        q: 'Bagaimana cara cek status pesanan saya?',
        a: 'Simpan nomor invoice kamu (contoh: BF261220-XXXXXX). Masuk ke bloxfi.id → klik "Cek Pesanan" → masukkan nomor invoice. Status akan diperbarui secara otomatis.',
      },
    ],
  },
  {
    id: 'layanan',
    label: 'Jenis Layanan',
    icon: Zap,
    items: [
      {
        q: 'Apa perbedaan Via Username vs Pending 5 Hari?',
        a: 'Via Username: Robux langsung dikirim ke username kamu dalam 1–60 menit, tanpa perlu password. | Pending 5 Hari: Menggunakan mekanisme Gamepass. Kamu perlu membuat Gamepass dengan harga yang kami tentukan, lalu kami beli Gamepass tersebut. Robux tersedia setelah 5 hari proses Roblox. Metode ini lebih hemat.',
      },
      {
        q: 'Apa itu layanan Robux Via Login?',
        a: 'Layanan Via Login memungkinkan pengiriman Robux yang lebih cepat (1–10 menit) dengan memberikan akses sementara ke akun Roblox kamu. Admin kami login, proses top-up, lalu keluar. Password kamu dienkripsi dan dihapus permanen setelah selesai.',
      },
      {
        q: 'Apakah ada syarat khusus untuk akun di bawah 18 tahun?',
        a: 'Ya. Akun Roblox di bawah 18 tahun (Kids/Select account) memerlukan verifikasi email orang tua/wali. Kamu perlu mengisi email orang tua saat checkout. BloxFi memastikan kepatuhan terhadap kebijakan perlindungan anak Roblox.',
      },
      {
        q: 'Item game apa saja yang tersedia?',
        a: 'Kami menyediakan berbagai Gamepass dan item untuk game populer seperti Blox Fruits, Dress to Impress, Car Driving Indonesia, Fisch, dan lainnya. Cek menu "Item Game" di halaman utama untuk daftar lengkapnya.',
      },
    ],
  },
  {
    id: 'masalah',
    label: 'Masalah & Refund',
    icon: Wrench,
    items: [
      {
        q: 'Robux saya belum masuk padahal sudah bayar. Apa yang harus dilakukan?',
        a: 'Jangan panik. Pertama, cek status pesanan di halaman invoice kamu. Jika status masih "Diproses", berarti tim kami sedang bekerja. Jika lebih dari estimasi waktu, hubungi CS kami via WhatsApp dengan menyertakan nomor invoice kamu.',
      },
      {
        q: 'Bagaimana cara mengajukan refund?',
        a: 'Hubungi CS kami via WhatsApp dalam 24 jam setelah batas estimasi pengiriman. Sertakan nomor invoice dan bukti pembayaran. Tim kami akan memproses dalam 1×24 jam hari kerja. Lihat halaman Kebijakan Refund untuk detail lengkap.',
      },
      {
        q: 'Saya memasukkan username Roblox yang salah. Bisa dibatalkan?',
        a: 'Jika pesanan belum diproses (status masih "Menunggu Bayar" atau baru "Dibayar"), segera hubungi CS kami untuk pembatalan. Jika Robux sudah terkirim ke username yang salah, refund tidak dapat diberikan — ini adalah tanggung jawab pengguna untuk memastikan keakuratan data.',
      },
      {
        q: 'Transaksi saya gagal tapi uang sudah terpotong?',
        a: 'Pembayaran yang gagal biasanya dikembalikan otomatis oleh Tripay dalam 1–3 hari kerja ke saldo/rekening asalmu. Jika tidak dikembalikan dalam 5 hari kerja, hubungi CS kami dengan bukti pembayaran.',
      },
    ],
  },
  {
    id: 'akun',
    label: 'Akun & Keamanan',
    icon: Shield,
    items: [
      {
        q: 'Apakah akun Roblox saya bisa dibanned karena menggunakan BloxFi?',
        a: 'Risiko ban sangat rendah karena kami menggunakan metode resmi Roblox (pengiriman melalui mekanisme resmi). Namun, untuk keamanan maksimal, selalu aktifkan 2FA di akun Roblox kamu dan hindari berbagi akun dengan siapapun.',
      },
      {
        q: 'Data saya aman di BloxFi?',
        a: 'Ya. Kami menggunakan enkripsi AES-256-GCM untuk semua data sensitif, HTTPS wajib di seluruh platform, dan tidak pernah menjual data ke pihak ketiga. Password akun hanya disimpan sementara dalam bentuk terenkripsi dan dihapus setelah transaksi selesai.',
      },
      {
        q: 'Apakah BloxFi menyimpan password akun Roblox saya?',
        a: 'Untuk layanan Via Login, password kamu dienkripsi saat diterima dan dihapus permanen setelah transaksi selesai. Tidak ada seorangpun di tim kami yang dapat melihat password kamu dalam bentuk plain text. Lihat Kebijakan Privasi untuk detail teknis enkripsi.',
      },
    ],
  },
];

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-[#EEF2F7] last:border-0">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between gap-4 py-4 text-left"
      >
        <span className="text-sm font-semibold text-[#0F172A] leading-snug">{q}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#526075] transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <p className="pb-4 text-sm leading-relaxed text-[#526075]">{a}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function FaqPage() {
  const [activeCategory, setActiveCategory] = useState('umum');

  return (
    <LegalLayout
      badge="Pusat Bantuan"
      title="FAQ — Pertanyaan Umum"
      subtitle="Temukan jawaban atas pertanyaan yang paling sering ditanyakan oleh pelanggan kami. Tersusun rapi berdasarkan kategori untuk kemudahan kamu."
      lastUpdated="Desember 2026"
    >
      {/* Category tabs */}
      <div className="mb-6 flex flex-wrap gap-2">
        {FAQ_CATEGORIES.map((cat) => {
          const IconComp = cat.icon;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold transition-all cursor-pointer ${
                activeCategory === cat.id
                  ? 'bg-[#0047FF] text-white shadow-[0_4px_12px_rgba(0,71,255,0.25)]'
                  : 'border border-[#DCE4F0] bg-white text-[#526075] hover:border-[#0047FF]/30 hover:text-[#0047FF]'
              }`}
            >
              <IconComp className="h-3.5 w-3.5" />
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* FAQ items */}
      <AnimatePresence mode="wait">
        {FAQ_CATEGORIES.filter((c) => c.id === activeCategory).map((cat) => {
          const IconComp = cat.icon;
          return (
          <motion.div
            key={cat.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="rounded-2xl border border-[#DCE4F0] bg-white overflow-hidden"
          >
            <div className="border-b border-[#EEF2F7] bg-[#F8FAFD] px-6 py-3">
              <p className="font-display text-sm font-bold text-[#0F172A] flex items-center gap-2">
                <IconComp className="h-4 w-4 text-[#0047FF]" />
                {cat.label} — {cat.items.length} pertanyaan
              </p>
            </div>
            <div className="px-6">
              {cat.items.map((item) => (
                <FaqItem key={item.q} q={item.q} a={item.a} />
              ))}
            </div>
          </motion.div>
          );
        })}
      </AnimatePresence>

      {/* Still need help */}
      <div className="mt-8 overflow-hidden rounded-2xl border border-[#DCE4F0] bg-gradient-to-br from-[#EFF6FF] to-[#F8FAFD] p-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0047FF]">
              <MessageCircle className="h-5 w-5 text-white" />
            </div>
            <div>
              <p className="font-display text-base font-bold text-[#0F172A]">
                Tidak menemukan jawaban?
              </p>
              <p className="mt-0.5 text-sm text-[#526075]">
                Tim CS kami siap membantu langsung via WhatsApp dalam hitungan menit.
              </p>
            </div>
          </div>
          <Link
            href="/contact"
            className="shrink-0 inline-flex h-10 items-center gap-2 rounded-xl bg-[#0047FF] px-5 text-sm font-semibold text-white hover:bg-[#0031B8] transition-colors shadow-sm"
          >
            Hubungi CS <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </LegalLayout>
  );
}
