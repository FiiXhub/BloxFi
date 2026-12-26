import type {
  GameItem,
  InstanBaseRates,
  PaymentChannel,
  RobuxPackage,
  UsernameBaseRates,
} from './types';

export const DEFAULT_USERNAME_RATES: UsernameBaseRates = {
  rate25: 4500,
  rate50: 8500,
  rate100: 16000,
  rate500: 77500,
};

export const DEFAULT_GAMEPASS_RATE_PER_100 = 14500;

export const DEFAULT_INSTAN_RATES: InstanBaseRates = {
  rate80: 16000,
  rate500: 76000,
};

export const DEFAULT_USERNAME_PACKAGES: RobuxPackage[] = [
  { id: 'usr-25', robux: 25, price: 4500, enabled: true },
  { id: 'usr-50', robux: 50, price: 8500, enabled: true },
  { id: 'usr-75', robux: 75, price: 13000, enabled: true },
  { id: 'usr-100', robux: 100, price: 16000, enabled: true },
  { id: 'usr-125', robux: 125, price: 20500, enabled: true },
  { id: 'usr-150', robux: 150, price: 24500, enabled: true },
  { id: 'usr-175', robux: 175, price: 29000, enabled: true },
  { id: 'usr-200', robux: 200, price: 32000, enabled: true },
  { id: 'usr-300', robux: 300, price: 48000, enabled: true },
  { id: 'usr-400', robux: 400, price: 64000, enabled: true },
  { id: 'usr-500', robux: 500, price: 77500, enabled: true },
  { id: 'usr-1000', robux: 1000, price: 155000, enabled: true },
  { id: 'usr-1500', robux: 1500, price: 232500, enabled: true },
  { id: 'usr-2000', robux: 2000, price: 310000, enabled: true },
  { id: 'usr-2500', robux: 2500, price: 387500, enabled: true },
  { id: 'usr-3000', robux: 3000, price: 465000, enabled: true },
  { id: 'usr-3500', robux: 3500, price: 542500, enabled: true },
  { id: 'usr-4000', robux: 4000, price: 620000, enabled: true },
  { id: 'usr-4500', robux: 4500, price: 697500, enabled: true },
  { id: 'usr-5000', robux: 5000, price: 775000, enabled: true },
  { id: 'usr-10000', robux: 10000, price: 1550000, enabled: true },
];

export const DEFAULT_GAMEPASS_PACKAGES: RobuxPackage[] = [
  { id: 'gp-100', robux: 100, price: 14500, enabled: true },
  { id: 'gp-200', robux: 200, price: 29000, enabled: true },
  { id: 'gp-300', robux: 300, price: 43500, enabled: true },
  { id: 'gp-400', robux: 400, price: 58000, enabled: true },
  { id: 'gp-500', robux: 500, price: 72500, enabled: true },
  { id: 'gp-600', robux: 600, price: 87000, enabled: true },
  { id: 'gp-700', robux: 700, price: 101500, enabled: true },
  { id: 'gp-800', robux: 800, price: 116000, enabled: true },
  { id: 'gp-900', robux: 900, price: 130500, enabled: true },
  { id: 'gp-1000', robux: 1000, price: 145000, enabled: true },
  { id: 'gp-1500', robux: 1500, price: 217500, enabled: true },
  { id: 'gp-2000', robux: 2000, price: 290000, enabled: true },
  { id: 'gp-3000', robux: 3000, price: 435000, enabled: true },
  { id: 'gp-4000', robux: 4000, price: 580000, enabled: true },
  { id: 'gp-5000', robux: 5000, price: 725000, enabled: true },
];

