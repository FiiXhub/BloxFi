import type { PromoCode, ServiceType } from './types';

export interface PromoValidationResult {
  valid: boolean;
  error?: string;
  promo?: PromoCode;
  discountAmount: number;
  finalSubtotal: number;
}

export function normalizePromoCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
}

export function validateAndCalculatePromo(
  promoCodes: PromoCode[] | undefined,
  rawCode: string,
  serviceType: ServiceType,
  subtotal: number
): PromoValidationResult {
  const code = normalizePromoCode(rawCode || '');
  if (!code) {
    return { valid: false, error: 'Masukkan kode promo terlebih dahulu.', discountAmount: 0, finalSubtotal: subtotal };
  }

  const list = Array.isArray(promoCodes) ? promoCodes : [];
  const promo = list.find((p) => p.code.toUpperCase() === code);
  if (!promo) {
    return { valid: false, error: `Kode promo "${code}" tidak ditemukan.`, discountAmount: 0, finalSubtotal: subtotal };
  }

  if (!promo.active) {
    return { valid: false, error: `Kode promo "${code}" sedang tidak aktif.`, discountAmount: 0, finalSubtotal: subtotal };
  }

  if (promo.expiresAt) {
    const expMs = new Date(promo.expiresAt).getTime();
    if (!Number.isNaN(expMs) && Date.now() > expMs) {
      return { valid: false, error: `Kode promo "${code}" sudah kedaluwarsa.`, discountAmount: 0, finalSubtotal: subtotal };
    }
  }

  if (typeof promo.maxUsage === 'number' && promo.maxUsage > 0 && promo.usedCount >= promo.maxUsage) {
    return { valid: false, error: `Kuota kode promo "${code}" sudah habis.`, discountAmount: 0, finalSubtotal: subtotal };
  }

  if (Array.isArray(promo.applicableServices) && promo.applicableServices.length > 0) {
    if (!promo.applicableServices.includes(serviceType)) {
      return {
        valid: false,
        error: `Kode promo "${code}" tidak berlaku untuk layanan ini.`,
        discountAmount: 0,
        finalSubtotal: subtotal,
      };
    }
  }

  if (promo.minOrderAmount > 0 && subtotal < promo.minOrderAmount) {
    const formatted = new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(promo.minOrderAmount);
    return {
      valid: false,
      error: `Minimal belanja untuk kode "${code}" adalah ${formatted}.`,
      discountAmount: 0,
      finalSubtotal: subtotal,
    };
  }

  let discountAmount = 0;
  if (promo.discountType === 'percent') {
    const pct = Math.min(100, Math.max(0, promo.discountValue));
    discountAmount = Math.floor((subtotal * pct) / 100);
    if (typeof promo.maxDiscount === 'number' && promo.maxDiscount > 0) {
      discountAmount = Math.min(discountAmount, promo.maxDiscount);
    }
  } else {
    discountAmount = Math.max(0, Math.round(promo.discountValue));
  }

  // Pastikan total akhir minimal Rp 1.000 agar tetap valid di gateway pembayaran
  const maxAllowedDiscount = Math.max(0, subtotal - 1000);
  discountAmount = Math.min(discountAmount, maxAllowedDiscount);
  const finalSubtotal = Math.max(1000, subtotal - discountAmount);

  return {
    valid: true,
    promo,
    discountAmount,
    finalSubtotal,
  };
}
