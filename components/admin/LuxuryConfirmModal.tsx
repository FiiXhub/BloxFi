'use client';

import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, Loader2, ShieldAlert, X } from 'lucide-react';
import { ADMIN_EASE } from './admin-types';

interface LuxuryConfirmModalProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'primary';
  busy?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

export default function LuxuryConfirmModal({
  open,
  title,
  message,
  confirmLabel = 'Ya, Lanjutkan',
  cancelLabel = 'Batal',
  variant = 'danger',
  busy = false,
  onConfirm,
  onCancel,
}: LuxuryConfirmModalProps) {
  const isDanger = variant === 'danger';
  const isWarning = variant === 'warning';

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !busy && onCancel()}
            className="absolute inset-0 bg-[#0A1638]/60 backdrop-blur-sm"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 10 }}
            transition={{ duration: 0.2, ease: ADMIN_EASE }}
            className="relative z-10 w-full max-w-md overflow-hidden rounded-3xl border border-[#93C5FD]/80 bg-gradient-to-b from-white via-[#F5F9FF] to-[#E6F0FF] p-5 sm:p-6 shadow-[0_24px_60px_rgba(10,22,56,0.38)]"
          >
            <div
              aria-hidden="true"
              className={`absolute inset-x-0 top-0 h-1.5 ${
                isDanger
                  ? 'bg-gradient-to-r from-[#DC2626] via-[#EF4444] to-[#F97316]'
                  : isWarning
                    ? 'bg-gradient-to-r from-[#D97706] via-[#F59E0B] to-[#FBBF24]'
                    : 'bg-gradient-to-r from-[#003BFF] via-[#0070F3] to-[#00C2FF]'
              }`}
            />

            <button
              type="button"
              disabled={busy}
              onClick={onCancel}
              aria-label="Tutup dialog"
              className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-xl border border-[#CBD5E1] bg-white/80 text-[#475569] hover:text-[#0F172A] cursor-pointer disabled:opacity-40"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex items-start gap-3.5 pr-6">
              <span
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-sm ${
                  isDanger
                    ? 'bg-gradient-to-br from-[#FEE2E2] to-[#FECACA] text-[#DC2626] border border-[#FCA5A5]'
                    : isWarning
                      ? 'bg-gradient-to-br from-[#FEF3C7] to-[#FDE68A] text-[#B45309] border border-[#FCD34D]'
                      : 'bg-gradient-to-br from-[#DBEAFE] to-[#BFDBFE] text-[#0047FF] border border-[#93C5FD]'
                }`}
              >
                {isDanger ? (
                  <ShieldAlert className="h-6 w-6" />
                ) : (
                  <AlertTriangle className="h-6 w-6" />
                )}
              </span>

              <div className="min-w-0">
                <h3 className="font-display text-base sm:text-lg font-extrabold text-[#0F172A] leading-snug">
                  {title}
                </h3>
                <p className="mt-1.5 text-xs sm:text-[13px] leading-relaxed text-[#475569]">
                  {message}
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={onCancel}
                className="h-10 rounded-xl border border-[#CBD5E1] bg-white px-4 font-display text-xs font-bold text-[#334155] hover:bg-[#F8FAFC] cursor-pointer disabled:opacity-50"
              >
                {cancelLabel}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void onConfirm()}
                className={`blx-sheen-btn inline-flex h-10 items-center justify-center gap-2 rounded-xl px-5 font-display text-xs font-extrabold text-white shadow-md hover:brightness-105 cursor-pointer disabled:opacity-60 ${
                  isDanger
                    ? 'bg-gradient-to-r from-[#DC2626] via-[#EF4444] to-[#E11D48]'
                    : isWarning
                      ? 'bg-gradient-to-r from-[#D97706] to-[#F59E0B]'
                      : 'bg-gradient-to-r from-[#003BFF] to-[#0070F3]'
                }`}
              >
                {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{confirmLabel}</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