export const DEFAULT_INSTAN_PACKAGES: RobuxPackage[] = [
  { id: 'ins-80', robux: 80, price: 16000, category: 'standard', enabled: true },
  { id: 'ins-160', robux: 160, price: 32000, category: 'standard', enabled: true },
  { id: 'ins-240', robux: 240, price: 48000, category: 'standard', enabled: true },
  { id: 'ins-320', robux: 320, price: 64000, category: 'standard', enabled: true },
  { id: 'ins-500', robux: 500, price: 76000, category: 'standard', enabled: true },
  { id: 'ins-1000', robux: 1000, price: 152000, category: 'standard', enabled: true },
  { id: 'ins-1500', robux: 1500, price: 228000, category: 'standard', enabled: true },
  { id: 'ins-2000', robux: 2000, price: 304000, category: 'standard', enabled: true },
  { id: 'ins-2500', robux: 2500, price: 380000, category: 'standard', enabled: true },
  { id: 'ins-3000', robux: 3000, price: 456000, category: 'standard', enabled: true },
  { id: 'ins-3500', robux: 3500, price: 532000, category: 'standard', enabled: true },
  { id: 'ins-4000', robux: 4000, price: 608000, category: 'standard', enabled: true },
  { id: 'ins-4500', robux: 4500, price: 684000, category: 'standard', enabled: true },
  { id: 'ins-5000', robux: 5000, price: 760000, category: 'standard', enabled: true },
  { id: 'ins-6000', robux: 6000, price: 912000, category: 'standard', enabled: true },
  { id: 'ins-7000', robux: 7000, price: 1064000, category: 'standard', enabled: true },
  { id: 'ins-8000', robux: 8000, price: 1216000, category: 'standard', enabled: true },
  { id: 'ins-9000', robux: 9000, price: 1368000, category: 'standard', enabled: true },
  { id: 'ins-10000', robux: 10000, price: 1520000, category: 'standard', enabled: true },
  { id: 'ins-22500', robux: 22500, price: 3420000, category: 'standard', enabled: true },
  { id: 'ins-b-580', robux: 580, price: 92000, category: 'bundling', enabled: true },
  { id: 'ins-b-660', robux: 660, price: 108000, category: 'bundling', enabled: true },
  { id: 'ins-b-740', robux: 740, price: 124000, category: 'bundling', enabled: true },
  { id: 'ins-b-820', robux: 820, price: 140000, category: 'bundling', enabled: true },
  { id: 'ins-b-1080', robux: 1080, price: 168000, category: 'bundling', enabled: true },
  { id: 'ins-b-1580', robux: 1580, price: 244000, category: 'bundling', enabled: true },
];

export const DEFAULT_GAME_ITEMS: GameItem[] = [
  {
    id: 'bf-2x-mastery',
    game: 'Blox Fruits',
    name: '2x Mastery Gamepass',
    description: 'Gift langsung via trade/in-game ke username pembeli.',
    robuxValue: 450,
    price: 69500,
    deliveryMethod: 'gift_ingame',
    inStock: true,
  },
  {
    id: 'bf-2x-money',
    game: 'Blox Fruits',
    name: '2x Money Gamepass',
    description: 'Pengganda Beli permanen dikirim via gift in-game.',
    robuxValue: 450,
    price: 69500,
    deliveryMethod: 'gift_ingame',
    inStock: true,
  },
  {
    id: 'bf-fruit-storage',
    game: 'Blox Fruits',
    name: '+1 Fruit Storage',
    description: 'Slot penyimpanan buah tambahan di inventory.',
    robuxValue: 400,
    price: 62000,
    deliveryMethod: 'gift_ingame',
    inStock: true,
  },
  {
    id: 'bf-dark-blade',
    game: 'Blox Fruits',
    name: 'Dark Blade (Yoru)',
    description: 'Senjata mythical permanen dikirim langsung di server.',
    robuxValue: 1200,
    price: 184000,
    deliveryMethod: 'gift_ingame',
    inStock: true,
  },
  {
    id: 'dti-vip-perm',
    game: 'Dress To Impress',
    name: 'Permanent VIP Pass',
    description: 'Akses ruang VIP permanen dikirim via gift in-game.',
    robuxValue: 799,
    price: 122000,
    deliveryMethod: 'gift_ingame',
    inStock: true,
  },
  {
    id: 'dti-custom-makeup',
    game: 'Dress To Impress',
    name: 'Custom Makeup Pass',
    description: 'Buka kustomisasi wajah penuh di Dress To Impress.',
    robuxValue: 349,
    price: 54500,
    deliveryMethod: 'gift_ingame',
    inStock: true,
  },
  {
    id: 'cdid-luxury',
    game: 'Car Driving Indonesia',
    name: 'Luxury Cars Gamepass',
    description: 'Akses koleksi mobil mewah CDID dikirim via gift.',
    robuxValue: 399,
    price: 61500,
    deliveryMethod: 'gift_ingame',
    inStock: true,
  },
  {
    id: 'fisch-2x-xp',
    game: 'Fisch',
    name: '2x XP Permanent Pass',
    description: 'Tambahan XP permanen saat memancing di Fisch.',
    robuxValue: 199,
    price: 31500,
    deliveryMethod: 'gift_ingame',
    inStock: true,
  },
];

