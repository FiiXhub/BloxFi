'use client';

import Image from 'next/image';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  ChevronDown,
  ClipboardCheck,
  Clock,
  Gift,
  HelpCircle,
  Home,
  KeyRound,
  Menu,
  ShoppingBag,
  User,
  X,
  Zap,
} from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { RobuxIcon } from '@/components/BrandIcons';
import type { StorefrontTab } from '@/lib/navigation';
import type { ServiceType } from '@/lib/types';

interface NavbarProps {
  activeTab: StorefrontTab;
  onNavigate: (tab: StorefrontTab, service?: ServiceType) => void;
}

const IOS_SPRING = {
  type: 'spring' as const,
  stiffness: 380,
  damping: 32,
  mass: 0.85,
};

// Sub-items dropdown Beli Robux
const ROBUX_SERVICES: Array<{
  tab: StorefrontTab;
  service: ServiceType;
  label: string;
  desc: string;
  icon: React.ReactNode;
  badge?: string;
}> = [
  {
    tab: 'robux_username',
    service: 'robux_username',
    label: 'Via Username',
    desc: 'Langsung ke username, 1–60 mnt',
    icon: <User className="h-4 w-4" />,
    badge: 'Populer',
  },
  {
    tab: 'robux_5hari',
    service: 'robux_5hari',
    label: 'Pending 5 Hari',
    desc: 'Gamepass, lebih hemat',
    icon: <Clock className="h-4 w-4" />,
  },
  {
    tab: 'robux_instan',
    service: 'robux_instan',
    label: 'Via Login (Instan)',
    desc: 'Tercepat, 1–10 menit',
    icon: <Zap className="h-4 w-4" />,
  },
];

