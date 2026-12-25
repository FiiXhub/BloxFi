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
    <footer className="mt-10 rounded-t-[36px] sm:rounded-t-[52px] bg-gradient-to-br from-[#0034CC] via-[#0047FF] to-[#0284C7] text-white shadow-[0_-16px_48px_-12px_rgba(0,71,255,0.32)] overflow-hidden relative">
      {/* Subtle decorative radial highlights */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-cyan-300/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-20 bottom-0 h-64 w-64 rounded-full bg-indigo-400/20 blur-3xl"
      />

      <div className="relative z-10 mx-auto max-w-6xl px-5 pt-10 pb-8 sm:px-8 sm:pt-12">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          {/* Brand */}
          <div className="md:col-span-5">
            <div className="flex items-center gap-2.5">
              <div className="relative h-9 w-9 overflow-hidden rounded-xl border border-white/30 bg-white shadow-md">
                <Image
                  src="/assets/aistudio/bf_opsi2_woven_light_8a45ab8f.png"
                  alt="Logo BloxFi"
                  fill
                  sizes="36px"
                  className="object-contain p-1"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div>
                <span className="font-display text-lg font-extrabold tracking-tight text-white">BloxFi</span>
                <span className="ml-2 text-xs font-medium text-blue-100/80">{data.domain}</span>
              </div>
            </div>
            <p className="mt-3 max-w-sm text-xs leading-relaxed text-blue-100/90">
              Platform top-up Robux Roblox dan item dalam game terpercaya di Indonesia.
              Pembayaran resmi via Tripay. BloxFi beroperasi secara independen.
            </p>
            {/* Legal links */}
            <div className="mt-4 flex flex-wrap gap-x-3.5 gap-y-1.5 text-xs">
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
                  className="text-blue-100/80 hover:text-white transition-colors font-medium"
                >
                  {link.label}
                </Link>
              ))}
            </div>
          </div>

          {/* Menu Layanan */}
          <div className="md:col-span-4">
            <p className="font-display text-sm font-bold text-white">Menu Layanan</p>
            <ul className="mt-3 space-y-2.5 text-xs text-blue-100/90">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('beli_robux', 'robux_username')}
                  className="inline-flex items-center gap-2 hover:text-white transition-colors cursor-pointer"
                >
                  <UserCheck className="h-3.5 w-3.5 text-cyan-200" />
                  Robux Via Username
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('beli_robux', 'robux_5hari')}
                  className="inline-flex items-center gap-2 hover:text-white transition-colors cursor-pointer"
                >
                  <Clock className="h-3.5 w-3.5 text-cyan-200" />
                  Robux Pending 5 Hari (Gamepass)
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('beli_robux', 'robux_instan')}
                  className="inline-flex items-center gap-2 hover:text-white transition-colors cursor-pointer"
                >
                  <KeyRound className="h-3.5 w-3.5 text-cyan-200" />
                  Robux Via Login (Instan)
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('item_game', 'item_game')}
                  className="inline-flex items-center gap-2 hover:text-white transition-colors cursor-pointer"
                >
                  <Gamepad2 className="h-3.5 w-3.5 text-cyan-200" />
                  Item Dalam Game
                </button>
              </li>
              <li className="pt-1 flex flex-wrap gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('cara_beli')}
                  className="inline-flex items-center gap-1.5 font-semibold text-white hover:text-cyan-200 transition-colors cursor-pointer"
                >
                  <BookOpen className="h-3.5 w-3.5 text-cyan-200" />
                  Cara Beli
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('cek_pesanan')}
                  className="inline-flex items-center gap-1.5 font-semibold text-white hover:text-cyan-200 transition-colors cursor-pointer"
                >
                  <ClipboardCheck className="h-3.5 w-3.5 text-cyan-200" />
                  Cek Pesanan
                </button>
              </li>
            </ul>
          </div>

          {/* Bantuan */}
          <div className="md:col-span-3">
            <p className="font-display text-sm font-bold text-white">Bantuan Pelanggan</p>
            <p className="mt-2.5 text-xs text-blue-100/85 leading-relaxed">{data.operatingHours}</p>
            <div className="mt-3 flex flex-col gap-2">
              <motion.a
                whileTap={{ scale: 0.96 }}
                href={data.whatsappAdminLogin}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-2 rounded-full bg-white px-4 font-display text-xs font-bold text-[#0034CC] shadow-md transition-transform hover:scale-[1.02]"
              >
                <MessageCircle className="h-3.5 w-3.5 text-[#16A34A]" />
                Admin Robux Login
              </motion.a>
              <motion.a
                whileTap={{ scale: 0.96 }}
                href={data.whatsappAdminGamepass}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-2 rounded-full bg-white/15 border border-white/30 backdrop-blur-md px-4 font-display text-xs font-bold text-white transition-colors hover:bg-white/25"
              >
                <MessageCircle className="h-3.5 w-3.5 text-cyan-200" />
                Admin Gift Gamepass
              </motion.a>
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-white/20 pt-5 text-xs text-blue-100/80">
          <p>
            © {new Date().getFullYear()} BloxFi ({data.domain}). Seluruh hak cipta dilindungi.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <span>Pembayaran resmi diproses via Tripay</span>
            <span className="h-3 w-px bg-white/30" />
            <Link href="/terms" className="hover:text-white transition-colors">Terms</Link>
            <Link href="/privacy" className="hover:text-white transition-colors">Privacy</Link>
            <Link href="/refund" className="hover:text-white transition-colors">Refund</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