export const DEFAULT_PAYMENT_CHANNELS: PaymentChannel[] = [
  {
    code: 'QRIS_TRIPAY',
    name: 'QRIS All E-Wallet & Mobile Banking',
    group: 'QRIS & E-Wallet',
    gateway: 'tripay',
    feeFlat: 750,
    feePercent: 0.7,
    feeMin: 0,
    minAmount: 0,
    enabled: true,
  },
  {
    code: 'SHOPEEPAY_TRIPAY',
    name: 'ShopeePay',
    group: 'QRIS & E-Wallet',
    gateway: 'tripay',
    feeFlat: 0,
    feePercent: 2.5,
    feeMin: 0,
    minAmount: 0,
    enabled: true,
  },
  {
    code: 'DANA_TRIPAY',
    name: 'DANA',
    group: 'QRIS & E-Wallet',
    gateway: 'tripay',
    feeFlat: 0,
    feePercent: 3.0,
    feeMin: 1000,
    minAmount: 0,
    enabled: true,
  },
  {
    code: 'OVO_TRIPAY',
    name: 'OVO',
    group: 'QRIS & E-Wallet',
    gateway: 'tripay',
    feeFlat: 0,
    feePercent: 2.5,
    feeMin: 0,
    minAmount: 0,
    enabled: true,
  },
  {
    code: 'MANDIRI_VA_TRIPAY',
    name: 'Mandiri Virtual Account',
    group: 'Virtual Account',
    gateway: 'tripay',
    feeFlat: 4250,
    feePercent: 0,
    feeMin: 0,
    minAmount: 10000,
    enabled: true,
  },
  {
    code: 'ALFAMART_TRIPAY',
    name: 'Alfamart / Alfamidi',
    group: 'Gerai Retail',
    gateway: 'tripay',
    feeFlat: 3500,
    feePercent: 0,
    feeMin: 0,
    minAmount: 0,
    enabled: true,
  },
];

/**
 * Calculates optimal price for Robux Via Username using base kelipatan rules:
 * 500, 100, 50, 25 (e.g., 175 = 100 + 50 + 25 = 16.000 + 8.500 + 4.500 = 29.000)
 */
