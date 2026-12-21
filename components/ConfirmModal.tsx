'use client';

import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, Loader2, X } from 'lucide-react';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'info';
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = 'Ya, Lanjutkan',
  cancelLabel = 'Batal',
  variant = 'danger',
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const colors = {
    danger: {
      icon: 'bg-[#FEF2F2] text-[#DC2626]',
      btn: 'bg-[#DC2626] hover:bg-[#B91C1C] text-white',
    },
    warning: {
      icon: 'bg-[#FFFBEB] text-[#D97706]',
      btn: 'bg-[#D97706] hover:bg-[#B45309] text-white',
    },
    info: {
      icon: 'bg-[#EFF6FF] text-[#0047FF]',
      btn: 'bg-[#0047FF] hover:bg-[#0031B8] text-white',
    },
  };
  const c = colors[variant];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-[200] flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(15,23,42,0.5)', backdropFilter: 'blur(4px)' }}
          onClick={(e) => { if (e.target === e.currentTarget && !loading) onCancel(); }}
        >
          <motion.div
            initial={{ scale: 0.92, opacity: 0, y: 12 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.92, opacity: 0, y: 12 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="w-full max-w-sm rounded-2xl border border-[#DCE4F0] bg-white p-6 shadow-[0_24px_64px_rgba(15,23,42,0.18)]"
          >
            {/* Icon */}
            <div className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full ${c.icon}`}>
              <AlertTriangle className="h-6 w-6" />
            </div>

            {/* Content */}
            <div className="mt-4 text-center">
              <h3 className="font-display text-base font-bold text-[#0F172A]">
                {title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#526075]">
                {message}
              </p>
            </div>

            {/* Actions */}
            <div className="mt-6 flex gap-3">
              <button
                type="button"
                disabled={loading}
                onClick={onCancel}
                className="flex-1 h-11 rounded-xl border border-[#DCE4F0] bg-white text-sm font-semibold text-[#475569] hover:bg-[#F8FAFD] disabled:opacity-50 cursor-pointer transition-colors"
              >
                {cancelLabel}
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={onConfirm}
                className={`flex-1 h-11 inline-flex items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer ${c.btn}`}
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{confirmLabel}</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
