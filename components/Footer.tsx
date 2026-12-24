'use client';

import Image from 'next/image';
import Link from 'next/link';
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
    <footer className="mt-8 border-t-2 border-[#B6D0FF] bg-gradient-to-b from-[#F4F8FF] via-[#EBF2FF] to-[#E0ECFF]">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          {/* Brand */}
          <div className="md:col-span-5">
            <div className="flex items-center gap-2.5">
              <div className="relative h-8 w-8 overflow-hidden rounded-lg border border-[#DCE4F0] bg-white shadow-sm">
                <Image
                  src="/assets/aistudio/bf_opsi2_woven_light_8a45ab8f.png"
                  alt="Logo BloxFi"
                  fill
                  sizes="32px"
                  className="object-contain p-1"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div>
                <span className="font-display text-base font-bold text-[#0F172A]">BloxFi</span>
                <span className="ml-2 text-xs font-medium text-[#94A3B8]">{data.domain}</span>
              </div>
            </div>
            <p className="mt-3 max-w-sm text-xs leading-relaxed text-[#526075]">
              Platform top-up Robux Roblox dan item dalam game terpercaya di Indonesia.
              Pembayaran resmi via Tripay. BloxFi beroperasi secara independen.
            </p>
            {/* Legal links */}
            <div className="mt-4 flex flex-wrap gap-x-3 gap-y-1.5 text-xs">
              {[
                { href: '/terms',   label: 'Ketentuan' },
                { href: '/privacy', label: 'Privasi' },
                { href: '/refund',  label: 'Refund' },
                { href: '/about',   label: 'Tentang Kami' },
                { href: '/faq',     label: 'FAQ' },
                { href: '/contact', label: 'Kontak' },
              ].map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="text-[#94A3B8] hover:text-[#0047FF] transition-colors"
                >
                  {link.label}
                </Link>
              ))}
            </div>
          </div>

          {/* Menu Layanan */}
          <div className="md:col-span-4">
            <p className="font-display text-sm font-bold text-[#0F172A]">Menu Layanan</p>
            <ul className="mt-3 space-y-2 text-xs text-[#526075]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('beli_robux', 'robux_username')}
                  className="inline-flex items-center gap-2 hover:text-[#0047FF] transition-colors cursor-pointer"
                >
                  <UserCheck className="h-3.5 w-3.5 text-[#0047FF]" />
                  Robux Via Username
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('beli_robux', 'robux_5hari')}
                  className="inline-flex items-center gap-2 hover:text-[#0047FF] transition-colors cursor-pointer"
                >
                  <Clock className="h-3.5 w-3.5 text-[#0047FF]" />
                  Robux Pending 5 Hari (Gamepass)
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('beli_robux', 'robux_instan')}
                  className="inline-flex items-center gap-2 hover:text-[#0047FF] transition-colors cursor-pointer"
                >
                  <KeyRound className="h-3.5 w-3.5 text-[#0047FF]" />
                  Robux Via Login (Instan)
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('item_game', 'item_game')}
                  className="inline-flex items-center gap-2 hover:text-[#0047FF] transition-colors cursor-pointer"
                >
                  <Gamepad2 className="h-3.5 w-3.5 text-[#0047FF]" />
                  Item Dalam Game
                </button>
              </li>
              <li className="pt-1 flex flex-wrap gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('cara_beli')}
                  className="inline-flex items-center gap-1.5 font-medium text-[#334155] hover:text-[#0047FF] transition-colors cursor-pointer"
                >
                  <BookOpen className="h-3.5 w-3.5 text-[#0047FF]" />
                  Cara Beli
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('cek_pesanan')}
                  className="inline-flex items-center gap-1.5 font-medium text-[#334155] hover:text-[#0047FF] transition-colors cursor-pointer"
                >
                  <ClipboardCheck className="h-3.5 w-3.5 text-[#0047FF]" />
                  Cek Pesanan
                </button>
              </li>
            </ul>
          </div>

          {/* Bantuan */}
          <div className="md:col-span-3">
            <p className="font-display text-sm font-bold text-[#0F172A]">Bantuan Pelanggan</p>
            <p className="mt-2.5 text-xs text-[#526075] leading-relaxed">{data.operatingHours}</p>
            <div className="mt-3 flex flex-col gap-2">
              <motion.a
                whileTap={{ scale: 0.96 }}
                href={data.whatsappAdminLogin}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-[#DCE4F0] bg-[#F8FAFD] px-3.5 font-display text-xs font-semibold text-[#0F172A] transition-colors hover:border-[#25D366]/60 hover:bg-[#F0FDF4] hover:text-[#15803D]"
              >
                <MessageCircle className="h-3.5 w-3.5 text-[#25D366]" />
                Admin Robux Login
              </motion.a>
              <motion.a
                whileTap={{ scale: 0.96 }}
                href={data.whatsappAdminGamepass}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-[#DCE4F0] bg-[#F8FAFD] px-3.5 font-display text-xs font-semibold text-[#0F172A] transition-colors hover:border-[#A855F7]/60 hover:bg-[#F5F3FF] hover:text-[#7C3AED]"
              >
                <MessageCircle className="h-3.5 w-3.5 text-[#A855F7]" />
                Admin Gift Gamepass
              </motion.a>
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#EEF2F7] pt-5 text-xs text-[#94A3B8]">
          <p>
            © {new Date().getFullYear()} BloxFi ({data.domain}). Seluruh hak cipta dilindungi.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <span>Pembayaran resmi diproses via Tripay</span>
            <span className="h-3 w-px bg-[#DCE4F0]" />
            <Link href="/terms" className="hover:text-[#0047FF] transition-colors">Terms</Link>
            <Link href="/privacy" className="hover:text-[#0047FF] transition-colors">Privacy</Link>
            <Link href="/refund" className="hover:text-[#0047FF] transition-colors">Refund</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