export function calculateUsernameRobuxPrice(
  robux: number,
  rates: UsernameBaseRates
): { price: number; breakdown: string[] } | null {
  if (!Number.isInteger(robux) || robux < 25 || robux % 25 !== 0) {
    return null;
  }

  let remaining = robux;
  let total = 0;
  const breakdown: string[] = [];

  const count500 = Math.floor(remaining / 500);
  if (count500 > 0) {
    total += count500 * rates.rate500;
    remaining -= count500 * 500;
    breakdown.push(`${count500}x500`);
  }

  const count100 = Math.floor(remaining / 100);
  if (count100 > 0) {
    total += count100 * rates.rate100;
    remaining -= count100 * 100;
    breakdown.push(`${count100}x100`);
  }

  const count50 = Math.floor(remaining / 50);
  if (count50 > 0) {
    total += count50 * rates.rate50;
    remaining -= count50 * 50;
    breakdown.push(`${count50}x50`);
  }

  const count25 = Math.floor(remaining / 25);
  if (count25 > 0) {
    total += count25 * rates.rate25;
    remaining -= count25 * 25;
    breakdown.push(`${count25}x25`);
  }

  return { price: total, breakdown };
}

/**
 * Calculates required Gamepass listing price so buyer receives exact net Robux
 * after Roblox's 30% marketplace fee.
 */
export function calculateRequiredGamepassPrice(netRobux: number): number {
  if (netRobux <= 0) return 0;
  return Math.ceil(netRobux / 0.7);
}

/**
 * Calculates payment gateway fee for a subtotal.
 * Applies minimum fee (feeMin) if the calculated fee is below the minimum.
 */
export function calculatePaymentFee(
  subtotal: number,
  channel: Pick<PaymentChannel, 'feeFlat' | 'feePercent' | 'feeMin'>
): number {
  const percentFee = Math.round((subtotal * channel.feePercent) / 100);
  const calculated = channel.feeFlat + percentFee;
  // Terapkan minimum fee — jika calculated < feeMin, gunakan feeMin
  const min = typeof channel.feeMin === 'number' ? channel.feeMin : 0;
  return min > 0 ? Math.max(calculated, min) : calculated;
}

export function formatIDR(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatRobux(amount: number): string {
  return new Intl.NumberFormat('id-ID').format(amount);
}

export function rebuildUsernamePackages(
  existing: RobuxPackage[],
  rates: UsernameBaseRates
): RobuxPackage[] {
  return existing.map((pkg) => {
    const calc = calculateUsernameRobuxPrice(pkg.robux, rates);
    return {
      ...pkg,
      price: calc ? calc.price : pkg.price,
    };
  });
}

export function rebuildGamepassPackages(
  existing: RobuxPackage[],
  ratePer100: number
): RobuxPackage[] {
  return existing.map((pkg) => ({
    ...pkg,
    price: Math.round((pkg.robux / 100) * ratePer100),
  }));
}

export function rebuildInstanPackages(
  existing: RobuxPackage[],
  rates: InstanBaseRates
): RobuxPackage[] {
  return existing.map((pkg) => {
    if (pkg.robux % 500 === 0) {
      return { ...pkg, price: (pkg.robux / 500) * rates.rate500 };
    }
    if (pkg.robux % 80 === 0 && pkg.robux < 500) {
      return { ...pkg, price: (pkg.robux / 80) * rates.rate80 };
    }
    const count500 = Math.floor(pkg.robux / 500);
    const rem = pkg.robux - count500 * 500;
    if (rem % 80 === 0) {
      return {
        ...pkg,
        price: count500 * rates.rate500 + (rem / 80) * rates.rate80,
      };
    }
    return pkg;
  });
}

/**
 * Format angka terjual secara ringkas ala e-commerce modern:
 * 24 -> "24", 1250 -> "1,2rb", 97000 -> "97rb", 1500000 -> "1,5jt".
 */
export function formatCompactSold(count: number): string {
  const n = Math.max(0, Math.round(Number(count) || 0));
  if (n < 1000) return String(n);
  if (n < 1_000_000) {
    const val = n / 1000;
    const str = val >= 10 || Number.isInteger(val)
      ? String(Math.floor(val))
      : val.toFixed(1).replace('.', ',');
    return `${str}rb`;
  }
  const val = n / 1_000_000;
  const str = Number.isInteger(val)
    ? String(val)
    : val.toFixed(1).replace('.', ',');
  return `${str}jt`;
}
