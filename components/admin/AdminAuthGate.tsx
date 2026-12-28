'use client';

import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import { ADMIN_EASE } from './admin-types';

interface AdminAuthGateProps {
  authChecking: boolean;
  needsInitialSetup: boolean;
  envConfigured: boolean;
  passwordInput: string;
  confirmPasswordInput: string;
  authError: string | null;
  authSubmitting: boolean;
  onPasswordChange: (val: string) => void;
  onConfirmPasswordChange: (val: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export default function AdminAuthGate({
  authChecking,
  needsInitialSetup,
  envConfigured,
  passwordInput,
  confirmPasswordInput,
  authError,
  authSubmitting,
  onPasswordChange,
  onConfirmPasswordChange,
  onSubmit,
}: AdminAuthGateProps) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10">
      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.32, ease: ADMIN_EASE }}
        className="w-full max-w-[420px] overflow-hidden rounded-2xl blx-luxury-card"
      >
        {/* Top Sapphire Accent Strip */}
        <div className="h-1.5 w-full bg-gradient-to-r from-[#002EB8] via-[#0041E0] to-[#0099FF]" />

        <div className="p-6 sm:p-7">
          <div className="flex items-center gap-3.5">
            <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-[#DCE5F2] bg-white shadow-[0_2px_10px_rgba(0,65,224,0.08)]">
              <Image
                src="/assets/aistudio/bf_opsi2_woven_light_8a45ab8f.png"
                alt="BloxFi"
                fill
                sizes="48px"
                className="object-contain p-1.5"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-xl font-bold text-[#0F172A] leading-tight">
                Panel Kontrol BloxFi
              </h1>
              <p className="mt-0.5 text-xs font-medium text-[#526075]">
                Manajemen internal bloxfi.id
              </p>
            </div>
          </div>

          {authChecking ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2.5">
              <Loader2 className="h-6 w-6 animate-spin text-[#0041E0]" />
              <p className="text-xs font-medium text-[#526075]">
                Memeriksa sesi admin...
              </p>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="mt-6 space-y-4">
              {needsInitialSetup ? (
                <div className="flex items-start gap-2.5 rounded-xl border border-[#BAE6FD] bg-[#F0F9FF] p-3.5 text-xs leading-relaxed text-[#0C4A6E]">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0041E0]" />
                  <span>
                    Setup satu kali: buat password admin pertama untuk mengunci
                    panel kontrol. Anda juga dapat mengatur{' '}
                    <code className="font-mono font-semibold">
                      ADMIN_PASSCODE
                    </code>{' '}
                    di environment variable server kapan saja.
                  </span>
                </div>
              ) : (
                <p className="text-xs leading-relaxed text-[#526075]">
                  {envConfigured
                    ? 'Masukkan password dari environment variable ADMIN_PASSCODE untuk membuka panel kontrol.'
                    : 'Masukkan password admin BloxFi Anda untuk melanjutkan.'}
                </p>
              )}

              <div>
                <label
                  htmlFor="admin-password-input"
                  className="mb-1.5 block text-xs font-semibold text-[#334155]"
                >
                  {needsInitialSetup
                    ? 'Buat Password Admin (min. 6 karakter)'
                    : 'Password Admin'}
                </label>
                <div className="relative">
                  <input
                    id="admin-password-input"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete={needsInitialSetup ? 'new-password' : 'current-password'}
                    value={passwordInput}
                    onChange={(e) => onPasswordChange(e.target.value)}
                    placeholder="Masukkan password admin"
                    className="h-12 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] pl-4 pr-11 text-sm text-[#0F172A] placeholder:text-[#5B6B82] focus:border-[#0041E0] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0041E0]/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? 'Sembunyikan password' : 'Lihat password'
                    }
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-lg text-[#526075] hover:bg-[#EEF2F7] hover:text-[#0F172A] cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {needsInitialSetup && (
                <div>
                  <label
                    htmlFor="admin-confirm-password-input"
                    className="mb-1.5 block text-xs font-semibold text-[#334155]"
                  >
                    Konfirmasi Password Admin
                  </label>
                  <input
                    id="admin-confirm-password-input"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={confirmPasswordInput}
                    onChange={(e) => onConfirmPasswordChange(e.target.value)}
                    placeholder="Ulangi password admin"
                    className="h-12 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-4 text-sm text-[#0F172A] placeholder:text-[#5B6B82] focus:border-[#0041E0] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0041E0]/15"
                  />
                </div>
              )}

              {authError && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-start gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs font-medium text-[#991B1B]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{authError}</span>
                </motion.div>
              )}

              <motion.button
                type="submit"
                disabled={authSubmitting}
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.98 }}
                className="blx-sheen-btn flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#002EB8] via-[#0041E0] to-[#0052D4] font-display text-sm font-semibold text-white shadow-[0_8px_20px_rgba(0,65,224,0.22)] transition-all hover:brightness-105 disabled:opacity-60 cursor-pointer"
              >
                {authSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <KeyRound className="h-4 w-4" />
                )}
                <span>
                  {needsInitialSetup
                    ? 'Simpan Password & Masuk'
                    : 'Masuk Panel Admin'}
                </span>
              </motion.button>

              <div className="pt-2 text-center">
                <Link
                  href="/"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#526075] hover:text-[#003EE0]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Kembali ke toko BloxFi</span>
                </Link>
              </div>
            </form>
          )}
        </div>
      </motion.div>
    </div>
  );
}
