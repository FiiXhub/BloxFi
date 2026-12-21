'use client';

import Image from 'next/image';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  ClipboardCheck,
  Gift,
  HelpCircle,
  Home,
  Menu,
  ShoppingBag,
  X,
} from 'lucide-react';
import { useState } from 'react';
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

export default function Navbar({ activeTab, onNavigate }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: Array<{
    id: StorefrontTab;
    label: string;
    service?: ServiceType;
    renderIcon: (active: boolean) => React.ReactNode;
  }> = [
    {
      id: 'beranda',
      label: 'Beranda',
      renderIcon: (active) => (
        <Home
          className={`h-4 w-4 shrink-0 transition-colors ${
            active ? 'text-[#0047FF]' : 'text-[#64748B] group-hover:text-[#0047FF]'
          }`}
        />
      ),
    },
    {
      id: 'beli_robux',
      label: 'Beli Robux',
      service: 'robux_username',
      renderIcon: (active) => (
        <RobuxIcon
          className={`h-4 w-4 shrink-0 transition-colors ${
            active ? 'text-[#0047FF]' : 'text-[#64748B] group-hover:text-[#0047FF]'
          }`}
        />
      ),
    },
    {
      id: 'item_game',
      label: 'Item Game',
      service: 'item_game',
      renderIcon: (active) => (
        <Gift
          className={`h-4 w-4 shrink-0 transition-colors ${
            active ? 'text-[#0047FF]' : 'text-[#64748B] group-hover:text-[#0047FF]'
          }`}
        />
      ),
    },
    {
      id: 'cara_beli',
      label: 'Cara Beli',
      renderIcon: (active) => (
        <BookOpen
          className={`h-4 w-4 shrink-0 transition-colors ${
            active ? 'text-[#0047FF]' : 'text-[#64748B] group-hover:text-[#0047FF]'
          }`}
        />
      ),
    },
    {
      id: 'cek_pesanan',
      label: 'Cek Pesanan',
      renderIcon: (active) => (
        <ClipboardCheck
          className={`h-4 w-4 shrink-0 transition-colors ${
            active ? 'text-[#0047FF]' : 'text-[#64748B] group-hover:text-[#0047FF]'
          }`}
        />
      ),
    },
  ];

  const handleSelect = (tab: StorefrontTab, service?: ServiceType) => {
    setMobileOpen(false);
    onNavigate(tab, service);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#DCE4F0] bg-[#F4F7FB]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 sm:h-15 max-w-6xl items-center justify-between gap-4 sm:gap-6 px-3.5 sm:px-6">
        {/* Zone 1: Brand Mark */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          transition={IOS_SPRING}
          onClick={() => handleSelect('beranda')}
          className="group flex items-center gap-2 sm:gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0047FF] rounded-lg cursor-pointer"
        >
          <div className="relative h-8 w-8 overflow-hidden rounded-lg bg-white border border-[#DCE4F0] shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-transform duration-200 group-hover:scale-105">
            <Image
              src="/assets/aistudio/bf_opsi2_woven_light_8a45ab8f.png"
              alt="Logo BloxFi"
              fill
              sizes="32px"
              className="object-contain p-1"
              referrerPolicy="no-referrer"
              priority
            />
          </div>
          <span className="font-display text-[17px] sm:text-[18px] font-bold tracking-tight text-[#0F172A]">
            BloxFi
          </span>
        </motion.button>

        {/* Zone 2: Full-Icon Desktop Menu with Animated iOS Active Pill */}
        <nav
          aria-label="Navigasi utama"
          className="hidden md:flex items-center gap-1 rounded-xl border border-[#DCE4F0]/90 bg-white/80 p-1 font-card text-[13px] font-medium"
        >
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <motion.button
                key={item.id}
                type="button"
                whileTap={{ scale: 0.96 }}
                transition={IOS_SPRING}
                onClick={() => handleSelect(item.id, item.service)}
                className={`group relative flex h-8.5 items-center gap-1.5 rounded-lg px-3 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'font-semibold text-[#0047FF]'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="desktopNavActive"
                    transition={IOS_SPRING}
                    className="absolute inset-0 rounded-lg bg-[#EEF4FF] border border-[#BFDBFE]/80"
                  />
                )}
                <span className="relative z-10 flex items-center gap-1.5">
                  {item.renderIcon(active)}
                  <span>{item.label}</span>
                </span>
              </motion.button>
            );
          })}
        </nav>

        {/* Zone 3: Desktop Primary CTA + Refined Mobile Quick Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <Link
            href="/faq"
            className="hidden md:inline-flex h-9.5 items-center justify-center gap-1.5 rounded-lg border border-[#DCE4F0] bg-white px-3.5 font-display text-[13px] font-semibold text-[#334155] transition-colors duration-150 hover:border-[#0047FF]/40 hover:text-[#0047FF] whitespace-nowrap shrink-0"
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span>FAQ</span>
          </Link>
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            transition={IOS_SPRING}
            onClick={() => handleSelect('beli_robux', 'robux_username')}
            className="hidden md:inline-flex h-9.5 items-center justify-center gap-1.5 rounded-lg bg-[#0047FF] px-4 font-display text-[13px] font-semibold text-white shadow-[0_3px_10px_rgba(0,71,255,0.2)] transition-colors duration-150 hover:bg-[#0036CC] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0047FF] focus-visible:ring-offset-2"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span>Order Sekarang</span>
          </motion.button>

          {/* Compact Mobile Quick-Track Button */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            transition={IOS_SPRING}
            aria-label="Cek pesanan"
            onClick={() => handleSelect('cek_pesanan')}
            className={`inline-flex h-9.5 w-9.5 items-center justify-center rounded-lg border transition-colors md:hidden cursor-pointer ${
              activeTab === 'cek_pesanan'
                ? 'border-[#0047FF] bg-[#EEF4FF] text-[#0047FF]'
                : 'border-transparent text-[#334155] hover:bg-white hover:text-[#0047FF]'
            }`}
          >
            <ClipboardCheck className="h-[18px] w-[18px]" />
          </motion.button>

          {/* Compact Mobile Menu Button */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            transition={IOS_SPRING}
            aria-label={mobileOpen ? 'Tutup menu' : 'Buka menu'}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-9.5 w-9.5 items-center justify-center rounded-lg border border-[#DCE4F0] bg-white text-[#0F172A] md:hidden cursor-pointer"
          >
            {mobileOpen ? (
              <X className="h-4.5 w-4.5" />
            ) : (
              <Menu className="h-4.5 w-4.5" />
            )}
          </motion.button>
        </div>
      </div>

      {/* Smooth iOS Mobile Navigation Sheet with Full Icons */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="border-t border-[#DCE4F0] bg-white px-4 py-3.5 md:hidden shadow-[0_12px_28px_rgba(15,23,42,0.08)]"
          >
            <div className="flex flex-col gap-1 font-card">
              {navItems.map((item) => {
                const active = activeTab === item.id;
                return (
                  <motion.button
                    key={item.id}
                    type="button"
                    whileTap={{ scale: 0.98 }}
                    onClick={() => handleSelect(item.id, item.service)}
                    className={`flex h-11 items-center gap-3 rounded-lg px-3 text-left text-[13.5px] transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#EEF4FF] font-semibold text-[#0047FF]'
                        : 'font-medium text-[#0F172A] hover:bg-[#F4F7FB]'
                    }`}
                  >
                    {item.renderIcon(active)}
                    <span>{item.label}</span>
                  </motion.button>
                );
              })}

              <Link
                href="/faq"
                onClick={() => setMobileOpen(false)}
                className="flex h-11 items-center gap-3 rounded-lg px-3 text-left text-[13.5px] font-medium text-[#0F172A] transition-colors hover:bg-[#F4F7FB]"
              >
                <HelpCircle className="h-4 w-4 shrink-0 text-[#64748B]" />
                <span>FAQ (Pusat Bantuan)</span>
              </Link>

              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => handleSelect('beli_robux', 'robux_username')}
                className="mt-2 flex h-11 items-center justify-center gap-2 rounded-lg bg-[#0047FF] font-display text-[13.5px] font-semibold text-white cursor-pointer"
              >
                <ShoppingBag className="h-4 w-4" />
                <span>Order Robux Sekarang</span>
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
