'use client';

import Image from 'next/image';
import { motion } from 'motion/react';
import {
  AlertCircle,
  BadgeCheck,
  Check,
  ClipboardCheck,
  Clock,
  Copy,
  Hash,
  Loader2,
  Send,
  User,
} from 'lucide-react';
import { useState } from 'react';
import { RobuxIcon } from '@/components/BrandIcons';
import { formatRobux } from '@/lib/pricing';
import {
  ADMIN_EASE,
  type AdminManualReview,
  type AdminOrder,
} from './admin-types';

interface AdminManualReviewPanelProps {
  reviews: AdminManualReview[];
  orders: AdminOrder[];
  busyInvoiceCode: string | null;
  onMarkSent: (invoiceCode: string, note: string) => Promise<void>;
}

function CopyChip({
  label,
  value,
  copyKey,
  copiedId,
  onCopy,
  mono,
}: {
  label: string;
  value: string;
  copyKey: string;
  copiedId: string | null;
  onCopy: (key: string, value: string) => void;
  mono?: boolean;
}) {
  const copied = copiedId === copyKey;
  return (
    <button
      type="button"
      onClick={() => onCopy(copyKey, value)}
      title={`Salin ${label}`}
      className={`inline-flex max-w-full items-center gap-1 rounded-md border border-[#DCE4F0] bg-white px-2 py-1 text-xs font-semibold text-[#0F172A] hover:border-[#0041E0]/40 cursor-pointer ${
        mono ? 'font-mono' : ''
      }`}
    >
      <span className="truncate">{label}: {value}</span>
      {copied ? (
        <Check className="h-3 w-3 shrink-0 text-[#16A34A]" />
      ) : (
        <Copy className="h-3 w-3 shrink-0 text-[#526075]" />
      )}
    </button>
  );
}

