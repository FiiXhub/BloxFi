'use client';

import { motion } from 'motion/react';
import { BookOpen, ClipboardCheck, Gift, Home } from 'lucide-react';
import { RobuxIcon } from '@/components/BrandIcons';
import type { StorefrontTab } from '@/lib/navigation';
import type { ServiceType } from '@/lib/types';

interface MobileBottomNavProps {
  activeTab: StorefrontTab;
  onNavigate: (tab: StorefrontTab, service?: ServiceType) => void;
}

const IOS_SPRING = {
  type: 'spring' as const,
  stiffness: 380,
  damping: 32,
  mass: 0.85,
};

export default function MobileBottomNav({
  activeTab,
  onNavigate,
}: MobileBottomNavProps) {
  const tabs: Array<{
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
          className={`h-[18px] w-[18px] transition-colors ${
            active ? 'text-[#0047FF]' : 'text-[#64748B]'
          }`}
        />
      ),
    },
    {
      id: 'beli_robux',
      label: 'Robux',
      service: 'robux_username',
      renderIcon: (active) => (
        <RobuxIcon
          className={`h-[18px] w-[18px] transition-colors ${
            active ? 'text-[#0047FF]' : 'text-[#64748B]'
          }`}
        />
      ),
    },
    {
      id: 'item_game',
      label: 'Item',
      service: 'item_game',
      renderIcon: (active) => (
        <Gift
          className={`h-[18px] w-[18px] transition-colors ${
            active ? 'text-[#0047FF]' : 'text-[#64748B]'
          }`}
        />
      ),
    },
    {
      id: 'cara_beli',
      label: 'Panduan',
      renderIcon: (active) => (
        <BookOpen
          className={`h-[18px] w-[18px] transition-colors ${
            active ? 'text-[#0047FF]' : 'text-[#64748B]'
          }`}
        />
      ),
    },
    {
      id: 'cek_pesanan',
      label: 'Pesanan',
      renderIcon: (active) => (
        <ClipboardCheck
          className={`h-[18px] w-[18px] transition-colors ${
            active ? 'text-[#0047FF]' : 'text-[#64748B]'
          }`}
        />
      ),
    },
  ];

  return (
    <nav
      aria-label="Navigasi bawah mobile"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#DCE4F0] bg-white/96 backdrop-blur-sm shadow-[0_-4px_16px_rgba(15,23,42,0.06)] md:hidden pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto grid max-w-md grid-cols-5">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <motion.button
              key={tab.id}
              type="button"
              whileTap={{ scale: 0.9 }}
              transition={IOS_SPRING}
              onClick={() => onNavigate(tab.id, tab.service)}
              className={`relative flex h-14 flex-col items-center justify-center gap-1 px-0.5 cursor-pointer transition-colors ${
                isActive
                  ? 'bg-gradient-to-b from-[#0047FF]/[0.07] to-transparent'
                  : 'bg-transparent'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="mobileBottomTabIndicator"
                  transition={IOS_SPRING}
                  className="absolute inset-x-2 top-0 h-[2.5px] rounded-b-full bg-gradient-to-r from-[#003BFF] to-[#00AEF2]"
                />
              )}
              <motion.span
                animate={isActive ? { y: -1, scale: 1.06 } : { y: 0, scale: 1 }}
                transition={IOS_SPRING}
              >
                {tab.renderIcon(isActive)}
              </motion.span>
              <span
                className={`font-display text-xs leading-none tracking-tight ${
                  isActive
                    ? 'font-bold text-[#003EE0]'
                    : 'font-medium text-[#526075]'
                }`}
              >
                {tab.label}
              </span>
            </motion.button>
          );
        })}
      </div>
    </nav>
  );
}
