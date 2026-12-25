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
  ShoppingCart,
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
const IOS_FLOAT_EASE: [number, number, number, number] = [0.42, 0, 0.58, 1];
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
  const featuredItem = inStockItems[0];

  const pkgUsername500 =
    data.packages.robux_username.find((p) => p.robux === 500) ||
    data.packages.robux_username[0];
  const pkg5Hari1000 =
    data.packages.robux_5hari.find((p) => p.robux === 1000) ||
    data.packages.robux_5hari[0];
  const pkgInstan500 =
    data.packages.robux_instan.find((p) => p.robux === 500) ||
    data.packages.robux_instan[0];

  const quickPicks: Array<{
    key: string;
    label: string;
    sublabel: string;
    price: string;
    isRobux: boolean;
    positionClass: string;
    floatY: [number, number, number];
    floatX: [number, number, number];
    floatRotate: [number, number, number];
    floatDuration: number;
    floatDelay: number;
    target: QuickPickTarget;
  }> = [
    ...(pkgUsername500
      ? [
          {
            key: 'qp-usr',
            label: `${formatRobux(pkgUsername500.robux)} Robux`,
            sublabel: 'Via Username',
            price: formatIDR(pkgUsername500.price),
            isRobux: true,
            positionClass: 'top-2 left-1 sm:top-6 sm:left-2 lg:top-7 lg:left-1',
            floatY: [0, -6, 0] as [number, number, number],
            floatX: [0, 2, 0] as [number, number, number],
            floatRotate: [-0.9, 0.9, -0.9] as [number, number, number],
            floatDuration: 4.6,
            floatDelay: 0,
            target: { service: 'robux_username' as ServiceType, packageId: pkgUsername500.id },
          },
        ]
      : []),
    ...(pkg5Hari1000
      ? [
          {
            key: 'qp-5h',
            label: `${formatRobux(pkg5Hari1000.robux)} Robux`,
            sublabel: 'Pending 5 Hari',
            price: formatIDR(pkg5Hari1000.price),
            isRobux: true,
            positionClass: 'top-2 right-1 sm:top-6 sm:right-2 lg:top-7 lg:right-1',
            floatY: [0, -7, 0] as [number, number, number],
            floatX: [0, -2, 0] as [number, number, number],
            floatRotate: [0.9, -0.9, 0.9] as [number, number, number],
            floatDuration: 5.1,
            floatDelay: 0.45,
            target: { service: 'robux_5hari' as ServiceType, packageId: pkg5Hari1000.id },
          },
        ]
      : []),
    ...(pkgInstan500
      ? [
          {
            key: 'qp-ins',
            label: `${formatRobux(pkgInstan500.robux)} Robux`,
            sublabel: 'Via Login',
            price: formatIDR(pkgInstan500.price),
            isRobux: true,
            positionClass: 'bottom-3 left-1 sm:bottom-7 sm:left-2 lg:bottom-8 lg:left-1',
            floatY: [0, -6, 0] as [number, number, number],
            floatX: [0, 2.5, 0] as [number, number, number],
            floatRotate: [0.8, -0.8, 0.8] as [number, number, number],
            floatDuration: 4.9,
            floatDelay: 0.9,
            target: { service: 'robux_instan' as ServiceType, packageId: pkgInstan500.id },
          },
        ]
      : []),
    ...(featuredItem
      ? [
          {
            key: 'qp-item',
            label: featuredItem.name,
            sublabel: featuredItem.game,
            price: formatIDR(featuredItem.price),
            isRobux: false,
            positionClass: 'bottom-3 right-1 sm:bottom-7 sm:right-2 lg:bottom-8 lg:right-1',
            floatY: [0, -6.5, 0] as [number, number, number],
            floatX: [0, -2.5, 0] as [number, number, number],
            floatRotate: [-0.8, 0.8, -0.8] as [number, number, number],
            floatDuration: 5.3,
            floatDelay: 1.35,
            target: { service: 'item_game' as ServiceType, itemId: featuredItem.id },
          },
        ]
      : []),
  ];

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

      {/* Main Split Architectural Light Bento Beranda Hero (Restored Photo 2) */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.42, ease: IOS_EASE }}
        className="blx-card-shine blx-3d-blue overflow-hidden rounded-2xl"
      >
        <div
          aria-hidden="true"
          className="h-[2px] w-full bg-gradient-to-r from-[#003BFF] via-[#00C2FF] to-[#003BFF]"
        />
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col items-center text-center lg:items-start lg:text-left justify-center px-4 pt-4 pb-3.5 sm:p-6 lg:p-7">
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.38, delay: 0.04, ease: IOS_EASE }}
              className="flex flex-wrap items-center justify-center lg:justify-start gap-1.5 sm:gap-2 text-xs font-medium text-[#526075]"
            >
              <span className="inline-flex items-center gap-1 font-semibold text-[#003EE0]">
                <Zap className="h-3.5 w-3.5" />
                <span>{data.domain}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3 text-[#003EE0]" />
                <span>Otomatis 24 Jam</span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="h-3 w-3 text-[#003EE0]" />
                <span>Legal 100%</span>
              </span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: 0.08, ease: IOS_EASE }}
              className="blx-gradient-text mt-2 sm:mt-3 font-display text-[1.6rem] sm:text-[2.25rem] lg:text-[2.55rem] font-bold leading-[1.14] tracking-[-0.02em] text-[#0F172A] [text-wrap:balance]"
            >
              Beli Robux &amp; Item Roblox Sekarang.
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: 0.13, ease: IOS_EASE }}
              className="mt-2 sm:mt-3 max-w-[330px] sm:max-w-lg text-[13px] sm:text-[14.5px] leading-relaxed text-[#475569]"
            >
              Top up Robux Via Username otomatis tanpa password, Pending 5 Hari
              Gamepass, Via Login instan, hingga Gift Item via Midtrans &amp; Tripay.
            </motion.p>

            {/* Compact Single-Line Live Stock & Rate Panel */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: 0.18, ease: IOS_EASE }}
              className="mt-3.5 sm:mt-5 w-full max-w-[360px] lg:max-w-none divide-y divide-[#BFDBFE] rounded-xl border border-[#93C5FD] bg-gradient-to-r from-[#E0ECFF] via-[#EFF6FF] to-[#DBEAFE] text-left shadow-xs"
            >
              <div className="flex items-center justify-between gap-2 px-3 py-2 sm:px-3.5 sm:py-2.5 text-xs">
                <span className="font-medium text-[#526075] whitespace-nowrap">
                  Stok Premium
                </span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F172A] tabular-nums whitespace-nowrap">
                  <RobuxIcon className="h-3.5 w-3.5 shrink-0 text-[#003EE0]" />
                  {data.robloxLiveStock !== null
                    ? `${formatRobux(data.robloxLiveStock)} R$ Ready`
                    : 'Siap Proses Otomatis'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 px-3 py-2 sm:px-3.5 sm:py-2.5 text-xs">
                <span className="font-medium text-[#526075] whitespace-nowrap">
                  Rate Mulai
                </span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#003EE0] tabular-nums whitespace-nowrap">
                  <RobuxIcon className="h-3.5 w-3.5 shrink-0" />
                  <span>{rateMulaiLabel}</span>
                </span>
              </div>
            </motion.div>

            {/* Dual Primary Action Buttons */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: 0.22, ease: IOS_EASE }}
              className="mt-4 sm:mt-6 grid grid-cols-2 gap-2 w-full max-w-[360px] lg:flex lg:w-auto lg:max-w-none lg:flex-wrap lg:items-center lg:gap-2.5"
            >
              <motion.button
                type="button"
                whileTap={{ scale: 0.965 }}
                transition={IOS_SPRING}
                onClick={() => openServicePage('robux_username')}
                className="blx-sheen-btn inline-flex h-11 items-center justify-center gap-1.5 sm:gap-2 rounded-xl bg-gradient-to-r from-[#002EB8] via-[#0041E0] to-[#0052D4] px-3.5 sm:px-5 font-display text-[13px] sm:text-sm font-semibold text-white shadow-[0_6px_18px_rgba(0,46,184,0.28)] transition-all duration-200 hover:brightness-105 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0041E0] focus-visible:ring-offset-2"
              >
                <RobuxIcon className="h-4 w-4 shrink-0" />
                <span>Beli Robux</span>
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.965 }}
                transition={IOS_SPRING}
                onClick={() => openServicePage('item_game')}
                className="inline-flex h-11 items-center justify-center gap-1.5 sm:gap-2 rounded-xl border border-[#93C5FD] bg-gradient-to-r from-[#EFF6FF] to-[#DBEAFE] px-3 sm:px-4.5 font-display text-[12.5px] sm:text-[13.5px] font-semibold text-[#003EE0] shadow-xs transition-all duration-200 hover:border-[#0047FF] hover:brightness-98 whitespace-nowrap cursor-pointer"
              >
                <Gift className="h-4 w-4 shrink-0 text-[#0047FF]" />
                <span>Gift Item ({inStockItems.length})</span>
              </motion.button>
            </motion.div>
          </div>

          {/* Right Stage: Stationary Enlarged Half-Body Avatar + 4 Auto-Floating iOS Cards */}
          <div className="lg:col-span-6 relative flex flex-col items-center justify-end overflow-hidden border-t lg:border-t-0 lg:border-l border-[#DCE6F8] bg-[radial-gradient(circle_at_50%_62%,rgba(0,184,245,0.12),rgba(255,255,255,0)_74%)] px-2 pt-3 pb-0 sm:px-5 sm:pt-6 min-h-[256px] sm:min-h-[400px] lg:min-h-[415px]">
            <div className="relative mx-auto flex w-full max-w-[348px] sm:max-w-[448px] items-end justify-center h-[248px] sm:h-[385px] lg:h-[405px]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 h-52 w-52 sm:h-72 sm:w-72 rounded-full bg-[radial-gradient(circle,rgba(0,71,255,0.09)_0%,rgba(0,184,245,0.04)_48%,transparent_72%)]"
              />

              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.48, delay: 0.08, ease: IOS_EASE }}
                className="pointer-events-none select-none relative z-10 mt-auto h-[230px] w-[230px] sm:h-[345px] sm:w-[345px] lg:h-[365px] lg:w-[365px] overflow-hidden [mask-image:linear-gradient(to_bottom,#000_0%,#000_82%,transparent_100%)]"
              >
                <div className="relative left-1/2 -top-[21%] h-[175%] w-[175%] -translate-x-1/2 [mask-image:radial-gradient(ellipse_74%_78%_at_50%_46%,#000_64%,transparent_100%)]">
                  <Image
                    src={heroMascot}
                    alt="Maskot 3D BloxFi memegang koin Robux biru"
                    fill
                    sizes="(max-width: 640px) 405px, 640px"
                    className="object-contain mix-blend-multiply brightness-[1.04] contrast-[1.04] pointer-events-none select-none"
                    draggable={false}
                    referrerPolicy="no-referrer"
                    priority
                  />
                </div>
              </motion.div>

              <div className="pointer-events-none absolute inset-0 z-20">
                {quickPicks.map((item, idx) => (
                  <motion.div
                    key={item.key}
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.45, delay: 0.14 + idx * 0.07, ease: IOS_EASE }}
                    className={`pointer-events-auto absolute ${item.positionClass} w-[124px] sm:w-[164px] lg:w-[170px]`}
                  >
                    <motion.div
                      animate={{ y: item.floatY, x: item.floatX, rotate: item.floatRotate }}
                      transition={{
                        duration: item.floatDuration,
                        delay: item.floatDelay,
                        repeat: Infinity,
                        ease: IOS_FLOAT_EASE,
                      }}
                      className="will-change-transform"
                    >
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        transition={IOS_SPRING}
                        onClick={() => onQuickPick(item.target)}
                        className={`group flex w-full items-center justify-between gap-1.5 sm:gap-2 rounded-xl border-[1.5px] px-2.5 py-2 sm:px-3 sm:py-2.5 text-left shadow-[0_10px_24px_-6px_rgba(0,71,255,0.22)] transition-all duration-300 hover:border-[#0047FF] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0047FF] ${
                          idx === 0
                            ? 'border-[#60A5FA] bg-gradient-to-br from-[#CBE2FF] to-[#E3F0FF]'
                            : idx === 1
                              ? 'border-[#A78BFA] bg-gradient-to-br from-[#E2D6FF] to-[#F1EBFF]'
                              : idx === 2
                                ? 'border-[#34D399] bg-gradient-to-br from-[#C4F9DF] to-[#E6FDF1]'
                                : 'border-[#FBBF24] bg-gradient-to-br from-[#FDE68A] to-[#FEF3C7]'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <p className="font-sans text-xs font-medium text-[#526075] truncate">
                              {item.sublabel}
                            </p>
                            <ShoppingCart className="h-3 w-3 shrink-0 text-[#003EE0] sm:hidden" />
                          </div>
                          <p className="mt-0.5 flex items-center gap-1 font-display text-xs sm:text-[13px] font-bold text-[#0F172A] truncate tabular-nums">
                            {item.isRobux && (
                              <RobuxCoin3D className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" sizes="16px" />
                            )}
                            <span className="truncate">{item.label}</span>
                          </p>
                          <p className="mt-0.5 font-sans text-xs font-semibold text-[#003EE0] tabular-nums truncate">
                            {item.price}
                          </p>
                        </div>
                        <span className="hidden sm:flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EEF4FF] text-[#003EE0] transition-colors duration-200 group-hover:bg-[#003EE0] group-hover:text-white">
                          <ShoppingCart className="h-3.5 w-3.5" />
                        </span>
                      </motion.button>
                    </motion.div>
                  </motion.div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </motion.div>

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
        className="rounded-[26px] border-[1.5px] border-[#93C5FD] bg-gradient-to-r from-[#C8E0FF] via-[#DFD8FF] to-[#BFEAFF] p-4 sm:p-5 shadow-[0_18px_38px_-14px_rgba(0,71,255,0.24)]"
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
