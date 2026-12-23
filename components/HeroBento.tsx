'use client';

import Image from 'next/image';
import { motion } from 'motion/react';
import {
  ChevronRight,
  Clock,
  CreditCard,
  Gamepad2,
  Gift,
  KeyRound,
  Megaphone,
  ShieldCheck,
  ShoppingCart,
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
    rateLabel: string;
    showRobuxIcon: boolean;
    eta: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'robux_username',
      title: 'Robux Via Username',
      mobileTitle: 'Via Username',
      subtitle: 'Cukup username, tanpa password',
      rateLabel: `${formatIDR(data.usernameRates.rate25)} / 25`,
      showRobuxIcon: true,
      eta: '1-60 Menit',
      icon: UserCheck,
    },
    {
      id: 'robux_5hari',
      title: 'Robux Pending 5 Hari',
      mobileTitle: 'Pending 5 Hari',
      subtitle: 'Via Gamepass publik, lebih hemat',
      rateLabel: `${formatIDR(data.gamepassRatePer100)} / 100`,
      showRobuxIcon: true,
      eta: '5-8 Hari',
      icon: Clock,
    },
    {
      id: 'robux_instan',
      title: 'Robux Via Login',
      mobileTitle: 'Via Login',
      subtitle: 'Langsung masuk saldo, tanpa pending',
      rateLabel: `${formatIDR(data.instanRates.rate80)} / 80`,
      showRobuxIcon: true,
      eta: '1-10 Menit',
      icon: KeyRound,
    },
    {
      id: 'item_game',
      title: 'Item Dalam Game',
      mobileTitle: 'Item Game',
      subtitle: 'Gift Gamepass & item Roblox',
      rateLabel: `${inStockItems.length} Item Ready`,
      showRobuxIcon: false,
      eta: 'Gift Langsung',
      icon: Gamepad2,
    },
  ];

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
        className="blx-card-shine blx-luxury-card overflow-hidden rounded-xl"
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
              className="mt-3.5 sm:mt-5 w-full max-w-[360px] lg:max-w-none divide-y divide-[#E8EEF7] rounded-lg border border-[#E2E8F0] bg-[#F8FAFD] text-left"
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
                    {formatIDR(data.gamepassRatePer100)} / 100 R$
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
                className="inline-flex h-11 items-center justify-center gap-1.5 sm:gap-2 rounded-lg border border-[#CBD5E1] bg-white px-3 sm:px-4.5 font-display text-[12.5px] sm:text-[13.5px] font-semibold text-[#0F172A] transition-colors duration-200 hover:border-[#0047FF] hover:text-[#0047FF] whitespace-nowrap cursor-pointer"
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
                        className="group flex w-full items-center justify-between gap-1.5 sm:gap-2 rounded-lg border border-[#DCE4F0] bg-white px-2.5 py-2 sm:px-3 sm:py-2.5 text-left shadow-[0_6px_18px_rgba(15,23,42,0.075)] transition-[border-color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[#0047FF] hover:shadow-[0_10px_26px_rgba(0,71,255,0.12)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0047FF]"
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

      {/* Unified 3-Column Compact Luxury Value Bar */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.4, ease: IOS_EASE }}
        className="blx-luxury-card mt-3 grid grid-cols-1 divide-y md:grid-cols-3 md:divide-y-0 md:divide-x divide-[#EEF2F7] rounded-xl"
      >
        <div className="flex items-start gap-2.5 p-3 sm:p-3.5 transition-colors hover:bg-[#FAFBFD]">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E2EAF6] bg-[#F4F8FF] text-[#0047FF]">
            <Zap className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-sm sm:text-[15px] font-bold text-[#0F172A]">
              Pengiriman Otomatis
            </h2>
            <p className="mt-0.5 text-xs leading-snug text-[#526075]">
              {data.orderSummary.totalRobuxDelivered > 0
                ? `${formatRobux(data.orderSummary.totalRobuxDelivered)} Robux terkirim otomatis lewat sistem akun Premium.`
                : 'Diproses otomatis langsung ke akun Roblox tujuan setelah pembayaran lunas.'}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-2.5 p-3 sm:p-3.5 transition-colors hover:bg-[#FAFBFD]">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E2EAF6] bg-[#F4F8FF] text-[#003EE0]">
            <CreditCard className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-sm sm:text-[15px] font-bold text-[#0F172A]">
              Midtrans & Tripay Instan
            </h2>
            <p className="mt-0.5 text-xs leading-snug text-[#526075]">
              Tersedia {data.paymentChannels.length} metode pembayaran aktif:
              QRIS, E-Wallet, Virtual Account, dan Retail.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-2.5 p-3 sm:p-3.5 transition-colors hover:bg-[#FAFBFD]">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E2EAF6] bg-[#F4F8FF] text-[#003EE0]">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-sm sm:text-[15px] font-bold text-[#0F172A]">
              Transaksi Terverifikasi
            </h2>
            <p className="mt-0.5 text-xs leading-snug text-[#526075]">
              {data.orderSummary.completedOrders > 0
                ? `${formatRobux(data.orderSummary.completedOrders)} pesanan selesai terverifikasi. Lacak invoice kapan saja.`
                : 'Legal 100%, tanpa password untuk Via Username dan Gamepass, dengan pelacakan invoice real-time.'}
            </p>
          </div>
        </div>
      </motion.div>

      {/* 4-Column Compact Luxury Service Switcher Cards */}
      <div className="mt-3 grid grid-cols-2 gap-2 sm:gap-2.5 lg:grid-cols-4">
        {serviceCards.map((card, idx) => {
          const Icon = card.icon;
          const isActive = activeService === card.id;
          const isAvailable = data.serviceAvailability[card.id];

          // SVG decoration backgrounds per service — elegant abstracted shapes
          const svgDecorations: Record<ServiceType, React.ReactNode> = {
            robux_username: (
              <svg className="absolute -right-3 -top-3 h-28 w-28 opacity-[0.07] text-[#0047FF]" fill="currentColor" viewBox="0 0 100 100" aria-hidden="true">
                <circle cx="70" cy="30" r="28" />
                <circle cx="85" cy="65" r="18" />
                <circle cx="55" cy="75" r="12" />
                <circle cx="40" cy="20" r="8" />
              </svg>
            ),
            robux_5hari: (
              <svg className="absolute -right-2 -top-4 h-28 w-28 opacity-[0.07] text-[#0047FF]" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 100 100" aria-hidden="true">
                <path d="M50 10 L60 35 L88 35 L65 55 L75 80 L50 62 L25 80 L35 55 L12 35 L40 35 Z" />
                <circle cx="50" cy="50" r="38" strokeDasharray="8 4" />
              </svg>
            ),
            robux_instan: (
              <svg className="absolute -right-3 -top-3 h-28 w-28 opacity-[0.07] text-[#0047FF]" fill="currentColor" viewBox="0 0 100 100" aria-hidden="true">
                <polygon points="50,5 95,27.5 95,72.5 50,95 5,72.5 5,27.5" />
                <polygon points="50,20 80,35 80,65 50,80 20,65 20,35" fillOpacity="0.5" />
              </svg>
            ),
            item_game: (
              <svg className="absolute -right-3 -top-3 h-28 w-28 opacity-[0.07] text-[#0047FF]" fill="currentColor" viewBox="0 0 100 100" aria-hidden="true">
                <rect x="10" y="30" width="80" height="55" rx="12" />
                <rect x="30" y="15" width="40" height="22" rx="8" />
                <circle cx="40" cy="58" r="6" fill="white" />
                <rect x="34" y="52" width="12" height="12" rx="2" fill="white" />
                <circle cx="60" cy="58" r="6" fill="white" />
                <circle cx="70" cy="58" r="6" fill="white" />
              </svg>
            ),
          };

          // Per-service accent color for the icon bg when active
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
                duration: 0.38,
                delay: idx * 0.05,
                ease: IOS_EASE,
              }}
              whileTap={{ scale: 0.975 }}
              onClick={() => openServicePage(card.id)}
              className={`blx-card-shine relative group flex flex-col justify-between overflow-hidden rounded-xl border p-2.5 sm:p-3.5 text-left transition-[border-color,box-shadow] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0041E0] ${
                isActive
                  ? 'blx-active-service-card border-[#0041E0] bg-gradient-to-br from-white via-[#F6FAFF] to-[#EEF5FF] ring-1 ring-[#0041E0]/15 shadow-[0_6px_18px_rgba(0,65,224,0.1)]'
                  : 'border-[#DCE4F0] bg-white hover:border-[#94B5FF] shadow-[0_1px_4px_rgba(15,23,42,0.03)]'
              }`}
            >
              {/* SVG decoration in background */}
              {svgDecorations[card.id]}

              <div className="relative z-10">
                <div className="flex items-center justify-between gap-1.5">
                  <div
                    className={`flex h-7.5 w-7.5 items-center justify-center rounded-lg transition-colors ${
                      isActive
                        ? `bg-gradient-to-br ${accentColors[card.id]} text-white shadow-sm border-0`
                        : 'border border-[#E2EAF6] bg-[#F4F8FF] text-[#003EE0] group-hover:bg-[#EAF1FF]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  </div>
                  <span
                    className={`text-xs font-medium whitespace-nowrap ${
                      isAvailable ? 'text-[#526075]' : 'text-[#DC2626]'
                    }`}
                  >
                    {isAvailable ? card.eta : 'Tutup'}
                  </span>
                </div>

                <div className="mt-2 sm:mt-2.5">
                  <h3 className="font-display text-[13.5px] sm:text-[15px] font-bold tracking-tight text-[#0F172A]">
                    <span className="sm:hidden">{card.mobileTitle}</span>
                    <span className="hidden sm:inline">{card.title}</span>
                  </h3>
                  <p className="mt-0.5 text-xs leading-snug text-[#526075] line-clamp-2">
                    {card.subtitle}
                  </p>
                </div>
              </div>

              <div className="relative z-10 mt-2 sm:mt-2.5 flex items-center justify-between border-t border-[#EEF2F7] pt-2">
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#003EE0] tabular-nums truncate">
                  {card.showRobuxIcon && (
                    <RobuxCoin3D className="h-3.5 w-3.5 shrink-0" sizes="14px" />
                  )}
                  <span className="truncate">{card.rateLabel}</span>
                </span>
                <ChevronRight
                  className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${
                    isActive
                      ? 'text-[#003EE0] translate-x-0.5'
                      : 'text-[#526075] group-hover:text-[#003EE0] group-hover:translate-x-0.5'
                  }`}
                />
              </div>

              {isActive && (
                <motion.div
                  layoutId="activeServiceBar"
                  transition={IOS_SPRING}
                  className="absolute inset-x-0 bottom-0 h-[2.5px] bg-gradient-to-r from-[#003BFF] to-[#00AEF2]"
                />
              )}
            </motion.button>
          );
        })}
      </div>
    </section>
  );
}