export default function AdminManualReviewPanel({
  reviews,
  orders,
  busyInvoiceCode,
  onMarkSent,
}: AdminManualReviewPanelProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  async function handleCopy(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(key);
      setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 1600);
    } catch {
      // abaikan kegagalan clipboard
    }
  }

  if (reviews.length === 0) {
    return null;
  }

  return (
    <section className="mb-4 rounded-2xl border-2 border-[#FDE68A] bg-[#FFFBEB]/70 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#FDE68A] pb-3">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#FDE68A] bg-white text-[#B45309]">
            <AlertCircle className="h-4.5 w-4.5" />
          </span>
          <div>
            <h2 className="flex flex-wrap items-center gap-2 font-display text-base sm:text-lg font-bold text-[#0F172A]">
              Perlu Dikirim Manual
              <span className="rounded-md border border-[#FDE68A] bg-white px-2 py-0.5 font-mono text-xs font-bold text-[#B45309] tabular-nums">
                {reviews.length} antrean
              </span>
            </h2>
            <p className="text-xs text-[#526075]">
              Pembayaran sudah lunas. Kirim Robux via Roblox Game Client dari
              akun pool yang direkomendasikan, lalu klik Mark as Sent agar kuota
              dan status pesanan tercatat otomatis.
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-md border border-[#FDE68A] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#92400E]">
          <Clock className="h-3.5 w-3.5" />
          Semi-otomatis (worker menyiapkan akun)
        </span>
      </div>

      <div className="mt-4 space-y-3">
        {reviews.map((review, idx) => {
          const matchedOrder = orders.find(
            (o) => o.invoiceCode.toUpperCase() === review.invoiceCode.toUpperCase()
          );
          const isBusy = busyInvoiceCode === review.invoiceCode;
          const note = notes[review.invoiceCode] ?? '';

          return (
            <motion.div
              key={review.invoiceCode}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.22,
                delay: Math.min(idx * 0.03, 0.18),
                ease: ADMIN_EASE,
              }}
              className="rounded-xl border border-[#FDE68A] bg-white p-3.5 sm:p-4"
            >
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-[#DCE4F0] bg-white">
                    {matchedOrder?.robloxAvatarUrl ? (
                      <Image
                        src={matchedOrder.robloxAvatarUrl}
                        alt={review.targetUsername}
                        fill
                        sizes="44px"
                        className="object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[#0041E0]">
                        <User className="h-5 w-5" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <CopyChip
                        label="Invoice"
                        value={review.invoiceCode}
                        copyKey={`mr-inv-${review.invoiceCode}`}
                        copiedId={copiedId}
                        onCopy={handleCopy}
                        mono
                      />
                      <CopyChip
                        label="Username"
                        value={review.targetUsername}
                        copyKey={`mr-user-${review.invoiceCode}`}
                        copiedId={copiedId}
                        onCopy={handleCopy}
                      />
                      <CopyChip
                        label="UserId"
                        value={String(review.targetUserId ?? '-')}
                        copyKey={`mr-uid-${review.invoiceCode}`}
                        copiedId={copiedId}
                        onCopy={handleCopy}
                        mono
                      />
                      <CopyChip
                        label="Nominal"
                        value={String(review.amountRobux)}
                        copyKey={`mr-amt-${review.invoiceCode}`}
                        copiedId={copiedId}
                        onCopy={handleCopy}
                        mono
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#526075]">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#003EE0] tabular-nums">
                        <RobuxIcon className="h-3.5 w-3.5" />
                        {formatRobux(review.amountRobux)} R$
                      </span>
                      {matchedOrder && (
                        <>
                          <span>·</span>
                          <span>WA: {matchedOrder.customerWhatsapp}</span>
                          <span>·</span>
                          <span>
                            {new Date(matchedOrder.createdAt).toLocaleString('id-ID')}
                          </span>
                        </>
                      )}
                    </div>

                    <div
                      className={`rounded-lg border px-3 py-2 text-xs ${
                        review.account
                          ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
                          : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                      }`}
                    >
                      {review.account ? (
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="inline-flex items-center gap-1 font-bold">
                            <BadgeCheck className="h-3.5 w-3.5" />
                            Akun pool pengirim:
                          </span>
                          <span className="font-semibold">@{review.account.username}</span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                            <Hash className="h-3 w-3" />
                            {review.account.userId ?? '-'}
                          </span>
                          <span>·</span>
                          <span className="font-mono tabular-nums">
                            Saldo {formatRobux(review.account.robuxBalance)} R$
                          </span>
                          <span>·</span>
                          <span className="font-mono tabular-nums">
                            Kuota sisa harian {formatRobux(review.account.dailyRemaining)} R$ / bulanan{' '}
                            {formatRobux(review.account.monthlyRemaining)} R$
                          </span>
                        </div>
                      ) : (
                        <span>
                          Belum ada akun pool aktif yang direkomendasikan worker.
                          Tambahkan/aktifkan akun pengirim terlebih dahulu.
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex w-full flex-col gap-2 lg:w-80 lg:shrink-0">
                  <input
                    type="text"
                    value={note}
                    disabled={isBusy}
                    placeholder="Catatan / referensi transaksi (opsional)"
                    onChange={(e) =>
                      setNotes((prev) => ({
                        ...prev,
                        [review.invoiceCode]: e.target.value,
                      }))
                    }
                    className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-3 text-xs text-[#0F172A] placeholder:text-[#526075] focus:border-[#0041E0] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0041E0]/15"
                  />
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    disabled={isBusy || !review.account}
                    onClick={() =>
                      onMarkSent(review.invoiceCode, note)
                    }
                    className="blx-sheen-btn inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#15803D] via-[#16A34A] to-[#15803D] px-3.5 text-xs font-semibold text-white hover:brightness-105 disabled:opacity-60 cursor-pointer"
                  >
                    {isBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ClipboardCheck className="h-3.5 w-3.5" />
                    )}
                    <span>{isBusy ? 'Menandai…' : 'Mark as Sent'}</span>
                    <Send className="h-3.5 w-3.5 opacity-70" />
                  </motion.button>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}
