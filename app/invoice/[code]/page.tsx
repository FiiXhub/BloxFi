'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { motion, MotionConfig } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Loader2,
  RefreshCw,
  Send,
  ShieldCheck,
  SmartphoneNfc,
  Star,
  Store,
  User,
  Wallet,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { PaymentProviderLogo, RobuxIcon } from '@/components/BrandIcons';
import { StarDisplay, StarRatingInput } from '@/components/ReviewSection';
import { formatIDR, formatRobux } from '@/lib/pricing';
import type { OrderStatus, PublicReview, ServiceType } from '@/lib/types';

interface PublicOrder {
  id: string;
  invoiceCode: string;
  createdAt: string;
  updatedAt: string;
  serviceType: ServiceType;
  status: OrderStatus;
  robloxUsername: string;
  robloxUserId: number | null;
  robloxDisplayName: string | null;
  robloxAvatarUrl: string | null;
  robuxAmount: number;
  gamepassPriceRequired?: number;
  gamepassUrl?: string;
  itemName?: string;
  gameName?: string;
  subtotal: number;
  paymentFee: number;
  totalAmount: number;
  paymentGateway: 'midtrans' | 'tripay';
  paymentChannelCode: string;
  paymentChannelName: string;
  paymentReference: string;
  paymentUrl: string | null;
  paymentInstruction: string;
  paymentMode: 'live' | 'sandbox';
  paidAt: string | null;
  completedAt: string | null;
  dispatchLogs: Array<{
    id: string;
    timestamp: string;
    status: string;
    message: string;
  }>;
}

// ─── Komponen progress bar 3-tahap manusiawi ────────────────────────────────

interface OrderProgressProps {
  status: OrderStatus;
  order: {
    paidAt: string | null;
    completedAt: string | null;
    createdAt: string;
    updatedAt: string;
    robloxUsername: string;
    robuxAmount: number;
    itemName?: string;
    gameName?: string;
    serviceType: string;
  };
}

const STEPS: Array<{
  id: 'paid' | 'processing' | 'completed';
  label: string;
  desc: (order: OrderProgressProps['order']) => string;
}> = [
  {
    id: 'paid',
    label: 'Pembayaran Diterima',
    desc: () => 'Pembayaran telah dikonfirmasi oleh sistem kami.',
  },
  {
    id: 'processing',
    label: 'Diproses Tim BloxFi',
    desc: (o) =>
      o.itemName
        ? `Item "${o.gameName}: ${o.itemName}" sedang disiapkan oleh tim BloxFi.`
        : `Pesanan ${o.robuxAmount} Robux sedang dalam antrean pengiriman admin BloxFi.`,
  },
  {
    id: 'completed',
    label: 'Robux Terkirim',
    desc: (o) =>
      o.itemName
        ? `Item berhasil dikirim ke akun @${o.robloxUsername}. Terima kasih telah berbelanja di BloxFi!`
        : `${o.robuxAmount} Robux berhasil masuk ke akun @${o.robloxUsername}. Terima kasih!`,
  },
];

