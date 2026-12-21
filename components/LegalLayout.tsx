'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import type { ReactNode } from 'react';

interface LegalLayoutProps {
  badge: string;
  title: string;
  subtitle: string;
  lastUpdated: string;
  children: ReactNode;
}

const NAV_LINKS = [
  { href: '/terms',   label: 'Ketentuan Layanan' },
  { href: '/privacy', label: 'Kebijakan Privasi' },
  { href: '/refund',  label: 'Kebijakan Refund' },
  { href: '/about',   label: 'Tentang Kami' },
  { href: '/contact', label: 'Kontak Support' },
  { href: '/faq',     label: 'FAQ' },
];

export default function LegalLayout({
  badge,
  title,
  subtitle,
  lastUpdated,
  children,
}: LegalLayoutProps) {
  const pathname = usePathname();
  return (
    <div className="min-h-screen bg-[#F8FAFD]">
      {/* Top navigation */}
      <header className="sticky top-0 z-30 border-b border-[#DCE4F0] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2 group">
            <div className="relative h-7 w-7 overflow-hidden rounded-lg border border-[#DCE4F0] bg-white">
              <Image
                src="/assets/aistudio/bf_opsi2_woven_light_8a45ab8f.png"
                alt="BloxFi"
                fill sizes="28px"
                className="object-contain p-0.5"
                referrerPolicy="no-referrer"
              />
            </div>
            <span className="font-display text-sm font-bold text-[#0F172A] group-hover:text-[#0047FF] transition-colors">
              BloxFi
            </span>
          </Link>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#526075] hover:text-[#0047FF] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Toko
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:flex lg:gap-10">
        {/* Left sidebar — navigation */}
        <aside className="hidden lg:block w-56 shrink-0">
          <div className="sticky top-24 rounded-2xl border border-[#DCE4F0] bg-white p-4">
            <p className="mb-3 text-[11px] font-bold uppercase tracking-widest text-[#94A3B8]">
              Dokumen Legal
            </p>
            <nav className="space-y-0.5">
              {NAV_LINKS.map((link) => {
                const isActive = pathname === link.href;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                      isActive
                        ? 'bg-[#EFF6FF] text-[#0047FF] font-semibold'
                        : 'text-[#526075] hover:bg-[#F8FAFD] hover:text-[#0F172A]'
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </nav>
          </div>
        </aside>

        {/* Main content */}
        <main className="flex-1 min-w-0">
          {/* Hero card */}
          <div className="mb-8 overflow-hidden rounded-2xl border border-[#DCE4F0] bg-white shadow-[0_2px_16px_rgba(15,23,42,0.04)]">
            <div className="h-1.5 w-full bg-gradient-to-r from-[#002EB8] via-[#0041E0] to-[#38BDF8]" />
            <div className="p-6 sm:p-8">
              <span className="inline-flex items-center rounded-full bg-[#EFF6FF] px-3 py-1 text-xs font-semibold text-[#0047FF]">
                {badge}
              </span>
              <h1 className="mt-3 font-display text-3xl font-bold text-[#0F172A] sm:text-4xl">
                {title}
              </h1>
              <p className="mt-2 text-base text-[#526075]">{subtitle}</p>
              <p className="mt-3 text-xs text-[#94A3B8]">
                Terakhir diperbarui: {lastUpdated}
              </p>
            </div>
          </div>

          {/* Body */}
          <div className="rounded-2xl border border-[#DCE4F0] bg-white p-6 sm:p-8 shadow-[0_2px_16px_rgba(15,23,42,0.04)]">
            {children}
          </div>

          {/* Bottom legal nav */}
          <div className="mt-8 flex flex-wrap gap-3">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-lg border border-[#DCE4F0] bg-white px-3.5 py-2 text-xs font-medium text-[#526075] hover:border-[#0047FF]/30 hover:text-[#0047FF] transition-colors"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </main>
      </div>

      {/* Footer mini */}
      <footer className="mt-10 border-t border-[#DCE4F0] bg-white py-6">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#94A3B8]">
            <p>© {new Date().getFullYear()} BloxFi (bloxfi.id). Seluruh hak cipta dilindungi.</p>
            <p className="flex items-center gap-1.5">
              Pembayaran diproses via
              <a href="https://tripay.co.id" target="_blank" rel="noopener noreferrer" className="font-semibold text-[#0047FF] hover:underline inline-flex items-center gap-0.5">
                Tripay <ExternalLink className="h-3 w-3" />
              </a>
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}

// ─── Komponen section reusable ────────────────────────────────────────────────

export function LegalSection({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  return (
    <section className="mb-8 last:mb-0">
      <div className="mb-3 flex items-center gap-3">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] font-display text-xs font-bold text-[#0047FF]">
          {number}
        </span>
        <h2 className="font-display text-lg font-bold text-[#0F172A]">{title}</h2>
      </div>
      <div className="ml-10 space-y-3 text-sm leading-relaxed text-[#334155]">
        {children}
      </div>
    </section>
  );
}

export function LegalHighlight({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-[#DCE4F0] bg-[#F8FAFD] p-4">
      <span className="shrink-0 mt-0.5">{icon}</span>
      <div>
        <p className="text-xs font-bold text-[#0F172A]">{label}</p>
        <p className="mt-0.5 text-xs text-[#526075]">{value}</p>
      </div>
    </div>
  );
}

export function LegalAlert({ type, children }: { type: 'info' | 'success' | 'warning'; children: ReactNode }) {
  const styles = {
    info: 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1E40AF]',
    success: 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]',
    warning: 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]',
  };
  return (
    <div className={`rounded-xl border p-4 text-sm leading-relaxed ${styles[type]}`}>
      {children}
    </div>
  );
}
