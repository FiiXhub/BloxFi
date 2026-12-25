'use client';

import Image from 'next/image';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  CreditCard,
  Gamepad2,
  Gift,
  KeyRound,
  Link2,
  Loader2,
  Lock,
  MessageCircle,
  PackageCheck,
  Search,
  ShieldCheck,
  UserCheck,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { RobuxIcon } from '@/components/BrandIcons';
import { formatIDR, formatRobux } from '@/lib/pricing';
import type { OrderStatus, ServiceType } from '@/lib/types';

const IOS_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const IOS_SPRING = {
  type: 'spring' as const,
  stiffness: 380,
  damping: 32,
  mass: 0.85,
};

interface GuideStep {
  title: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}

const GUIDE_TABS: Array<{
  id: ServiceType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  note: string;
  steps: GuideStep[];
}> = [
  {
    id: 'robux_username',
    label: 'Via Username',
    icon: UserCheck,
    note: 'Wajib baca aturan Roblox: akun anak/Select wajib punya email orang tua untuk klaim, akun 18+ langsung masuk, dan order di atas 500 Robux wajib aktifkan Verifikasi 2 Langkah (2FA).',
    steps: [
      {
        title: 'Masukkan Username & Cek Akun',
        desc: 'Ketik username Roblox tujuan lalu klik Cek Akun agar avatar dan User ID terverifikasi otomatis.',
        icon: Search,
      },
      {
        title: 'Pilih Nominal atau Custom Kelipatan 25',
        desc: 'Tersedia paket 25 sampai 10.000 Robux, atau pakai kalkulator gabungan kelipatan 25, 50, 100, dan 500.',
        icon: Calculator,
      },
      {
        title: 'Bayar via Midtrans / Tripay',
        desc: 'Selesaikan pembayaran QRIS, E-Wallet, Virtual Account, atau Gerai Retail secara instan.',
        icon: CreditCard,
      },
      {
        title: 'Pengiriman Otomatis dari Akun Premium',
        desc: 'Begitu pembayaran lunas, sistem otomatis mengirim Robux ke akun Anda (estimasi 1-60 menit).',
        icon: Zap,
      },
    ],
  },
  {
    id: 'robux_5hari',
    label: 'Pending 5 Hari',
    icon: Clock,
    note: 'Pastikan Gamepass berada di map publik dan fitur Regional Pricing dalam keadaan nonaktif agar nominal bersih yang diterima akurat.',
    steps: [
      {
        title: 'Pilih Nominal & Lihat Harga Gamepass',
        desc: 'Sistem menghitung otomatis harga Gamepass termasuk potongan pajak 30% dari Roblox.',
        icon: Calculator,
      },
      {
        title: 'Buat Gamepass di Map Publik',
        desc: 'Atur harga Gamepass sesuai angka yang ditampilkan dan matikan Regional Pricing.',
        icon: ShieldCheck,
      },
      {
        title: 'Tempel Link Gamepass & Bayar',
        desc: 'Masukkan link atau ID Gamepass Anda lalu bayar lewat Midtrans atau Tripay.',
        icon: Link2,
      },
      {
        title: 'Pending 5-8 Hari Masuk Saldo',
        desc: 'Sistem membeli Gamepass Anda, dan Robux masuk status pending 5-8 hari sesuai kebijakan Roblox.',
        icon: PackageCheck,
      },
    ],
  },
  {
    id: 'robux_instan',
    label: 'Via Login',
    icon: KeyRound,
    note: 'Melayani kelipatan 80, kelipatan 500, dan paket bundling. Kredensial disimpan terenkripsi dan sangat disarankan mengganti password setelah pesanan selesai.',
    steps: [
      {
        title: 'Pilih Kelipatan 80, 500, atau Bundling',
        desc: 'Tersedia nominal mulai 80 sampai 22.500 Robux serta paket bundling hemat 80 + 500.',
        icon: Calculator,
      },
      {
        title: 'Isi Username & Password Terenkripsi',
        desc: 'Data login dienkripsi di server dan hanya digunakan untuk proses pengisian resmi.',
        icon: Lock,
      },
      {
        title: 'Selesaikan Pembayaran',
        desc: 'Lakukan pembayaran melalui kanal Midtrans atau Tripay pilihan Anda.',
        icon: CreditCard,
      },
      {
        title: 'Masuk Langsung dalam 1-10 Menit',
        desc: 'Robux langsung masuk ke saldo akun tanpa menunggu pending.',
        icon: Zap,
      },
    ],
  },
  {
    id: 'item_game',
    label: 'Item Game',
    icon: Gamepad2,
    note: 'Pastikan nomor WhatsApp Anda aktif agar tim BloxFi dapat menghubungi Anda segera saat pengiriman gift di dalam game.',
    steps: [
      {
        title: 'Filter Judul Game & Pilih Item',
        desc: 'Pilih game seperti Blox Fruits, Dress To Impress, CDID, atau Fisch lalu pilih itemnya.',
        icon: Gamepad2,
      },
      {
        title: 'Verifikasi Username Roblox',
        desc: 'Pastikan username Roblox yang dimasukkan sama persis dengan akun penerima gift.',
        icon: UserCheck,
      },
      {
        title: 'Selesaikan Pembayaran',
        desc: 'Bayar dengan QRIS, E-Wallet, atau Virtual Account secara otomatis.',
        icon: CreditCard,
      },
      {
        title: 'Terima Gift di Dalam Game',
        desc: 'Tim BloxFi mengirim gift langsung di server game sesuai antrean pesanan.',
        icon: Gift,
      },
    ],
  },
];