function OrderProgressSteps({ status, order }: OrderProgressProps) {
  // Map status order ke indeks tahap yang aktif
  const activeIdx =
    status === 'pending_payment'
      ? -1
      : status === 'paid'
        ? 0
        : status === 'processing'
          ? 1
          : status === 'completed'
            ? 2
            : status === 'failed' || status === 'cancelled'
              ? -2
              : 1;

  if (activeIdx === -1) {
    // pending_payment — belum bayar, tidak perlu tampilkan progress
    return null;
  }

  if (activeIdx === -2) {
    // failed / cancelled
    return (
      <div className="flex items-start gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#991B1B]">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
        <div>
          <p className="font-semibold">
            {status === 'failed' ? 'Pengiriman Gagal' : 'Pesanan Dibatalkan'}
          </p>
          <p className="mt-0.5 text-xs">
            {status === 'failed'
              ? 'Terjadi kendala saat pengiriman. Hubungi CS WhatsApp kami dengan menyebutkan kode invoice ini.'
              : 'Transaksi dibatalkan atau melewati batas waktu pembayaran.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-0">
      {STEPS.map((step, idx) => {
        const isDone = idx < activeIdx;
        const isActive = idx === activeIdx;
        const isPending = idx > activeIdx;
        const isLast = idx === STEPS.length - 1;

        return (
          <div key={step.id} className="flex gap-3">
            {/* Line + Icon column */}
            <div className="flex flex-col items-center">
              {/* Circle */}
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                  isDone
                    ? 'border-[#16A34A] bg-[#DCFCE7] text-[#16A34A]'
                    : isActive
                      ? 'border-[#0047FF] bg-[#EFF6FF] text-[#0047FF]'
                      : 'border-[#CBD5E1] bg-white text-[#CBD5E1]'
                }`}
              >
                {isDone ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : isActive ? (
                  status === 'completed' && idx === 2 ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <Clock className="h-4 w-4" />
                  )
                ) : (
                  <span className="text-xs font-bold">{idx + 1}</span>
                )}
              </div>
              {/* Connector line */}
              {!isLast && (
                <div
                  className={`w-0.5 flex-1 my-1 min-h-[20px] rounded-full transition-colors ${
                    isDone ? 'bg-[#86EFAC]' : 'bg-[#E2E8F0]'
                  }`}
                />
              )}
            </div>

            {/* Content column */}
            <div className={`pb-4 pt-0.5 min-w-0 flex-1 ${isLast ? 'pb-0' : ''}`}>
              <p
                className={`font-display text-sm font-bold leading-tight ${
                  isDone
                    ? 'text-[#15803D]'
                    : isActive
                      ? 'text-[#0F172A]'
                      : 'text-[#94A3B8]'
                }`}
              >
                {step.label}
              </p>
              {(isDone || isActive) && (
                <p className="mt-0.5 text-xs leading-relaxed text-[#526075]">
                  {step.desc(order)}
                </p>
              )}
              {isActive && step.id === 'processing' && (
                <div className="mt-2 flex items-center gap-2">
                  <div className="h-1 flex-1 overflow-hidden rounded-full bg-[#DBEAFE]">
                    <motion.div
                      className="h-full rounded-full bg-[#0047FF]"
                      animate={{ x: ['-100%', '100%'] }}
                      transition={{
                        duration: 1.6,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }}
                      style={{ width: '40%' }}
                    />
                  </div>
                  <span className="text-xs font-medium text-[#0047FF]">
                    Menunggu konfirmasi admin...
                  </span>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── Halaman utama ─────────────────────────────────────────────────────────

const SERVICE_LABEL: Record<ServiceType, string> = {
  robux_username: 'Robux Via Username',
  robux_5hari: 'Robux 5 Hari (Gamepass)',
  robux_instan: 'Robux Instan (Via Login)',
  item_game: 'Item Dalam Game',
};

const STATUS_META: Record<
  OrderStatus,
  { label: string; style: string; desc: string }
> = {
  pending_payment: {
    label: 'Menunggu Pembayaran',
    style: 'border-[#FDE68A] bg-[#FEF3C7] text-[#92400E]',
    desc: 'Selesaikan pembayaran sesuai instruksi agar pesanan diproses otomatis.',
  },
  paid: {
    label: 'Pembayaran Diterima',
    style: 'border-[#BAE6FD] bg-[#E0F2FE] text-[#075985]',
    desc: 'Pembayaran terkonfirmasi. Sistem sedang memproses pengiriman.',
  },
  processing: {
    label: 'Sedang Diproses',
    style: 'border-[#BFDBFE] bg-[#EEF4FF] text-[#0047FF]',
    desc: 'Pesanan masuk antrean pengiriman akun Roblox Premium / admin BloxFi.',
  },
  completed: {
    label: 'Selesai Terkirim',
    style: 'border-[#BBF7D0] bg-[#DCFCE7] text-[#166534]',
    desc: 'Pesanan telah dikirim ke akun Roblox tujuan Anda.',
  },
  failed: {
    label: 'Pengiriman Gagal',
    style: 'border-[#FECACA] bg-[#FEE2E2] text-[#991B1B]',
    desc: 'Terjadi kendala saat pengiriman. Hubungi CS WhatsApp dengan kode invoice ini.',
  },
  cancelled: {
    label: 'Dibatalkan',
    style: 'border-[#E2E8F0] bg-[#F1F5F9] text-[#475569]',
    desc: 'Transaksi dibatalkan atau melewati batas waktu pembayaran.',
  },
};

// ─── Payment Embed Component ──────────────────────────────────────────────────

interface PaymentDetail {
  type: 'qris' | 'va' | 'ewallet' | 'retail' | 'sandbox';
  status: 'UNPAID' | 'PAID' | 'EXPIRED' | 'FAILED';
  amount: number;
  expiredAt: string;
  reference: string;
  channelName: string;
  qrUrl?: string | null;
  qrString?: string | null;
  payCode?: string | null;
  checkoutUrl?: string | null;
  instructions: string[];
  error?: string;
}

function CountdownTimer({ expiredAt }: { expiredAt: string }) {
  const [remaining, setRemaining] = useState<string | null>(null);

  useEffect(() => {
    function calc() {
      const diff = new Date(expiredAt).getTime() - Date.now();
      if (diff <= 0) { setRemaining('Waktu habis'); return; }
      const h = Math.floor(diff / 3_600_000);
      const m = Math.floor((diff % 3_600_000) / 60_000);
      const s = Math.floor((diff % 60_000) / 1_000);
      setRemaining(h > 0
        ? `${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`
        : `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`);
    }
    calc();
    const id = setInterval(calc, 1000);
    return () => clearInterval(id);
  }, [expiredAt]);

  // Render null saat server-side agar tidak ada hydration mismatch
  if (remaining === null) return null;

  const isExpiring = new Date(expiredAt).getTime() - Date.now() < 5 * 60_000;
  return (
    <div className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-mono font-bold tabular-nums ${isExpiring ? 'bg-[#FEF2F2] text-[#DC2626]' : 'bg-[#EFF6FF] text-[#0047FF]'}`}>
      <Clock className="h-3.5 w-3.5" />
      <span>{remaining}</span>
    </div>
  );
}

function PaymentEmbed({
  invoiceCode, channelCode, channelName, subtotal, paymentFee,
  totalAmount, paymentMode, onSimulateSandbox, simulating, copiedField, onCopy,
}: {
  invoiceCode: string; channelCode: string; channelName: string;
  subtotal: number; paymentFee: number; totalAmount: number;
  paymentMode: 'live' | 'sandbox';
  onSimulateSandbox: () => void; simulating: boolean;
  copiedField: string | null; onCopy: (f: string, v: string) => void;
}) {
  const [detail, setDetail] = useState<PaymentDetail | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [fetchLoading, setFetchLoading] = useState(true);

  const loadDetail = useCallback(async () => {
    setFetchLoading(true);
    setFetchError(null);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(invoiceCode)}/payment-detail`, { cache: 'no-store' });
      const json = await res.json() as PaymentDetail;
      if (!res.ok) { setFetchError(json.error || 'Gagal memuat detail pembayaran.'); return; }
      setDetail(json);
    } catch { setFetchError('Koneksi gagal.'); }
    finally { setFetchLoading(false); }
  }, [invoiceCode]);

  useEffect(() => { void loadDetail(); }, [loadDetail]);

  if (fetchLoading) return (
    <div className="flex flex-col items-center justify-center gap-2 py-8">
      <Loader2 className="h-5 w-5 animate-spin text-[#0047FF]" />
      <p className="text-xs text-[#64748B]">Memuat instruksi pembayaran...</p>
    </div>
  );

  if (fetchError || !detail) return (
    <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-xs text-[#991B1B]">
      <p className="font-semibold">Gagal memuat detail pembayaran</p>
      <p className="mt-0.5">{fetchError}</p>
      <button onClick={() => void loadDetail()} className="mt-2 font-semibold underline cursor-pointer">Coba lagi</button>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Amount + Timer */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs text-[#64748B]">Total Pembayaran</p>
          <p className="font-mono text-2xl font-bold text-[#0047FF] tabular-nums">
            {typeof detail.amount === 'number' && !isNaN(detail.amount)
              ? formatIDR(detail.amount)
              : formatIDR(totalAmount)}
          </p>
          <div className="mt-1 text-xs text-[#64748B] space-y-0.5">
            <p>Subtotal: {formatIDR(subtotal)}</p>
            {paymentFee > 0 && <p>Biaya Admin: +{formatIDR(paymentFee)}</p>}
          </div>
        </div>
        {detail.expiredAt && <CountdownTimer expiredAt={detail.expiredAt} />}
      </div>

      {/* QRIS */}
      {detail.type === 'qris' && detail.qrUrl && (
        <div className="rounded-xl border border-[#DCE4F0] bg-[#FAFBFD] p-4 flex flex-col items-center gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0F172A]">
            <SmartphoneNfc className="h-4 w-4 text-[#0047FF]" />
            <span>Scan QR Code dengan aplikasi apapun</span>
          </div>
          <div className="relative h-52 w-52 overflow-hidden rounded-xl border border-[#DCE4F0] bg-white p-2 shadow-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={detail.qrUrl} alt="QR Code" className="h-full w-full object-contain" />
          </div>
          <p className="text-center text-xs text-[#64748B]">DANA · GoPay · ShopeePay · OVO · m-Banking</p>
        </div>
      )}

      {/* Virtual Account */}
      {detail.type === 'va' && detail.payCode && (
        <div className="rounded-xl border border-[#DCE4F0] bg-[#FAFBFD] p-4 space-y-3">
          <p className="text-xs font-semibold text-[#0F172A] flex items-center gap-2">
            <Building2 className="h-4 w-4 text-[#0047FF]" /> Nomor Virtual Account
          </p>
          <div className="flex items-center justify-between gap-3 rounded-lg border border-[#BFDBFE] bg-white px-4 py-3">
            <span className="font-mono text-lg font-bold text-[#0F172A] tracking-widest tabular-nums break-all">{detail.payCode}</span>
            <button type="button" onClick={() => onCopy('paycode', detail.payCode!)}
              className="shrink-0 inline-flex h-8 items-center gap-1 rounded-lg border border-[#DCE4F0] bg-[#EFF6FF] px-3 text-xs font-semibold text-[#0047FF] cursor-pointer">
              {copiedField === 'paycode' ? <Check className="h-3.5 w-3.5 text-[#16A34A]" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedField === 'paycode' ? 'Tersalin' : 'Salin'}</span>
            </button>
          </div>
          <p className="text-xs text-[#64748B] flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-[#16A34A]" />
            Transfer tepat {typeof detail.amount === 'number' && !isNaN(detail.amount) ? formatIDR(detail.amount) : formatIDR(totalAmount)} — tidak kurang, tidak lebih
          </p>
        </div>
      )}

      {/* E-Wallet */}
      {detail.type === 'ewallet' && detail.payCode && (
        <div className="rounded-xl border border-[#DCE4F0] bg-[#FAFBFD] p-4 space-y-3">
          <p className="text-xs font-semibold text-[#0F172A] flex items-center gap-2">
            <Wallet className="h-4 w-4 text-[#0047FF]" /> Kode Bayar {channelName}
          </p>
          <div className="flex items-center justify-between gap-3 rounded-lg border border-[#BFDBFE] bg-white px-4 py-3">
            <span className="font-mono text-lg font-bold text-[#0F172A] tabular-nums">{detail.payCode}</span>
            <button type="button" onClick={() => onCopy('paycode', detail.payCode!)}
              className="shrink-0 inline-flex h-8 items-center gap-1 rounded-lg border border-[#DCE4F0] bg-[#EFF6FF] px-3 text-xs font-semibold text-[#0047FF] cursor-pointer">
              {copiedField === 'paycode' ? <Check className="h-3.5 w-3.5 text-[#16A34A]" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedField === 'paycode' ? 'Tersalin' : 'Salin'}</span>
            </button>
          </div>
          {detail.checkoutUrl && (
            <a href={detail.checkoutUrl} target="_blank" rel="noopener noreferrer"
              className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#0047FF] text-sm font-semibold text-white hover:bg-[#0036CC] transition-colors">
              <Wallet className="h-4 w-4" /> Buka di Aplikasi {channelName}
            </a>
          )}
        </div>
      )}

      {/* Retail */}
      {detail.type === 'retail' && detail.payCode && (
        <div className="rounded-xl border border-[#DCE4F0] bg-[#FAFBFD] p-4 space-y-3">
          <p className="text-xs font-semibold text-[#0F172A] flex items-center gap-2">
            <Store className="h-4 w-4 text-[#0047FF]" /> Kode Bayar {channelName}
          </p>
          <div className="flex items-center justify-between gap-3 rounded-lg border border-[#BFDBFE] bg-white px-4 py-3">
            <span className="font-mono text-2xl font-bold text-[#0F172A] tracking-widest tabular-nums">{detail.payCode}</span>
            <button type="button" onClick={() => onCopy('paycode', detail.payCode!)}
              className="shrink-0 inline-flex h-8 items-center gap-1 rounded-lg border border-[#DCE4F0] bg-[#EFF6FF] px-3 text-xs font-semibold text-[#0047FF] cursor-pointer">
              {copiedField === 'paycode' ? <Check className="h-3.5 w-3.5 text-[#16A34A]" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedField === 'paycode' ? 'Tersalin' : 'Salin'}</span>
            </button>
          </div>
          <p className="text-xs text-[#64748B]">Tunjukkan kode ini ke kasir {channelName} terdekat</p>
        </div>
      )}

      {/* Sandbox */}
      {detail.type === 'sandbox' && (
        <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 text-xs text-[#92400E] space-y-2">
          <p className="font-semibold flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4" /> Mode Sandbox (Testing)
          </p>
          <p>Isi API Key Tripay di panel admin untuk mengaktifkan pembayaran nyata.</p>
          <button type="button" disabled={simulating} onClick={onSimulateSandbox}
            className="flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-[#0F172A] text-xs font-semibold text-white disabled:opacity-60 cursor-pointer hover:bg-[#1E293B]">
            {simulating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5 text-[#00C8FF]" />}
            Simulasi Pembayaran Sandbox
          </button>
        </div>
      )}

      {/* Instruksi */}
      {detail.instructions.length > 0 && (
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFD] p-4">
          <p className="text-xs font-bold text-[#0F172A] mb-2.5">Cara Pembayaran</p>
          <ol className="space-y-2">
            {detail.instructions.slice(0, 8).map((step, i) => (
              <li key={i} className="flex items-start gap-2 text-xs text-[#475569]">
                <span className="shrink-0 flex h-5 w-5 items-center justify-center rounded-full bg-[#EFF6FF] text-[10px] font-bold text-[#0047FF]">{i + 1}</span>
                <span>{step.replace(/<[^>]*>/g, '')}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}

export default function InvoicePage() {
  const params = useParams<{ code: string }>();
  const code = params?.code || '';

  const [order, setOrder] = useState<PublicOrder | null>(null);
  const [review, setReview] = useState<PublicReview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [simulating, setSimulating] = useState(false);

  // Direct buyer review state
  const [reviewRating, setReviewRating] = useState<number>(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  // Ref untuk silent background poll (tidak trigger loading spinner)
  const isMounted = useCallback(() => true, []);

  const loadOrder = useCallback(async (silent = false) => {
    if (!code) return;
    if (!silent) setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(code)}`);
      const json = (await res.json()) as {
        order?: PublicOrder;
        review?: PublicReview | null;
        error?: string;
      };
      if (!res.ok || !json.order) {
        setError(json.error || 'Invoice tidak ditemukan.');
        setOrder(null);
        setReview(null);
      } else {
        setOrder(json.order);
        setReview(json.review || null);
      }
    } catch {
      if (!silent) setError('Gagal memuat data invoice.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [code]);

  // Load pertama kali
  useEffect(() => {
    if (!code) return;
    void loadOrder(false);
  }, [code, loadOrder]);

  // Auto-polling: aktif hanya saat status belum final (pending_payment, paid, processing)
  useEffect(() => {
    const FINAL_STATUSES: OrderStatus[] = ['completed', 'failed', 'cancelled'];
    if (!order || FINAL_STATUSES.includes(order.status)) return;

    // Interval berbeda berdasarkan status:
    // pending_payment → 15 detik (tunggu user bayar)
    // paid / processing → 6 detik (dispatch sedang berjalan)
    const intervalMs = order.status === 'pending_payment' ? 15_000 : 6_000;

    const timer = setInterval(() => {
      void loadOrder(true); // silent: tidak tampilkan loading spinner
    }, intervalMs);

    return () => clearInterval(timer);
  }, [order?.status, loadOrder]);

  void isMounted; // suppress unused warning

  async function handleCopyValue(field: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField((prev) => (prev === field ? null : prev)), 1800);
    } catch {
      // ignore clipboard errors
    }
  }

  async function handleSimulateSandboxPayment() {
    if (!order) return;
    setSimulating(true);
    try {
      const res = await fetch(
        `/api/orders/${encodeURIComponent(order.invoiceCode)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'simulate_sandbox_payment' }),
        }
      );
      const json = (await res.json()) as {
        order?: PublicOrder;
        review?: PublicReview | null;
        error?: string;
      };
      if (res.ok && json.order) {
        setOrder(json.order);
        if (json.review !== undefined) {
          setReview(json.review);
        }
      } else {
        setError(json.error || 'Gagal mengonfirmasi pembayaran sandbox.');
      }
    } catch {
      setError('Koneksi terputus saat mengonfirmasi pembayaran.');
    } finally {
      setSimulating(false);
    }
  }

  async function handleSubmitInvoiceReview(e: React.FormEvent) {
    e.preventDefault();
    if (!order) return;
    setReviewError(null);

    const trimmed = reviewComment.trim();
    if (trimmed.length < 5) {
      setReviewError('Tulis ulasan minimal 5 karakter.');
      return;
    }

    setReviewSubmitting(true);
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'submit',
          invoiceCode: order.invoiceCode,
          robloxUsername: order.robloxUsername,
          rating: reviewRating,
          comment: trimmed,
        }),
      });
      const json = (await res.json()) as {
        review?: PublicReview;
        existingReview?: PublicReview;
        error?: string;
      };

      if (!res.ok || !json.review) {
        if (json.existingReview) {
          setReview(json.existingReview);
        }
        setReviewError(json.error || 'Gagal mengirim ulasan.');
        return;
      }

      setReview(json.review);
      setReviewComment('');
    } catch {
      setReviewError('Koneksi terputus saat mengirim ulasan.');
    } finally {
      setReviewSubmitting(false);
    }
  }

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen px-4 py-6 sm:px-6 sm:py-9">
      <div className="mx-auto max-w-4xl">
        {/* Top Navigation Back Bar */}
        <div className="mb-5 flex items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#DCE4F0] bg-white px-3.5 text-[13px] font-semibold text-[#0F172A] transition-colors hover:border-[#0047FF]/40"
          >
            <ArrowLeft className="h-4 w-4 text-[#0047FF]" />
            <span>Kembali ke BloxFi</span>
          </Link>

          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => void loadOrder(false)}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#DCE4F0] bg-white px-3.5 text-xs font-semibold text-[#475569] hover:text-[#0F172A] cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Perbarui Status</span>
          </motion.button>
        </div>

        {loading && !order && (
          <div className="flex flex-col items-center justify-center rounded-xl border border-[#DCE4F0] bg-white py-20">
            <Loader2 className="h-6 w-6 animate-spin text-[#0047FF]" />
            <p className="mt-3 text-sm text-[#475569]">Memuat data invoice...</p>
          </div>
        )}

        {error && !order && (
          <div className="rounded-xl border border-[#FECACA] bg-white p-8 text-center">
            <AlertCircle className="mx-auto h-8 w-8 text-[#DC2626]" />
            <h1 className="mt-3 font-display text-lg font-bold text-[#0F172A]">
              Invoice Tidak Ditemukan
            </h1>
            <p className="mt-1 text-sm text-[#64748B]">{error}</p>
            <Link
              href="/"
              className="mt-5 inline-flex h-10 items-center justify-center rounded-lg bg-[#0047FF] px-5 font-display text-sm font-semibold text-white"
            >
              Buat Pesanan Baru
            </Link>
          </div>
        )}

        {order && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="grid grid-cols-1 gap-4 lg:grid-cols-12"
          >
            {/* Main Invoice Card */}
            <div className="lg:col-span-7 space-y-4">
              <div className="rounded-xl border border-[#DCE4F0] bg-white p-5 sm:p-6 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-[#526075]">
                      Nomor Invoice
                    </p>
                    <div className="mt-1 flex items-center gap-2">
                      <h1 className="font-mono text-xl sm:text-2xl font-bold text-[#0F172A]">
                        {order.invoiceCode}
                      </h1>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyValue('invoice', order.invoiceCode)
                        }
                        className="inline-flex h-8 items-center gap-1 rounded-md border border-[#DCE4F0] bg-[#F8FAFD] px-2.5 text-xs font-semibold text-[#475569] hover:border-[#0041E0]/40 hover:text-[#003EE0] cursor-pointer"
                        aria-label="Salin kode invoice"
                      >
                        {copiedField === 'invoice' ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-[#16A34A]" />
                            <span className="text-[#16A34A]">Tersalin</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>Salin</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold ${
                      STATUS_META[order.status].style
                    }`}
                  >
                    {order.status === 'completed' ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <Clock className="h-3.5 w-3.5" />
                    )}
                    {STATUS_META[order.status].label}
                  </span>
                </div>

                <p className="mt-2.5 text-[13px] text-[#475569]">
                  {STATUS_META[order.status].desc}
                </p>

                {/* Roblox Recipient Block */}
                <div className="mt-4 flex items-center gap-3 rounded-lg border border-[#E8EEF7] bg-[#FAFBFD] p-3.5">
                  <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-[#DCE4F0] bg-white">
                    {order.robloxAvatarUrl ? (
                      <Image
                        src={order.robloxAvatarUrl}
                        alt={order.robloxUsername}
                        fill
                        sizes="44px"
                        className="object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[#0047FF]">
                        <User className="h-5 w-5" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-[#526075]">
                      {SERVICE_LABEL[order.serviceType]}
                    </p>
                    <p className="font-display text-sm font-bold text-[#0F172A] truncate">
                      @{order.robloxUsername}
                    </p>
                    <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-[#334155]">
                      {order.itemName ? (
                        `${order.gameName}: ${order.itemName}`
                      ) : (
                        <>
                          <RobuxIcon className="h-3.5 w-3.5 text-[#0047FF]" />
                          <span>{formatRobux(order.robuxAmount)} Robux</span>
                        </>
                      )}
                    </p>
                  </div>
                </div>

                {order.serviceType === 'robux_5hari' &&
                  order.gamepassPriceRequired && (
                    <div className="mt-4 rounded-lg border border-[#BAE6FD] bg-[#F0F9FF] p-3.5 text-xs text-[#0C4A6E]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="flex items-center gap-1.5 font-semibold">
                          <span>Wajib Set Harga Gamepass:</span>
                          <span className="inline-flex items-center gap-1 font-bold text-[#0047FF] tabular-nums">
                            <RobuxIcon className="h-3.5 w-3.5" />
                            {formatRobux(order.gamepassPriceRequired)} Robux
                          </span>
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyValue(
                              'gamepass',
                              String(order.gamepassPriceRequired)
                            )
                          }
                          className="inline-flex h-7.5 items-center gap-1 rounded-md border border-[#93C5FD] bg-white px-2.5 text-xs font-semibold text-[#003EE0] hover:bg-[#EFF6FF] cursor-pointer"
                        >
                          {copiedField === 'gamepass' ? (
                            <>
                              <Check className="h-3 w-3 text-[#16A34A]" />
                              <span className="text-[#16A34A]">Tersalin</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              <span>Salin Harga</span>
                            </>
                          )}
                        </button>
                      </div>
                      <p className="mt-1">
                        Pastikan Gamepass berada di map publik dan fitur
                        Regional Pricing dalam keadaan nonaktif.
                      </p>
                    </div>
                  )}

                {/* Order Progress — 3-step manusiawi */}
                <div className="mt-5 border-t border-[#EEF2F7] pt-4">
                  <p className="font-display text-xs font-semibold text-[#0F172A] mb-3">
                    Status Pesanan
                  </p>
                  <OrderProgressSteps status={order.status} order={order} />
                </div>
              </div>

              {/* Verified Buyer Review Card (shown once payment is confirmed) */}
              {(order.status === 'paid' ||
                order.status === 'processing' ||
                order.status === 'completed') && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                  className="rounded-xl border border-[#DCE4F0] bg-white p-5 sm:p-6 shadow-[0_2px_12px_rgba(15,23,42,0.03)]"
                >
                  {review ? (
                    <div className="space-y-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="h-5 w-5 text-[#16A34A]" />
                          <h2 className="font-display text-base font-bold text-[#0F172A]">
                            Ulasan Anda Terverifikasi
                          </h2>
                        </div>
                        <Link
                          href="/"
                          className="text-xs font-semibold text-[#003EE0] hover:underline"
                        >
                          Lihat di Beranda
                        </Link>
                      </div>

                      <div className="flex items-start gap-3 rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] p-4">
                        <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-[#DCE4F0] bg-white">
                          {review.robloxAvatarUrl || order.robloxAvatarUrl ? (
                            <Image
                              src={
                                review.robloxAvatarUrl ||
                                order.robloxAvatarUrl ||
                                ''
                              }
                              alt={review.robloxUsername}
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

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <p className="font-display text-sm font-bold text-[#0F172A] truncate">
                                @{review.robloxUsername}
                              </p>
                              <BadgeCheck className="h-4 w-4 shrink-0 text-[#0041E0]" />
                            </div>
                            <StarDisplay rating={review.rating} size="md" />
                          </div>
                          <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#334155] whitespace-pre-line break-words">
                            {review.comment}
                          </p>
                          <p className="mt-2 text-xs text-[#526075]">
                            Dikirim pada{' '}
                            {new Date(review.createdAt).toLocaleString('id-ID')}
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <form
                      onSubmit={handleSubmitInvoiceReview}
                      className="space-y-4"
                    >
                      <div className="flex items-start gap-2.5">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#FDE68A] bg-[#FFFBEB] text-[#D97706]">
                          <Star className="h-4.5 w-4.5 fill-[#F59E0B] text-[#D97706]" />
                        </div>
                        <div>
                          <h2 className="font-display text-base font-bold text-[#0F172A]">
                            Beri Ulasan & Rating Pesanan Ini
                          </h2>
                          <p className="mt-0.5 text-xs text-[#526075]">
                            Ulasan akan tampil di beranda BloxFi bersama avatar
                            dan username Roblox Anda.
                          </p>
                        </div>
                      </div>

                      {/* Pre-verified Buyer Identity Preview */}
                      <div className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] p-3">
                        <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-[#DCE4F0] bg-white">
                          {order.robloxAvatarUrl ? (
                            <Image
                              src={order.robloxAvatarUrl}
                              alt={order.robloxUsername}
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
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="font-display text-sm font-bold text-[#0F172A] truncate">
                              @{order.robloxUsername}
                            </p>
                            <BadgeCheck className="h-4 w-4 shrink-0 text-[#0041E0]" />
                          </div>
                          <p className="text-xs text-[#526075] truncate">
                            Pembeli Terverifikasi ·{' '}
                            {order.itemName
                              ? `${order.gameName}: ${order.itemName}`
                              : `${formatRobux(order.robuxAmount)} Robux`}
                          </p>
                        </div>
                      </div>

                      <div>
                        <p className="mb-1.5 text-xs font-semibold text-[#334155]">
                          Rating Layanan
                        </p>
                        <StarRatingInput
                          value={reviewRating}
                          onChange={setReviewRating}
                          disabled={reviewSubmitting}
                        />
                      </div>

                      <div>
                        <div className="mb-1.5 flex items-center justify-between">
                          <label
                            htmlFor="invoice-review-comment"
                            className="text-xs font-semibold text-[#334155]"
                          >
                            Ulasan Anda
                          </label>
                          <span className="text-xs text-[#526075] tabular-nums">
                            {reviewComment.trim().length}/400
                          </span>
                        </div>
                        <textarea
                          id="invoice-review-comment"
                          rows={3}
                          maxLength={400}
                          value={reviewComment}
                          onChange={(e) => setReviewComment(e.target.value)}
                          placeholder="Bagaimana proses top up di BloxFi? Tulis ulasan singkat Anda di sini..."
                          className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] p-3.5 text-sm text-[#0F172A] placeholder:text-[#5B6B82] focus:border-[#0041E0] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0041E0]/15 resize-none"
                        />
                      </div>

                      {reviewError && (
                        <div className="flex items-start gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs font-medium text-[#991B1B]">
                          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                          <span>{reviewError}</span>
                        </div>
                      )}

                      <motion.button
                        type="submit"
                        disabled={reviewSubmitting}
                        whileTap={{ scale: 0.98 }}
                        className="inline-flex h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#002EB8] via-[#0041E0] to-[#0052D4] px-5 font-display text-[13.5px] font-semibold text-white shadow-[0_6px_16px_rgba(0,65,224,0.2)] transition-all hover:brightness-105 disabled:opacity-60 cursor-pointer"
                      >
                        {reviewSubmitting ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Send className="h-4 w-4" />
                        )}
                        <span>Kirim Ulasan</span>
                      </motion.button>
                    </form>
                  )}
                </motion.div>
              )}
            </div>

            {/* Right Payment Box */}
            <div className="lg:col-span-5">
              <div className="rounded-xl border border-[#DCE4F0] bg-white p-5 sm:p-6 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
                {/* Channel header */}
                <div className="flex items-center gap-3 border-b border-[#EEF2F7] pb-4 mb-4">
                  <PaymentProviderLogo
                    code={order.paymentChannelCode}
                    name={order.paymentChannelName}
                  />
                  <div>
                    <p className="text-xs font-semibold text-[#003EE0]">Pembayaran via Tripay</p>
                    <h2 className="font-display text-base font-bold text-[#0F172A]">
                      {order.paymentChannelName}
                    </h2>
                  </div>
                </div>

                {/* Referensi */}
                <div className="mb-4 flex items-center justify-between gap-2">
                  <span className="text-xs text-[#64748B]">No. Referensi</span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-xs font-semibold text-[#0F172A]">{order.paymentReference}</span>
                    <button type="button" onClick={() => handleCopyValue('ref', order.paymentReference)}
                      className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-[#DCE4F0] bg-[#F8FAFD] text-[#475569] hover:text-[#0047FF] cursor-pointer">
                      {copiedField === 'ref' ? <Check className="h-3 w-3 text-[#16A34A]" /> : <Copy className="h-3 w-3" />}
                    </button>
                  </div>
                </div>

                {/* Payment embed atau status */}
                {order.status === 'pending_payment' ? (
                  <PaymentEmbed
                    invoiceCode={order.invoiceCode}
                    channelCode={order.paymentChannelCode}
                    channelName={order.paymentChannelName}
                    subtotal={order.subtotal}
                    paymentFee={order.paymentFee}
                    totalAmount={order.totalAmount}
                    paymentMode={order.paymentMode}
                    onSimulateSandbox={handleSimulateSandboxPayment}
                    simulating={simulating}
                    copiedField={copiedField}
                    onCopy={handleCopyValue}
                  />
                ) : (
                  <div className="space-y-3">
                    <div className="space-y-2 text-[13px]">
                      <div className="flex justify-between">
                        <span className="text-[#64748B]">Subtotal</span>
                        <span className="font-medium tabular-nums">{formatIDR(order.subtotal)}</span>
                      </div>
                      {order.paymentFee > 0 && (
                        <div className="flex justify-between">
                          <span className="text-[#64748B]">Biaya Admin</span>
                          <span className="font-medium tabular-nums text-[#475569]">{formatIDR(order.paymentFee)}</span>
                        </div>
                      )}
                      <div className="flex justify-between pt-2 border-t border-[#F4F7FB]">
                        <span className="font-semibold text-[#0F172A]">Total Bayar</span>
                        <span className="text-lg font-bold text-[#0047FF] tabular-nums">{formatIDR(order.totalAmount)}</span>
                      </div>
                    </div>
                    <div className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] p-3 text-xs font-medium text-[#166534]">
                      Pembayaran diterima pada{' '}
                      {order.paidAt ? new Date(order.paidAt).toLocaleString('id-ID') : 'sistem BloxFi'}.
                      Simpan kode invoice ini sebagai bukti transaksi.
                    </div>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </div>
    </div>
    </MotionConfig>
  );
}