export default function Navbar({ activeTab, onNavigate }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [robuxDropdownOpen, setRobuxDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setRobuxDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Lock scroll when mobile menu open
  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [mobileOpen]);

  const isRobuxActive =
    activeTab === 'beli_robux' ||
    activeTab === 'robux_username' ||
    activeTab === 'robux_5hari' ||
    activeTab === 'robux_instan';

  const handleSelect = (tab: StorefrontTab, service?: ServiceType) => {
    setMobileOpen(false);
    setRobuxDropdownOpen(false);
    onNavigate(tab, service);
  };

  const mainNavItems: Array<{
    id: StorefrontTab;
    label: string;
    service?: ServiceType;
    icon: React.ReactNode;
  }> = [
    { id: 'beranda', label: 'Beranda', icon: <Home className="h-4 w-4" /> },
    { id: 'item_game', label: 'Item Game', service: 'item_game', icon: <Gift className="h-4 w-4" /> },
    { id: 'cara_beli', label: 'Cara Beli', icon: <BookOpen className="h-4 w-4" /> },
    { id: 'cek_pesanan', label: 'Cek Pesanan', icon: <ClipboardCheck className="h-4 w-4" /> },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 px-0 sm:px-4">
        <div className="mx-auto flex h-15 max-w-6xl items-center justify-between gap-3 sm:rounded-b-[26px] border-b sm:border-x border-[#DCE6F8]/90 bg-white/90 px-4 sm:px-6 backdrop-blur-xl shadow-[0_12px_36px_-12px_rgba(15,23,42,0.12)]">

          {/* Brand */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            transition={IOS_SPRING}
            onClick={() => handleSelect('beranda')}
            className="flex items-center gap-2 shrink-0 cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0047FF]"
          >
            <div className="relative h-8 w-8 overflow-hidden rounded-lg bg-white border border-[#DCE4F0] shadow-sm">
              <Image
                src="/assets/aistudio/bf_opsi2_woven_light_8a45ab8f.png"
                alt="BloxFi"
                fill sizes="32px"
                className="object-contain p-1"
                referrerPolicy="no-referrer"
                priority
              />
            </div>
            <span className="font-display text-[17px] font-bold tracking-tight text-[#0F172A]">BloxFi</span>
          </motion.button>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-1 rounded-full bg-[#F1F5FD] p-1 border border-[#DCE6F8] text-[13px] font-semibold">
            {/* Beranda */}
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={IOS_SPRING}
              onClick={() => handleSelect('beranda')}
              className={`relative flex h-8 items-center gap-1.5 rounded-full px-3.5 whitespace-nowrap cursor-pointer transition-colors ${
                activeTab === 'beranda' ? 'font-bold text-white' : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {activeTab === 'beranda' && (
                <motion.span layoutId="desktopNavActive" transition={IOS_SPRING}
                  className="absolute inset-0 rounded-full bg-[#0F172A] shadow-sm" />
              )}
              <span className="relative z-10 flex items-center gap-1.5">
                <Home className="h-3.5 w-3.5 shrink-0" />
                <span>Beranda</span>
              </span>
            </motion.button>

            {/* Beli Robux — dropdown */}
            <div className="relative" ref={dropdownRef}>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                transition={IOS_SPRING}
                onClick={() => setRobuxDropdownOpen((p) => !p)}
                className={`relative flex h-8 items-center gap-1.5 rounded-full px-3.5 whitespace-nowrap cursor-pointer transition-colors ${
                  isRobuxActive ? 'font-bold text-white' : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {isRobuxActive && (
                  <motion.span layoutId="desktopNavActive" transition={IOS_SPRING}
                    className="absolute inset-0 rounded-full bg-[#0F172A] shadow-sm" />
                )}
                <span className="relative z-10 flex items-center gap-1.5">
                  <RobuxIcon className="h-3.5 w-3.5 shrink-0" />
                  <span>Beli Robux</span>
                  <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-200 ${robuxDropdownOpen ? 'rotate-180' : ''}`} />
                </span>
              </motion.button>

              {/* Dropdown */}
              <AnimatePresence>
                {robuxDropdownOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.97 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute left-0 top-full mt-2 w-64 overflow-hidden rounded-2xl border border-[#DCE4F0] bg-white shadow-[0_8px_32px_rgba(15,23,42,0.12)] z-50"
                  >
                    <div className="p-1.5">
                      {ROBUX_SERVICES.map((item) => {
                        const isActive = activeTab === item.tab;
                        return (
                          <button
                            key={item.tab}
                            type="button"
                            onClick={() => handleSelect(item.tab, item.service)}
                            className={`group w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer ${
                              isActive ? 'bg-[#EEF4FF]' : 'hover:bg-[#F8FAFD]'
                            }`}
                          >
                            <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                              isActive
                                ? 'border-[#BFDBFE] bg-[#EFF6FF] text-[#0047FF]'
                                : 'border-[#E2E8F0] bg-[#F8FAFD] text-[#475569] group-hover:border-[#BFDBFE] group-hover:text-[#0047FF]'
                            }`}>
                              {item.icon}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <p className={`text-sm font-semibold ${isActive ? 'text-[#0047FF]' : 'text-[#0F172A]'}`}>
                                  {item.label}
                                </p>
                                {item.badge && (
                                  <span className="rounded-md bg-[#0047FF] px-1.5 py-0.5 text-[10px] font-bold text-white">
                                    {item.badge}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-[#64748B] mt-0.5">{item.desc}</p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    <div className="border-t border-[#F1F5F9] p-1.5">
                      <button
                        type="button"
                        onClick={() => handleSelect('robux_username', 'robux_username')}
                        className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#0047FF] py-2.5 text-sm font-semibold text-white cursor-pointer hover:bg-[#0036CC] transition-colors"
                      >
                        <ShoppingBag className="h-4 w-4" />
                        Order Sekarang
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Item Game, Cara Beli, Cek Pesanan */}
            {mainNavItems.slice(1).map((item) => {
              const active = activeTab === item.id;
              return (
                <motion.button
                  key={item.id}
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  transition={IOS_SPRING}
                  onClick={() => handleSelect(item.id, item.service)}
                  className={`relative flex h-8 items-center gap-1.5 rounded-full px-3.5 whitespace-nowrap cursor-pointer transition-colors ${
                    active ? 'font-bold text-white' : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {active && (
                    <motion.span layoutId="desktopNavActive" transition={IOS_SPRING}
                      className="absolute inset-0 rounded-full bg-[#0F172A] shadow-sm" />
                  )}
                  <span className="relative z-10 flex items-center gap-1.5">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                </motion.button>
              );
            })}
          </nav>

          {/* Desktop CTA + Mobile buttons */}
          <div className="flex items-center gap-1.5 shrink-0">
            <Link
              href="/faq"
              className="hidden md:inline-flex h-9 items-center gap-1.5 rounded-full border border-[#DCE6F8] bg-white px-3.5 text-[13px] font-semibold text-[#334155] hover:border-[#0047FF]/40 hover:text-[#0047FF] transition-colors"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span>FAQ</span>
            </Link>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={IOS_SPRING}
              onClick={() => handleSelect('robux_username', 'robux_username')}
              className="blx-sheen-btn hidden md:inline-flex h-9 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#003BFF] via-[#0055FF] to-[#0088FF] px-4.5 text-[13px] font-semibold text-white shadow-[0_10px_24px_-6px_rgba(0,71,255,0.5)] hover:brightness-105 transition-all cursor-pointer"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              Order Sekarang
            </motion.button>

            {/* Mobile: cek pesanan quick button */}
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              transition={IOS_SPRING}
              aria-label="Cek pesanan"
              onClick={() => handleSelect('cek_pesanan')}
              className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors md:hidden cursor-pointer ${
                activeTab === 'cek_pesanan'
                  ? 'border-[#0047FF] bg-[#EEF4FF] text-[#0047FF]'
                  : 'border-[#DCE4F0] bg-white text-[#334155]'
              }`}
            >
              <ClipboardCheck className="h-[18px] w-[18px]" />
            </motion.button>

            {/* Mobile: hamburger */}
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              transition={IOS_SPRING}
              aria-label={mobileOpen ? 'Tutup menu' : 'Buka menu'}
              onClick={() => setMobileOpen((p) => !p)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCE4F0] bg-white text-[#0F172A] md:hidden cursor-pointer"
            >
              <AnimatePresence mode="wait" initial={false}>
                {mobileOpen ? (
                  <motion.span key="close" initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.15 }}>
                    <X className="h-4.5 w-4.5" />
                  </motion.span>
                ) : (
                  <motion.span key="open" initial={{ rotate: 90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: -90, opacity: 0 }} transition={{ duration: 0.15 }}>
                    <Menu className="h-4.5 w-4.5" />
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          </div>
        </div>
      </header>

      {/* ── Mobile full-screen overlay with blur backdrop ───────────────────── */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            {/* Blur backdrop */}
            <motion.div
              key="backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-30 bg-[#0F172A]/40 backdrop-blur-sm md:hidden"
              onClick={() => setMobileOpen(false)}
            />

            {/* Menu panel — slides from top */}
            <motion.div
              key="mobile-menu"
              initial={{ opacity: 0, y: -16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
              className="fixed top-15 left-3 right-3 z-40 overflow-hidden rounded-3xl border-[1.5px] border-[#7DB4FF] bg-gradient-to-br from-[#D6E8FF] via-[#E6E4FF] to-[#CBE5FF] shadow-[0_20px_54px_rgba(0,71,255,0.28)] md:hidden"
            >
              <div className="bg-gradient-to-r from-[#0034CC] via-[#0047FF] to-[#0284C7] px-4 py-3 text-white flex items-center justify-between">
                <div>
                  <p className="font-display text-sm font-extrabold">Menu Navigasi BloxFi</p>
                  <p className="text-[11px] text-blue-100">Top Up Robux &amp; Item Roblox 24 Jam</p>
                </div>
                <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-bold">Legal 100%</span>
              </div>
              <div className="p-3 space-y-1.5">
                {/* Beranda */}
                <button
                  type="button"
                  onClick={() => handleSelect('beranda')}
                  className={`w-full flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left cursor-pointer transition-all ${
                    activeTab === 'beranda'
                      ? 'bg-gradient-to-r from-[#0047FF] to-[#0077FF] text-white shadow-md'
                      : 'bg-white/75 border border-white/80 hover:bg-white text-[#0F172A]'
                  }`}
                >
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    activeTab === 'beranda' ? 'bg-white/20 text-white' : 'bg-gradient-to-br from-[#0047FF] to-[#0284C7] text-white shadow-xs'
                  }`}>
                    <Home className="h-4.5 w-4.5" />
                  </span>
                  <span className="font-display font-bold text-[14px]">Beranda</span>
                </button>

                {/* Beli Robux — section header */}
                <div className="pt-1.5 pb-0.5 px-1">
                  <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#1E3A8A]/75">Beli Robux</p>
                </div>
                {ROBUX_SERVICES.map((item, sIdx) => {
                  const isActive = activeTab === item.tab;
                  const badgeBg = sIdx === 0
                    ? 'from-[#0047FF] to-[#2563EB]'
                    : sIdx === 1
                      ? 'from-[#7C3AED] to-[#6D28D9]'
                      : 'from-[#059669] to-[#0D9488]';
                  return (
                    <button
                      key={item.tab}
                      type="button"
                      onClick={() => handleSelect(item.tab, item.service)}
                      className={`w-full flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left cursor-pointer transition-all ${
                        isActive
                          ? 'bg-gradient-to-r from-[#0047FF] to-[#0077FF] text-white shadow-md'
                          : 'bg-white/75 border border-white/80 hover:bg-white text-[#0F172A]'
                      }`}
                    >
                      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        isActive ? 'bg-white/20 text-white' : `bg-gradient-to-br ${badgeBg} text-white shadow-xs`
                      }`}>
                        {item.icon}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className={`font-display font-bold text-[14px] ${isActive ? 'text-white' : 'text-[#0F172A]'}`}>
                            {item.label}
                          </span>
                          {item.badge && (
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${isActive ? 'bg-white text-[#0047FF]' : 'bg-[#0047FF] text-white'}`}>
                              {item.badge}
                            </span>
                          )}
                        </div>
                        <p className={`text-xs ${isActive ? 'text-blue-100' : 'text-[#475569]'}`}>{item.desc}</p>
                      </div>
                    </button>
                  );
                })}

                {/* Divider */}
                <div className="my-1.5 border-t border-[#93C5FD]/50" />

                {/* Item Game, Cara Beli, Cek Pesanan */}
                {[
                  { id: 'item_game' as StorefrontTab, service: 'item_game' as ServiceType, label: 'Item Game', icon: <Gift className="h-4.5 w-4.5" />, bg: 'from-[#D97706] to-[#F59E0B]' },
                  { id: 'cara_beli' as StorefrontTab, label: 'Cara Beli', icon: <BookOpen className="h-4.5 w-4.5" />, bg: 'from-[#0891B2] to-[#06B6D4]' },
                  { id: 'cek_pesanan' as StorefrontTab, label: 'Cek Pesanan', icon: <ClipboardCheck className="h-4.5 w-4.5" />, bg: 'from-[#4F46E5] to-[#6366F1]' },
                ].map((item) => {
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelect(item.id, item.service)}
                      className={`w-full flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left cursor-pointer transition-all ${
                        isActive
                          ? 'bg-gradient-to-r from-[#0047FF] to-[#0077FF] text-white shadow-md'
                          : 'bg-white/75 border border-white/80 hover:bg-white text-[#0F172A]'
                      }`}
                    >
                      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        isActive ? 'bg-white/20 text-white' : `bg-gradient-to-br ${item.bg} text-white shadow-xs`
                      }`}>
                        {item.icon}
                      </span>
                      <span className="font-display font-bold text-[14px]">{item.label}</span>
                    </button>
                  );
                })}

                {/* FAQ */}
                <Link
                  href="/faq"
                  onClick={() => setMobileOpen(false)}
                  className="w-full flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left bg-white/75 border border-white/80 hover:bg-white text-[#0F172A] transition-colors"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#EC4899] to-[#F43F5E] text-white shadow-xs">
                    <HelpCircle className="h-4.5 w-4.5" />
                  </span>
                  <span className="font-display font-bold text-[14px]">FAQ (Pusat Bantuan)</span>
                </Link>
              </div>

              {/* CTA bottom */}
              <div className="border-t border-[#93C5FD]/50 bg-white/40 p-3">
                <button
                  type="button"
                  onClick={() => handleSelect('robux_username', 'robux_username')}
                  className="blx-sheen-btn w-full flex h-12 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#002EB8] via-[#0047FF] to-[#0088FF] font-display text-[14px] font-bold text-white cursor-pointer hover:brightness-105 transition-all shadow-[0_8px_20px_rgba(0,71,255,0.35)]"
                >
                  <ShoppingBag className="h-4.5 w-4.5" />
                  Order Robux Sekarang
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
