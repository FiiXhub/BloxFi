'use client';

import { useState } from 'react';
import Image from 'next/image';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Clock,
  CreditCard,
  Gamepad2,
  Gift,
  KeyRound,
  Megaphone,
  ShieldCheck,
  Sparkles,
  Tag,
  Truck,
  UserCheck,
  Wallet,
  Zap,
} from 'lucide-react';
import heroMascot from '@/src/assets/images/bloxfii_hero_mascot_1797426882060.jpg';
import { RobuxIcon } from '@/components/BrandIcons';
import { RobuxCoin3D } from '@/components/RobuxPackageCard';
import type { StorefrontTab } from '@/lib/navigation';
import { formatIDR, formatRobux } from '@/lib/pricing';
import type { PublicStorefrontData, ServiceType } from '@/lib/types';

export interface QuickPickTarget {
  service: ServiceType;
  packageId?: string;
  itemId?: string;
}

interface HeroBentoProps {
  data: PublicStorefrontData;
  activeService: ServiceType;
  onOpenService: (service: ServiceType) => void;
  onQuickPick: (target: QuickPickTarget) => void;
  onNavigate?: (tab: StorefrontTab, service?: ServiceType) => void;
}

const IOS_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const IOS_SPRING = {
  type: 'spring' as const,
  stiffness: 340,
  damping: 32,
  mass: 0.9,
};

