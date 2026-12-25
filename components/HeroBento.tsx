'use client';

import { useState } from 'react';
import Image from 'next/image';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Check,
  ChevronRight,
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
  UserCheck,
  Zap,
} from 'lucide-react';
import heroMascot from '@/src/assets/images/bloxfii_hero_mascot_1797426882060.jpg';
import { RobuxIcon } from '@/components/BrandIcons';
import { RobuxCoin3D } from '@/components/RobuxPackageCard';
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
}

// Authentic Apple / iOS motion curves & critically-damped spring physics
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
            positionClass:
              'top-2 left-1 sm:top-6 sm:left-2 lg:top-7 lg:left-1',
            floatY: [0, -6, 0] as [number, number, number],
            floatX: [0, 2, 0] as [number, number, number],
            floatRotate: [-0.9, 0.9, -0.9] as [number, number, number],
            floatDuration: 4.6,
            floatDelay: 0,
            target: {
              service: 'robux_username' as ServiceType,
              packageId: pkgUsername500.id,
            },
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
            positionClass:
              'top-2 right-1 sm:top-6 sm:right-2 lg:top-7 lg:right-1',
            floatY: [0, -7, 0] as [number, number, number],
            floatX: [0, -2, 0] as [number, number, number],
            floatRotate: [0.9, -0.9, 0.9] as [number, number, number],
            floatDuration: 5.1,
            floatDelay: 0.45,
            target: {
              service: 'robux_5hari' as ServiceType,
              packageId: pkg5Hari1000.id,
            },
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
            positionClass:
              'bottom-3 left-1 sm:bottom-7 sm:left-2 lg:bottom-8 lg:left-1',
            floatY: [0, -6, 0] as [number, number, number],
            floatX: [0, 2.5, 0] as [number, number, number],
            floatRotate: [0.8, -0.8, 0.8] as [number, number, number],
            floatDuration: 4.9,
            floatDelay: 0.9,
            target: {
              service: 'robux_instan' as ServiceType,
              packageId: pkgInstan500.id,
            },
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
            positionClass:
              'bottom-3 right-1 sm:bottom-7 sm:right-2 lg:bottom-8 lg:right-1',
            floatY: [0, -6.5, 0] as [number, number, number],
            floatX: [0, -2.5, 0] as [number, number, number],
            floatRotate: [-0.8, 0.8, -0.8] as [number, number, number],
            floatDuration: 5.3,
            floatDelay: 1.35,
            target: {
              service: 'item_game' as ServiceType,
              itemId: featuredItem.id,
            },
          },
        ]
      : []),
  ];

  const serviceCards: Array<{
    id: ServiceType;
    title: string;
    mobileTitle: string;
    subtitle: string;
    badge: string;
    badgeClass: string;
    cardGradient: string;
    cardBorder: string;
    cardShadow: string;
    orbColor: string;
    rateLabel: string;
    showRobuxIcon: boolean;
    eta: string;
    prep: string;
    suitableFor: string;
    characterImg: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'robux_username',
      title: 'Robux Via Username',
      mobileTitle: 'Via Username',
      subtitle: 'Tanpa kata sandi',
      badge: 'Paling banyak dipilih',
      badgeClass: 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]',
      cardGradient: 'from-[#D8EAFF] via-[#E6F1FF] to-[#C6DFFF]',
      cardBorder: 'border-[#7DB4FF] hover:border-[#0047FF]',
      cardShadow: 'shadow-[0_12px_28px_rgba(0,71,255,0.16),0_4px_0_0_#93C5FD] hover:shadow-[0_18px_36px_rgba(0,71,255,0.24),0_6px_0_0_#60A5FA]',
      orbColor: 'bg-[#0047FF]/15',
      rateLabel: `${formatIDR(data.usernameRates.rate25)} / 25`,
      showRobuxIcon: true,
      eta: '± 1–15 Menit',
      prep: 'Username Roblox saja',
      suitableFor: 'Pemula & anti ribet',
      characterImg: '/assets/cards/card-username.jpg',
      icon: UserCheck,
    },
    {
      id: 'robux_5hari',
      title: 'Robux Pending 5 Hari',
      mobileTitle: 'Pending 5 Hari',
      subtitle: 'Via Gamepass, lebih hemat',
      badge: 'Paling hemat',
      badgeClass: 'bg-white/90 text-[#6D28D9] border-[#C4B5FD]',
      cardGradient: 'from-[#EAE4FF] via-[#F2EEFF] to-[#DCD1FF]',
      cardBorder: 'border-[#B49BFF] hover:border-[#7C3AED]',
      cardShadow: 'shadow-[0_12px_28px_rgba(109,40,217,0.15),0_4px_0_0_#C4B5FD] hover:shadow-[0_18px_36px_rgba(109,40,217,0.22),0_6px_0_0_#A78BFA]',
      orbColor: 'bg-[#7C3AED]/15',
      rateLabel: `${formatIDR(data.gamepassRatePer100)} / 100`,
      showRobuxIcon: true,
      eta: '5–8 Hari',
      prep: 'Link Gamepass publik',
      suitableFor: 'Borong Robux harga miring',
      characterImg: '/assets/cards/card-gamepass.jpg',
      icon: Clock,
    },
    {
      id: 'robux_instan',
      title: 'Robux Via Login',
      mobileTitle: 'Via Login',
      subtitle: 'Langsung masuk saldo',
      badge: 'Tercepat & Instan',
      badgeClass: 'bg-white/90 text-[#047857] border-[#6EE7B7]',
      cardGradient: 'from-[#D7F9EC] via-[#E8FDF5] to-[#BCF3DD]',
      cardBorder: 'border-[#5EEAD4] hover:border-[#059669]',
      cardShadow: 'shadow-[0_12px_28px_rgba(5,150,105,0.15),0_4px_0_0_#6EE7B7] hover:shadow-[0_18px_36px_rgba(5,150,105,0.22),0_6px_0_0_#34D399]',
      orbColor: 'bg-[#059669]/15',
      rateLabel: `${formatIDR(data.instanRates.rate80)} / 80`,
      showRobuxIcon: true,
      eta: '1–10 Menit',
      prep: 'Username & Password',
      suitableFor: 'Butuh masuk super cepat',
      characterImg: '/assets/cards/card-login.jpg',
      icon: KeyRound,
    },
    {
      id: 'item_game',
      title: 'Item Dalam Game',
      mobileTitle: 'Item Game',
      subtitle: 'Gift Gamepass & item',
      badge: 'Populer',
      badgeClass: 'bg-white/90 text-[#B45309] border-[#FCD34D]',
      cardGradient: 'from-[#FEF0D1] via-[#FFF6E3] to-[#FDE2A8]',
      cardBorder: 'border-[#FBBF24] hover:border-[#D97706]',
      cardShadow: 'shadow-[0_12px_28px_rgba(217,119,6,0.15),0_4px_0_0_#FCD34D] hover:shadow-[0_18px_36px_rgba(217,119,6,0.22),0_6px_0_0_#F59E0B]',
      orbColor: 'bg-[#D97706]/15',
      rateLabel: `${inStockItems.length} Item Ready`,
      showRobuxIcon: false,
      eta: 'Gift Langsung',
      prep: 'Username & Nama Game',
      suitableFor: 'Blox Fruits & game favorit',
      characterImg: '/assets/cards/card-items.jpg',
      icon: Gamepad2,
    },
  ];

  const recommendedCard = serviceCards.find((c) => c.id === recommendedService) ?? serviceCards[0];

  return (
    <section
      id="beranda"
      className="mx-auto max-w-6xl px-3.5 pt-3 pb-3 sm:px-6 sm:pt-5"
    >
      <div className="blx-mesh-bg" aria-hidden="true" />
      {/* Slim Single-Line BloxFi Promo / Info Bar (mobile & desktop) */}
      {data.announcement && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: IOS_EASE }}
          className="mb-3 sm:mb-4 flex flex-nowrap items-center justify-between gap-2 rounded-lg bg-gradient-to-r from-[#002EB8] via-[#0041E0] to-[#0052D4] px-3 py-2 sm:px-4 text-xs text-white shadow-[0_2px_10px_rgba(0,46,184,0.2)]"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Megaphone className="h-3.5 w-3.5 shrink-0 text-white" />
            <p className="font-medium truncate">{data.announcement}</p>
          </div>
          {data.whatsappUrl && (
            <motion.a
              whileTap={{ scale: 0.96 }}
              transition={IOS_SPRING}
              href={data.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-7.5 items-center rounded-md bg-white px-2.5 font-display text-xs font-semibold text-[#0034BD] transition-colors hover:bg-[#F0F7FF] whitespace-nowrap shrink-0"
            >
              Hubungi Admin
            </motion.a>
          )}
        </motion.div>
      )}

      {/* Main Split Architectural Light Bento Beranda Hero */}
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
          {/* Left Content Column (centered & compact on mobile, editorial left-aligned on lg) */}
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
              Beli Robux & Item Roblox Sekarang.
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: 0.13, ease: IOS_EASE }}
              className="mt-2 sm:mt-3 max-w-[330px] sm:max-w-lg text-[13px] sm:text-[14.5px] leading-relaxed text-[#475569]"
            >
              Top up Robux Via Username otomatis tanpa password, Pending 5 Hari
              Gamepass, Via Login instan, hingga Gift Item via Midtrans & Tripay.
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
                  <span>
                    {(() => {
                      const mode = data.rateDisplayMode || 'auto';
                      if (mode === 'custom' && data.rateDisplayCustomText?.trim()) {
                        return data.rateDisplayCustomText.trim();
                      }
                      if (mode === 'robux_username_25') return `${formatIDR(data.usernameRates.rate25)} / 25 R$`;
                      if (mode === 'robux_username_100') return `${formatIDR(data.usernameRates.rate100)} / 100 R$`;
                      if (mode === 'robux_5hari') return `${formatIDR(data.gamepassRatePer100)} / 100 R$`;
                      if (mode === 'robux_instan_80') return `${formatIDR(data.instanRates.rate80)} / 80 R$`;
                      if (mode === 'robux_instan_500') return `${formatIDR(data.instanRates.rate500)} / 500 R$`;
                      // Mode 'auto': tampilkan layanan Robux yang sedang aktif (prioritas termurah)
                      if (data.serviceAvailability.robux_5hari) return `${formatIDR(data.gamepassRatePer100)} / 100 R$`;
                      if (data.serviceAvailability.robux_username) return `${formatIDR(data.usernameRates.rate100)} / 100 R$`;
                      if (data.serviceAvailability.robux_instan) return `${formatIDR(data.instanRates.rate80)} / 80 R$`;
                      return 'Stok Sedang Habis';
                    })()}
                  </span>
                </span>
              </div>
            </motion.div>

            {/* Dual Primary Action Buttons: Side-by-Side Single Row on Mobile & Desktop */}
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
                className="blx-sheen-btn inline-flex h-11 items-center justify-center gap-1.5 sm:gap-2 rounded-lg bg-gradient-to-r from-[#002EB8] via-[#0041E0] to-[#0052D4] px-3.5 sm:px-5 font-display text-[13px] sm:text-sm font-semibold text-white shadow-[0_6px_18px_rgba(0,46,184,0.28)] transition-all duration-200 hover:brightness-105 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0041E0] focus-visible:ring-offset-2"
              >
                <RobuxIcon className="h-4 w-4 shrink-0" />
                <span>Beli Robux</span>
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.965 }}
                transition={IOS_SPRING}
                onClick={() => openServicePage('item_game')}
                className="inline-flex h-11 items-center justify-center gap-1.5 sm:gap-2 rounded-xl border-[1.5px] border-[#93C5FD] bg-gradient-to-r from-[#EFF6FF] to-[#DBEAFE] px-3 sm:px-4.5 font-display text-[12.5px] sm:text-[13.5px] font-semibold text-[#003EE0] shadow-[0_3px_0_0_#93C5FD] transition-all duration-200 hover:border-[#0047FF] hover:brightness-98 whitespace-nowrap cursor-pointer"
              >
                <Gift className="h-4 w-4 shrink-0 text-[#0047FF]" />
                <span>Gift Item ({inStockItems.length})</span>
              </motion.button>
            </motion.div>
          </div>

          {/* Right Stage: Stationary Enlarged Half-Body Avatar + Tight Auto-Floating iOS Cards (Mobile & Desktop) */}
          <div className="lg:col-span-6 relative flex flex-col items-center justify-end overflow-hidden border-t lg:border-t-0 lg:border-l border-[#EEF2F7] bg-[radial-gradient(circle_at_50%_62%,rgba(0,184,245,0.11),rgba(255,255,255,0)_74%)] px-2 pt-3 pb-0 sm:px-5 sm:pt-6 min-h-[256px] sm:min-h-[400px] lg:min-h-[415px]">
            {/* Tight Centered Stage Wrapper so 4 floating cards hug the half-body avatar closely on BOTH mobile & desktop */}
            <div className="relative mx-auto flex w-full max-w-[348px] sm:max-w-[448px] items-end justify-center h-[248px] sm:h-[385px] lg:h-[405px]">
              {/* Subtle Static Halo Accent behind Half-Body Avatar */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 h-52 w-52 sm:h-72 sm:w-72 rounded-full bg-[radial-gradient(circle,rgba(0,71,255,0.09)_0%,rgba(0,184,245,0.04)_48%,transparent_72%)]"
              />

              {/* Rock-Solid Stationary Half-Body Mascot (zero hover/cursor/touch movement) */}
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.48, delay: 0.08, ease: IOS_EASE }}
                className="pointer-events-none select-none relative z-10 mt-auto h-[230px] w-[230px] sm:h-[345px] sm:w-[345px] lg:h-[365px] lg:w-[365px] overflow-hidden [mask-image:linear-gradient(to_bottom,#000_0%,#000_82%,transparent_100%)]"
              >
                {/* Enlarged 175% half-body framing (head, headphones, blue Robux coin, torso to waist) */}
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

              {/* 4 Tight Automatic iOS-Smooth Floating Quick-Pick Cards orbiting avatar on ALL screen sizes */}
              <div className="pointer-events-none absolute inset-0 z-20">
                {quickPicks.map((item, idx) => (
                  <motion.div
                    key={item.key}
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{
                      duration: 0.45,
                      delay: 0.14 + idx * 0.07,
                      ease: IOS_EASE,
                    }}
                    className={`pointer-events-auto absolute ${item.positionClass} w-[124px] sm:w-[164px] lg:w-[170px]`}
                  >
                    {/* Pure Automatic iOS Floating Layer (uninterrupted by mouse or touch) */}
                    <motion.div
                      animate={{
                        y: item.floatY,
                        x: item.floatX,
                        rotate: item.floatRotate,
                      }}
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
                        className="group flex w-full items-center justify-between gap-1.5 sm:gap-2 rounded-xl border-[1.5px] border-[#93C5FD] bg-gradient-to-br from-[#EFF6FF] via-white to-[#DBEAFE] px-2.5 py-2 sm:px-3 sm:py-2.5 text-left shadow-[0_8px_20px_rgba(0,71,255,0.14),0_3px_0_0_#93C5FD] transition-[border-color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[#0047FF] hover:shadow-[0_12px_28px_rgba(0,71,255,0.22)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0047FF]"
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
                              <RobuxCoin3D
                                className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0"
                                sizes="16px"
                              />
                            )}
                            <span className="truncate">{item.label}</span>
                          </p>
                          <p className="mt-0.5 font-sans text-xs font-semibold text-[#003EE0] tabular-nums truncate">
                            {item.price}
                          </p>
                        </div>
                        <span className="hidden sm:flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#EEF4FF] text-[#003EE0] transition-colors duration-200 group-hover:bg-[#003EE0] group-hover:text-white">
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

      {/* Unified 3-Column Vibrant Luxury Value Bar */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.4, ease: IOS_EASE }}
        className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-3"
      >
        <div className="flex items-start gap-3 rounded-2xl border border-[#BFDBFE] bg-gradient-to-br from-[#EFF6FF] via-white to-[#DBEAFE]/70 p-3.5 shadow-[0_8px_20px_rgba(0,71,255,0.08)]">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0047FF] to-[#002EB8] text-white shadow-sm">
            <Zap className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-sm sm:text-[15px] font-bold text-[#0F172A]">
              Pengiriman Otomatis
            </h2>
            <p className="mt-0.5 text-xs leading-snug text-[#475569]">
              {data.orderSummary.totalRobuxDelivered > 0
                ? `${formatRobux(data.orderSummary.totalRobuxDelivered)} Robux terkirim otomatis lewat sistem akun Premium.`
                : 'Diproses otomatis langsung ke akun Roblox tujuan setelah pembayaran lunas.'}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-2xl border border-[#DDD6FE] bg-gradient-to-br from-[#F5F3FF] via-white to-[#EDE9FE]/80 p-3.5 shadow-[0_8px_20px_rgba(109,40,217,0.08)]">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#7C3AED] to-[#5B21B6] text-white shadow-sm">
            <CreditCard className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-sm sm:text-[15px] font-bold text-[#0F172A]">
              Tripay Instan 24 Jam
            </h2>
            <p className="mt-0.5 text-xs leading-snug text-[#475569]">
              Tersedia {data.paymentChannels.length} metode pembayaran aktif:
              QRIS, E-Wallet, Virtual Account, dan Retail.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-2xl border border-[#A7F3D0] bg-gradient-to-br from-[#ECFDF5] via-white to-[#D1FAE5]/75 p-3.5 shadow-[0_8px_20px_rgba(5,150,105,0.08)]">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#059669] to-[#047857] text-white shadow-sm">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-sm sm:text-[15px] font-bold text-[#0F172A]">
              Transaksi Terverifikasi
            </h2>
            <p className="mt-0.5 text-xs leading-snug text-[#475569]">
              {data.orderSummary.completedOrders > 0
                ? `${formatRobux(data.orderSummary.completedOrders)} pesanan selesai terverifikasi. Lacak invoice kapan saja.`
                : 'Legal 100%, tanpa password untuk Via Username dan Gamepass, dengan pelacakan invoice real-time.'}
            </p>
          </div>
        </div>
      </motion.div>

      {/* Interactive "Bantu Aku Pilih" Recommender Card */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.36, ease: IOS_EASE }}
        className="mt-4 rounded-3xl border border-[#BFDBFE] bg-gradient-to-br from-[#EFF6FF] via-[#F5F9FF] to-[#E0ECFF] p-4 sm:p-5 shadow-[0_8px_28px_rgba(0,71,255,0.08)]"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-3 flex-1">
            <div>
              <p className="inline-flex items-center gap-1.5 font-display text-sm sm:text-base font-bold text-[#0F172A]">
                <Sparkles className="h-4 w-4 text-[#0047FF]" />
                <span>Bantu aku pilih</span>
              </p>
              <p className="text-xs text-[#526075]">
                Jawab 2 pertanyaan singkat, langsung ketemu layanan yang paling cocok untukmu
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
                    className={`flex h-9 items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                      prefSpeed === 'fast'
                        ? 'border-[#0047FF] bg-[#0047FF] text-white shadow-sm'
                        : 'border-[#DCE4F0] bg-white text-[#334155] hover:border-[#93C5FD]'
                    }`}
                  >
                    <Zap className="h-3.5 w-3.5" />
                    <span>Cepat masuk</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrefSpeed('cheap')}
                    className={`flex h-9 items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                      prefSpeed === 'cheap'
                        ? 'border-[#0047FF] bg-[#0047FF] text-white shadow-sm'
                        : 'border-[#DCE4F0] bg-white text-[#334155] hover:border-[#93C5FD]'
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
                    className={`flex h-9 items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                      prefPassword === 'allow'
                        ? 'border-[#0047FF] bg-[#0047FF] text-white shadow-sm'
                        : 'border-[#DCE4F0] bg-white text-[#334155] hover:border-[#93C5FD]'
                    }`}
                  >
                    <span>Boleh</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrefPassword('no')}
                    className={`flex h-9 items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                      prefPassword === 'no'
                        ? 'border-[#0047FF] bg-[#0047FF] text-white shadow-sm'
                        : 'border-[#DCE4F0] bg-white text-[#334155] hover:border-[#93C5FD]'
                    }`}
                  >
                    <span>Nggak mau</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Vibrant Recommendation Pill */}
          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => openServicePage(recommendedCard.id)}
            className="blx-sheen-btn flex items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-[#002EB8] via-[#0047FF] to-[#0077FF] p-3 text-left text-white shadow-[0_12px_28px_rgba(0,71,255,0.28)] lg:w-[345px] shrink-0 cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-white/30 bg-white/15 backdrop-blur-xs">
                <Image
                  src={recommendedCard.characterImg}
                  alt={recommendedCard.title}
                  fill
                  sizes="48px"
                  className="object-contain object-bottom drop-shadow-sm"
                />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#BAE6FD]">✓ Cocok untukmu</p>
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

      {/* 4-Column Vibrant Luxury Character Service Cards */}
      <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {serviceCards.map((card, idx) => {
          const Icon = card.icon;
          const isActive = activeService === card.id;
          const isRecommended = recommendedService === card.id;
          const isAvailable = data.serviceAvailability[card.id];

          const accentColors: Record<ServiceType, string> = {
            robux_username: 'from-[#0047FF] to-[#002EB8]',
            robux_5hari: 'from-[#7C3AED] to-[#5B21B6]',
            robux_instan: 'from-[#0891B2] to-[#0E7490]',
            item_game: 'from-[#059669] to-[#047857]',
          };

          return (
            <motion.button
              key={card.id}
              type="button"
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{
                duration: 0.35,
                delay: idx * 0.05,
                ease: IOS_EASE,
              }}
              whileHover={{ y: -4 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => openServicePage(card.id)}
              className={`relative group flex flex-col justify-between rounded-3xl border bg-gradient-to-br ${card.cardGradient} p-4 text-left transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0041E0] ${card.cardShadow} ${
                isRecommended
                  ? 'border-2 border-[#0047FF] ring-2 ring-[#0047FF]/15'
                  : isActive
                    ? 'border-2 border-[#0041E0] ring-1 ring-[#0041E0]/15'
                    : card.cardBorder
              }`}
            >
              {isRecommended && (
                <span className="absolute -top-3 left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#002EB8] to-[#0047FF] px-3 py-0.5 text-[11px] font-bold text-white shadow-[0_6px_16px_rgba(0,71,255,0.35)] whitespace-nowrap">
                  <Check className="h-3 w-3" />
                  <span>Cocok untukmu</span>
                </span>
              )}

              {/* Clipped Decorative Glow Layer */}
              <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl">
                <div className={`absolute -right-8 -top-8 h-36 w-36 rounded-full blur-2xl ${card.orbColor}`} />
                <div className={`absolute -bottom-8 -left-8 h-28 w-28 rounded-full blur-2xl ${card.orbColor}`} />
              </div>

              {/* 3D Custom Card Illustration */}
              <div className="pointer-events-none absolute right-2 bottom-12 z-10 h-24 w-24 sm:h-28 sm:w-28 overflow-hidden rounded-2xl transition-transform duration-300 group-hover:scale-105 group-hover:-translate-y-0.5">
                <Image
                  src={card.characterImg}
                  alt={card.title}
                  fill
                  sizes="112px"
                  className="object-cover mix-blend-multiply drop-shadow-[0_6px_12px_rgba(15,23,42,0.16)]"
                />
              </div>

              <div className="relative z-10 pr-20 sm:pr-24">
                <div className="flex items-center gap-2">
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${accentColors[card.id]} text-white shadow-sm`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                    isAvailable
                      ? card.badgeClass
                      : 'bg-[#FEE2E2] text-[#B91C1C] border-[#FCA5A5]'
                  }`}>
                    {isAvailable ? card.badge : 'Sold Out'}
                  </span>
                </div>

                <div className="mt-2.5">
                  <h3 className="font-display text-base font-extrabold tracking-tight text-[#0F172A]">
                    {card.title}
                  </h3>
                  <p className="text-xs font-semibold text-[#003EE0]">
                    {card.subtitle}
                  </p>
                </div>

                <div className="mt-3 space-y-1.5">
                  <div className="rounded-xl border border-white/80 bg-white/85 px-2.5 py-1.5 shadow-2xs backdrop-blur-xs">
                    <p className="text-[10px] text-[#64748B]">Waktu masuk</p>
                    <p className="text-xs font-bold text-[#0F172A]">{card.eta}</p>
                  </div>
                  <div className="rounded-xl border border-white/80 bg-white/85 px-2.5 py-1.5 shadow-2xs backdrop-blur-xs">
                    <p className="text-[10px] text-[#64748B]">Yang perlu disiapkan</p>
                    <p className="text-xs font-bold text-[#0F172A] truncate">{card.prep}</p>
                  </div>
                </div>
              </div>

              <div className="relative z-10 mt-3.5 flex items-center justify-between border-t border-[#DCE4F0]/80 pt-2.5">
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#003EE0] tabular-nums">
                  {card.showRobuxIcon && (
                    <RobuxCoin3D className="h-3.5 w-3.5 shrink-0" sizes="14px" />
                  )}
                  <span>{card.rateLabel}</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-xl bg-white px-2.5 py-1 text-[11px] font-bold text-[#0047FF] shadow-2xs border border-[#DBEAFE] group-hover:bg-[#0047FF] group-hover:text-white transition-colors">
                  <span>Pilih</span>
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
