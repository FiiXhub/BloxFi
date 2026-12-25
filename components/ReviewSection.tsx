'use client';

import Image from 'next/image';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight as ChevronRightIcon,
  Loader2,
  MessageSquarePlus,
  SearchCheck,
  Send,
  Star,
  User,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { RobuxIcon } from '@/components/BrandIcons';
import { formatRobux } from '@/lib/pricing';
import type {
  PublicReview,
  ReviewSummary,
  ServiceType,
} from '@/lib/types';

interface ReviewSectionProps {
  initialReviews: PublicReview[];
  initialSummary: ReviewSummary;
}

interface VerifiedOrderPreview {
  invoiceCode: string;
  robloxUsername: string;
  robloxDisplayName: string | null;
  robloxAvatarUrl: string | null;
  serviceType: ServiceType;
  robuxAmount: number;
  itemName?: string;
  gameName?: string;
  status: string;
}

const SERVICE_SHORT_LABEL: Record<ServiceType, string> = {
  robux_username: 'Via Username',
  robux_5hari: 'Pending 5 Hari',
  robux_instan: 'Via Login',
  item_game: 'Item Game',
};

const RATING_LABELS: Record<number, string> = {
  1: 'Sangat Kurang',
  2: 'Kurang',
  3: 'Cukup Baik',
  4: 'Puas',
  5: 'Sangat Puas',
};

const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];

const REVIEW_FILTER_TABS: Array<{
  id: 'all' | ServiceType;
  label: string;
}> = [
  { id: 'all', label: 'Semua' },
  { id: 'robux_username', label: 'Via Username' },
  { id: 'robux_5hari', label: 'Pending 5 Hari' },
  { id: 'robux_instan', label: 'Via Login' },
  { id: 'item_game', label: 'Item Game' },
];

function formatReviewDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'Asia/Jakarta',
    });
  } catch {
    return '';
  }
}

function ReviewAvatar({
  url,
  username,
  size = 'h-11 w-11',
}: {
  url: string | null;
  username: string;
  size?: string;
}) {
  return (
    <div
      className={`relative ${size} shrink-0 overflow-hidden rounded-xl border border-[#DCE4F0] bg-white`}
    >
      {url ? (
        <Image
          src={url}
          alt={username}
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
  );
}

export function StarDisplay({
  rating,
  size = 'sm',
}: {
  rating: number;
  size?: 'sm' | 'md';
}) {
  const iconClass = size === 'md' ? 'h-4 w-4' : 'h-3.5 w-3.5';
  return (
    <span
      className="inline-flex items-center gap-0.5"
      aria-label={`Rating ${rating} dari 5 bintang`}
    >
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = star <= Math.round(rating);
        return (
          <Star
            key={star}
            className={`${iconClass} ${
              filled
                ? 'fill-[#F59E0B] text-[#F59E0B]'
                : 'fill-[#E8EEF6] text-[#CBD5E1]'
            }`}
          />
        );
      })}
    </span>
  );
}

export function StarRatingInput({
  value,
  onChange,
  disabled = false,
}: {
  value: number;
  onChange: (next: number) => void;
  disabled?: boolean;
}) {
  const [hovered, setHovered] = useState<number>(0);
  const activeRating = hovered || value;

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div
        role="radiogroup"
        aria-label="Pilih rating bintang"
        className="inline-flex items-center gap-1"
        onMouseLeave={() => setHovered(0)}
      >
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = star <= activeRating;
          return (
            <motion.button
              key={star}
              type="button"
              role="radio"
              aria-checked={value === star}
              aria-label={`${star} bintang (${RATING_LABELS[star]})`}
              disabled={disabled}
              whileHover={disabled ? undefined : { scale: 1.12 }}
              whileTap={disabled ? undefined : { scale: 0.92 }}
              onMouseEnter={() => setHovered(star)}
              onClick={() => onChange(star)}
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-transparent transition-colors hover:border-[#FDE68A] hover:bg-[#FFFBEB] focus:outline-none focus:ring-2 focus:ring-[#0041E0]/30 disabled:opacity-50 cursor-pointer"
            >
              <Star
                className={`h-6 w-6 transition-colors ${
                  filled
                    ? 'fill-[#F59E0B] text-[#D97706]'
                    : 'fill-[#F1F5F9] text-[#94A3B8]'
                }`}
              />
            </motion.button>
          );
        })}
      </div>
      <span className="text-sm font-semibold text-[#0F172A]">
        {activeRating > 0
          ? `${activeRating}.0 · ${RATING_LABELS[activeRating]}`
          : 'Pilih 1 sampai 5 bintang'}
      </span>
    </div>
  );
}