export default function HeroBento({
  data,
  activeService,
  onOpenService,
  onQuickPick,
  onNavigate,
}: HeroBentoProps) {
  const [prefSpeed, setPrefSpeed] = useState<'fast' | 'cheap'>('fast');
  const [prefPassword, setPrefPassword] = useState<'allow' | 'no'>('no');

  const recommendedService: ServiceType =
    prefPassword === 'allow' && prefSpeed === 'fast'
      ? 'robux_instan'
      : prefSpeed === 'cheap'
        ? 'robux_5hari'
        : 'robux_username';

  const openServicePage = (service: ServiceType) => {
    onOpenService(service);
  };

  const inStockItems = data.gameItems.filter((i) => i.inStock);

  // 4 Quick Nominal Chips for the Hero Bento (real live packages from DB)
  const heroQuickPackages = [25, 100, 500, 1000]
    .map((amt) => data.packages.robux_username.find((p) => p.robux === amt))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  const quickNominalChips =
    heroQuickPackages.length >= 2
      ? heroQuickPackages.slice(0, 4)
      : data.packages.robux_username.slice(0, 4);

  const rateMulaiLabel = (() => {
    const mode = data.rateDisplayMode || 'auto';
    if (mode === 'custom' && data.rateDisplayCustomText?.trim()) {
      return data.rateDisplayCustomText.trim();
    }
    if (mode === 'robux_username_25') return `${formatIDR(data.usernameRates.rate25)} / 25 R$`;
    if (mode === 'robux_username_100') return `${formatIDR(data.usernameRates.rate100)} / 100 R$`;
    if (mode === 'robux_5hari') return `${formatIDR(data.gamepassRatePer100)} / 100 R$`;
    if (mode === 'robux_instan_80') return `${formatIDR(data.instanRates.rate80)} / 80 R$`;
    if (mode === 'robux_instan_500') return `${formatIDR(data.instanRates.rate500)} / 500 R$`;
    if (data.serviceAvailability.robux_5hari) return `${formatIDR(data.gamepassRatePer100)} / 100 R$`;
    if (data.serviceAvailability.robux_username) return `${formatIDR(data.usernameRates.rate100)} / 100 R$`;
    if (data.serviceAvailability.robux_instan) return `${formatIDR(data.instanRates.rate80)} / 80 R$`;
    return 'Stok Sedang Habis';
  })();

  const serviceCards: Array<{
    id: ServiceType;
    title: string;
    subtitle: string;
    badge: string;
    badgeClass: string;
    cardGradient: string;
    cardBorder: string;
    cardShadow: string;
    ctaClass: string;
    rateLabel: string;
    showRobuxIcon: boolean;
    eta: string;
    prep: string;
    characterImg: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'robux_username',
      title: 'Robux Via Username',
      subtitle: 'Tanpa kata sandi',
      badge: 'Paling banyak dipilih',
      badgeClass: 'bg-white/95 text-[#0047FF] border-[#BFDBFE]',
      cardGradient: 'from-[#E6F1FF] via-[#F2F7FF] to-[#D4E7FF]',
      cardBorder: 'border-[#93C5FD] hover:border-[#0047FF]',
      cardShadow: 'shadow-[0_18px_38px_-14px_rgba(0,71,255,0.26)] hover:shadow-[0_24px_46px_-14px_rgba(0,71,255,0.34)]',
      ctaClass: 'bg-gradient-to-r from-[#003BFF] to-[#0077FF] text-white',
      rateLabel: `${formatIDR(data.usernameRates.rate25)} / 25 R$`,
      showRobuxIcon: true,
      eta: '± 1–15 Menit',
      prep: 'Username Roblox saja',
      characterImg: '/assets/cards/card-username.jpg',
      icon: UserCheck,
    },
    {
      id: 'robux_5hari',
      title: 'Robux Pending 5 Hari',
      subtitle: 'Via Gamepass, lebih hemat',
      badge: 'Paling hemat',
      badgeClass: 'bg-white/95 text-[#6D28D9] border-[#DDD6FE]',
      cardGradient: 'from-[#F1ECFF] via-[#F8F5FF] to-[#E2D8FF]',
      cardBorder: 'border-[#C4B5FD] hover:border-[#7C3AED]',
      cardShadow: 'shadow-[0_18px_38px_-14px_rgba(124,58,237,0.24)] hover:shadow-[0_24px_46px_-14px_rgba(124,58,237,0.32)]',
      ctaClass: 'bg-gradient-to-r from-[#6D28D9] to-[#8B5CF6] text-white',
      rateLabel: `${formatIDR(data.gamepassRatePer100)} / 100 R$`,
      showRobuxIcon: true,
      eta: '5–8 Hari',
      prep: 'Pilih Gamepass otomatis',
      characterImg: '/assets/cards/card-gamepass.jpg',
      icon: Clock,
    },
    {
      id: 'robux_instan',
      title: 'Robux Via Login',
      subtitle: 'Langsung masuk saldo',
      badge: 'Tercepat & Instan',
      badgeClass: 'bg-white/95 text-[#047857] border-[#A7F3D0]',
      cardGradient: 'from-[#E3FBF1] via-[#F0FDF8] to-[#C6F6E2]',
      cardBorder: 'border-[#6EE7B7] hover:border-[#059669]',
      cardShadow: 'shadow-[0_18px_38px_-14px_rgba(5,150,105,0.24)] hover:shadow-[0_24px_46px_-14px_rgba(5,150,105,0.32)]',
      ctaClass: 'bg-gradient-to-r from-[#059669] to-[#10B981] text-white',
      rateLabel: `${formatIDR(data.instanRates.rate80)} / 80 R$`,
      showRobuxIcon: true,
      eta: '1–10 Menit',
      prep: 'Username & Password (AES-256)',
      characterImg: '/assets/cards/card-login.jpg',
      icon: KeyRound,
    },
    {
      id: 'item_game',
      title: 'Item Dalam Game',
      subtitle: 'Gift Gamepass & item',
      badge: 'Populer',
      badgeClass: 'bg-white/95 text-[#B45309] border-[#FDE68A]',
      cardGradient: 'from-[#FFF4DA] via-[#FFF9EB] to-[#FDE6B0]',
      cardBorder: 'border-[#FCD34D] hover:border-[#D97706]',
      cardShadow: 'shadow-[0_18px_38px_-14px_rgba(217,119,6,0.24)] hover:shadow-[0_24px_46px_-14px_rgba(217,119,6,0.32)]',
      ctaClass: 'bg-gradient-to-r from-[#D97706] to-[#F59E0B] text-white',
      rateLabel: `${inStockItems.length} Item Ready`,
      showRobuxIcon: false,
      eta: 'Gift Langsung',
      prep: 'Grup Tiket WA Otomatis',
      characterImg: '/assets/cards/card-items.jpg',
      icon: Gamepad2,
    },
  ];

  const recommendedCard =
    serviceCards.find((c) => c.id === recommendedService) ?? serviceCards[0];

  return (
    <section
      id="beranda"
      className="mx-auto max-w-6xl px-3.5 pt-3.5 pb-4 sm:px-6 sm:pt-5 space-y-5"
    >
      <div className="blx-mesh-bg" aria-hidden="true" />

      {/* Slim Announcement Bar */}
      {data.announcement && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: IOS_EASE }}
          className="flex flex-nowrap items-center justify-between gap-2 rounded-2xl bg-gradient-to-r from-[#0A1F66] via-[#0047FF] to-[#0284C7] px-3.5 py-2.5 sm:px-4.5 text-xs text-white shadow-[0_12px_28px_-10px_rgba(0,71,255,0.45)]"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white/15">
              <Megaphone className="h-3.5 w-3.5 text-cyan-200" />
            </span>
            <p className="font-medium truncate">{data.announcement}</p>
          </div>
          {data.whatsappUrl && (
            <motion.a
              whileTap={{ scale: 0.96 }}
              href={data.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-7 items-center rounded-full bg-white px-3 font-display text-xs font-bold text-[#0034CC] transition-colors hover:bg-[#EFF6FF] whitespace-nowrap shrink-0 shadow-xs"
            >
              Hubungi Admin
            </motion.a>
          )}
        </motion.div>
      )}

      {/* ─── FLAGSHIP 2-COLUMN HERO BENTO (ByToblox × BloxFi Royal Blue) ─── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-stretch">
        {/* Left 7 Cols: Vibrant Sky-to-Royal-Blue Main Top Up Card */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: IOS_EASE }}
          className="lg:col-span-7 relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#29A3FF] via-[#0055FF] to-[#0034CC] p-5 sm:p-7 text-white shadow-[0_24px_56px_-16px_rgba(0,71,255,0.48)] flex flex-col justify-between"
        >
          {/* Ambient Light Flares */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-cyan-300/30 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-12 -bottom-16 h-56 w-56 rounded-full bg-indigo-400/30 blur-3xl"
          />

          <div className="relative z-10 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
            <div className="sm:col-span-8 space-y-3">
              <div className="inline-flex flex-wrap items-center gap-1.5 rounded-full bg-white/15 border border-white/25 backdrop-blur-md px-3 py-1 text-[11px] font-semibold text-white">
                <Zap className="h-3 w-3 text-yellow-300" />
                <span>{data.domain}</span>
                <span className="opacity-50">·</span>
                <span>Otomatis 24 Jam</span>
                <span className="opacity-50">·</span>
                <span>Legal 100%</span>
              </div>

              <div>
                <h1 className="font-display text-[1.75rem] sm:text-[2.25rem] font-extrabold leading-[1.1] tracking-tight text-white drop-shadow-[0_2px_10px_rgba(0,25,110,0.3)]">
                  Top up Robux sekarang!
                </h1>
                <p className="mt-1.5 text-xs sm:text-sm font-medium text-blue-50/95">
                  Cukup isi username. Tanpa password. Rate mulai{' '}
                  <strong className="text-white underline decoration-cyan-300/80 underline-offset-2">
                    {rateMulaiLabel}
                  </strong>
                  .
                </p>
              </div>

              {/* 4 Crisp White Quick Nominal Chips */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                {quickNominalChips.map((pkg) => (
                  <motion.button
                    key={pkg.id}
                    type="button"
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.97 }}
                    transition={IOS_SPRING}
                    onClick={() =>
                      onQuickPick({ service: 'robux_username', packageId: pkg.id })
                    }
                    className="group flex items-center gap-2 rounded-2xl bg-white px-3 py-2 text-left text-[#0F172A] shadow-[0_8px_20px_-6px_rgba(0,25,100,0.3)] transition-all hover:bg-[#F0F7FF] cursor-pointer"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] border border-[#DBEAFE]">
                      <RobuxCoin3D className="h-5 w-5" sizes="20px" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-display text-xs sm:text-[13px] font-extrabold text-[#0F172A] leading-tight tabular-nums">
                        {formatRobux(pkg.robux)} R$
                      </p>
                      <p className="text-[11px] font-semibold text-[#0047FF] tabular-nums truncate">
                        {formatIDR(pkg.price)}
                      </p>
                    </div>
                  </motion.button>
                ))}
              </div>

              {/* Primary Dark Navy Pill CTA + Live Stock Badge */}
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  transition={IOS_SPRING}
                  onClick={() => openServicePage('robux_username')}
                  className="blx-sheen-btn inline-flex h-11 items-center gap-2 rounded-full bg-[#0F172A] px-5 font-display text-xs sm:text-sm font-bold text-white shadow-[0_12px_26px_-6px_rgba(15,23,42,0.5)] hover:bg-[#1E293B] cursor-pointer"
                >
                  <span>Beli Robux</span>
                  <ArrowRight className="h-4 w-4" />
                </motion.button>

                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 border border-white/25 backdrop-blur-md px-3.5 py-2 text-xs font-semibold text-white tabular-nums">
                  <span className="h-2 w-2 rounded-full bg-emerald-300 shadow-[0_0_8px_#6EE7B7]" />
                  {data.robloxLiveStock !== null
                    ? `${formatRobux(data.robloxLiveStock)} R$ Ready`
                    : 'Stok Ready 24/7'}
                </span>
              </div>
            </div>

            {/* Right Mascot inside Main Hero */}
            <div className="hidden sm:flex sm:col-span-4 items-end justify-center relative">
              <div className="relative h-56 w-48 overflow-hidden rounded-3xl bg-white/15 border border-white/25 backdrop-blur-xs shadow-inner">
                <Image
                  src={heroMascot}
                  alt="Maskot 3D BloxFi"
                  fill
                  sizes="220px"
                  className="object-cover object-top scale-110"
                  priority
                />
              </div>
            </div>
          </div>
        </motion.div>

        {/* Right 5 Cols: 3 Stacked Full-Color Shortcut Cards */}
        <div className="lg:col-span-5 grid grid-cols-1 gap-3">
          {/* Shortcut 1: Amber Gold — Item Gamepass */}
          <motion.button
            type="button"
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.98 }}
            transition={IOS_SPRING}
            onClick={() => openServicePage('item_game')}
            className="group relative overflow-hidden rounded-[22px] bg-gradient-to-r from-[#F59E0B] via-[#FBBF24] to-[#FDE047] p-4 sm:p-5 text-left text-[#451A03] shadow-[0_16px_34px_-12px_rgba(245,158,11,0.45)] flex items-center justify-between gap-3 cursor-pointer"
          >
            <div className="relative z-10 min-w-0">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/75 px-2.5 py-0.5 text-[10px] font-bold text-[#B45309]">
                <Gift className="h-3 w-3" /> {inStockItems.length} Item Ready
              </span>
              <h2 className="mt-1.5 font-display text-lg font-extrabold tracking-tight text-[#451A03]">
                Item Gamepass
              </h2>
              <p className="text-xs font-semibold text-[#78350F]">
                Pilih game favorit kamu · Gift langsung
              </p>
            </div>
            <div className="relative z-10 flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/80 shadow-md transition-transform group-hover:scale-105">
              <Gamepad2 className="h-7 w-7 text-[#D97706]" />
            </div>
          </motion.button>

          {/* Shortcut 2: Sky Cyan — Robux Via Login */}
          <motion.button
            type="button"
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.98 }}
            transition={IOS_SPRING}
            onClick={() => openServicePage('robux_instan')}
            className="group relative overflow-hidden rounded-[22px] bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] p-4 sm:p-5 text-left text-white shadow-[0_16px_34px_-12px_rgba(14,165,233,0.45)] flex items-center justify-between gap-3 cursor-pointer"
          >
            <div className="relative z-10 min-w-0">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/20 backdrop-blur-xs px-2.5 py-0.5 text-[10px] font-bold text-white">
                <Zap className="h-3 w-3 text-yellow-200" /> Instan 1–10 Menit
              </span>
              <h2 className="mt-1.5 font-display text-lg font-extrabold tracking-tight text-white">
                Robux Via Login
              </h2>
              <p className="text-xs font-medium text-sky-50/95">
                Langsung masuk saldo · Enkripsi AES-256
              </p>
            </div>
            <div className="relative z-10 flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/20 border border-white/30 backdrop-blur-xs shadow-md transition-transform group-hover:scale-105">
              <KeyRound className="h-7 w-7 text-white" />
            </div>
          </motion.button>

          {/* Shortcut 3: Royal Indigo — Sudah Order? Cek Pesanan */}
          <motion.button
            type="button"
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.98 }}
            transition={IOS_SPRING}
            onClick={() =>
              onNavigate ? onNavigate('cek_pesanan') : openServicePage('robux_username')
            }
            className="group relative overflow-hidden rounded-[22px] bg-gradient-to-r from-[#1E1B4B] via-[#3730A3] to-[#4F46E5] p-4 sm:p-5 text-left text-white shadow-[0_16px_34px_-12px_rgba(79,70,229,0.45)] flex items-center justify-between gap-3 cursor-pointer"
          >
            <div className="relative z-10 min-w-0">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold text-indigo-100">
                <ClipboardCheck className="h-3 w-3" /> Lacak Real-Time
              </span>
              <h2 className="mt-1.5 font-display text-lg font-extrabold tracking-tight text-white">
                Sudah order?
              </h2>
              <p className="text-xs font-medium text-indigo-100/90">
                Cek status pesanan &amp; invoice kamu di sini
              </p>
            </div>
            <div className="relative z-10 flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 border border-white/25 backdrop-blur-xs shadow-md transition-transform group-hover:scale-105">
              <ArrowRight className="h-7 w-7 text-white" />
            </div>
          </motion.button>
        </div>
      </div>

      {/* ─── "KENAPA PILIH BLOXFI?" 4-TILE LIVE STATS BENTO ─── */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.35, ease: IOS_EASE }}
        className="rounded-[26px] border border-[#DCE6F8] bg-white/90 backdrop-blur-md p-4 sm:p-6 shadow-[0_18px_42px_-16px_rgba(15,23,42,0.08)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#0F172A]">
              Kenapa pilih BloxFi?
            </h2>
            <p className="text-xs text-[#526075]">
              Transaksi otomatis 24 jam, legal 100%, dan dukungan notifikasi WhatsApp real-time.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] px-3 py-1 text-[11px] font-bold text-[#0047FF]">
            <ShieldCheck className="h-3.5 w-3.5" /> Terverifikasi Tripay
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#BFDBFE] bg-gradient-to-br from-[#EFF6FF] to-[#DBEAFE] p-3.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="font-display text-lg sm:text-xl font-extrabold text-[#0034CC] tabular-nums truncate">
                {data.robloxLiveStock !== null ? `${formatRobux(data.robloxLiveStock)} R$` : 'Ready'}
              </p>
              <p className="text-[11px] font-semibold text-[#334155]">Stok Ready Live</p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#0047FF] shadow-xs">
              <Wallet className="h-5 w-5" />
            </span>
          </div>

          <div className="rounded-2xl border border-[#DDD6FE] bg-gradient-to-br from-[#F5F3FF] to-[#EDE9FE] p-3.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="font-display text-lg sm:text-xl font-extrabold text-[#6D28D9] tabular-nums truncate">
                {formatRobux(data.orderSummary.totalRobuxDelivered)} R$
              </p>
              <p className="text-[11px] font-semibold text-[#334155]">Robux Terkirim</p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#7C3AED] shadow-xs">
              <Truck className="h-5 w-5" />
            </span>
          </div>

          <div className="rounded-2xl border border-[#A5F3FC] bg-gradient-to-br from-[#ECFEFF] to-[#CFFAFE] p-3.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="font-display text-lg sm:text-xl font-extrabold text-[#0E7490] tabular-nums">
                {data.paymentChannels.length} Channel
              </p>
              <p className="text-[11px] font-semibold text-[#334155]">Metode Bayar</p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#0891B2] shadow-xs">
              <CreditCard className="h-5 w-5" />
            </span>
          </div>

          <div className="rounded-2xl border border-[#A7F3D0] bg-gradient-to-br from-[#ECFDF5] to-[#D1FAE5] p-3.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="font-display text-lg sm:text-xl font-extrabold text-[#047857] tabular-nums">
                {formatRobux(data.orderSummary.completedOrders)}+
              </p>
              <p className="text-[11px] font-semibold text-[#334155]">Order Selesai</p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#059669] shadow-xs">
              <CheckCircle2 className="h-5 w-5" />
            </span>
          </div>
        </div>
      </motion.div>

      {/* ─── INTERACTIVE "BANTU AKU PILIH" BAR ─── */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.35, ease: IOS_EASE }}
        className="rounded-[26px] border border-[#BFDBFE] bg-gradient-to-r from-[#EBF4FF] via-[#F4F2FF] to-[#E6FAFF] p-4 sm:p-5 shadow-[0_16px_36px_-16px_rgba(0,71,255,0.16)]"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-3 flex-1">
            <div>
              <p className="inline-flex items-center gap-1.5 font-display text-sm sm:text-base font-extrabold text-[#0F172A]">
                <Sparkles className="h-4 w-4 text-[#0047FF]" />
                <span>Bantu aku pilih layanan</span>
              </p>
              <p className="text-xs text-[#526075]">
                Jawab 2 pertanyaan singkat, langsung ketemu metode paling cocok untukmu
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <p className="mb-1.5 text-xs font-semibold text-[#334155]">
                  1. Kamu lebih pilih yang...
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPrefSpeed('fast')}
                    className={`flex h-9 items-center justify-center gap-1.5 rounded-full border text-xs font-bold transition-all cursor-pointer ${
                      prefSpeed === 'fast'
                        ? 'border-[#0047FF] bg-[#0047FF] text-white shadow-sm'
                        : 'border-[#CBD5E1] bg-white text-[#334155] hover:border-[#93C5FD]'
                    }`}
                  >
                    <Zap className="h-3.5 w-3.5" />
                    <span>Cepat masuk</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrefSpeed('cheap')}
                    className={`flex h-9 items-center justify-center gap-1.5 rounded-full border text-xs font-bold transition-all cursor-pointer ${
                      prefSpeed === 'cheap'
                        ? 'border-[#0047FF] bg-[#0047FF] text-white shadow-sm'
                        : 'border-[#CBD5E1] bg-white text-[#334155] hover:border-[#93C5FD]'
                    }`}
                  >
                    <Tag className="h-3.5 w-3.5" />
                    <span>Paling murah</span>
                  </button>
                </div>
              </div>

              <div>
                <p className="mb-1.5 text-xs font-semibold text-[#334155]">
                  2. Boleh berikan password akun?
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPrefPassword('allow')}
                    className={`flex h-9 items-center justify-center gap-1.5 rounded-full border text-xs font-bold transition-all cursor-pointer ${
                      prefPassword === 'allow'
                        ? 'border-[#0047FF] bg-[#0047FF] text-white shadow-sm'
                        : 'border-[#CBD5E1] bg-white text-[#334155] hover:border-[#93C5FD]'
                    }`}
                  >
                    <span>Boleh</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrefPassword('no')}
                    className={`flex h-9 items-center justify-center gap-1.5 rounded-full border text-xs font-bold transition-all cursor-pointer ${
                      prefPassword === 'no'
                        ? 'border-[#0047FF] bg-[#0047FF] text-white shadow-sm'
                        : 'border-[#CBD5E1] bg-white text-[#334155] hover:border-[#93C5FD]'
                    }`}
                  >
                    <span>Nggak mau</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => openServicePage(recommendedCard.id)}
            className="blx-sheen-btn flex items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-[#002EB8] via-[#0047FF] to-[#0077FF] p-3 text-left text-white shadow-[0_14px_30px_-8px_rgba(0,71,255,0.45)] lg:w-[340px] shrink-0 cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-white/30 bg-white/15">
                <Image
                  src={recommendedCard.characterImg}
                  alt={recommendedCard.title}
                  fill
                  sizes="48px"
                  className="object-cover"
                />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-cyan-200">✓ Cocok untukmu</p>
                <p className="font-display text-sm sm:text-base font-extrabold text-white truncate">
                  {recommendedCard.title}
                </p>
              </div>
            </div>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#0047FF] shadow-md">
              <ArrowRight className="h-4 w-4" />
            </span>
          </motion.button>
        </div>
      </motion.div>

      {/* ─── 4-COLUMN FULL-COLOR LUXURY SERVICE CARDS (Mayoblox-Plus Style) ─── */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {serviceCards.map((card, idx) => {
          const Icon = card.icon;
          const isActive = activeService === card.id;
          const isRecommended = recommendedService === card.id;
          const isAvailable = data.serviceAvailability[card.id];

          const accentColors: Record<ServiceType, string> = {
            robux_username: 'from-[#0047FF] to-[#002EB8]',
            robux_5hari: 'from-[#7C3AED] to-[#5B21B6]',
            robux_instan: 'from-[#059669] to-[#047857]',
            item_game: 'from-[#D97706] to-[#B45309]',
          };

          return (
            <motion.button
              key={card.id}
              type="button"
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.35, delay: idx * 0.05, ease: IOS_EASE }}
              whileHover={{ y: -4 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => openServicePage(card.id)}
              className={`relative group flex flex-col justify-between rounded-[26px] border bg-gradient-to-br ${card.cardGradient} p-4.5 text-left transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0041E0] ${card.cardShadow} ${
                isRecommended
                  ? 'border-2 border-[#0047FF] ring-2 ring-[#0047FF]/15'
                  : isActive
                    ? 'border-2 border-[#0041E0]'
                    : card.cardBorder
              }`}
            >
              {isRecommended && (
                <span className="absolute -top-3 left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#002EB8] to-[#0047FF] px-3 py-0.5 text-[11px] font-bold text-white shadow-md whitespace-nowrap">
                  <Check className="h-3 w-3" />
                  <span>Cocok untukmu</span>
                </span>
              )}

              <div>
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${accentColors[card.id]} text-white shadow-sm`}
                  >
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                      isAvailable
                        ? card.badgeClass
                        : 'bg-[#FEE2E2] text-[#B91C1C] border-[#FCA5A5]'
                    }`}
                  >
                    {isAvailable ? card.badge : 'Sold Out'}
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-display text-base font-extrabold tracking-tight text-[#0F172A]">
                      {card.title}
                    </h3>
                    <p className="text-xs font-semibold text-[#475569]">
                      {card.subtitle}
                    </p>
                  </div>
                  <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-2xl border border-white/80 shadow-sm transition-transform duration-300 group-hover:scale-105">
                    <Image
                      src={card.characterImg}
                      alt={card.title}
                      fill
                      sizes="56px"
                      className="object-cover"
                    />
                  </div>
                </div>

                <div className="mt-3 space-y-1.5">
                  <div className="rounded-xl border border-white/85 bg-white/85 px-3 py-1.5 backdrop-blur-xs">
                    <p className="text-[10px] text-[#64748B]">Waktu masuk</p>
                    <p className="text-xs font-bold text-[#0F172A]">{card.eta}</p>
                  </div>
                  <div className="rounded-xl border border-white/85 bg-white/85 px-3 py-1.5 backdrop-blur-xs">
                    <p className="text-[10px] text-[#64748B]">Yang perlu disiapkan</p>
                    <p className="text-xs font-bold text-[#0F172A] truncate">{card.prep}</p>
                  </div>
                </div>
              </div>

              <div className="mt-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-bold text-[#0F172A]">
                  <span className="text-[#526075] font-medium">Harga mulai</span>
                  <span className="inline-flex items-center gap-1 tabular-nums text-[#003EE0]">
                    {card.showRobuxIcon && (
                      <RobuxCoin3D className="h-3.5 w-3.5 shrink-0" sizes="14px" />
                    )}
                    <span>{card.rateLabel}</span>
                  </span>
                </div>
                <span
                  className={`flex h-9 w-full items-center justify-center gap-1 rounded-full font-display text-xs font-bold shadow-sm transition-all group-hover:brightness-105 ${card.ctaClass}`}
                >
                  <span>{isAvailable ? 'Pilih Layanan' : 'Sedang Sold Out'}</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </motion.button>
          );
        })}
      </div>
    </section>
  );
}