const STATUS_LABELS: Record<OrderStatus, { text: string; tone: string }> = {
  pending_payment: {
    text: 'Menunggu Pembayaran',
    tone: 'text-[#B45309] bg-[#FEF3C7] border-[#FDE68A]',
  },
  paid: {
    text: 'Dibayar',
    tone: 'text-[#0369A1] bg-[#E0F2FE] border-[#BAE6FD]',
  },
  processing: {
    text: 'Sedang Diproses',
    tone: 'text-[#0047FF] bg-[#EEF4FF] border-[#BFDBFE]',
  },
  completed: {
    text: 'Selesai Terkirim',
    tone: 'text-[#15803D] bg-[#DCFCE7] border-[#BBF7D0]',
  },
  failed: {
    text: 'Gagal',
    tone: 'text-[#B91C1C] bg-[#FEE2E2] border-[#FECACA]',
  },
  cancelled: {
    text: 'Dibatalkan',
    tone: 'text-[#475569] bg-[#F1F5F9] border-[#E2E8F0]',
  },
};

interface TrackedOrder {
  invoiceCode: string;
  serviceType: ServiceType;
  status: OrderStatus;
  robloxUsername: string;
  robuxAmount: number;
  itemName?: string;
  gameName?: string;
  totalAmount: number;
  paymentChannelName: string;
  createdAt: string;
}