const REVIEW_CARD_THEMES = [
  'border-[#60A5FA] bg-gradient-to-br from-[#DBEAFE] via-[#EFF6FF] to-[#BFDBFE] shadow-[0_12px_26px_-10px_rgba(0,71,255,0.24)]',
  'border-[#A78BFA] bg-gradient-to-br from-[#EDE9FE] via-[#F5F3FF] to-[#DDD6FE] shadow-[0_12px_26px_-10px_rgba(109,40,217,0.24)]',
  'border-[#22D3EE] bg-gradient-to-br from-[#CFFAFE] via-[#ECFEFF] to-[#A5F3FC] shadow-[0_12px_26px_-10px_rgba(8,145,178,0.24)]',
  'border-[#34D399] bg-gradient-to-br from-[#D1FAE5] via-[#ECFDF5] to-[#A7F3D0] shadow-[0_12px_26px_-10px_rgba(5,150,105,0.24)]',
];

function ReviewCard({
  review,
  compact = false,
  colorIndex = 0,
}: {
  review: PublicReview;
  compact?: boolean;
  colorIndex?: number;
}) {
  const themeClass = REVIEW_CARD_THEMES[colorIndex % REVIEW_CARD_THEMES.length];
  return (
    <article
      className={`flex h-full flex-col justify-between rounded-2xl border transition-transform hover:-translate-y-0.5 ${themeClass} ${
        compact ? 'p-2.5 sm:p-3.5' : 'p-4'
      }`}
    >
      <div className="min-w-0">
        {/* Buyer Avatar + Verified Username */}
        <div className="flex items-start justify-between gap-1.5">
          <div className="flex items-center gap-2 min-w-0">
            <ReviewAvatar
              url={review.robloxAvatarUrl}
              username={review.robloxUsername}
              size={compact ? 'h-8 w-8 sm:h-10 sm:w-10' : 'h-11 w-11'}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <p className={`font-display font-bold text-[#0F172A] truncate ${compact ? 'text-[11px] sm:text-[13px]' : 'text-[13px]'}`}>
                  @{review.robloxUsername}
                </p>
                <BadgeCheck
                  className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0 text-[#0041E0]"
                  aria-label="Pembeli Terverifikasi"
                />
              </div>
              <p className="text-[10px] sm:text-[11px] text-[#526075] truncate">
                {review.robloxDisplayName &&
                review.robloxDisplayName.toLowerCase() !==
                  review.robloxUsername.toLowerCase()
                  ? review.robloxDisplayName
                  : 'Terverifikasi'}
              </p>
            </div>
          </div>

          <span className="shrink-0 font-display text-[11px] sm:text-xs font-bold text-[#0F172A] tabular-nums">
            {review.rating}.0
          </span>
        </div>

        {/* Rating Stars + Date */}
        <div className="mt-1.5 flex items-center justify-between gap-1">
          <StarDisplay rating={review.rating} />
          <span className="hidden sm:inline text-[11px] text-[#526075]">
            {formatReviewDate(review.createdAt)}
          </span>
        </div>

        {/* Comment Body */}
        {compact ? (
          <p
            className="mt-1.5 text-[11px] sm:text-[13px] leading-snug sm:leading-relaxed text-[#334155] break-words"
            style={{
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {review.comment}
          </p>
        ) : (
          <p className="mt-2 whitespace-pre-line break-words text-[13px] leading-relaxed text-[#334155]">
            {review.comment}
          </p>
        )}
      </div>

      {/* Purchased Product Metadata Footer */}
      <div className="mt-2 flex items-center gap-1 border-t border-white/80 pt-2 text-[10px] sm:text-[11px] text-[#526075]">
        {review.itemName ? (
          <span className="font-semibold text-[#0F172A] truncate">
            {review.gameName}: {review.itemName}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 font-semibold text-[#003EE0] tabular-nums">
            <RobuxIcon className="h-3.5 w-3.5 shrink-0" />
            <span>{formatRobux(review.robuxAmount)} R$</span>
          </span>
        )}
        <span>·</span>
        <span className="truncate">
          {SERVICE_SHORT_LABEL[review.serviceType]}
        </span>
      </div>
    </article>
  );
}

export default function ReviewSection({
  initialReviews,
  initialSummary,
}: ReviewSectionProps) {
  const [reviews, setReviews] = useState<PublicReview[]>(initialReviews);
  const [summary, setSummary] = useState<ReviewSummary>(initialSummary);

  // Interactive Review Drawer/Form state
  const [formOpen, setFormOpen] = useState(false);
  const [invoiceInput, setInvoiceInput] = useState('');
  const [usernameInput, setUsernameInput] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [verifiedPreview, setVerifiedPreview] =
    useState<VerifiedOrderPreview | null>(null);
  const [alreadyReviewedItem, setAlreadyReviewedItem] =
    useState<PublicReview | null>(null);

  const [rating, setRating] = useState<number>(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [justSubmitted, setJustSubmitted] = useState<PublicReview | null>(null);

  // Full reviews modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalFilter, setModalFilter] = useState<'all' | ServiceType>('all');

  // Scroll controls
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 8);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  }, []);

  const scrollBy = useCallback((dir: 'left' | 'right') => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir === 'right' ? 280 : -280, behavior: 'smooth' });
  }, []);

  // Inisialisasi scroll state setelah mount + update saat reviews berubah
  useEffect(() => {
    // Delay kecil agar DOM sudah dirender
    const t = setTimeout(updateScrollState, 100);
    return () => clearTimeout(t);
  }, [reviews, updateScrollState]);

  const visibleReviews = reviews.slice(0, 5);
  const filteredReviews =
    modalFilter === 'all'
      ? reviews
      : reviews.filter((r) => r.serviceType === modalFilter);

  // Lock body scroll while the full reviews modal is open.
  useEffect(() => {
    if (!modalOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [modalOpen]);

  function resetVerification() {
    setVerifiedPreview(null);
    setAlreadyReviewedItem(null);
    setVerifyError(null);
    setSubmitError(null);
    setJustSubmitted(null);
    setRating(5);
    setComment('');
  }

  async function handleVerifyPurchase(e: React.FormEvent) {
    e.preventDefault();
    setVerifyError(null);
    setSubmitError(null);
    setJustSubmitted(null);

    const cleanInvoice = invoiceInput.trim().toUpperCase();
    const cleanUser = usernameInput.trim().replace(/^@+/, '');

    if (!cleanInvoice || !cleanUser) {
      setVerifyError(
        'Isi Kode Invoice dan Username Roblox yang Anda pakai saat order.'
      );
      return;
    }

    setVerifying(true);
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'verify',
          invoiceCode: cleanInvoice,
          robloxUsername: cleanUser,
        }),
      });
      const json = (await res.json()) as {
        eligible?: boolean;
        alreadyReviewed?: boolean;
        existingReview?: PublicReview | null;
        preview?: VerifiedOrderPreview;
        error?: string;
      };

      if (!res.ok || !json.preview) {
        setVerifyError(
          json.error || 'Data pembelian tidak ditemukan atau belum lunas.'
        );
        setVerifiedPreview(null);
        setAlreadyReviewedItem(null);
        return;
      }

      setVerifiedPreview(json.preview);
      setAlreadyReviewedItem(json.existingReview || null);
    } catch {
      setVerifyError('Gagal terhubung ke server. Coba beberapa saat lagi.');
    } finally {
      setVerifying(false);
    }
  }

  async function handleSubmitReview(e: React.FormEvent) {
    e.preventDefault();
    if (!verifiedPreview) return;
    setSubmitError(null);

    if (rating < 1 || rating > 5) {
      setSubmitError('Pilih rating bintang terlebih dahulu.');
      return;
    }

    const trimmed = comment.trim();
    if (trimmed.length < 5) {
      setSubmitError('Tulis ulasan minimal 5 karakter.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'submit',
          invoiceCode: verifiedPreview.invoiceCode,
          robloxUsername: verifiedPreview.robloxUsername,
          rating,
          comment: trimmed,
        }),
      });
      const json = (await res.json()) as {
        review?: PublicReview;
        summary?: ReviewSummary;
        existingReview?: PublicReview;
        error?: string;
      };

      if (!res.ok || !json.review) {
        if (json.existingReview) {
          setAlreadyReviewedItem(json.existingReview);
        }
        setSubmitError(json.error || 'Gagal mengirim ulasan.');
        return;
      }

      setReviews((prev) => [
        json.review!,
        ...prev.filter((item) => item.id !== json.review!.id),
      ]);
      if (json.summary) {
        setSummary(json.summary);
      }
      setJustSubmitted(json.review);
      setComment('');
    } catch {
      setSubmitError('Koneksi terputus saat mengirim ulasan.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="mx-auto max-w-6xl px-4 pt-3 pb-8 sm:px-6">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.28, ease: EASE_OUT }}
        className="rounded-[26px] border border-[#93C5FD] bg-gradient-to-br from-[#E6F0FF] via-[#F2F0FF] to-[#DFF0FF] p-4 sm:p-6 shadow-[0_18px_42px_-16px_rgba(0,71,255,0.18)]"
      >
        {/* Header Bar */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="shrink-0">
            <h2 className="font-display text-lg sm:text-[21px] font-bold text-[#0F172A]">
              Ulasan Pembeli Terverifikasi
            </h2>
            <p className="mt-0.5 max-w-sm text-xs sm:text-[13px] text-[#526075]">
              Hanya pembeli yang telah menyelesaikan transaksi di BloxFi yang
              dapat mengirimkan rating beserta avatar akun Roblox asli mereka.
            </p>
          </div>

          {/* Kanan: rating + panah + lihat semua — sejajar satu baris di desktop */}
          <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
            {summary.totalReviews > 0 && (
              <div className="flex items-center gap-2 rounded-xl border border-[#FCD34D] bg-gradient-to-r from-[#FFFBEB] to-[#FEF3C7] px-3 py-2 shadow-2xs">
                <StarDisplay rating={summary.averageRating} size="md" />
                <span className="font-display text-sm font-bold text-[#0F172A] tabular-nums">
                  {summary.averageRating.toFixed(1)}
                </span>
                <span className="text-xs text-[#526075]">
                  ({summary.totalReviews} ulasan)
                </span>
              </div>
            )}

            {/* Lihat Semua — tampil selalu jika ada ulasan */}
            {reviews.length > 0 && (
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => setModalOpen(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#15803D] via-[#16A34A] to-[#15803D] px-4 font-display text-xs font-semibold text-white shadow-[0_4px_12px_rgba(22,163,74,0.2)] transition-all hover:brightness-105 cursor-pointer"
              >
                <span>Lihat Semua</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </motion.button>
            )}

            {/* Tombol panah scroll — desktop only, setelah lihat semua */}
            {reviews.length > 0 && (
              <div className="hidden sm:flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Scroll kiri"
                  onClick={() => scrollBy('left')}
                  disabled={!canScrollLeft}
                  className={`flex h-9 w-9 items-center justify-center rounded-xl border transition-all cursor-pointer ${
                    canScrollLeft
                      ? 'border-[#BFDBFE] bg-[#EFF6FF] text-[#0047FF] hover:bg-[#DBEAFE] hover:border-[#0047FF]'
                      : 'border-[#E2E8F0] bg-[#F8FAFD] text-[#CBD5E1] cursor-not-allowed opacity-50'
                  }`}
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Scroll kanan"
                  onClick={() => scrollBy('right')}
                  disabled={!canScrollRight}
                  className={`flex h-9 w-9 items-center justify-center rounded-xl border transition-all cursor-pointer ${
                    canScrollRight
                      ? 'border-[#BFDBFE] bg-[#EFF6FF] text-[#0047FF] hover:bg-[#DBEAFE] hover:border-[#0047FF]'
                      : 'border-[#E2E8F0] bg-[#F8FAFD] text-[#CBD5E1] cursor-not-allowed opacity-50'
                  }`}
                >
                  <ChevronRightIcon className="h-4 w-4" />
                </button>
              </div>
            )}

            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                setFormOpen((prev) => !prev);
                if (formOpen) {
                  setVerifyError(null);
                  setSubmitError(null);
                }
              }}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-gradient-to-r from-[#002EB8] via-[#0041E0] to-[#0052D4] px-4 font-display text-[13px] font-semibold text-white shadow-[0_6px_16px_rgba(0,65,224,0.2)] transition-all hover:brightness-105 cursor-pointer"
            >
              {formOpen ? (
                <>
                  <X className="h-4 w-4" />
                  <span>Tutup Form</span>
                </>
              ) : (
                <>
                  <MessageSquarePlus className="h-4 w-4" />
                  <span>Tulis Ulasan</span>
                </>
              )}
            </motion.button>
          </div>
        </div>

        {/* Collapsible Verified Buyer Review Composer */}
        <AnimatePresence initial={false}>
          {formOpen && (
            <motion.div
              key="review-composer"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.24, ease: EASE_OUT }}
              className="overflow-hidden"
            >
              <div className="mt-4 rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] p-4 sm:p-5">
                {!verifiedPreview ? (
                  <form onSubmit={handleVerifyPurchase} className="space-y-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display text-sm sm:text-[15px] font-bold text-[#0F172A]">
                          Verifikasi Pembelian Anda
                        </h3>
                        <p className="mt-0.5 text-xs text-[#526075]">
                          Masukkan Kode Invoice dan Username Roblox yang dipakai
                          saat transaksi agar avatar akun Anda tampil otomatis.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="review-invoice-input"
                          className="mb-1.5 block text-xs font-semibold text-[#334155]"
                        >
                          Kode Invoice Pembelian
                        </label>
                        <input
                          id="review-invoice-input"
                          type="text"
                          value={invoiceInput}
                          onChange={(e) => setInvoiceInput(e.target.value)}
                          placeholder="Contoh: BLX-20261216-XXXX"
                          autoComplete="off"
                          className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 font-mono text-sm text-[#0F172A] placeholder:text-[#5B6B82] focus:border-[#0041E0] focus:outline-none focus:ring-2 focus:ring-[#0041E0]/15"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="review-username-input"
                          className="mb-1.5 block text-xs font-semibold text-[#334155]"
                        >
                          Username Roblox Saat Pembelian
                        </label>
                        <input
                          id="review-username-input"
                          type="text"
                          value={usernameInput}
                          onChange={(e) => setUsernameInput(e.target.value)}
                          placeholder="Masukkan username Roblox Anda"
                          autoComplete="off"
                          className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-sm text-[#0F172A] placeholder:text-[#5B6B82] focus:border-[#0041E0] focus:outline-none focus:ring-2 focus:ring-[#0041E0]/15"
                        />
                      </div>
                    </div>

                    {verifyError && (
                      <div className="flex items-start gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs font-medium text-[#991B1B]">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{verifyError}</span>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <p className="text-xs text-[#526075]">
                        Atau buka langsung halaman invoice Anda untuk memberi
                        ulasan dalam 1 klik.
                      </p>
                      <motion.button
                        type="submit"
                        disabled={verifying}
                        whileTap={{ scale: 0.97 }}
                        className="inline-flex h-11 items-center gap-2 rounded-xl bg-gradient-to-r from-[#002EB8] via-[#0041E0] to-[#0052D4] px-5 font-display text-[13px] font-semibold text-white transition-all hover:brightness-105 disabled:opacity-60 cursor-pointer"
                      >
                        {verifying ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <SearchCheck className="h-4 w-4" />
                        )}
                        <span>Cek Pembelian</span>
                      </motion.button>
                    </div>
                  </form>
                ) : justSubmitted ? (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-sm font-bold text-[#166534]">
                      <CheckCircle2 className="h-5 w-5 text-[#16A34A]" />
                      <span>Terima kasih! Ulasan Anda sudah dipublikasikan.</span>
                    </div>
                    <div className="flex items-start gap-3 rounded-xl border border-[#BBF7D0] bg-white p-3.5">
                      <ReviewAvatar
                        url={justSubmitted.robloxAvatarUrl}
                        username={justSubmitted.robloxUsername}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-sm font-bold text-[#0F172A]">
                            @{justSubmitted.robloxUsername}
                          </span>
                          <StarDisplay rating={justSubmitted.rating} />
                        </div>
                        <p className="mt-1 text-[13px] text-[#334155] whitespace-pre-line break-words">
                          {justSubmitted.comment}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        resetVerification();
                        setInvoiceInput('');
                        setUsernameInput('');
                        setFormOpen(false);
                      }}
                      className="inline-flex h-10 items-center rounded-lg border border-[#DCE4F0] bg-white px-4 text-xs font-semibold text-[#334155] hover:border-[#0041E0]/40 hover:text-[#003EE0] cursor-pointer"
                    >
                      Selesai
                    </button>
                  </div>
                ) : alreadyReviewedItem ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[#003EE0]">
                        Pesanan {verifiedPreview.invoiceCode} sudah pernah Anda
                        ulas sebelumnya:
                      </p>
                      <button
                        type="button"
                        onClick={resetVerification}
                        className="text-xs font-semibold text-[#526075] underline hover:text-[#0F172A] cursor-pointer"
                      >
                        Cek invoice lain
                      </button>
                    </div>
                    <div className="flex items-start gap-3 rounded-xl border border-[#DCE4F0] bg-white p-3.5">
                      <ReviewAvatar
                        url={alreadyReviewedItem.robloxAvatarUrl}
                        username={alreadyReviewedItem.robloxUsername}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-sm font-bold text-[#0F172A]">
                            @{alreadyReviewedItem.robloxUsername}
                          </span>
                          <StarDisplay rating={alreadyReviewedItem.rating} />
                        </div>
                        <p className="mt-1 text-[13px] text-[#334155] whitespace-pre-line break-words">
                          {alreadyReviewedItem.comment}
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitReview} className="space-y-4">
                    {/* Verified Buyer Avatar Card */}
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#BFDBFE] bg-white p-3.5">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border-2 border-[#0041E0]/25 bg-[#F4F8FF]">
                          {verifiedPreview.robloxAvatarUrl ? (
                            <Image
                              src={verifiedPreview.robloxAvatarUrl}
                              alt={verifiedPreview.robloxUsername}
                              fill
                              sizes="48px"
                              className="object-cover"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-[#0041E0]">
                              <User className="h-5 w-5" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="font-display text-sm font-bold text-[#0F172A] truncate">
                              @{verifiedPreview.robloxUsername}
                            </p>
                            <BadgeCheck className="h-4 w-4 shrink-0 text-[#0041E0]" />
                          </div>
                          <p className="text-xs text-[#526075] truncate">
                            {verifiedPreview.itemName
                              ? `${verifiedPreview.gameName}: ${verifiedPreview.itemName}`
                              : `${formatRobux(verifiedPreview.robuxAmount)} Robux`}{' '}
                            · {SERVICE_SHORT_LABEL[verifiedPreview.serviceType]} ·{' '}
                            <span className="font-mono">
                              {verifiedPreview.invoiceCode}
                            </span>
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={resetVerification}
                        className="text-xs font-semibold text-[#526075] hover:text-[#0F172A] underline cursor-pointer"
                      >
                        Ganti Invoice
                      </button>
                    </div>

                    {/* Star Rating Picker */}
                    <div>
                      <p className="mb-1.5 text-xs font-semibold text-[#334155]">
                        Rating Pengalaman Belanja
                      </p>
                      <StarRatingInput
                        value={rating}
                        onChange={setRating}
                        disabled={submitting}
                      />
                    </div>

                    {/* Comment Textarea */}
                    <div>
                      <div className="mb-1.5 flex items-center justify-between">
                        <label
                          htmlFor="storefront-review-comment"
                          className="text-xs font-semibold text-[#334155]"
                        >
                          Tulis Ulasan Anda
                        </label>
                        <span className="text-xs text-[#526075] tabular-nums">
                          {comment.trim().length}/400
                        </span>
                      </div>
                      <textarea
                        id="storefront-review-comment"
                        rows={3}
                        maxLength={400}
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                        placeholder="Ceritakan kecepatan pengiriman, keamanan, atau pengalaman transaksi Anda di BloxFi..."
                        className="w-full rounded-xl border border-[#CBD5E1] bg-white p-3.5 text-sm text-[#0F172A] placeholder:text-[#5B6B82] focus:border-[#0041E0] focus:outline-none focus:ring-2 focus:ring-[#0041E0]/15 resize-none"
                      />
                    </div>

                    {submitError && (
                      <div className="flex items-start gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs font-medium text-[#991B1B]">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{submitError}</span>
                      </div>
                    )}

                    <div className="flex justify-end">
                      <motion.button
                        type="submit"
                        disabled={submitting}
                        whileTap={{ scale: 0.97 }}
                        className="inline-flex h-11 items-center gap-2 rounded-xl bg-gradient-to-r from-[#002EB8] via-[#0041E0] to-[#0052D4] px-5 font-display text-[13px] font-semibold text-white shadow-[0_6px_16px_rgba(0,65,224,0.2)] transition-all hover:brightness-105 disabled:opacity-60 cursor-pointer"
                      >
                        {submitting ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Send className="h-4 w-4" />
                        )}
                        <span>Kirim Ulasan Terverifikasi</span>
                      </motion.button>
                    </div>
                  </form>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Reviews Horizontal Row or Honest Empty State */}
        {reviews.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-[#CBD5E1] bg-[#FAFBFD] px-4 py-8 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-[#DCE4F0] bg-white text-[#0041E0]">
              <Star className="h-5 w-5" />
            </div>
            <h3 className="mt-3 font-display text-sm sm:text-[15px] font-bold text-[#0F172A]">
              Belum Ada Ulasan Pembeli
            </h3>
            <p className="mx-auto mt-1 max-w-md text-xs sm:text-[13px] leading-relaxed text-[#526075]">
              Semua ulasan di BloxFi berasal dari transaksi asli yang telah
              lunas. Sudah pernah belanja di sini? Klik tombol Tulis Ulasan di
              atas menggunakan Kode Invoice dan Username Roblox Anda.
            </p>
          </div>
        ) : (
          /* scrollable row — overflow harus di container ini sendiri, bukan parent */
          <div className="mt-4 -mx-4 sm:-mx-6">
            <div
              ref={scrollRef}
              onScroll={updateScrollState}
              className="flex gap-3 overflow-x-auto px-4 sm:px-6 pb-3"
              style={{
                scrollbarWidth: 'none',
                msOverflowStyle: 'none',
                WebkitOverflowScrolling: 'touch',
              }}
            >
              {visibleReviews.map((review, idx) => (
                <div
                  key={review.id}
                  className="w-[152px] min-w-[152px] flex-shrink-0 sm:w-[220px] sm:min-w-[220px]"
                >
                  <ReviewCard review={review} compact colorIndex={idx} />
                </div>
              ))}
              {/* Spacer di akhir agar card terakhir tidak rapat di tepi */}
              <div className="w-4 min-w-[16px] flex-shrink-0 sm:w-6 sm:min-w-[24px]" />
            </div>
          </div>
        )}
      </motion.div>

      {/* Full-Screen Reviews Modal */}
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            key="reviews-modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[150] bg-black/60 backdrop-blur-sm"
            onClick={() => setModalOpen(false)}
          >
            <motion.div
              key="reviews-modal-panel"
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 24, scale: 0.98 }}
              transition={{ duration: 0.24, ease: EASE_OUT }}
              onClick={(e) => e.stopPropagation()}
              className="absolute inset-0 sm:inset-6 sm:rounded-2xl flex flex-col overflow-hidden bg-[#F8FAFD] sm:border sm:border-[#DCE4F0] sm:shadow-2xl"
            >
              {/* Modal Header */}
              <div className="flex items-start justify-between gap-3 border-b border-[#DCE4F0] bg-white px-4 py-4 sm:px-6">
                <div>
                  <h3 className="font-display text-base sm:text-lg font-bold text-[#0F172A]">
                    Semua Ulasan Pembeli
                  </h3>
                  <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#526075]">
                    <StarDisplay rating={summary.averageRating} />
                    <span className="font-semibold text-[#0F172A] tabular-nums">
                      {summary.averageRating.toFixed(1)}
                    </span>
                    · {reviews.length} ulasan terverifikasi
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Tutup daftar ulasan"
                  onClick={() => setModalOpen(false)}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#DCE4F0] bg-white text-[#475569] transition-colors hover:border-[#0041E0]/40 hover:text-[#003EE0] cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Modal Filter Tabs */}
              <div className="flex flex-wrap gap-1.5 border-b border-[#DCE4F0] bg-white px-4 py-3 sm:px-6">
                {REVIEW_FILTER_TABS.map((tab) => {
                  const active = modalFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setModalFilter(tab.id)}
                      className={`h-9 rounded-lg px-3 text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0F172A] text-white'
                          : 'border border-[#DCE4F0] bg-[#FAFBFD] text-[#475569] hover:border-[#0041E0]/40 hover:text-[#0F172A]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Modal Scrollable Grid */}
              <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
                {filteredReviews.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-white px-4 py-10 text-center text-xs sm:text-[13px] text-[#526075]">
                    Belum ada ulasan untuk kategori layanan ini.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {filteredReviews.map((review, idx) => (
                      <motion.div
                        key={review.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          duration: 0.24,
                          delay: Math.min(idx * 0.03, 0.24),
                          ease: EASE_OUT,
                        }}
                      >
                        <ReviewCard review={review} />
                      </motion.div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
