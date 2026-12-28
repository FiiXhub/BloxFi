'use client';

import Image from 'next/image';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  CreditCard,
  Gift,
  Info,
  Landmark,
  Loader2,
  Lock,
  Mail,
  Pencil,
  Phone,
  QrCode,
  ShieldCheck,
  Store,
  Tag,
  User,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import Link from 'next/link';
import { useMemo, useRef } from 'react';
import { PaymentProviderLogo } from '@/components/BrandIcons';
import { RobuxCoin3D } from '@/components/RobuxPackageCard';
import { calculatePaymentFee, formatIDR, formatRobux } from '@/lib/pricing';
import { isValidWhatsappNumber, normalizeWhatsappNumber } from '@/lib/whatsapp-phone';
import type { PaymentChannel, ServiceType } from '@/lib/types';

export interface CheckoutOrderSummary {
  title: string;
  robux: number;
  subtotal: number;
  gamepassRequired?: number;
  cartItems?: Array<{
    itemId: string;
    game: string;
    name: string;
    robuxValue: number;
    unitPrice: number;
    quantity: number;
    imageUrl?: string | null;
  }>;
  valid: boolean;
}

export interface CheckoutVerifiedUser {
  userId: number;
  username: string;
  displayName: string;
  avatarUrl?: string;
}

interface CheckoutStageProps {
  activeService: ServiceType;
  robloxUsername: string;
  verifiedUser: CheckoutVerifiedUser | null;
  selectedSummary: CheckoutOrderSummary;
  paymentChannels: PaymentChannel[];
  selectedChannelCode: string;
  onSelectChannel: (code: string) => void;
  customerWhatsapp: string;
  onChangeWhatsapp: (val: string) => void;
  customerEmail: string;
  onChangeEmail: (val: string) => void;
  promoCode: string;
  onChangePromoCode: (val: string) => void;
  appliedPromo: { code: string; discountAmount: number; finalSubtotal: number; description?: string } | null;
  promoLoading: boolean;
  promoError: string | null;
  onApplyPromo: () => void;
  onRemovePromo: () => void;
  submitting: boolean;
  formError: string | null;
  onBackToEdit: () => void;
  onSubmitOrder: (e: React.FormEvent) => void;
}

const IOS_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const IOS_SPRING = {
  type: 'spring' as const,
  stiffness: 380,
  damping: 32,
  mass: 0.85,
};

function getDisplayChannelName(channel: PaymentChannel): string {
  if (channel.code === 'QRIS_TRIPAY') return 'QRIS';
  return channel.name;
}