export function GuidePageView({
  onBackHome,
  onStartOrder,
}: {
  onBackHome: () => void;
  onStartOrder: (service: ServiceType) => void;
}) {
  const [guideTab, setGuideTab] = useState<ServiceType>('robux_username');
  const activeGuide =
    GUIDE_TABS.find((t) => t.id === guideTab) || GUIDE_TABS[0];

  return (
    <section
      id="cara-beli"
      className="mx-auto max-w-6xl px-3.5 py-4 sm:px-6 sm:py-7 space-y-4"
    >
      {/* Dedicated Vibrant Cara Beli Header */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, ease: IOS_EASE }}
        className="relative overflow-hidden rounded-2xl border border-[#60A5FA] bg-gradient-to-r from-[#0A1638] via-[#0033B8] to-[#0057E7] p-4 sm:p-5 text-white shadow-[0_14px_34px_rgba(0,71,255,0.24)]"
      >
        <div className="pointer-events-none absolute -right-8 -top-8 h-36 w-36 rounded-full bg-[#38BDF8]/25 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-2 right-2 hidden sm:block h-28 w-24">
          <Image
            src="/assets/mascots/mascot-chibi-winter.png"
            alt="BloxFi Panduan"
            fill
            sizes="96px"
            className="object-contain object-bottom drop-shadow-[0_6px_14px_rgba(0,0,0,0.35)]"
          />
        </div>
        <div className="relative z-10 flex flex-col gap-3.5 lg:flex-row lg:items-center lg:justify-between sm:pr-24">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15 border border-white/25 text-white backdrop-blur-xs shadow-sm">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <button
                type="button"
                onClick={onBackHome}
                className="mb-1 inline-flex items-center gap-1 text-xs font-semibold text-[#BAE6FD] hover:text-white hover:underline cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Kembali ke Beranda</span>
              </button>
              <h1 className="font-display text-[22px] sm:text-2xl font-extrabold tracking-tight text-white">
                Cara Beli di BloxFi
              </h1>
              <p className="mt-0.5 text-xs sm:text-[13px] text-white/85">
                Panduan singkat tiap metode pembelian agar transaksi berjalan
                cepat dan aman.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:inline-flex gap-1 rounded-xl border border-[#DCE4F0] bg-[#F8FAFD] p-1">
            {GUIDE_TABS.map((t) => {
              const active = guideTab === t.id;
              const Icon = t.icon;
              return (
                <motion.button
                  key={t.id}
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  transition={IOS_SPRING}
                  onClick={() => setGuideTab(t.id)}
                  className={`relative flex h-9 items-center justify-center gap-1.5 rounded-lg px-3 font-card text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'text-white'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="guideTabActive"
                      transition={IOS_SPRING}
                      className="absolute inset-0 rounded-lg bg-[#0047FF] shadow-xs"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-1.5">
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{t.label}</span>
                  </span>
                </motion.button>
              );
            })}
          </div>
        </div>
      </motion.div>

      {/* Interactive 4-Step Guide Grid */}
      <AnimatePresence mode="wait">
        <motion.div
          key={guideTab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.24, ease: IOS_EASE }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {activeGuide.steps.map((step, index) => {
              const StepIcon = step.icon;
              const stepThemes = [
                'border-[#93C5FD] from-[#EFF6FF] via-white to-[#DBEAFE]/65 shadow-[0_8px_22px_rgba(0,71,255,0.09)]',
                'border-[#C4B5FD] from-[#F5F3FF] via-white to-[#EDE9FE]/70 shadow-[0_8px_22px_rgba(109,40,217,0.09)]',
                'border-[#67E8F9] from-[#ECFEFF] via-white to-[#CFFAFE]/65 shadow-[0_8px_22px_rgba(8,145,178,0.09)]',
                'border-[#6EE7B7] from-[#ECFDF5] via-white to-[#D1FAE5]/65 shadow-[0_8px_22px_rgba(5,150,105,0.09)]',
              ];
              const badgeThemes = [
                'bg-[#0047FF] text-white',
                'bg-[#7C3AED] text-white',
                'bg-[#0891B2] text-white',
                'bg-[#059669] text-white',
              ];
              return (
                <motion.div
                  key={step.title}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.28,
                    delay: index * 0.05,
                    ease: IOS_EASE,
                  }}
                  className={`rounded-2xl border bg-gradient-to-br p-4 transition-transform hover:-translate-y-0.5 ${stepThemes[index % 4]}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white border border-white/80 text-[#0047FF] shadow-xs">
                      <StepIcon className="h-4 w-4" />
                    </div>
                    <span className={`font-mono text-xs font-bold px-2.5 py-0.5 rounded-full shadow-2xs ${badgeThemes[index % 4]}`}>
                      0{index + 1}
                    </span>
                  </div>
                  <h2 className="mt-2.5 font-display text-[15px] font-bold text-[#0F172A] leading-snug">
                    {step.title}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#526075]">
                    {step.desc}
                  </p>
                </motion.div>
              );
            })}
          </div>

          {/* Important Rule & Quick Order CTA Card */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-[#BAE6FD] bg-[#F0F9FF] p-3.5 sm:p-4">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#003EE0]" />
              <div>
                <p className="font-display text-xs font-bold text-[#0C4A6E]">
                  Penting Sebelum Transaksi ({activeGuide.label})
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-[#075985]">
                  {activeGuide.note}
                </p>
              </div>
            </div>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={IOS_SPRING}
              onClick={() => onStartOrder(activeGuide.id)}
              className="inline-flex h-10.5 shrink-0 items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#002EB8] via-[#0041E0] to-[#0052D4] px-4.5 font-display text-xs sm:text-[13px] font-semibold text-white shadow-[0_4px_12px_rgba(0,46,184,0.22)] hover:brightness-105 cursor-pointer whitespace-nowrap"
            >
              <span>Mulai Order {activeGuide.label}</span>
              <ArrowRight className="h-4 w-4" />
            </motion.button>
          </div>
        </motion.div>
      </AnimatePresence>
    </section>
  );
}

export function OrderTrackerView({
  onBackHome,
  whatsappUrl,
  whatsappAdminLogin,
  whatsappAdminGamepass,
}: {
  onBackHome: () => void;
  whatsappUrl?: string;
  whatsappAdminLogin?: string;
  whatsappAdminGamepass?: string;
}) {
  const [invoiceQuery, setInvoiceQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [foundOrder, setFoundOrder] = useState<TrackedOrder | null>(null);
  const [foundOrders, setFoundOrders] = useState<TrackedOrder[]>([]);

  // Order aktif: hanya pending_payment, paid, processing
  const ACTIVE_STATUSES: OrderStatus[] = ['pending_payment', 'paid', 'processing'];

  // Deteksi apakah input adalah invoice code atau username
  const isInvoiceCode = (q: string) => q.startsWith('BF') && q.includes('-');

  async function handleTrack(e: React.FormEvent) {
    e.preventDefault();
    const query = invoiceQuery.trim().toUpperCase();
    if (!query) {
      setError('Masukkan kode invoice atau username Roblox terlebih dahulu.');
      return;
    }

    setLoading(true);
    setError(null);
    setFoundOrder(null);
    setFoundOrders([]);

    try {
      if (isInvoiceCode(query)) {
        // Search by invoice code
        const res = await fetch(`/api/orders/${encodeURIComponent(query)}`);
        const json = (await res.json()) as { order?: TrackedOrder; error?: string };

        if (res.ok && json.order) {
          if (!ACTIVE_STATUSES.includes(json.order.status)) {
            setError(`Pesanan ${json.order.invoiceCode} sudah ${json.order.status === 'completed' ? 'selesai terkirim' : 'dibatalkan/kadaluarsa'}. Hanya pesanan aktif yang ditampilkan. Buat pesanan baru jika diperlukan.`);
            return;
          }
          setFoundOrder(json.order);
        } else {
          setError(json.error || 'Nomor invoice tidak ditemukan atau pesanan sudah tidak aktif.');
        }
      } else {
        // Search by username — gunakan endpoint baru
        const usernameRaw = invoiceQuery.trim().replace(/^@/, '');
        const res = await fetch(`/api/orders/search?username=${encodeURIComponent(usernameRaw)}`);
        const json = (await res.json()) as {
          orders?: TrackedOrder[];
          username?: string;
          message?: string;
          error?: string;
        };

        if (!res.ok) {
          setError(json.error || 'Gagal mencari pesanan.');
          return;
        }

        if (json.orders && json.orders.length > 0) {
          setFoundOrders(json.orders);
        } else {
          setError(json.message || `Tidak ada pesanan aktif untuk @${usernameRaw}.`);
        }
      }
    } catch {
      setError('Gagal menghubungi server. Coba lagi.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section
      id="cek-pesanan"
      className="mx-auto max-w-6xl px-3.5 py-4 sm:px-6 sm:py-7 space-y-4"
    >
      {/* Dedicated Vibrant Royal Blue Cek Pesanan Header */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, ease: IOS_EASE }}
        className="rounded-3xl bg-gradient-to-r from-[#0034CC] via-[#0047FF] to-[#0284C7] p-5 sm:p-6 text-white shadow-[0_18px_40px_-12px_rgba(0,71,255,0.45)]"
      >
        <div className="flex items-start gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/20 border border-white/30 text-white shadow-md">
            <ClipboardCheck className="h-6 w-6" />
          </div>
          <div>
            <button
              type="button"
              onClick={onBackHome}
              className="mb-1 inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-blue-50 hover:bg-white/25 cursor-pointer transition-colors"
            >
              <ArrowLeft className="h-3 w-3" />
              <span>Kembali ke Beranda</span>
            </button>
            <h1 className="font-display text-[22px] sm:text-2xl font-extrabold tracking-tight text-white">
              Cek Status Pesanan
            </h1>
            <p className="mt-0.5 text-xs text-blue-100/95">
              Lacak pembayaran dan status pengiriman Robux atau Item Game Anda
              secara real-time dengan nomor invoice.
            </p>
          </div>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12 items-start">
        {/* Left 7 Columns: Search Form & Live Result */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.32, delay: 0.05, ease: IOS_EASE }}
          className="lg:col-span-7 blx-3d-blue rounded-2xl p-4 sm:p-5"
        >
          <div className="flex items-center gap-2">
            <Search className="h-4.5 w-4.5 text-[#003EE0]" />
            <h2 className="font-display text-base sm:text-[17px] font-bold text-[#0F172A]">
              Cari Nomor Invoice
            </h2>
          </div>
          <p className="mt-1 text-xs sm:text-[13px] text-[#526075]">
            Masukkan kode invoice (BF...) atau username Roblox untuk melihat pesanan aktif. Pesanan selesai/dibatalkan tidak ditampilkan.
          </p>

          <form onSubmit={handleTrack} className="mt-4 space-y-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#526075]" />
              <input
                type="text"
                value={invoiceQuery}
                onChange={(e) => setInvoiceQuery(e.target.value)}
                placeholder="Invoice (BF261216-...) atau Username Roblox"
                className="h-11 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFD] pl-10 pr-3.5 text-[13px] text-[#0F172A] placeholder:text-[#5B6B82] transition-colors focus:border-[#0041E0] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0041E0]/12"
              />
            </div>
            <motion.button
              type="submit"
              whileTap={{ scale: 0.97 }}
              transition={IOS_SPRING}
              disabled={loading}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#002EB8] via-[#0041E0] to-[#0052D4] px-5 font-display text-sm font-semibold text-white shadow-[0_4px_12px_rgba(0,46,184,0.22)] transition-all hover:brightness-105 disabled:opacity-60 cursor-pointer"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ClipboardCheck className="h-4 w-4" />
              )}
              <span>Lacak Pesanan Sekarang</span>
            </motion.button>
          </form>

          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="mt-4 flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#991B1B]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </motion.div>
            )}

            {foundOrder && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.24, ease: IOS_EASE }}
                className="mt-4 rounded-xl border border-[#DCE4F0] bg-[#FAFBFD] p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-sm font-bold text-[#0F172A]">
                    {foundOrder.invoiceCode}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-0.5 text-xs font-semibold ${
                      STATUS_LABELS[foundOrder.status].tone
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {STATUS_LABELS[foundOrder.status].text}
                  </span>
                </div>

                <div className="text-xs sm:text-[13px] text-[#475569] space-y-1.5 border-t border-[#E8EEF7] pt-2.5">
                  <p className="flex items-center justify-between gap-2">
                    <span>Akun Roblox</span>
                    <strong className="text-[#0F172A]">
                      @{foundOrder.robloxUsername}
                    </strong>
                  </p>
                  <p className="flex items-center justify-between gap-2">
                    <span>Pesanan</span>
                    <strong className="inline-flex items-center gap-1 text-[#0F172A]">
                      {foundOrder.itemName ? (
                        `${foundOrder.gameName}: ${foundOrder.itemName}`
                      ) : (
                        <>
                          <RobuxIcon className="h-3.5 w-3.5 text-[#003EE0]" />
                          {formatRobux(foundOrder.robuxAmount)} Robux
                        </>
                      )}
                    </strong>
                  </p>
                  <p className="flex items-center justify-between gap-2">
                    <span>Total Bayar</span>
                    <strong className="text-[#003EE0] tabular-nums">
                      {formatIDR(foundOrder.totalAmount)}
                    </strong>
                  </p>
                </div>

                <Link
                  href={`/invoice/${encodeURIComponent(foundOrder.invoiceCode)}`}
                  className="mt-2 inline-flex h-9.5 w-full items-center justify-center gap-1.5 rounded-lg border border-[#BFDBFE] bg-white px-4 font-display text-xs font-semibold text-[#003EE0] transition-colors hover:bg-[#EEF4FF]"
                >
                  <span>Buka Halaman Invoice Lengkap</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </motion.div>
            )}

            {/* Multiple results from username search */}
            {foundOrders.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.24, ease: IOS_EASE }}
                className="mt-4 space-y-2.5"
              >
                <p className="text-xs font-semibold text-[#526075]">
                  {foundOrders.length} pesanan aktif ditemukan untuk @{foundOrders[0]?.robloxUsername}:
                </p>
                {foundOrders.map((order) => (
                  <div key={order.invoiceCode} className="rounded-xl border border-[#DCE4F0] bg-[#FAFBFD] p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-sm font-bold text-[#0F172A]">{order.invoiceCode}</span>
                      <span className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-0.5 text-xs font-semibold ${STATUS_LABELS[order.status].tone}`}>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {STATUS_LABELS[order.status].text}
                      </span>
                    </div>
                    <div className="text-xs text-[#475569] space-y-1 border-t border-[#E8EEF7] pt-2">
                      <p className="flex items-center justify-between gap-2">
                        <span>Pesanan</span>
                        <strong className="inline-flex items-center gap-1 text-[#0F172A]">
                          {order.itemName ? `${order.gameName}: ${order.itemName}` : <><RobuxIcon className="h-3 w-3 text-[#003EE0]" />{formatRobux(order.robuxAmount)} Robux</>}
                        </strong>
                      </p>
                      <p className="flex items-center justify-between gap-2">
                        <span>Total Bayar</span>
                        <strong className="text-[#003EE0] tabular-nums">{formatIDR(order.totalAmount)}</strong>
                      </p>
                    </div>
                    <Link
                      href={`/invoice/${encodeURIComponent(order.invoiceCode)}`}
                      className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-[#BFDBFE] bg-white px-4 text-xs font-semibold text-[#003EE0] hover:bg-[#EEF4FF] transition-colors"
                    >
                      <span>Buka Invoice</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {/* Right 5 Columns: Status Legend & CS Support */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.32, delay: 0.1, ease: IOS_EASE }}
          className="lg:col-span-5 blx-3d-indigo rounded-2xl p-4 sm:p-5 space-y-3.5"
        >
          <h2 className="font-display text-base sm:text-[17px] font-bold text-[#0F172A]">
            Arti Status Transaksi
          </h2>

          <div className="space-y-2.5 text-xs">
            <div className="flex items-start gap-2.5 rounded-2xl border border-[#FCD34D] bg-gradient-to-r from-[#FEF3C7] to-[#FDE68A]/70 p-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#D97706] text-white shadow-xs">
                <Clock className="h-4 w-4" />
              </div>
              <div>
                <p className="font-display font-bold text-[#78350F]">
                  Menunggu Pembayaran
                </p>
                <p className="text-[#92400E]">
                  Invoice aktif, segera selesaikan transfer di kanal Midtrans
                  atau Tripay.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 rounded-2xl border border-[#7DB4FF] bg-gradient-to-r from-[#DBEAFE] to-[#BFDBFE]/80 p-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0047FF] text-white shadow-xs">
                <Zap className="h-4 w-4" />
              </div>
              <div>
                <p className="font-display font-bold text-[#1E3A8A]">
                  Sedang Diproses Otomatis
                </p>
                <p className="text-[#1E40AF]">
                  Pembayaran diterima dan sistem sedang mengirim Robux / item ke
                  akun tujuan.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 rounded-2xl border border-[#6EE7B7] bg-gradient-to-r from-[#D1FAE5] to-[#A7F3D0]/80 p-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#059669] text-white shadow-xs">
                <CheckCircle2 className="h-4 w-4" />
              </div>
              <div>
                <p className="font-display font-bold text-[#065F46]">
                  Selesai Terkirim
                </p>
                <p className="text-[#047857]">
                  Robux atau Item Game berhasil dikirim. Cek saldo atau pending
                  Roblox Anda.
                </p>
              </div>
            </div>
          </div>

          {whatsappUrl && (
            <div className="border-t border-[#A78BFA]/40 pt-3.5 flex flex-col gap-2">
              <motion.a
                whileTap={{ scale: 0.97 }}
                transition={IOS_SPRING}
                href={whatsappAdminLogin || whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-10.5 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#15803D] to-[#16A34A] px-4 font-display text-xs font-bold text-white shadow-sm hover:brightness-105 transition-all"
              >
                <MessageCircle className="h-4 w-4 text-white" />
                <span>Admin Robux Login</span>
              </motion.a>
              <motion.a
                whileTap={{ scale: 0.97 }}
                transition={IOS_SPRING}
                href={whatsappAdminGamepass || whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-10.5 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#6D28D9] to-[#7C3AED] px-4 font-display text-xs font-bold text-white shadow-sm hover:brightness-105 transition-all"
              >
                <MessageCircle className="h-4 w-4 text-white" />
                <span>Admin Gift Gamepass</span>
              </motion.a>
            </div>
          )}
        </motion.div>
      </div>
    </section>
  );
}
