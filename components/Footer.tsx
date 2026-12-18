'use client';

import Image from 'next/image';
import { motion } from 'motion/react';
import {
  BookOpen,
  ClipboardCheck,
  Clock,
  Gamepad2,
  KeyRound,
  MessageCircle,
  UserCheck,
} from 'lucide-react';
import type { StorefrontTab } from '@/lib/navigation';
import type { PublicStorefrontData, ServiceType } from '@/lib/types';

interface FooterProps {
  data: PublicStorefrontData;
  onNavigate: (tab: StorefrontTab, service?: ServiceType) => void;
}

export default function Footer({ data, onNavigate }: FooterProps) {
  return (
    <footer className="mt-8 border-t border-[#DCE4F0] bg-white">
      <div className="mx-auto max-w-6xl px-4 py-9 sm:px-6">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          <div className="md:col-span-5">
            <div className="flex items-center gap-2.5">
              <div className="relative h-8 w-8 overflow-hidden rounded-lg border border-[#DCE4F0] bg-white">
                <Image
                  src="/assets/aistudio/bf_opsi2_woven_light_8a45ab8f.png"
                  alt="Logo BloxFi"
                  fill
                  sizes="32px"
                  className="object-contain p-1"
                  referrerPolicy="no-referrer"
                />
              </div>
              <span className="font-display text-base font-bold text-[#0F172A]">
                BloxFi
              </span>
              <span className="text-xs font-medium text-[#526075]">
                {data.domain}
              </span>
            </div>
            <p className="mt-3 max-w-sm text-xs leading-relaxed text-[#526075] [text-wrap:pretty]">
              Layanan top up Robux Roblox dan item dalam game otomatis via
              Midtrans serta Tripay. BloxFi beroperasi secara independen tanpa
              afiliasi langsung dengan pihak Roblox.
            </p>
          </div>

          <div className="md:col-span-4">
            <p className="font-display text-sm font-bold text-[#0F172A]">
              Menu Layanan
            </p>
            <ul className="mt-2.5 space-y-2 text-xs text-[#526075]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('beli_robux', 'robux_username')}
                  className="inline-flex items-center gap-2 hover:text-[#0047FF] transition-colors cursor-pointer"
                >
                  <UserCheck className="h-3.5 w-3.5 text-[#0047FF]" />
                  <span>Robux Via Username</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('beli_robux', 'robux_5hari')}
                  className="inline-flex items-center gap-2 hover:text-[#0047FF] transition-colors cursor-pointer"
                >
                  <Clock className="h-3.5 w-3.5 text-[#0047FF]" />
                  <span>Robux Pending 5 Hari (Gamepass)</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('beli_robux', 'robux_instan')}
                  className="inline-flex items-center gap-2 hover:text-[#0047FF] transition-colors cursor-pointer"
                >
                  <KeyRound className="h-3.5 w-3.5 text-[#0047FF]" />
                  <span>Robux Via Login (Instan)</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('item_game', 'item_game')}
                  className="inline-flex items-center gap-2 hover:text-[#0047FF] transition-colors cursor-pointer"
                >
                  <Gamepad2 className="h-3.5 w-3.5 text-[#0047FF]" />
                  <span>Item Dalam Game</span>
                </button>
              </li>
              <li className="pt-1 flex flex-wrap gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('cara_beli')}
                  className="inline-flex items-center gap-1.5 font-medium text-[#334155] hover:text-[#0047FF] transition-colors cursor-pointer"
                >
                  <BookOpen className="h-3.5 w-3.5 text-[#0047FF]" />
                  <span>Cara Beli</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('cek_pesanan')}
                  className="inline-flex items-center gap-1.5 font-medium text-[#334155] hover:text-[#0047FF] transition-colors cursor-pointer"
                >
                  <ClipboardCheck className="h-3.5 w-3.5 text-[#0047FF]" />
                  <span>Cek Pesanan</span>
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <p className="font-display text-sm font-bold text-[#0F172A]">
              Bantuan Pelanggan
            </p>
            <p className="mt-2.5 text-xs text-[#526075] leading-relaxed">
              {data.operatingHours}
            </p>
            <div className="mt-3 flex flex-col gap-2">
              <motion.a
                whileTap={{ scale: 0.96 }}
                href="https://wa.me/6285157736502"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9.5 items-center gap-2 rounded-lg border border-[#DCE4F0] bg-[#F8FAFD] px-3.5 font-display text-xs font-semibold text-[#0F172A] transition-colors hover:border-[#25D366]/60 hover:text-[#25D366]"
              >
                <MessageCircle className="h-3.5 w-3.5 text-[#25D366]" />
                <span>Admin Robux Login</span>
              </motion.a>
              <motion.a
                whileTap={{ scale: 0.96 }}
                href="https://wa.me/6281239327759"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9.5 items-center gap-2 rounded-lg border border-[#DCE4F0] bg-[#F8FAFD] px-3.5 font-display text-xs font-semibold text-[#0F172A] transition-colors hover:border-[#A855F7]/60 hover:text-[#A855F7]"
              >
                <MessageCircle className="h-3.5 w-3.5 text-[#A855F7]" />
                <span>Admin Gift Gamepass</span>
              </motion.a>
            </div>
          </div>
        </div>

        <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-[#EEF2F7] pt-4 text-xs text-[#526075]">
          <p>
            © {new Date().getFullYear()} BloxFi ({data.domain}). Seluruh hak
            cipta dilindungi.
          </p>
          <p>Pembayaran resmi diproses melalui Midtrans & Tripay.</p>
        </div>
      </div>
    </footer>
  );
}