export default function CheckoutStage({
  activeService,
  robloxUsername,
  verifiedUser,
  selectedSummary,
  paymentChannels,
  selectedChannelCode,
  onSelectChannel,
  customerWhatsapp,
  onChangeWhatsapp,
  customerEmail,
  onChangeEmail,
  promoCode,
  onChangePromoCode,
  appliedPromo,
  promoLoading,
  promoError,
  onApplyPromo,
  onRemovePromo,
  submitting,
  formError,
  onBackToEdit,
  onSubmitOrder,
}: CheckoutStageProps) {
  const whatsappInputRef = useRef<HTMLInputElement>(null);

  const activeChannel = useMemo(
    () =>
      paymentChannels.find((c) => c.code === selectedChannelCode) ||
      paymentChannels[0],
    [paymentChannels, selectedChannelCode]
  );

  const effectiveSubtotal = appliedPromo
    ? appliedPromo.finalSubtotal
    : selectedSummary.subtotal;

  const paymentFee = useMemo(() => {
    if (!selectedSummary.valid || !activeChannel) return 0;
    return calculatePaymentFee(effectiveSubtotal, activeChannel);
  }, [selectedSummary.valid, effectiveSubtotal, activeChannel]);

  const grandTotal = effectiveSubtotal + paymentFee;

  // Group into Foto 2 clean sections: QR Code, E-Wallet, Virtual Account Bank, Gerai Retail
  const paymentSections = useMemo(() => {
    const qr: PaymentChannel[] = [];
    const ewallet: PaymentChannel[] = [];
    const va: PaymentChannel[] = [];
    const retail: PaymentChannel[] = [];

    for (const ch of paymentChannels) {
      // Filter channel yang minAmount-nya tidak terpenuhi oleh subtotal order ini
      const minAmt = typeof ch.minAmount === 'number' ? ch.minAmount : 0;
      if (minAmt > 0 && selectedSummary.subtotal < minAmt) continue;

      if (ch.code === 'QRIS_DIRECT' || ch.code === 'QRIS_TRIPAY' || ch.code === 'QRIS2_TRIPAY') {
        qr.push(ch);
      } else if (ch.group === 'QRIS & E-Wallet') {
        ewallet.push(ch);
      } else if (ch.group === 'Virtual Account') {
        va.push(ch);
      } else {
        retail.push(ch);
      }
    }

    return [
      { id: 'qr', label: 'QR Code', icon: QrCode, channels: qr },
      { id: 'ewallet', label: 'E-Wallet', icon: Wallet, channels: ewallet },
      {
        id: 'va',
        label: 'Virtual Account Bank',
        icon: Landmark,
        channels: va,
      },
      { id: 'retail', label: 'Gerai Retail', icon: Store, channels: retail },
    ].filter((s) => s.channels.length > 0);
  }, [paymentChannels, selectedSummary.subtotal]);

  const normalizedWhatsapp = normalizeWhatsappNumber(customerWhatsapp);
  const isWhatsappReady = isValidWhatsappNumber(customerWhatsapp);

  return (
    <section className="mx-auto max-w-5xl px-3.5 py-3.5 sm:px-5 sm:py-5">
      {/* Top Checkout Breadcrumb & Title */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: IOS_EASE }}
        className="mb-3.5 flex flex-wrap items-center justify-between gap-2.5"
      >
        <div>
          <button
            type="button"
            onClick={onBackToEdit}
            className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0047FF] hover:underline cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Kembali Ubah Pesanan</span>
          </button>
          <h1 className="font-display text-2xl sm:text-[1.7rem] font-bold tracking-tight text-[#0F172A]">
            Checkout
          </h1>
        </div>

        {/* Clean 2-Step Progress Indicator */}
        <div className="inline-flex items-center gap-2 rounded-lg border border-[#DCE4F0] bg-white px-3 py-1.5 text-xs">
          <span className="inline-flex items-center gap-1 font-medium text-[#16A34A]">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>1. Produk</span>
          </span>
          <span className="text-[#CBD5E1]">/</span>
          <span className="inline-flex items-center gap-1 font-semibold text-[#0047FF]">
            <CreditCard className="h-3.5 w-3.5" />
            <span>2. Checkout & Bayar</span>
          </span>
        </div>
      </motion.div>

      <form
        onSubmit={onSubmitOrder}
        className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start"
      >
        {/* Left Column: Pesanan (1 item) + Metode Pembayaran */}
        <div className="space-y-4 lg:col-span-7">
          {/* Card 1: Pesanan (1 item) */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: IOS_EASE }}
            className="blx-3d-blue overflow-hidden rounded-2xl"
          >
            <div
              aria-hidden="true"
              className="h-[2px] w-full bg-gradient-to-r from-[#003BFF] via-[#00C2FF] to-[#003BFF]"
            />
            <div className="p-3.5 sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base sm:text-[17px] font-bold text-[#0F172A]">
                Pesanan (
                {selectedSummary.cartItems && selectedSummary.cartItems.length > 0
                  ? `${selectedSummary.cartItems.reduce((a, c) => a + c.quantity, 0)} item`
                  : '1 item'}
                )
              </h2>
              <button
                type="button"
                onClick={onBackToEdit}
                className="inline-flex items-center gap-1 rounded-md border border-[#DCE4F0] bg-[#F8FAFD] px-2.5 py-1 text-xs font-semibold text-[#334155] transition-colors hover:border-[#0041E0] hover:text-[#003EE0] cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>Ubah</span>
              </button>
            </div>

            {selectedSummary.cartItems && selectedSummary.cartItems.length > 0 ? (
              <div className="mt-2.5 space-y-2">
                {selectedSummary.cartItems.map((ci) => (
                  <div
                    key={ci.itemId}
                    className="flex items-center justify-between gap-3 rounded-lg border border-[#EEF2F7] bg-[#FAFBFD] p-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white border border-[#DCE4F0] text-[#0047FF]">
                        {ci.imageUrl ? (
                          <Image
                            src={ci.imageUrl}
                            alt={ci.name}
                            fill
                            sizes="40px"
                            className="object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <Gift className="h-4.5 w-4.5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold text-[#003EE0] truncate">
                          {ci.game} · {formatRobux(ci.robuxValue * ci.quantity)} R$
                        </p>
                        <p className="font-display text-sm font-bold text-[#0F172A] truncate">
                          {ci.name}
                        </p>
                      </div>
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      <span className="text-xs font-semibold text-[#64748B] mr-2">
                        x{ci.quantity}
                      </span>
                      <span className="font-card text-sm font-bold text-[#0F172A]">
                        {formatIDR(ci.unitPrice * ci.quantity)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
            <div className="mt-2.5 flex items-center justify-between gap-3 rounded-lg border border-[#EEF2F7] bg-[#FAFBFD] p-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white border border-[#DCE4F0] text-[#0047FF] shadow-[0_2px_6px_rgba(0,71,255,0.08)]">
                  {activeService === 'item_game' ? (
                    <Gift className="h-4.5 w-4.5" />
                  ) : (
                    <RobuxCoin3D className="h-7 w-7" sizes="28px" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs text-[#64748B]">
                    {verifiedUser?.avatarUrl ? (
                      <span className="relative h-4 w-4 shrink-0 overflow-hidden rounded-full border border-[#DCE4F0] bg-white">
                        <Image
                          src={verifiedUser.avatarUrl}
                          alt={verifiedUser.username}
                          fill
                          sizes="16px"
                          className="object-cover"
                          referrerPolicy="no-referrer"
                        />
                      </span>
                    ) : (
                      <User className="h-3.5 w-3.5 shrink-0 text-[#0047FF]" />
                    )}
                    <span className="font-medium text-[#334155] truncate">
                      {verifiedUser?.username || robloxUsername.trim()}
                    </span>
                  </div>
                  <p className="mt-0.5 font-display text-sm font-bold text-[#0F172A] truncate">
                    {selectedSummary.title}
                  </p>
                  {activeService === 'robux_5hari' &&
                    selectedSummary.gamepassRequired && (
                      <p className="mt-0.5 text-xs font-medium text-[#003EE0] tabular-nums">
                        Wajib Set Gamepass:{' '}
                        {formatRobux(selectedSummary.gamepassRequired)} Robux
                      </p>
                    )}
                  {activeService === 'robux_instan' && (
                    <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-[#15803D]">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>Password login terenkripsi AES-256</span>
                    </p>
                  )}
                </div>
              </div>

              <div className="shrink-0 text-right tabular-nums">
                <span className="text-xs text-[#64748B] mr-2">x1</span>
                <span className="font-card text-sm font-bold text-[#0F172A]">
                  {formatIDR(selectedSummary.subtotal)}
                </span>
              </div>
            </div>
            )}
            </div>
          </motion.div>

          {/* Card 2: Metode Pembayaran (Tripay) */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, delay: 0.05, ease: IOS_EASE }}
            className="blx-3d-indigo rounded-2xl p-3.5 sm:p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-[#003EE0]" />
                <h2 className="font-display text-base sm:text-[17px] font-bold text-[#0F172A]">
                  Metode Pembayaran
                </h2>
              </div>
              <span className="inline-flex items-center gap-1 text-xs text-[#526075]">
                <Zap className="h-3.5 w-3.5 text-[#003EE0]" />
                <span>Tripay Otomatis</span>
              </span>
            </div>

            <div className="mt-3 space-y-3">
              {paymentSections.map((section) => {
                const SectionIcon = section.icon;
                const isSingleQr = section.channels.length === 1;
                return (
                  <div key={section.id}>
                    <p className="mb-1.5 inline-flex items-center gap-1.5 font-display text-xs font-bold text-[#334155]">
                      <SectionIcon className="h-3.5 w-3.5 text-[#003EE0]" />
                      <span>{section.label}</span>
                    </p>
                    <div
                      className={
                        isSingleQr
                          ? 'grid grid-cols-1 gap-2'
                          : 'grid grid-cols-1 gap-2 sm:grid-cols-2'
                      }
                    >
                      {section.channels.map((channel) => {
                        const selected = activeChannel?.code === channel.code;
                        const fee = calculatePaymentFee(
                          selectedSummary.subtotal,
                          channel
                        );
                        return (
                          <motion.button
                            key={channel.code}
                            type="button"
                            whileTap={{ scale: 0.985 }}
                            transition={IOS_SPRING}
                            onClick={() => onSelectChannel(channel.code)}
                            className={`flex w-full items-center justify-between gap-2.5 rounded-lg border px-3 py-2 text-left transition-[border-color,background-color,box-shadow] duration-150 cursor-pointer ${
                              selected
                                ? 'border-[#0041E0] bg-gradient-to-br from-white via-[#F5F9FF] to-[#EAF3FF] ring-1 ring-[#0041E0]/18 shadow-[0_4px_12px_rgba(0,65,224,0.09)]'
                                : 'border-[#E2E8F0] bg-white hover:border-[#94B5FF] hover:bg-[#FAFBFD]'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <PaymentProviderLogo
                                code={channel.code}
                                name={channel.name}
                              />
                              <div className="min-w-0">
                                <p className="font-display text-[13px] font-bold text-[#0F172A] truncate">
                                  {getDisplayChannelName(channel)}
                                </p>
                                {channel.code === 'QRIS_DIRECT' ? (
                                  <p className="mt-0.5 text-xs text-[#15803D] font-semibold truncate">
                                    Auto-Verified · Tanpa Fee · Semua E-Wallet &amp; Bank
                                  </p>
                                ) : channel.code === 'QRIS_TRIPAY' ? (
                                  <p className="mt-0.5 text-xs text-[#526075] truncate">
                                    DANA · GoPay · ShopeePay · OVO · Bank
                                  </p>
                                ) : (
                                  <p className="mt-0.5 text-xs text-[#526075]">
                                    Tripay
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <div className="text-right tabular-nums">
                                <p className="text-xs font-semibold text-[#0F172A]">
                                  {fee > 0 ? `+${formatIDR(fee)}` : 'Gratis'}
                                </p>
                              </div>
                              <span
                                className={`flex h-4 w-4 items-center justify-center rounded-full border transition-colors ${
                                  selected
                                    ? 'border-[#0047FF] bg-[#0047FF] text-white'
                                    : 'border-[#CBD5E1] bg-white'
                                }`}
                              >
                                {selected && (
                                  <Check className="h-2.5 w-2.5 stroke-[3]" />
                                )}
                              </span>
                            </div>
                          </motion.button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        </div>

        {/* Right Column: Sticky No WhatsApp + Email + Ringkasan Belanja + CTA */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.34, delay: 0.08, ease: IOS_EASE }}
          className="lg:col-span-5 lg:sticky lg:top-20"
        >
          <div className="blx-3d-cyan overflow-hidden rounded-2xl">
            <div
              aria-hidden="true"
              className="h-[2px] w-full bg-gradient-to-r from-[#003BFF] via-[#00C2FF] to-[#003BFF]"
            />
            <div className="p-4">
            {/* No WhatsApp Field */}
            <div>
              <label
                htmlFor="checkout-whatsapp"
                className="flex items-center gap-1.5 font-display text-[13px] font-bold text-[#0F172A] mb-1.5"
              >
                <Phone className="h-3.5 w-3.5 text-[#003EE0]" />
                <span>No WhatsApp</span>
                <span
                  title="Digunakan untuk notifikasi status pesanan dan bantuan admin."
                  className="text-[#526075]"
                >
                  <Info className="h-3.5 w-3.5" />
                </span>
              </label>
              <input
                ref={whatsappInputRef}
                id="checkout-whatsapp"
                type="tel"
                required
                value={customerWhatsapp}
                onChange={(e) => onChangeWhatsapp(e.target.value)}
                placeholder="08xxx / +628xxx / +60xxx / +65xxx"
                className="h-11 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFD] px-3.5 text-[13.5px] text-[#0F172A] placeholder:text-[#5B6B82] transition-colors focus:border-[#0041E0] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0041E0]/12"
              />
              {customerWhatsapp.trim().length > 0 && (
                <p className={`mt-1 text-[11px] font-medium ${isWhatsappReady ? 'text-[#15803D]' : 'text-[#B45309]'}`}>
                  {isWhatsappReady
                    ? `✓ Format valid: ${normalizedWhatsapp}`
                    : 'Masukkan nomor aktif (Indonesia: 08/+62/62, atau Luar Negeri: +60, +65, +1, dll)'}
                </p>
              )}
            </div>

            {/* Optional Email Receipt Field */}
            <div className="mt-3.5 border-b border-[#93C5FD]/40 pb-4">
              <label
                htmlFor="checkout-email"
                className="flex items-center gap-1.5 font-display text-[13px] font-bold text-[#0F172A] mb-1.5"
              >
                <Mail className="h-3.5 w-3.5 text-[#003EE0]" />
                <span>Email (Opsional)</span>
              </label>
              <input
                id="checkout-email"
                type="email"
                value={customerEmail}
                onChange={(e) => onChangeEmail(e.target.value)}
                placeholder="nama@email.com (untuk struk invoice)"
                className="h-10.5 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFD] px-3.5 text-[13.5px] text-[#0F172A] placeholder:text-[#5B6B82] transition-colors focus:border-[#0041E0] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0041E0]/12"
              />
            </div>

            {/* Kode Promo Input */}
            <div className="mt-3.5 border-b border-[#93C5FD]/40 pb-4">
              <label
                htmlFor="checkout-promo"
                className="flex items-center gap-1.5 font-display text-[13px] font-bold text-[#0F172A] mb-1.5"
              >
                <Tag className="h-3.5 w-3.5 text-[#003EE0]" />
                <span>Kode Promo (Opsional)</span>
              </label>

              {appliedPromo ? (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[#86EFAC] bg-gradient-to-r from-[#DCFCE7] via-[#ECFDF5] to-[#D1FAE5] px-3 py-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#15803D]" />
                      <span className="font-mono text-xs font-extrabold uppercase tracking-wide text-[#14532D]">
                        {appliedPromo.code}
                      </span>
                      <span className="rounded-full bg-[#16A34A] px-2 py-0.5 text-[10px] font-bold text-white tabular-nums">
                        Hemat {formatIDR(appliedPromo.discountAmount)}
                      </span>
                    </div>
                    {appliedPromo.description && (
                      <p className="mt-0.5 text-[11px] text-[#166534] truncate">
                        {appliedPromo.description}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={onRemovePromo}
                    aria-label="Hapus kode promo"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#86EFAC] bg-white/80 text-[#15803D] hover:bg-white cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    id="checkout-promo"
                    type="text"
                    value={promoCode}
                    onChange={(e) => onChangePromoCode(e.target.value.toUpperCase())}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        onApplyPromo();
                      }
                    }}
                    placeholder="Contoh: BLOXFI10"
                    className="h-10.5 flex-1 rounded-lg border border-[#93C5FD] bg-white/90 px-3 font-mono text-xs font-bold uppercase tracking-wider text-[#0F172A] placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:tracking-normal placeholder:text-[#5B6B82] focus:border-[#0041E0] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0041E0]/15"
                  />
                  <button
                    type="button"
                    disabled={promoLoading || !promoCode.trim()}
                    onClick={onApplyPromo}
                    className="inline-flex h-10.5 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-[#003BFF] to-[#0070F3] px-4 font-display text-xs font-bold text-white shadow-[0_4px_12px_rgba(0,71,255,0.22)] hover:brightness-105 disabled:opacity-50 cursor-pointer"
                  >
                    {promoLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <span>Pakai</span>
                    )}
                  </button>
                </div>
              )}

              {promoError && (
                <p className="mt-1.5 text-[11px] font-medium text-[#DC2626]">
                  {promoError}
                </p>
              )}
            </div>

            {/* Ringkasan Belanja */}
            <div className="mt-4">
              <h3 className="font-display text-[15px] font-bold text-[#0F172A]">
                Ringkasan Belanja
              </h3>
              <div className="mt-3 space-y-2 text-[13px]">
                <div className="flex items-center justify-between gap-2 text-[#526075]">
                  <span>Subtotal (1 item)</span>
                  <span className="font-medium text-[#0F172A] tabular-nums">
                    {formatIDR(selectedSummary.subtotal)}
                  </span>
                </div>
                {appliedPromo && appliedPromo.discountAmount > 0 && (
                  <div className="flex items-center justify-between gap-2 text-[#15803D]">
                    <span className="font-semibold">
                      Diskon Promo ({appliedPromo.code})
                    </span>
                    <span className="font-bold tabular-nums">
                      -{formatIDR(appliedPromo.discountAmount)}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-2 text-[#64748B]">
                  <span className="truncate">
                    Biaya Layanan (
                    {activeChannel ? getDisplayChannelName(activeChannel) : '-'}
                    )
                  </span>
                  <span className="font-medium text-[#0F172A] tabular-nums shrink-0">
                    {formatIDR(paymentFee)}
                  </span>
                </div>
              </div>

              <div className="mt-3.5 flex items-baseline justify-between border-t border-[#EEF2F7] pt-3.5">
                <span className="font-card text-[15px] font-bold text-[#0F172A]">
                  Total
                </span>
                <motion.span
                  key={grandTotal}
                  initial={{ opacity: 0.5, y: -3 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, ease: IOS_EASE }}
                  className="font-display text-xl font-bold text-[#0047FF] tabular-nums"
                >
                  {formatIDR(grandTotal)}
                </motion.span>
              </div>
            </div>

            <AnimatePresence>
              {formError && (
                <motion.div
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="mt-3.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-xs text-[#991B1B]"
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{formError}</span>
                  </div>
                  {/* Deteksi invoice code dalam pesan error — tampilkan tombol langsung ke invoice */}
                  {(() => {
                    const match = formError.match(/\((BF\d{6}-[A-Z0-9]+)\)/);
                    if (!match) return null;
                    const invoiceCode = match[1];
                    return (
                      <Link
                        href={`/invoice/${encodeURIComponent(invoiceCode)}`}
                        className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#991B1B] font-display text-xs font-semibold text-white hover:bg-[#7F1D1D] transition-colors cursor-pointer"
                      >
                        <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"/></svg>
                        Bayar Invoice {invoiceCode} →
                      </Link>
                    );
                  })()}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Dynamic Smart Submit CTA (mirrors Foto 2 behavior) */}
            {isWhatsappReady ? (
              <motion.button
                type="submit"
                whileTap={{ scale: 0.97 }}
                transition={IOS_SPRING}
                disabled={submitting || !activeChannel}
                className="blx-sheen-btn mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#002EB8] via-[#0041E0] to-[#0052D4] px-5 font-display text-sm font-semibold text-white shadow-[0_6px_18px_rgba(0,46,184,0.28)] hover:brightness-105 disabled:opacity-55 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Membuat Invoice...</span>
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4" />
                    <span>Bayar Sekarang</span>
                  </>
                )}
              </motion.button>
            ) : (
              <motion.button
                type="button"
                whileTap={{ scale: 0.98 }}
                transition={IOS_SPRING}
                onClick={() => whatsappInputRef.current?.focus()}
                className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-[#B6CEFA] bg-[#E8F0FE] px-5 font-display text-sm font-semibold text-[#0034BD] transition-colors hover:bg-[#DCE8FD] cursor-pointer"
              >
                <Phone className="h-4 w-4" />
                <span>Isi No WhatsApp</span>
              </motion.button>
            )}

            <p className="mt-2.5 text-center text-xs leading-relaxed text-[#526075]">
              Setelah klik bayar, Anda langsung diarahkan ke halaman invoice &
              pembayaran otomatis.
            </p>
            </div>
          </div>
        </motion.div>
      </form>
    </section>
  );
}
