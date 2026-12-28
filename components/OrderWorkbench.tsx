'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calculator,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Gamepad2,
  Gift,
  KeyRound,
  Link2,
  Loader2,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Star,
  User,
  UserCheck,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { RobuxIcon } from '@/components/BrandIcons';
import CheckoutStage, {
  type CheckoutVerifiedUser,
} from '@/components/CheckoutStage';
import type { QuickPickTarget } from '@/components/HeroBento';
import RobuxPackageCard, { RobuxCoin3D } from '@/components/RobuxPackageCard';
import {
  calculateRequiredGamepassPrice,
  calculateUsernameRobuxPrice,
  formatCompactSold,
  formatIDR,
  formatRobux,
} from '@/lib/pricing';
import { evaluateOperatingSchedule } from '@/lib/schedule';
import { smoothScrollToTop } from '@/lib/smooth-scroll';
import type { PublicStorefrontData, ServiceType } from '@/lib/types';

interface OrderWorkbenchProps {
  mode: 'robux' | 'item';
  data: PublicStorefrontData;
  activeService: ServiceType;
  onSelectService: (service: ServiceType) => void;
  onBackHome?: () => void;
  quickPick?: (QuickPickTarget & { nonce: number }) | null;
}

const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,20}$/;

const ROBUX_TYPE_TABS: Array<{
  id: ServiceType;
  label: string;
  shortDesc: string;
  badge?: string;
  renderIcon: (active: boolean) => React.ReactNode;
}> = [
  {
    id: 'robux_username',
    label: 'Via Username',
    shortDesc: 'Tanpa password · 1-60 mnt',
    badge: 'Otomatis',
    renderIcon: () => (
      <RobuxCoin3D className="h-4.5 w-4.5 shrink-0" sizes="18px" />
    ),
  },
  {
    id: 'robux_5hari',
    label: 'Pending 5 Hari',
    shortDesc: 'Via Gamepass · Hemat',
    renderIcon: (active) => (
      <Clock
        className={`h-4 w-4 shrink-0 transition-colors ${
          active ? 'text-[#0047FF]' : 'text-[#64748B]'
        }`}
      />
    ),
  },
  {
    id: 'robux_instan',
    label: 'Via Login',
    shortDesc: 'Instan 1-10 mnt',
    renderIcon: (active) => (
      <KeyRound
        className={`h-4 w-4 shrink-0 transition-colors ${
          active ? 'text-[#0047FF]' : 'text-[#64748B]'
        }`}
      />
    ),
  },
];

const IOS_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const IOS_SPRING = {
  type: 'spring' as const,
  stiffness: 380,
  damping: 32,
  mass: 0.85,
};

export default function OrderWorkbench({
  mode,
  data,
  activeService,
  onSelectService,
  onBackHome,
  quickPick,
}: OrderWorkbenchProps) {
  const router = useRouter();
  const usernameInputRef = useRef<HTMLInputElement>(null);
  const step1CardRef = useRef<HTMLDivElement>(null);

  const [stage, setStage] = useState<'configure' | 'checkout'>('configure');
  const [appliedQuickNonce, setAppliedQuickNonce] = useState<number>(0);

  // Step 1: Account validation & service-specific state
  const [robloxUsername, setRobloxUsername] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [candidateUser, setCandidateUser] =
    useState<CheckoutVerifiedUser | null>(null);
  const [verifiedUser, setVerifiedUser] =
    useState<CheckoutVerifiedUser | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [networkFallbackAllowed, setNetworkFallbackAllowed] = useState(false);
  const [highlightStep1, setHighlightStep1] = useState(false);
  const [validationNotice, setValidationNotice] = useState<string | null>(null);

  const [ageConfirmation, setAgeConfirmation] = useState<
    '18_plus' | 'under_18_parents_email' | null
  >(null);  // null = belum dipilih — wajib dipilih manual
  const [twoFactorConfirmed, setTwoFactorConfirmed] = useState(false);
  const [rulesConfirmed, setRulesConfirmed] = useState(false); // centang syarat baru
  const [gamepassUrl, setGamepassUrl] = useState('');
  const [copiedGp, setCopiedGp] = useState(false);
  const [userGamepasses, setUserGamepasses] = useState<
    Array<{
      id: number;
      name: string;
      price: number | null;
      isForSale: boolean;
      universeId: number;
      gameName: string;
      url: string;
    }>
  >([]);
  const [gamepassesLoading, setGamepassesLoading] = useState(false);
  const [gamepassesError, setGamepassesError] = useState<string | null>(null);
  const [gamepassesLoadedForUserId, setGamepassesLoadedForUserId] = useState<number | null>(null);
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [backupCodeNote, setBackupCodeNote] = useState('');
  const [backupCodes, setBackupCodes] = useState<string[]>(['']);

  // Step 2: Nominal / Package / Item selection — TIDAK ada default; buyer wajib pilih sendiri
  const [selectedUsernamePkgId, setSelectedUsernamePkgId] = useState<string>('');
  const [useCustomUsernameAmount, setUseCustomUsernameAmount] = useState(false);
  const [customUsernameRobux, setCustomUsernameRobux] = useState('625');

  const [selected5HariPkgId, setSelected5HariPkgId] = useState<string>('');

  const [instanCategory, setInstanCategory] = useState<'standard' | 'bundling'>(
    'standard'
  );
  const [selectedInstanPkgId, setSelectedInstanPkgId] = useState<string>('');

  const [selectedGameFilter, setSelectedGameFilter] = useState<string>('__CATEGORIES__');
  const [itemSearchQuery, setItemSearchQuery] = useState<string>('');
  const [itemCart, setItemCart] = useState<Array<{ itemId: string; quantity: number }>>([]);
  const [selectedItemId, setSelectedItemId] = useState<string>(
    data.gameItems.find((i) => i.inStock)?.id || ''
  );

  function addItemToCart(itemId: string) {
    setSelectedItemId(itemId);
    setItemCart((prev) => {
      const existing = prev.find((c) => c.itemId === itemId);
      if (existing) {
        return prev.map((c) =>
          c.itemId === itemId ? { ...c, quantity: Math.min(20, c.quantity + 1) } : c
        );
      }
      return [...prev, { itemId, quantity: 1 }];
    });
  }

  function updateCartQty(itemId: string, delta: number) {
    setItemCart((prev) =>
      prev
        .map((c) =>
          c.itemId === itemId ? { ...c, quantity: Math.min(20, c.quantity + delta) } : c
        )
        .filter((c) => c.quantity > 0)
    );
  }

  function removeItemFromCart(itemId: string) {
    setItemCart((prev) => prev.filter((c) => c.itemId !== itemId));
  }

  // Sync quick-pick selection from Beranda using render-time nonce guard
  if (quickPick && quickPick.nonce !== appliedQuickNonce) {
    setAppliedQuickNonce(quickPick.nonce);
    setStage('configure');
    if (quickPick.service === 'robux_username' && quickPick.packageId) {
      setUseCustomUsernameAmount(false);
      setSelectedUsernamePkgId(quickPick.packageId);
    } else if (quickPick.service === 'robux_5hari' && quickPick.packageId) {
      setSelected5HariPkgId(quickPick.packageId);
    } else if (quickPick.service === 'robux_instan' && quickPick.packageId) {
      const targetPkg = data.packages.robux_instan.find(
        (p) => p.id === quickPick.packageId
      );
      if (targetPkg) {
        setInstanCategory(
          targetPkg.category === 'bundling' ? 'bundling' : 'standard'
        );
      }
      setSelectedInstanPkgId(quickPick.packageId);
    } else if (quickPick.service === 'item_game' && quickPick.itemId) {
      const targetItem = data.gameItems.find((i) => i.id === quickPick.itemId);
      setSelectedGameFilter(targetItem ? targetItem.game : '__CATEGORIES__');
      setSelectedItemId(quickPick.itemId);
      setItemCart([{ itemId: quickPick.itemId, quantity: 1 }]);
    }
  }

  // Stage 2 (Checkout) payment & contact state
  const [selectedChannelCode, setSelectedChannelCode] = useState<string>(
    data.paymentChannels[0]?.code || ''
  );
  const [customerWhatsapp, setCustomerWhatsapp] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');

  // Validation & submit state
  const [stageError, setStageError] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<{
    code: string;
    discountAmount: number;
    finalSubtotal: number;
    description?: string;
  } | null>(null);
  const [promoLoading, setPromoLoading] = useState(false);
  const [promoError, setPromoError] = useState<string | null>(null);

  const trimmedUsername = robloxUsername.trim();
  const isAccountValidated =
    Boolean(verifiedUser) ||
    (networkFallbackAllowed && USERNAME_REGEX.test(trimmedUsername));

  const storefrontCategories = useMemo(() => {
    const base = Array.isArray(data.gameCategories) && data.gameCategories.length > 0
      ? data.gameCategories.filter((c) => c.active !== false)
      : [];
    const seen = new Set(base.map((c) => c.name.trim().toLowerCase()));
    const merged = [...base];
    for (const item of data.gameItems) {
      const key = item.game.trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      merged.push({
        id: `auto-${key}`,
        name: item.game.trim(),
        slug: key.replace(/[^a-z0-9]+/g, '-'),
        imageUrl: item.imageUrl || null,
        subtitle: 'Gift In-Game & Gamepass',
        sortOrder: merged.length,
        active: true,
        createdAt: '',
      });
    }
    return merged.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  }, [data.gameCategories, data.gameItems]);

  const filteredGameItems = useMemo(() => {
    const q = itemSearchQuery.trim().toLowerCase();
    if (q) {
      return data.gameItems.filter(
        (i) =>
          i.name.toLowerCase().includes(q) ||
          i.game.toLowerCase().includes(q) ||
          (i.description || '').toLowerCase().includes(q)
      );
    }
    if (selectedGameFilter === '__CATEGORIES__' || selectedGameFilter === 'Semua') {
      return data.gameItems;
    }
    return data.gameItems.filter(
      (i) => i.game.trim().toLowerCase() === selectedGameFilter.trim().toLowerCase()
    );
  }, [data.gameItems, selectedGameFilter, itemSearchQuery]);

  const resolvedCartItems = useMemo(() => {
    return itemCart
      .map((entry) => {
        const found = data.gameItems.find((i) => i.id === entry.itemId && i.inStock);
        if (!found) return null;
        return {
          itemId: found.id,
          game: found.game,
          name: found.name,
          robuxValue: found.robuxValue,
          unitPrice: found.price,
          quantity: entry.quantity,
          imageUrl: found.imageUrl || null,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [itemCart, data.gameItems]);

  const totalCartQty = useMemo(
    () => resolvedCartItems.reduce((acc, c) => acc + c.quantity, 0),
    [resolvedCartItems]
  );

  const customCalculation = useMemo(() => {
    const parsed = parseInt(customUsernameRobux, 10);
    if (Number.isNaN(parsed)) return null;
    return calculateUsernameRobuxPrice(parsed, data.usernameRates);
  }, [customUsernameRobux, data.usernameRates]);

  const selectedSummary = useMemo(() => {
    if (activeService === 'robux_username') {
      if (useCustomUsernameAmount) {
        const parsed = parseInt(customUsernameRobux, 10);
        if (customCalculation && parsed >= 25) {
          return {
            title: `${formatRobux(parsed)} Robux Via Username (Custom)`,
            robux: parsed,
            subtotal: customCalculation.price,
            valid: true,
          };
        }
        return {
          title: 'Nominal custom belum valid',
          robux: 0,
          subtotal: 0,
          valid: false,
        };
      }
      const pkg = data.packages.robux_username.find(
        (p) => p.id === selectedUsernamePkgId
      );
      if (pkg) {
        return {
          title: `${formatRobux(pkg.robux)} Robux Via Username`,
          robux: pkg.robux,
          subtotal: pkg.price,
          valid: true,
        };
      }
    }

    if (activeService === 'robux_5hari') {
      const pkg = data.packages.robux_5hari.find(
        (p) => p.id === selected5HariPkgId
      );
      if (pkg) {
        return {
          title: `${formatRobux(pkg.robux)} Robux Pending 5 Hari`,
          robux: pkg.robux,
          subtotal: pkg.price,
          gamepassRequired: calculateRequiredGamepassPrice(pkg.robux),
          valid: true,
        };
      }
    }

    if (activeService === 'robux_instan') {
      const pkg = data.packages.robux_instan.find(
        (p) => p.id === selectedInstanPkgId
      );
      if (pkg) {
        return {
          title: `${formatRobux(pkg.robux)} Robux Via Login`,
          robux: pkg.robux,
          subtotal: pkg.price,
          valid: true,
        };
      }
    }

    if (activeService === 'item_game') {
      if (resolvedCartItems.length > 0) {
        const totalRobux = resolvedCartItems.reduce(
          (acc, c) => acc + c.robuxValue * c.quantity,
          0
        );
        const totalPrice = resolvedCartItems.reduce(
          (acc, c) => acc + c.unitPrice * c.quantity,
          0
        );
        const title =
          resolvedCartItems.length === 1 && resolvedCartItems[0].quantity === 1
            ? `${resolvedCartItems[0].game}: ${resolvedCartItems[0].name}`
            : `Keranjang (${totalCartQty} item)`;
        return {
          title,
          robux: totalRobux,
          subtotal: totalPrice,
          cartItems: resolvedCartItems,
          valid: true,
        };
      }
      return {
        title: 'Keranjang masih kosong',
        robux: 0,
        subtotal: 0,
        cartItems: [],
        valid: false,
      };
    }

    return {
      title: 'Belum ada paket dipilih',
      robux: 0,
      subtotal: 0,
      valid: false,
    };
  }, [
    activeService,
    useCustomUsernameAmount,
    customUsernameRobux,
    customCalculation,
    selectedUsernamePkgId,
    selected5HariPkgId,
    selectedInstanPkgId,
    resolvedCartItems,
    totalCartQty,
    data,
  ]);

  const activeChannel = useMemo(
    () =>
      data.paymentChannels.find((c) => c.code === selectedChannelCode) ||
      data.paymentChannels[0],
    [data.paymentChannels, selectedChannelCode]
  );

  function triggerStep1Focus(message: string) {
    setValidationNotice(message);
    setHighlightStep1(true);
    setTimeout(() => setHighlightStep1(false), 1200);
    step1CardRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
    setTimeout(() => {
      usernameInputRef.current?.focus();
    }, 180);
  }

  async function fetchUserGamepasses(userId: number) {
    setGamepassesLoading(true);
    setGamepassesError(null);
    try {
      const res = await fetch(`/api/roblox/gamepasses?userId=${userId}`);
      const json = (await res.json()) as {
        gamepasses?: Array<{
          id: number;
          name: string;
          price: number | null;
          isForSale: boolean;
          universeId: number;
          gameName: string;
          url: string;
        }>;
        error?: string;
      };
      if (res.ok && Array.isArray(json.gamepasses)) {
        setUserGamepasses(json.gamepasses);
        setGamepassesLoadedForUserId(userId);
      } else {
        setGamepassesError(json.error || 'Gagal memuat daftar Gamepass.');
      }
    } catch {
      setGamepassesError('Koneksi ke server Roblox sedang sibuk.');
    } finally {
      setGamepassesLoading(false);
    }
  }

  useEffect(() => {
    if (
      activeService === 'robux_5hari' &&
      verifiedUser?.userId &&
      gamepassesLoadedForUserId !== verifiedUser.userId &&
      !gamepassesLoading
    ) {
      void fetchUserGamepasses(verifiedUser.userId);
    }
  }, [activeService, verifiedUser?.userId, gamepassesLoadedForUserId, gamepassesLoading]);

  // Auto-lookup akun Roblox otomatis saat buyer mengetik (debounce 500ms)
  useEffect(() => {
    const trimmed = robloxUsername.trim();
    if (!trimmed || !USERNAME_REGEX.test(trimmed)) {
      setCandidateUser(null);
      setLookupLoading(false);
      return;
    }
    if (verifiedUser && verifiedUser.username.toLowerCase() === trimmed.toLowerCase()) {
      setCandidateUser(null);
      setLookupLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLookupLoading(true);
      setLookupError(null);
      try {
        const res = await fetch(
          `/api/roblox/lookup?username=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );
        const json = (await res.json()) as {
          found?: boolean;
          userId?: number;
          username?: string;
          displayName?: string;
          avatarUrl?: string;
          error?: string;
        };
        if (controller.signal.aborted) return;
        if (json.found && json.userId && json.username) {
          setCandidateUser({
            userId: json.userId,
            username: json.username,
            displayName: json.displayName || json.username,
            avatarUrl: json.avatarUrl,
          });
          setLookupError(null);
        } else {
          setCandidateUser(null);
          setLookupError(json.error || `Akun Roblox "${trimmed}" tidak ditemukan.`);
        }
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          setCandidateUser(null);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLookupLoading(false);
        }
      }
    }, 500);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [robloxUsername, verifiedUser]);

  function handleConfirmCandidateUser() {
    if (!candidateUser) return;
    setVerifiedUser(candidateUser);
    setRobloxUsername(candidateUser.username);
    setCandidateUser(null);
    setLookupError(null);
    setValidationNotice(null);
    setStageError(null);
  }

  async function handleLookupRoblox() {
    const trimmed = robloxUsername.trim();
    if (!trimmed) {
      setLookupError('Masukkan username Roblox terlebih dahulu.');
      usernameInputRef.current?.focus();
      return;
    }
    if (!USERNAME_REGEX.test(trimmed)) {
      setLookupError(
        'Format username Roblox tidak valid (3-20 karakter: huruf, angka, atau underscore).'
      );
      usernameInputRef.current?.focus();
      return;
    }

    setLookupLoading(true);
    setLookupError(null);
    setValidationNotice(null);
    setStageError(null);
    setVerifiedUser(null);
    setNetworkFallbackAllowed(false);

    try {
      const res = await fetch(
        `/api/roblox/lookup?username=${encodeURIComponent(trimmed)}`
      );
      const json = (await res.json()) as {
        found?: boolean;
        userId?: number;
        username?: string;
        displayName?: string;
        avatarUrl?: string;
        error?: string;
      };
      if (json.found && json.userId && json.username) {
        setVerifiedUser({
          userId: json.userId,
          username: json.username,
          displayName: json.displayName || json.username,
          avatarUrl: json.avatarUrl,
        });
        setRobloxUsername(json.username);
      } else if (res.status >= 500) {
        setNetworkFallbackAllowed(true);
        setLookupError(
          'Server Roblox sedang sibuk. Anda tetap dapat melanjutkan dengan username yang sudah diketik.'
        );
      } else {
        setLookupError(
          json.error ||
            'Username Roblox tidak ditemukan. Periksa ejaan lalu klik Cek Akun lagi.'
        );
      }
    } catch {
      setNetworkFallbackAllowed(true);
      setLookupError(
        'Koneksi ke Roblox sedang lambat. Pastikan ejaan username benar untuk melanjutkan.'
      );
    } finally {
      setLookupLoading(false);
    }
  }

  function handleGuardedSelect(applySelection: () => void) {
    if (!isAccountValidated) {
      applySelection();
      if (USERNAME_REGEX.test(trimmedUsername)) {
        void handleLookupRoblox();
        triggerStep1Focus(
          'Memvalidasi akun Roblox Anda terlebih dahulu sebelum melanjutkan...'
        );
      } else {
        triggerStep1Focus(
          'Validasi akun Roblox pada Langkah 1 terlebih dahulu sebelum memilih nominal.'
        );
      }
      return;
    }
    setValidationNotice(null);
    setStageError(null);
    applySelection();
  }

  async function handleCopyGamepassPrice(val: number) {
    try {
      await navigator.clipboard.writeText(String(val));
      setCopiedGp(true);
      setTimeout(() => setCopiedGp(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  }

  function handleProceedToCheckout() {
    setStageError(null);

    if (!data.serviceAvailability[activeService]) {
      setStageError('Layanan ini sedang ditutup sementara oleh admin BloxFi.');
      return;
    }

    if (!scheduleEval.isOpen) {
      setStageError(
        `${scheduleEval.reason || 'Pembelian sedang tutup.'}${
          scheduleEval.nextOpenLabel
            ? ` Dibuka kembali: ${scheduleEval.nextOpenLabel}.`
            : ''
        }`
      );
      return;
    }

    if (!USERNAME_REGEX.test(trimmedUsername)) {
      triggerStep1Focus(
        'Masukkan username Roblox yang valid (3-20 karakter) lalu klik Cek Akun.'
      );
      setStageError(
        'Masukkan username Roblox yang valid lalu klik Cek Akun terlebih dahulu.'
      );
      return;
    }

    if (!isAccountValidated) {
      triggerStep1Focus(
        'Klik tombol Cek Akun pada Langkah 1 untuk memastikan akun Roblox Anda ditemukan.'
      );
      setStageError(
        'Validasi akun Roblox Anda dengan tombol Cek Akun sebelum lanjut ke Checkout.'
      );
      return;
    }

    if (!selectedSummary.valid) {
      setStageError('Pilih nominal paket atau item yang tersedia terlebih dahulu.');
      return;
    }

    // Validasi ketat untuk robux_username
    if (activeService === 'robux_username') {
      if (ageConfirmation === null) {
        setStageError('Wajib memilih konfirmasi usia akun Roblox kamu sebelum melanjutkan.');
        return;
      }
      if (!rulesConfirmed) {
        setStageError('Wajib membaca dan mencentang persetujuan syarat pembelian Robux.');
        return;
      }
      if (!twoFactorConfirmed) {
        setStageError(
          'Wajib mengaktifkan dan mencentang konfirmasi Verifikasi 2 Langkah (2FA) sebelum order.'
        );
        return;
      }
      if (ageConfirmation === 'under_18_parents_email') {
        const cleanEmail = typeof customerEmail === 'string' ? customerEmail.trim() : '';
        if (!cleanEmail) {
          setStageError('Akun di bawah 18 tahun wajib mengisi email orang tua/parental untuk verifikasi.');
          return;
        }
      }
    }

    if (activeService === 'robux_instan' && loginPassword.trim().length < 4) {
      setStageError(
        'Masukkan Password akun Roblox Anda untuk layanan Robux Via Login.'
      );
      return;
    }

    if (activeService === 'robux_instan') {
      const filledCodes = backupCodes.filter(c => c.trim().length >= 3);
      if (filledCodes.length === 0) {
        setStageError('Minimal 1 Backup Code 2FA wajib diisi. Lihat tutorial jika belum punya.');
        return;
      }
    }
    if (activeService === 'robux_instan' && !rulesConfirmed) {
      setStageError('Wajib mengonfirmasi bahwa Passkey/Sidik Jari sudah dimatikan sebelum melanjutkan.');
      return;
    }

    setStage('checkout');
    smoothScrollToTop();
  }

  async function handleSubmitOrder(e: React.FormEvent) {
    e.preventDefault();
    setCheckoutError(null);

    const cleanWa = customerWhatsapp.replace(/[^\d+]/g, '').trim();
    if (cleanWa.length < 9 || cleanWa.length > 16) {
      setCheckoutError(
        'Masukkan nomor WhatsApp aktif yang valid (contoh: 081234567890).'
      );
      return;
    }

    if (!activeChannel) {
      setCheckoutError('Pilih metode pembayaran Midtrans atau Tripay.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        serviceType: activeService,
        robloxUsername: robloxUsername.trim(),
        packageId:
          activeService === 'robux_username'
            ? useCustomUsernameAmount
              ? undefined
              : selectedUsernamePkgId
            : activeService === 'robux_5hari'
              ? selected5HariPkgId
              : activeService === 'robux_instan'
                ? selectedInstanPkgId
                : undefined,
        customRobux:
          activeService === 'robux_username' && useCustomUsernameAmount
            ? parseInt(customUsernameRobux, 10)
            : undefined,
        gamepassUrl:
          activeService === 'robux_5hari' ? gamepassUrl.trim() : undefined,
        itemId:
          activeService === 'item_game'
            ? resolvedCartItems[0]?.itemId || selectedItemId
            : undefined,
        cartItems:
          activeService === 'item_game' && resolvedCartItems.length > 0
            ? resolvedCartItems.map((c) => ({
                itemId: c.itemId,
                quantity: c.quantity,
              }))
            : undefined,
        loginPassword:
          activeService === 'robux_instan' ? loginPassword : undefined,
        backupCodeNote:
          activeService === 'robux_instan'
            ? backupCodes.filter(c => c.trim()).join(' | ')
            : undefined,
        ageConfirmation:
          activeService === 'robux_username' && ageConfirmation !== null
            ? ageConfirmation
            : undefined,
        twoFactorConfirmed:
          activeService === 'robux_username' ? twoFactorConfirmed : undefined,
        customerWhatsapp: customerWhatsapp.trim(),
        customerEmail: customerEmail.trim() || undefined,
        paymentChannelCode: activeChannel.code,
        promoCode: appliedPromo?.code || undefined,
      };

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const json = (await res.json()) as {
        order?: { invoiceCode: string };
        error?: string;
      };

      if (!res.ok || !json.order) {
        setCheckoutError(
          json.error || 'Gagal membuat pesanan. Periksa kembali data Anda.'
        );
        return;
      }

      router.push(`/invoice/${encodeURIComponent(json.order.invoiceCode)}`);
    } catch {
      setCheckoutError('Koneksi ke server terputus. Coba klik bayar sekali lagi.');
    } finally {
      setSubmitting(false);
    }
  }

  const readyItemsCount = data.gameItems.filter((i) => i.inStock).length;

  // Evaluasi jadwal buka/tutup real-time (WIB) + countdown menuju jam buka
  const [scheduleNow, setScheduleNow] = useState<number>(() => Date.now());
  const scheduleEval = useMemo(
    () =>
      evaluateOperatingSchedule(
        data.operatingSchedule,
        activeService,
        new Date(scheduleNow)
      ),
    [data.operatingSchedule, activeService, scheduleNow]
  );

  useEffect(() => {
    if (!data.operatingSchedule?.enabled) return;
    const intervalMs = scheduleEval.isOpen ? 30_000 : 1_000;
    const t = setInterval(() => setScheduleNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [data.operatingSchedule?.enabled, scheduleEval.isOpen]);

  const countdownText = useMemo(() => {
    if (scheduleEval.isOpen || !scheduleEval.nextOpenAt) return null;
    const diffSec = Math.max(
      0,
      Math.floor((new Date(scheduleEval.nextOpenAt).getTime() - scheduleNow) / 1000)
    );
    const days = Math.floor(diffSec / 86400);
    const hrs = Math.floor((diffSec % 86400) / 3600);
    const mins = Math.floor((diffSec % 3600) / 60);
    const secs = diffSec % 60;
    const pad = (n: number) => String(n).padStart(2, '0');
    return days > 0
      ? `${days}h ${pad(hrs)}:${pad(mins)}:${pad(secs)}`
      : `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }, [scheduleEval.isOpen, scheduleEval.nextOpenAt, scheduleNow]);

  useEffect(() => {
    setAppliedPromo(null);
    setPromoError(null);
  }, [activeService, selectedSummary.subtotal]);

  async function handleApplyPromo() {
    const clean = promoCodeInput.trim().toUpperCase();
    if (!clean) return;
    setPromoLoading(true);
    setPromoError(null);
    try {
      const res = await fetch('/api/promo/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: clean,
          serviceType: activeService,
          subtotal: selectedSummary.subtotal,
        }),
      });
      const json = (await res.json()) as {
        valid?: boolean;
        code?: string;
        discountAmount?: number;
        finalSubtotal?: number;
        description?: string;
        error?: string;
      };
      if (!res.ok || !json.valid || !json.code) {
        setAppliedPromo(null);
        setPromoError(json.error || 'Kode promo tidak valid.');
      } else {
        setAppliedPromo({
          code: json.code,
          discountAmount: json.discountAmount || 0,
          finalSubtotal: json.finalSubtotal ?? selectedSummary.subtotal,
          description: json.description,
        });
        setPromoCodeInput(json.code);
      }
    } catch {
      setPromoError('Gagal memeriksa kode promo. Coba lagi.');
    } finally {
      setPromoLoading(false);
    }
  }

  return (
    <AnimatePresence mode="wait">
      {stage === 'checkout' ? (
        <motion.div
          key="stage-checkout"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.24, ease: IOS_EASE }}
        >
          <CheckoutStage
            activeService={activeService}
            robloxUsername={robloxUsername}
            verifiedUser={verifiedUser}
            selectedSummary={selectedSummary}
            paymentChannels={data.paymentChannels}
            selectedChannelCode={selectedChannelCode}
            onSelectChannel={setSelectedChannelCode}
            customerWhatsapp={customerWhatsapp}
            onChangeWhatsapp={setCustomerWhatsapp}
            customerEmail={customerEmail}
            onChangeEmail={setCustomerEmail}
            promoCode={promoCodeInput}
            onChangePromoCode={(val) => {
              setPromoCodeInput(val);
              if (promoError) setPromoError(null);
            }}
            appliedPromo={appliedPromo}
            promoLoading={promoLoading}
            promoError={promoError}
            onApplyPromo={handleApplyPromo}
            onRemovePromo={() => {
              setAppliedPromo(null);
              setPromoCodeInput('');
              setPromoError(null);
            }}
            submitting={submitting}
            formError={checkoutError}
            onBackToEdit={() => {
              setStage('configure');
              smoothScrollToTop();
            }}
            onSubmitOrder={handleSubmitOrder}
          />
        </motion.div>
      ) : (
        <motion.section
          key="stage-configure"
          id="order-workbench"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.24, ease: IOS_EASE }}
          className="mx-auto max-w-5xl scroll-mt-20 px-3.5 py-3.5 sm:px-5 sm:py-5"
        >
          {/* Slim Top Breadcrumb Row (zero bloated full-width card stretch) */}
          <div className="mb-3 flex items-center justify-between gap-2">
            {onBackHome ? (
              <button
                type="button"
                onClick={onBackHome}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0047FF] transition-colors hover:text-[#0031B8] cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Kembali ke Beranda</span>
              </button>
            ) : (
              <span />
            )}
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-1 text-xs font-semibold text-[#003EE0]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#0047FF]" />
              <span>Legal &amp; Akurat 100%</span>
            </span>
          </div>

          {/* Vibrant Service Hero Banner */}
          <div className="mb-3.5 relative overflow-hidden rounded-2xl border border-[#93C5FD] bg-gradient-to-r from-[#0A1638] via-[#0033B8] to-[#0057E7] p-3.5 sm:px-5 sm:py-4 text-white shadow-[0_12px_30px_rgba(0,71,255,0.2)]">
            <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-[#38BDF8]/20 blur-2xl" />
            <div className="relative z-10 flex items-center justify-between gap-3">
              <div className="min-w-0 pr-16 sm:pr-24">
                <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#BAE6FD]">
                  {activeService === 'robux_username'
                    ? 'Tanpa Kata Sandi · Cepat'
                    : activeService === 'robux_5hari'
                      ? 'Gamepass · Paling Hemat'
                      : activeService === 'robux_instan'
                        ? 'Via Login · Tercepat'
                        : 'Gift Langsung · Populer'}
                </span>
                <h2 className="mt-1 font-display text-lg sm:text-xl font-extrabold tracking-tight text-white">
                  {activeService === 'robux_username'
                    ? 'Top Up Robux Via Username'
                    : activeService === 'robux_5hari'
                      ? 'Top Up Robux Pending 5 Hari'
                      : activeService === 'robux_instan'
                        ? 'Top Up Robux Via Login (Instan)'
                        : 'Item & Gamepass Dalam Game'}
                </h2>
                <p className="mt-0.5 text-xs text-white/80">
                  Proses otomatis, pembayaran QRIS/E-Wallet/VA 24 jam &amp; notifikasi WhatsApp real-time.
                </p>
              </div>
              <div className="pointer-events-none absolute -bottom-3 right-0 h-24 w-20 sm:h-28 sm:w-24">
                <Image
                  src={
                    activeService === 'robux_username'
                      ? '/assets/mascots/mascot-chibi-winter.png'
                      : activeService === 'robux_5hari'
                        ? '/assets/mascots/mascot-5hari.png'
                        : activeService === 'robux_instan'
                          ? '/assets/mascots/mascot-login.png'
                          : '/assets/mascots/mascot-item.png'
                  }
                  alt="BloxFi Mascot"
                  fill
                  sizes="96px"
                  className="object-contain object-bottom drop-shadow-[0_6px_14px_rgba(0,0,0,0.35)]"
                />
              </div>
            </div>
          </div>

          {/* Balanced 12-Col Luxury Layout: Left 8 Cols (Compact Type Tabs -> Step 1 Validate -> Step 2 Nominal), Right 4 Cols (Sticky Summary) */}
          <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12 items-start">
            <div className="space-y-3.5 lg:col-span-8">
              {/* COMPACT LUXURY "Pilih Jenis Robux" (scoped cleanly to left column) */}
              {mode === 'robux' ? (
                <div className="blx-3d-blue overflow-hidden rounded-2xl">
                  <div
                    aria-hidden="true"
                    className="h-[2px] w-full bg-gradient-to-r from-[#003BFF] via-[#00C2FF] to-[#003BFF]"
                  />
                  <div className="flex items-center justify-between gap-2 px-3.5 pt-3 pb-2.5 sm:px-4">
                    <h1 className="font-display text-[22px] sm:text-2xl font-bold tracking-tight text-[#0F172A]">
                      Pilih Jenis Robux
                    </h1>
                    <span className="text-xs font-medium text-[#526075]">
                      3 Metode Tersedia
                    </span>
                  </div>

                  {/* Tight 3-Column Underline Tabs */}
                  <div
                    role="tablist"
                    aria-label="Pilih Jenis Robux"
                    className="grid grid-cols-3 divide-x divide-[#EAF0F7] border-t border-[#EAF0F7]"
                  >
                    {ROBUX_TYPE_TABS.map((tab) => {
                      const active = activeService === tab.id;
                      const tabAvailable = data.serviceAvailability[tab.id];
                      return (
                        <motion.button
                          key={tab.id}
                          type="button"
                          role="tab"
                          whileTap={{ scale: 0.98 }}
                          transition={IOS_SPRING}
                          aria-selected={active}
                          onClick={() => {
                            onSelectService(tab.id);
                            setStageError(null);
                          }}
                          className={`relative flex flex-col items-center justify-center gap-0.5 px-2 py-2.5 sm:px-3 sm:py-2.5 text-center transition-colors cursor-pointer ${
                            active
                              ? 'bg-gradient-to-t from-[#0047FF]/[0.1] via-[#00B8F5]/[0.035] to-white text-[#0F172A]'
                              : 'bg-white text-[#475569] hover:bg-[#F8FAFE] hover:text-[#0F172A]'
                          }`}
                        >
                          <div className="flex items-center justify-center gap-1.5">
                            {tab.renderIcon(active)}
                            <span
                              className={`font-display text-xs sm:text-[13.5px] leading-tight whitespace-nowrap ${
                                active
                                  ? 'font-bold text-[#0F172A]'
                                  : 'font-semibold'
                              }`}
                            >
                              {tab.label}
                            </span>
                            {!tabAvailable && (
                              <span className="rounded-full bg-[#FEE2E2] px-1.5 py-0.5 text-[9px] font-bold text-[#B91C1C]">
                                Sold Out
                              </span>
                            )}
                          </div>
                          <span className="hidden sm:block text-xs text-[#526075] truncate max-w-full">
                            {tab.shortDesc}
                          </span>

                          {active && (
                            <motion.span
                              layoutId="robuxTypeUnderline"
                              transition={IOS_SPRING}
                              className="absolute inset-x-0 bottom-0 h-[2.5px] bg-gradient-to-r from-[#002EB8] via-[#0041E0] to-[#0070E0] shadow-[0_-2px_10px_rgba(0,65,224,0.45)]"
                            />
                          )}
                        </motion.button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="blx-3d-violet overflow-hidden rounded-2xl">
                  <div
                    aria-hidden="true"
                    className="h-[2px] w-full bg-gradient-to-r from-[#003BFF] via-[#00C2FF] to-[#003BFF]"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-3 sm:px-4">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EEF4FF] border border-[#BFDBFE] text-[#003EE0]">
                        <Gift className="h-4.5 w-4.5" />
                      </div>
                      <div>
                        <h1 className="font-display text-[22px] sm:text-2xl font-bold tracking-tight text-[#0F172A]">
                          Item Dalam Game & Gift Gamepass
                        </h1>
                        <p className="text-xs text-[#526075]">
                          Validasi akun tujuan dahulu lalu pilih item gift.
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#003EE0]">
                      <Gamepad2 className="h-3.5 w-3.5" />
                      <span>{readyItemsCount} Item Ready</span>
                    </span>
                  </div>
                </div>
              )}

              {/* Banner Jadwal Tutup Otomatis (WIB) + Countdown Real-Time */}
              {!scheduleEval.isOpen && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#F59E0B] bg-gradient-to-r from-[#FFFBEB] via-[#FEF3C7] to-[#FFFBEB] px-4 py-3.5 text-xs shadow-sm">
                  <div className="flex items-start gap-2.5 text-[#78350F]">
                    <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[#D97706]" />
                    <div>
                      <p className="font-display text-sm font-extrabold text-[#92400E]">
                        Pembelian Sedang Tutup (Di Luar Jadwal Operasional)
                      </p>
                      <p className="mt-0.5 text-xs text-[#78350F]">
                        {scheduleEval.reason}
                        {scheduleEval.nextOpenLabel ? ` · Buka kembali: ${scheduleEval.nextOpenLabel}` : ''}
                      </p>
                    </div>
                  </div>
                  {countdownText && (
                    <div className="shrink-0 rounded-xl bg-[#92400E] px-3 py-1.5 text-right text-white shadow-xs">
                      <p className="text-[9.5px] font-semibold uppercase tracking-wider text-[#FDE68A]">
                        Buka Dalam
                      </p>
                      <p className="font-mono text-xs font-extrabold tabular-nums">
                        {countdownText}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Banner Sold Out jika layanan sedang ditutup admin */}
              {!data.serviceAvailability[activeService] && (
                <div className="flex items-center justify-between gap-3 rounded-2xl border-2 border-[#FCA5A5] bg-gradient-to-r from-[#FEF2F2] via-[#FEE2E2] to-[#FEF2F2] px-4 py-3 text-xs shadow-sm">
                  <div className="flex items-center gap-2.5 text-[#991B1B]">
                    <AlertCircle className="h-4.5 w-4.5 shrink-0 text-[#DC2626]" />
                    <div>
                      <p className="font-display text-sm font-bold text-[#991B1B]">
                        Layanan Ini Sedang Sold Out / Stok Habis
                      </p>
                      <p className="text-[11px] text-[#B91C1C]">
                        Admin sedang menutup sementara layanan ini. Silakan pilih metode Robux atau Item lain yang tersedia.
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#DC2626] px-3 py-1 text-[11px] font-bold text-white">
                    Sold Out
                  </span>
                </div>
              )}

              {/* STEP 01 (NOW FIRST ON TOP!): Validasi Akun Roblox Tujuan */}
              <div
                ref={step1CardRef}
                className={`blx-3d-blue rounded-2xl p-3.5 sm:p-4 transition-[box-shadow,border-color] duration-300 ${
                  highlightStep1
                    ? 'border-[#0041E0] ring-2 ring-[#0041E0]/30 shadow-[0_12px_30px_rgba(0,65,224,0.24),0_4px_0_0_#0041E0]'
                    : ''
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span
                      className={`flex h-6.5 w-6.5 items-center justify-center rounded-md transition-colors ${
                        isAccountValidated
                          ? 'bg-[#DCFCE7] text-[#15803D]'
                          : 'bg-gradient-to-br from-[#002EB8] to-[#0052D4] text-white shadow-[0_2px_8px_rgba(0,46,184,0.28)]'
                      }`}
                    >
                      {isAccountValidated ? (
                        <Check className="h-3.5 w-3.5 stroke-[2.8]" />
                      ) : (
                        <UserCheck className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <div>
                      <h2 className="font-display text-base sm:text-[17px] font-bold text-[#0F172A]">
                        1. Validasi Akun Roblox Tujuan
                      </h2>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[#526075]">
                    {activeService === 'robux_instan' ? (
                      <>
                        <KeyRound className="h-3.5 w-3.5 text-[#003EE0]" />
                        <span>Username + Password</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="h-3.5 w-3.5 text-[#003EE0]" />
                        <span>Tanpa Password</span>
                      </>
                    )}
                  </span>
                </div>

                {/* Username input + Cek Akun CTA */}
                {/* Username input (Auto-Lookup otomatis saat mengetik) */}
                <div className="mt-3">
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0047FF]" />
                    <input
                      ref={usernameInputRef}
                      type="text"
                      value={robloxUsername}
                      onChange={(e) => {
                        setRobloxUsername(e.target.value);
                        setVerifiedUser(null);
                        setCandidateUser(null);
                        setNetworkFallbackAllowed(false);
                        setLookupError(null);
                        setValidationNotice(null);
                        // Reset validasi saat username berubah
                        setAgeConfirmation(null);
                        setRulesConfirmed(false);
                        setTwoFactorConfirmed(false);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          if (candidateUser) {
                            handleConfirmCandidateUser();
                          } else {
                            void handleLookupRoblox();
                          }
                        }
                      }}
                      placeholder="Ketik username Roblox kamu (otomatis terdeteksi)..."
                      autoComplete="off"
                      className={`h-11 w-full rounded-xl border bg-white pl-10 pr-10 text-[13.5px] font-semibold text-[#0F172A] placeholder:font-normal placeholder:text-[#5B6B82] transition-all focus:outline-none focus:ring-2 ${
                        verifiedUser
                          ? 'border-[#16A34A] ring-1 ring-[#16A34A]/20 focus:ring-[#16A34A]/25'
                          : candidateUser
                            ? 'border-[#0047FF] ring-1 ring-[#0047FF]/20 focus:ring-[#0047FF]/25'
                            : 'border-[#93C5FD] focus:border-[#0041E0] focus:ring-[#0041E0]/18'
                      }`}
                    />
                    <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2">
                      {lookupLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin text-[#0047FF]" />
                      ) : verifiedUser ? (
                        <Check className="h-4.5 w-4.5 stroke-[2.8] text-[#16A34A]" />
                      ) : candidateUser ? (
                        <Check className="h-4 w-4 text-[#0047FF]" />
                      ) : null}
                    </div>
                  </div>
                </div>

                {/* Auto-Detected Account Preview -> Klik "Iya, ini akunku" */}
                <AnimatePresence>
                  {candidateUser && !verifiedUser && (
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.985 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.2, ease: IOS_EASE }}
                      className="mt-2.5 flex items-center justify-between gap-3 rounded-2xl border-2 border-[#60A5FA] bg-gradient-to-r from-[#EFF6FF] via-white to-[#DBEAFE] px-3.5 py-2.5 shadow-[0_8px_22px_rgba(0,71,255,0.14)]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full border-2 border-[#0047FF] bg-white shadow-sm">
                          {candidateUser.avatarUrl ? (
                            <Image
                              src={candidateUser.avatarUrl}
                              alt={`Avatar ${candidateUser.username}`}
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
                        <div className="min-w-0">
                          <p className="font-display text-sm font-extrabold text-[#0F172A] truncate">
                            {candidateUser.displayName}
                          </p>
                          <p className="text-xs font-semibold text-[#003EE0] truncate">
                            @{candidateUser.username}
                          </p>
                        </div>
                      </div>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        transition={IOS_SPRING}
                        onClick={handleConfirmCandidateUser}
                        className="blx-sheen-btn shrink-0 rounded-full bg-gradient-to-r from-[#003BFF] via-[#0055FF] to-[#0088FF] px-4 py-2 font-display text-xs font-extrabold text-white shadow-[0_6px_16px_rgba(0,71,255,0.32)] hover:brightness-105 cursor-pointer"
                      >
                        Iya, ini akunku
                      </motion.button>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Verified Roblox Profile Preview */}
                <AnimatePresence>
                  {verifiedUser && (
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.985 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.22, ease: IOS_EASE }}
                      className="mt-2.5 flex items-center justify-between gap-3 rounded-lg border border-[#BAE6FD] bg-gradient-to-r from-[#F0F9FF] via-[#F7FBFF] to-white px-3 py-2.5 shadow-[0_2px_10px_rgba(0,71,255,0.06)]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="relative h-9.5 w-9.5 shrink-0 overflow-hidden rounded-lg border border-[#93C5FD] bg-white shadow-xs">
                          {verifiedUser.avatarUrl ? (
                            <Image
                              src={verifiedUser.avatarUrl}
                              alt={`Avatar ${verifiedUser.username}`}
                              fill
                              sizes="38px"
                              className="object-cover"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-[#0047FF]">
                              <User className="h-4.5 w-4.5" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#0F172A]">
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#16A34A]" />
                            <span className="truncate">
                              {verifiedUser.displayName}
                            </span>
                          </div>
                          <p className="text-xs text-[#475569] tabular-nums truncate">
                            @{verifiedUser.username} · ID {verifiedUser.userId}
                          </p>
                        </div>
                      </div>
                      <span className="hidden sm:inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#15803D]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Terverifikasi</span>
                      </span>
                    </motion.div>
                  )}
                </AnimatePresence>

                <AnimatePresence>
                  {(lookupError || validationNotice) && (
                    <motion.div
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className={`mt-2.5 flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                        lookupError
                          ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                          : 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1E3A8A]'
                      }`}
                    >
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{lookupError || validationNotice}</span>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Service-Specific Rules & Additional Fields (compact & crisp) */}
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`step1-fields-${activeService}`}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18, ease: IOS_EASE }}
                  >
                    {activeService === 'robux_username' && (
                      <div className="mt-3 space-y-3 border-t border-[#EEF2F7] pt-3">
                        {/* Syarat wajib baca */}
                        <div className="rounded-2xl border border-[#93C5FD] bg-gradient-to-br from-[#E6F1FF] via-[#F0F7FF] to-[#DBEAFE] p-3.5 shadow-xs">
                          <p className="text-xs font-bold text-[#0F172A] mb-2">
                            📋 Syarat Pembelian Robux (Wajib Dibaca & Disetujui)
                          </p>
                          <ul className="space-y-1.5 text-xs leading-relaxed text-[#334155]">
                            <li className="flex items-start gap-2">
                              <span className="mt-0.5 shrink-0 text-[#0047FF]">✦</span>
                              <span>Cukup masukkan username Roblox kamu — tanpa nunggu berhari-hari.</span>
                            </li>
                            <li className="flex items-start gap-2">
                              <span className="mt-0.5 shrink-0 text-[#0047FF]">✦</span>
                              <span>Minimal usia akun <strong>18 tahun+</strong> dan sudah verifikasi usia di Roblox. Jika di bawah 18 tahun, wajib ada email orang tua/parental sebelum atau sesudah beli.</span>
                            </li>
                            <li className="flex items-start gap-2">
                              <span className="mt-0.5 shrink-0 text-[#0047FF]">✦</span>
                              <span>Wajib mengaktifkan <strong>Verifikasi 2 Langkah (2FA)</strong> sebelum order. Caranya: Pengaturan Roblox → Keamanan → Tautkan ke Gmail/Authenticator.</span>
                            </li>
                          </ul>
                        </div>

                        {/* Pilih usia — wajib klik manual, tidak ada default */}
                        <div>
                          <p className="text-xs font-semibold text-[#334155] mb-1.5">
                            Pilih kategori akun kamu: <span className="text-red-500">*</span>
                          </p>
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <button
                              type="button"
                              onClick={() => setAgeConfirmation('18_plus')}
                              className={`flex min-h-10 items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-all cursor-pointer ${
                                ageConfirmation === '18_plus'
                                  ? 'border-[#0041E0] bg-gradient-to-r from-[#DBEAFE] to-[#EFF6FF] text-[#0F172A] shadow-[0_0_0_2px_rgba(0,65,224,0.18)]'
                                  : 'border-[#BFDBFE] bg-gradient-to-r from-[#F5F9FF] to-white text-[#334155] hover:border-[#0041E0]/50'
                              }`}
                            >
                              <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 ${ageConfirmation === '18_plus' ? 'border-[#0041E0] bg-[#0041E0]' : 'border-[#CBD5E1]'}`}>
                                {ageConfirmation === '18_plus' && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                              </span>
                              <span>Usia 18+ (Sudah verifikasi usia)</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setAgeConfirmation('under_18_parents_email')}
                              className={`flex min-h-10 items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-all cursor-pointer ${
                                ageConfirmation === 'under_18_parents_email'
                                  ? 'border-[#0041E0] bg-gradient-to-r from-[#DBEAFE] to-[#EFF6FF] text-[#0F172A] shadow-[0_0_0_2px_rgba(0,65,224,0.18)]'
                                  : 'border-[#BFDBFE] bg-gradient-to-r from-[#F5F9FF] to-white text-[#334155] hover:border-[#0041E0]/50'
                              }`}
                            >
                              <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 ${ageConfirmation === 'under_18_parents_email' ? 'border-[#0041E0] bg-[#0041E0]' : 'border-[#CBD5E1]'}`}>
                                {ageConfirmation === 'under_18_parents_email' && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                              </span>
                              <span>Di bawah 18 (Email orang tua aktif)</span>
                            </button>
                          </div>
                          {ageConfirmation === null && (
                            <p className="mt-1 text-[11px] text-[#EF4444]">⚠ Pilih salah satu untuk melanjutkan.</p>
                          )}
                        </div>

                        {/* Email orang tua jika di bawah 18 */}
                        {ageConfirmation === 'under_18_parents_email' && (
                          <div>
                            <label className="mb-1 block text-xs font-semibold text-[#334155]">
                              Email Orang Tua / Parental <span className="text-red-500">*</span>
                            </label>
                            <input
                              type="email"
                              value={customerEmail}
                              onChange={(e) => setCustomerEmail(e.target.value)}
                              placeholder="ortu@email.com"
                              className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0041E0] focus:outline-none focus:ring-2 focus:ring-[#0041E0]/12"
                            />
                          </div>
                        )}

                        {/* Centang syarat wajib — harus klik manual */}
                        <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#93C5FD] bg-gradient-to-r from-[#EBF4FF] to-[#DBEAFE]/80 p-3 text-xs text-[#1E3A8A]">
                          <input
                            type="checkbox"
                            checked={rulesConfirmed}
                            onChange={(e) => setRulesConfirmed(e.target.checked)}
                            className="mt-0.5 h-4 w-4 cursor-pointer rounded accent-[#0041E0]"
                          />
                          <span>
                            Saya sudah membaca dan menyetujui syarat di atas, termasuk ketentuan usia dan kebijakan BloxFi.
                          </span>
                        </label>

                        {/* Centang 2FA wajib — selalu tampil untuk via username */}
                        <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#7DD3FC] bg-gradient-to-r from-[#E0F2FE] to-[#DBEAFE]/80 p-3 text-xs text-[#0C4A6E]">
                          <input
                            type="checkbox"
                            checked={twoFactorConfirmed}
                            onChange={(e) => setTwoFactorConfirmed(e.target.checked)}
                            className="mt-0.5 h-4 w-4 cursor-pointer rounded accent-[#0041E0]"
                          />
                          <span className="font-medium">
                            Saya konfirmasi <strong>Verifikasi 2 Langkah (2FA)</strong> pada akun Roblox saya sudah aktif (Pengaturan → Keamanan → Tautkan ke Gmail).
                          </span>
                        </label>
                      </div>
                    )}

                    {activeService === 'robux_5hari' && (
                      <div className="mt-3 space-y-2.5 border-t border-[#EEF2F7] pt-3">
                        <div className="rounded-lg border border-[#BAE6FD] bg-[#F0F9FF] px-3 py-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-xs font-semibold text-[#0F172A]">
                              Harga Gamepass Wajib (Pajak 30% Roblox)
                            </p>
                            <div className="flex items-center gap-2">
                              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#003EE0] tabular-nums">
                                <RobuxIcon className="h-3.5 w-3.5" />
                                <span>
                                  Set{' '}
                                  {formatRobux(
                                    selectedSummary.gamepassRequired ||
                                      calculateRequiredGamepassPrice(100)
                                  )}
                                </span>
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopyGamepassPrice(
                                    selectedSummary.gamepassRequired ||
                                      calculateRequiredGamepassPrice(100)
                                  )
                                }
                                className="inline-flex h-7 items-center gap-1 rounded-md border border-[#93C5FD] bg-white px-2.5 text-xs font-semibold text-[#003EE0] hover:bg-[#EFF6FF] cursor-pointer"
                              >
                                {copiedGp ? (
                                  <>
                                    <Check className="h-3.5 w-3.5 text-[#16A34A]" />
                                    <span className="text-[#16A34A]">
                                      Tersalin
                                    </span>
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
                          <p className="mt-1 text-xs leading-relaxed text-[#334155]">
                            Buat Gamepass di map publik sesuai nominal di atas,
                            matikan Regional Pricing. Robux masuk pending 5-8
                            hari sesuai sistem Roblox.
                          </p>
                        </div>

                        {/* Daftar Gamepass Otomatis dari Akun Buyer */}
                        {verifiedUser?.userId && (
                          <div className="blx-3d-indigo rounded-xl p-3">
                            <div className="flex items-center justify-between gap-2 mb-2">
                              <div className="min-w-0">
                                <p className="font-display text-xs font-bold text-[#0F172A]">
                                  Gamepass Milik @{verifiedUser.username}
                                </p>
                                <p className="text-[11px] text-[#526075]">
                                  Klik salah satu Gamepass di bawah untuk memilih otomatis
                                </p>
                              </div>
                              <button
                                type="button"
                                disabled={gamepassesLoading}
                                onClick={() => void fetchUserGamepasses(verifiedUser.userId)}
                                className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-[#A5B4FC] bg-white px-2.5 text-[11px] font-semibold text-[#4338CA] hover:bg-[#EEF2FF] disabled:opacity-60 cursor-pointer"
                              >
                                <RefreshCw className={`h-3 w-3 ${gamepassesLoading ? 'animate-spin' : ''}`} />
                                <span>Refresh</span>
                              </button>
                            </div>

                            {gamepassesLoading ? (
                              <div className="flex items-center justify-center gap-2 py-4 text-xs text-[#4338CA]">
                                <Loader2 className="h-4 w-4 animate-spin" />
                                <span>Mendeteksi seluruh Gamepass di map kamu...</span>
                              </div>
                            ) : gamepassesError ? (
                              <p className="rounded-lg bg-white/80 px-3 py-2 text-xs text-[#B91C1C]">
                                {gamepassesError}
                              </p>
                            ) : userGamepasses.length === 0 ? (
                              <p className="rounded-lg bg-white/80 px-3 py-2 text-xs text-[#526075]">
                                Belum ada Gamepass terdeteksi di map publik akun ini. Buat Gamepass di Roblox lalu klik Refresh, atau tempel link/ID manual di bawah.
                              </p>
                            ) : (
                              <div className="grid max-h-56 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                                {userGamepasses.map((gp) => {
                                  const requiredPrice = selectedSummary.gamepassRequired;
                                  const priceMatches =
                                    Boolean(requiredPrice) &&
                                    gp.isForSale &&
                                    gp.price === requiredPrice;
                                  const isSelected =
                                    gamepassUrl.trim() === gp.url ||
                                    gamepassUrl.trim() === String(gp.id);
                                  return (
                                    <div
                                      key={gp.id}
                                      role="button"
                                      tabIndex={0}
                                      onClick={() => setGamepassUrl(gp.url)}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter' || e.key === ' ') {
                                          e.preventDefault();
                                          setGamepassUrl(gp.url);
                                        }
                                      }}
                                      className={`group flex items-start justify-between gap-2 rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                                        isSelected
                                          ? 'border-[#0047FF] bg-gradient-to-br from-[#DBEAFE] to-white ring-2 ring-[#0047FF]/25 shadow-sm'
                                          : 'border-[#C7D2FE] bg-white/90 hover:border-[#6366F1] hover:bg-white'
                                      }`}
                                    >
                                      <div className="min-w-0 flex-1">
                                        <p className="font-display text-xs font-bold text-[#0F172A] truncate">
                                          {gp.name}
                                        </p>
                                        <p className="text-[10px] text-[#64748B] truncate">
                                          Map: {gp.gameName}
                                        </p>
                                        <div className="mt-1.5 flex flex-wrap items-center gap-1">
                                          <span className="inline-flex items-center gap-0.5 rounded-md bg-[#EEF2FF] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#3730A3] tabular-nums">
                                            {gp.price !== null ? `${formatRobux(gp.price)} R$` : 'Gratis'}
                                          </span>
                                          {!gp.isForSale ? (
                                            <span className="rounded-md bg-[#FEE2E2] px-1.5 py-0.5 text-[10px] font-semibold text-[#B91C1C]">
                                              Belum Dijual
                                            </span>
                                          ) : priceMatches ? (
                                            <span className="rounded-md bg-[#DCFCE7] px-1.5 py-0.5 text-[10px] font-semibold text-[#15803D]">
                                              ✓ Harga Pas
                                            </span>
                                          ) : requiredPrice ? (
                                            <span className="rounded-md bg-[#FEF3C7] px-1.5 py-0.5 text-[10px] font-semibold text-[#B45309]">
                                              Set {formatRobux(requiredPrice)} R$
                                            </span>
                                          ) : null}
                                        </div>
                                      </div>
                                      <a
                                        href={gp.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={(e) => e.stopPropagation()}
                                        title="Lihat Gamepass di Roblox"
                                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#0047FF] hover:text-[#0047FF]"
                                      >
                                        <ExternalLink className="h-3.5 w-3.5" />
                                      </a>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        )}

                        <div>
                          <label className="flex items-center gap-1.5 text-xs font-semibold text-[#334155] mb-1">
                            <Link2 className="h-3.5 w-3.5 text-[#003EE0]" />
                            <span>Link atau ID Gamepass (Otomatis terisi saat memilih di atas)</span>
                          </label>
                          <input
                            type="text"
                            value={gamepassUrl}
                            onChange={(e) => setGamepassUrl(e.target.value)}
                            placeholder="https://www.roblox.com/game-pass/12345678 atau 12345678"
                            className="h-10 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFD] px-3 text-[13px] text-[#0F172A] placeholder:text-[#5B6B82] focus:border-[#0041E0] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0041E0]/12"
                          />
                        </div>
                      </div>
                    )}

                    {activeService === 'robux_instan' && (
                      <div className="mt-3 space-y-3 border-t border-[#EEF2F7] pt-3">

                        {/* Info box keamanan */}
                        <div className="rounded-xl border border-[#BFDBFE] bg-gradient-to-br from-[#EFF6FF] to-[#F8FAFD] p-3.5">
                          <div className="flex items-center gap-2 mb-2">
                            <ShieldCheck className="h-4 w-4 text-[#0047FF] shrink-0" />
                            <p className="text-xs font-bold text-[#0F172A]">Keamanan Data Via Login</p>
                          </div>
                          <ul className="space-y-1 text-xs leading-relaxed text-[#334155]">
                            <li className="flex items-start gap-1.5"><span className="text-[#0047FF] mt-0.5 shrink-0">✦</span><span>Password dienkripsi AES-256-GCM dan dihapus permanen setelah transaksi selesai.</span></li>
                            <li className="flex items-start gap-1.5"><span className="text-[#0047FF] mt-0.5 shrink-0">✦</span><span>Kami tidak pernah mengubah password, email, atau data akun kamu.</span></li>
                            <li className="flex items-start gap-1.5"><span className="text-[#0047FF] mt-0.5 shrink-0">✦</span><span>Proses instan 1–10 menit setelah pembayaran terkonfirmasi.</span></li>
                          </ul>
                        </div>

                        {/* Password field */}
                        <div>
                          <label className="flex items-center gap-1.5 text-xs font-semibold text-[#334155] mb-1.5">
                            <Lock className="h-3.5 w-3.5 text-[#003EE0]" />
                            <span>Password Akun Roblox</span>
                            <span className="text-red-500 ml-0.5">*</span>
                          </label>
                          <div className="relative">
                            <input
                              type={showPassword ? 'text' : 'password'}
                              value={loginPassword}
                              onChange={(e) => setLoginPassword(e.target.value)}
                              placeholder="Masukkan password akun Roblox kamu"
                              autoComplete="new-password"
                              className={`h-11 w-full rounded-xl border bg-[#F8FAFD] pl-3.5 pr-10 text-[13px] text-[#0F172A] placeholder:text-[#5B6B82] transition-colors focus:outline-none focus:ring-2 focus:ring-[#0041E0]/12 ${
                                loginPassword.trim().length > 0 && loginPassword.trim().length < 4
                                  ? 'border-[#FECACA] focus:border-[#DC2626]'
                                  : loginPassword.trim().length >= 4
                                    ? 'border-[#BBF7D0] focus:border-[#16A34A] bg-white'
                                    : 'border-[#CBD5E1] focus:border-[#0041E0]'
                              }`}
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword((prev) => !prev)}
                              aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#526075] hover:text-[#0F172A] cursor-pointer"
                            >
                              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                          </div>
                          {loginPassword.trim().length > 0 && loginPassword.trim().length < 4 && (
                            <p className="mt-1 text-[11px] text-[#EF4444]">Password minimal 4 karakter.</p>
                          )}
                          {loginPassword.trim().length >= 4 && (
                            <p className="mt-1 text-[11px] text-[#15803D] flex items-center gap-1">
                              <Check className="h-3 w-3" /> Password siap dienkripsi
                            </p>
                          )}
                        </div>

                        {/* Backup Code field — multi-input */}
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <label className="flex items-center gap-1.5 text-xs font-semibold text-[#334155]">
                              <KeyRound className="h-3.5 w-3.5 text-[#003EE0]" />
                              <span>Backup Code 2FA</span>
                              <span className="text-red-500 ml-0.5">*</span>
                            </label>
                            <a
                              href="https://youtube.com/shorts/7O0RzV8Z8-0?si=iVwfI8f_llXqTewn"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1 text-[11px] font-semibold text-[#DC2626] hover:bg-[#FEE2E2] transition-colors cursor-pointer"
                            >
                              <svg className="h-3 w-3 fill-[#DC2626]" viewBox="0 0 24 24"><path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8z"/><polygon fill="white" points="9.75 15.02 15.5 12 9.75 8.98 9.75 15.02"/></svg>
                              Tutorial
                            </a>
                          </div>

                          {/* Paste all 10 codes sekaligus */}
                          <div className="mb-2 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] p-2.5 text-[11px] text-[#0047FF]">
                            <p className="font-semibold mb-1">💡 Cara cepat: Paste semua 10 backup codes sekaligus</p>
                            <textarea
                              rows={2}
                              placeholder="Paste semua backup codes dari Roblox (pisahkan dengan spasi/enter/koma)"
                              className="w-full rounded-lg border border-[#BFDBFE] bg-white px-2.5 py-1.5 font-mono text-xs text-[#0F172A] placeholder:text-[#94A3B8] placeholder:font-sans focus:border-[#0047FF] focus:outline-none resize-none"
                              onChange={(e) => {
                                const raw = e.target.value;
                                const codes = raw.split(/[\s,;\n]+/).map(c => c.trim()).filter(c => c.length > 0);
                                if (codes.length > 0) {
                                  setBackupCodes(codes.length > 0 ? codes : ['']);
                                }
                              }}
                            />
                          </div>

                          {/* Individual code inputs */}
                          <div className="space-y-1.5">
                            {backupCodes.map((code, idx) => (
                              <div key={idx} className="flex items-center gap-2">
                                <span className="shrink-0 w-5 text-[11px] font-bold text-[#64748B] text-right">{idx + 1}.</span>
                                <input
                                  type="text"
                                  value={code}
                                  onChange={(e) => {
                                    const updated = [...backupCodes];
                                    updated[idx] = e.target.value;
                                    setBackupCodes(updated);
                                  }}
                                  placeholder={`Backup code ${idx + 1} (contoh: a1b2c3d4)`}
                                  className={`h-9 flex-1 rounded-lg border bg-[#F8FAFD] px-3 font-mono text-xs text-[#0F172A] placeholder:font-sans placeholder:text-[#94A3B8] transition-colors focus:outline-none focus:ring-1 focus:ring-[#0047FF]/20 ${
                                    code.trim().length > 0 ? 'border-[#BBF7D0] bg-white focus:border-[#16A34A]' : 'border-[#CBD5E1] focus:border-[#0047FF]'
                                  }`}
                                />
                                {backupCodes.length > 1 && (
                                  <button type="button"
                                    onClick={() => setBackupCodes(prev => prev.filter((_, i) => i !== idx))}
                                    className="shrink-0 h-7 w-7 flex items-center justify-center rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[#DC2626] hover:bg-[#FEE2E2] cursor-pointer text-xs font-bold">
                                    ×
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>

                          {backupCodes.length < 10 && (
                            <button type="button"
                              onClick={() => setBackupCodes(prev => [...prev, ''])}
                              className="mt-2 inline-flex h-7 items-center gap-1 rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFD] px-3 text-[11px] font-semibold text-[#526075] hover:border-[#0047FF] hover:text-[#0047FF] cursor-pointer transition-colors">
                              + Tambah Code
                            </button>
                          )}

                          <p className="mt-1.5 text-[11px] text-[#526075]">
                            Backup code ada di Pengaturan Roblox → Keamanan → Verifikasi 2 Langkah. Lihat tutorial ↑
                          </p>
                        </div>

                        {/* Validasi wajib matikan Passkey */}
                        <div className="blx-3d-amber rounded-2xl p-3.5">
                          <div className="flex items-start gap-2 mb-3">
                            <ShieldCheck className="h-4 w-4 text-[#B45309] shrink-0 mt-0.5" />
                            <div>
                              <p className="text-xs font-bold text-[#92400E]">Wajib: Matikan Passkey/Sidik Jari</p>
                              <p className="text-[11px] text-[#78350F] mt-0.5">Passkey aktif akan menghambat proses login. Ikuti langkah berikut:</p>
                            </div>
                          </div>
                          <ol className="space-y-1.5 text-[11px] leading-relaxed text-[#78350F] mb-3 ml-1">
                            <li className="flex items-start gap-2"><span className="shrink-0 font-bold text-[#B45309]">1.</span><span>Buka Roblox → <strong>Pengaturan → Info Akun</strong></span></li>
                            <li className="flex items-start gap-2"><span className="shrink-0 font-bold text-[#B45309]">2.</span><span>Scroll ke bagian <strong>Passkey → Kelola → Hapus</strong></span></li>
                            <li className="flex items-start gap-2"><span className="shrink-0 font-bold text-[#B45309]">3.</span><span>Jika tombol hapus Passkey tidak muncul, lakukan <strong>Reset Password</strong> lewat web resmi Roblox dulu</span></li>
                            <li className="flex items-start gap-2"><span className="shrink-0 font-bold text-[#B45309]">4.</span><span>Setelah reset password → kembali ke langkah 1, tombol hapus Passkey akan muncul</span></li>
                          </ol>

                          {/* Link resmi Roblox untuk ganti/reset password agar tombol hapus Passkey muncul */}
                          <div className="mb-3 rounded-xl border border-[#F59E0B]/60 bg-white/85 p-2.5">
                            <p className="text-[11px] font-bold text-[#92400E] mb-1.5">
                              🔑 Buat ganti password baru / lupa password (Web Resmi Roblox):
                            </p>
                            <a
                              href="https://www.roblox.com/id/login/forgot-password-or-username"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#D97706] to-[#B45309] px-3 py-2 font-display text-xs font-bold text-white shadow-xs hover:brightness-105 transition-all"
                            >
                              <span>Buka Halaman Reset Password Roblox</span>
                              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                            </a>
                          </div>

                          <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-[#FDE68A] bg-white p-2.5 text-xs text-[#78350F]">
                            <input
                              type="checkbox"
                              checked={rulesConfirmed}
                              onChange={(e) => setRulesConfirmed(e.target.checked)}
                              className="mt-0.5 h-4 w-4 cursor-pointer rounded accent-[#B45309]"
                            />
                            <span className="font-semibold">
                              Saya konfirmasi sudah <strong>mematikan Passkey/Sidik Jari</strong> di akun Roblox saya sebelum melanjutkan.
                            </span>
                          </label>
                        </div>

                        <p className="rounded-lg border border-[#E5ECF6] bg-[#F8FAFD] px-3 py-2 text-xs leading-relaxed text-[#475569]">
                          <strong className="text-[#0F172A]">Kelipatan:</strong>{' '}
                          80 R$ = {formatIDR(data.instanRates.rate80)},
                          500 R$ = {formatIDR(data.instanRates.rate500)}, atau bundling.
                          Proses instan 1–10 menit.
                        </p>
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* STEP 02 (BELOW ACCOUNT VALIDATION): Select Nominal / Package / Item */}
              <div className={`blx-3d-indigo rounded-2xl p-3.5 sm:p-4 transition-opacity ${
                !data.serviceAvailability[activeService] ? 'opacity-60 pointer-events-none select-none' : ''
              }`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`flex h-6.5 w-6.5 items-center justify-center rounded-md transition-colors ${
                        isAccountValidated
                          ? 'bg-gradient-to-br from-[#003BFF] to-[#0099FF] text-white shadow-[0_2px_8px_rgba(0,71,255,0.28)]'
                          : 'bg-[#EEF4FF] text-[#0047FF]'
                      }`}
                    >
                      {activeService === 'item_game' ? (
                        <Gamepad2 className="h-3.5 w-3.5" />
                      ) : (
                        <RobuxIcon className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <h2 className="font-display text-base sm:text-[17px] font-bold text-[#0F172A]">
                      {activeService === 'robux_username' &&
                        '2. Pilih Nominal Robux Via Username'}
                      {activeService === 'robux_5hari' &&
                        '2. Pilih Nominal Robux Pending 5 Hari'}
                      {activeService === 'robux_instan' &&
                        '2. Pilih Nominal Robux Via Login'}
                      {activeService === 'item_game' &&
                        '2. Pilih Item Dalam Game'}
                    </h2>
                  </div>

                  {activeService === 'robux_username' && (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      transition={IOS_SPRING}
                      onClick={() =>
                        handleGuardedSelect(() =>
                          setUseCustomUsernameAmount((prev) => !prev)
                        )
                      }
                      className={`inline-flex h-8.5 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                        useCustomUsernameAmount
                          ? 'border-[#0041E0] bg-[#0041E0] text-white'
                          : 'border-[#CBD5E1] bg-[#F8FAFD] text-[#0F172A] hover:border-[#0041E0]/50'
                      }`}
                    >
                      <Calculator className="h-3.5 w-3.5" />
                      <span>
                        {useCustomUsernameAmount
                          ? 'Daftar Paket'
                          : 'Custom Kelipatan 25'}
                      </span>
                    </motion.button>
                  )}

                  {activeService === 'robux_instan' && (
                    <div className="inline-flex rounded-lg border border-[#DCE4F0] bg-[#F8FAFD] p-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setInstanCategory('standard');
                          const firstStd = data.packages.robux_instan.find(
                            (p) => p.category !== 'bundling'
                          );
                          if (firstStd) setSelectedInstanPkgId(firstStd.id);
                        }}
                        className={`h-7.5 rounded-md px-2.5 font-display text-xs font-semibold transition-colors cursor-pointer ${
                          instanCategory === 'standard'
                            ? 'bg-white text-[#003EE0] shadow-xs'
                            : 'text-[#526075]'
                        }`}
                      >
                        Reguler (80 / 500)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setInstanCategory('bundling');
                          const firstBun = data.packages.robux_instan.find(
                            (p) => p.category === 'bundling'
                          );
                          if (firstBun) setSelectedInstanPkgId(firstBun.id);
                        }}
                        className={`h-7.5 rounded-md px-2.5 font-display text-xs font-semibold transition-colors cursor-pointer ${
                          instanCategory === 'bundling'
                            ? 'bg-white text-[#003EE0] shadow-xs'
                            : 'text-[#526075]'
                        }`}
                      >
                        Bundling (80+500)
                      </button>
                    </div>
                  )}
                </div>

                {/* Live Validation Gate Banner */}
                {!isAccountValidated ? (
                  <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-[#DCE7FB] bg-[#F5F9FF] px-3 py-2 text-xs text-[#1E40AF]">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <Lock className="h-3.5 w-3.5 shrink-0 text-[#003EE0]" />
                      <span>
                        Validasi akun Roblox di Langkah 1 (klik Cek Akun) dulu
                        sebelum memilih harga.
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        triggerStep1Focus(
                          'Ketik username Roblox lalu klik tombol Cek Akun.'
                        )
                      }
                      className="shrink-0 font-semibold text-[#003EE0] hover:underline cursor-pointer"
                    >
                      Cek Sekarang
                    </button>
                  </div>
                ) : (
                  <div className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-[#15803D]">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      Akun @{verifiedUser?.username || trimmedUsername}{' '}
                      tervalidasi · Silakan pilih nominal di bawah.
                    </span>
                  </div>
                )}

                <AnimatePresence mode="wait">
                  <motion.div
                    key={`step2-grid-${activeService}-${useCustomUsernameAmount ? 'custom' : 'list'}-${instanCategory}`}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.18, ease: IOS_EASE }}
                  >
                    {/* ROBUX VIA USERNAME */}
                    {activeService === 'robux_username' && (
                      <div className="mt-3">
                        {useCustomUsernameAmount ? (
                          <div className="rounded-lg border border-[#DCE4F0] bg-[#FAFBFD] p-3.5 space-y-2.5">
                            <div>
                              <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                                Masukkan Jumlah Robux Custom (Kelipatan 25)
                              </label>
                              <input
                                type="number"
                                min={25}
                                max={50000}
                                step={25}
                                value={customUsernameRobux}
                                onChange={(e) =>
                                  setCustomUsernameRobux(e.target.value)
                                }
                                className="h-10.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3.5 text-sm font-bold text-[#0F172A] tabular-nums focus:border-[#0041E0] focus:outline-none focus:ring-2 focus:ring-[#0041E0]/12"
                              />
                              <p className="mt-1.5 text-xs text-[#526075]">
                                Base kelipatan: 25 ={' '}
                                {formatIDR(data.usernameRates.rate25)}, 50 ={' '}
                                {formatIDR(data.usernameRates.rate50)}, 100 ={' '}
                                {formatIDR(data.usernameRates.rate100)}, 500 ={' '}
                                {formatIDR(data.usernameRates.rate500)}.
                              </p>
                            </div>

                            {customCalculation ? (
                              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-2.5">
                                <span className="text-xs font-medium text-[#1E3A8A]">
                                  Kombinasi: {customCalculation.breakdown}
                                </span>
                                <span className="text-sm font-bold text-[#0047FF] tabular-nums">
                                  {formatIDR(customCalculation.price)}
                                </span>
                              </div>
                            ) : (
                              <p className="text-xs font-medium text-[#DC2626]">
                                Jumlah harus kelipatan 25 (minimal 25 dan
                                maksimal 50.000 Robux).
                              </p>
                            )}
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                            {data.packages.robux_username.map((pkg) => (
                              <RobuxPackageCard
                                key={pkg.id}
                                robuxLabel={formatRobux(pkg.robux)}
                                priceLabel={formatIDR(pkg.price)}
                                selected={
                                  isAccountValidated &&
                                  selectedUsernamePkgId === pkg.id
                                }
                                locked={!isAccountValidated}
                                onSelect={() =>
                                  handleGuardedSelect(() =>
                                    setSelectedUsernamePkgId(pkg.id)
                                  )
                                }
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* ROBUX PENDING 5 HARI (GAMEPASS) */}
                    {activeService === 'robux_5hari' && (
                      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                        {data.packages.robux_5hari.map((pkg) => {
                          const gpReq = calculateRequiredGamepassPrice(
                            pkg.robux
                          );
                          return (
                            <RobuxPackageCard
                              key={pkg.id}
                              robuxLabel={formatRobux(pkg.robux)}
                              metaLabel={`Set GP ${formatRobux(gpReq)}`}
                              priceLabel={formatIDR(pkg.price)}
                              selected={
                                isAccountValidated &&
                                selected5HariPkgId === pkg.id
                              }
                              locked={!isAccountValidated}
                              onSelect={() =>
                                handleGuardedSelect(() =>
                                  setSelected5HariPkgId(pkg.id)
                                )
                              }
                            />
                          );
                        })}
                      </div>
                    )}

                    {/* ROBUX VIA LOGIN (INSTAN) */}
                    {activeService === 'robux_instan' && (
                      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                        {data.packages.robux_instan
                          .filter((p) =>
                            instanCategory === 'bundling'
                              ? p.category === 'bundling'
                              : p.category !== 'bundling'
                          )
                          .map((pkg) => (
                            <RobuxPackageCard
                              key={pkg.id}
                              robuxLabel={formatRobux(pkg.robux)}
                              metaLabel={
                                pkg.category === 'bundling'
                                  ? 'Bundling'
                                  : undefined
                              }
                              metaAccent={pkg.category === 'bundling'}
                              priceLabel={formatIDR(pkg.price)}
                              selected={
                                isAccountValidated &&
                                selectedInstanPkgId === pkg.id
                              }
                              locked={!isAccountValidated}
                              onSelect={() =>
                                handleGuardedSelect(() =>
                                  setSelectedInstanPkgId(pkg.id)
                                )
                              }
                            />
                          ))}
                      </div>
                    )}

                    {/* ITEM DALAM GAME (Search Instan + Kategori Bergambar + Keranjang Multi-Item) */}
                    {activeService === 'item_game' && (
                      <div className="mt-3 space-y-3">
                        {/* Search Bar Instan Item Game */}
                        <div className="relative">
                          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0047FF]" />
                          <input
                            type="text"
                            value={itemSearchQuery}
                            onChange={(e) => setItemSearchQuery(e.target.value)}
                            placeholder="Cari item atau gamepass (contoh: Police, 2x, Luxury)..."
                            className="h-10.5 w-full rounded-xl border border-[#93C5FD] bg-white pl-10 pr-9 text-xs sm:text-[13px] font-medium text-[#0F172A] placeholder:text-[#5B6B82] focus:border-[#0047FF] focus:outline-none focus:ring-2 focus:ring-[#0047FF]/15"
                          />
                          {itemSearchQuery && (
                            <button
                              type="button"
                              onClick={() => setItemSearchQuery('')}
                              aria-label="Hapus pencarian"
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-6 w-6 items-center justify-center rounded-full bg-[#EFF6FF] text-[#0047FF] hover:bg-[#DBEAFE] cursor-pointer text-xs font-bold"
                            >
                              ×
                            </button>
                          )}
                        </div>

                        {selectedGameFilter === '__CATEGORIES__' && !itemSearchQuery.trim() ? (
                          <div>
                            <div className="mb-2.5 flex items-center justify-between gap-2">
                              <p className="text-xs font-bold text-[#1E3A8A]">
                                Pilih Kategori Game Roblox ({storefrontCategories.length} Game)
                              </p>
                              <button
                                type="button"
                                onClick={() => setSelectedGameFilter('Semua')}
                                className="text-xs font-bold text-[#0047FF] hover:underline cursor-pointer"
                              >
                                Lihat Semua Item →
                              </button>
                            </div>
                            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                              {storefrontCategories.map((cat) => {
                                const catItems = data.gameItems.filter(
                                  (i) => i.game.trim().toLowerCase() === cat.name.trim().toLowerCase()
                                );
                                const readyCount = catItems.filter((i) => i.inStock).length;
                                const catTotalSold = catItems.reduce(
                                  (acc, i) => acc + (i.soldCount || 0),
                                  0
                                );
                                return (
                                  <motion.button
                                    key={cat.id}
                                    type="button"
                                    whileHover={{ y: -3 }}
                                    whileTap={{ scale: 0.97 }}
                                    transition={IOS_SPRING}
                                    onClick={() => setSelectedGameFilter(cat.name)}
                                    className="group relative flex flex-col overflow-hidden rounded-2xl border-[1.5px] border-[#7DB4FF] bg-gradient-to-b from-[#CFE4FF] via-[#E2EEFF] to-[#BBD8FF] text-left shadow-[0_10px_24px_-6px_rgba(0,71,255,0.22)] transition-all hover:border-[#0047FF] hover:shadow-[0_16px_32px_-6px_rgba(0,71,255,0.32)] cursor-pointer"
                                  >
                                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-gradient-to-br from-[#0A1638] via-[#0033B8] to-[#0057E7]">
                                      {cat.imageUrl ? (
                                        <Image
                                          src={cat.imageUrl}
                                          alt={cat.name}
                                          fill
                                          sizes="(max-width: 640px) 46vw, 240px"
                                          className="object-cover transition-transform duration-300 group-hover:scale-105"
                                          referrerPolicy="no-referrer"
                                        />
                                      ) : (
                                        <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 px-3 text-center text-white">
                                          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 border border-white/25 backdrop-blur-xs">
                                            <Gamepad2 className="h-5 w-5 text-white" />
                                          </span>
                                          <span className="font-display text-xs font-extrabold tracking-wide text-white/95 line-clamp-1">
                                            {cat.name}
                                          </span>
                                        </div>
                                      )}
                                      <div
                                        aria-hidden="true"
                                        className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[#0A1638]/60 to-transparent"
                                      />
                                      {cat.badge && (
                                        <span className="absolute left-2 top-2 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#D97706] px-2 py-0.5 text-[10px] font-extrabold text-white shadow-sm">
                                          {cat.badge}
                                        </span>
                                      )}
                                      <span
                                        className={`absolute right-2 bottom-2 rounded-full px-2 py-0.5 text-[10px] font-bold shadow-xs ${
                                          readyCount > 0
                                            ? 'bg-[#16A34A] text-white'
                                            : 'bg-[#0F172A]/85 text-white/90'
                                        }`}
                                      >
                                        {readyCount > 0 ? `${readyCount} Ready` : `${catItems.length} Item`}
                                      </span>
                                    </div>

                                    <div className="p-2.5 sm:p-3">
                                      <h3 className="font-display text-[13.5px] sm:text-sm font-extrabold text-[#0F172A] leading-snug truncate">
                                        {cat.name}
                                      </h3>
                                      <div className="mt-0.5 flex items-center justify-between gap-1.5">
                                        <p className="text-[11px] font-medium text-[#334155] truncate">
                                          {cat.subtitle || 'Klik untuk lihat daftar item'}
                                        </p>
                                        {catTotalSold > 0 && (
                                          <span className="shrink-0 text-[10px] font-bold text-[#003EE0] tabular-nums">
                                            Terjual {formatCompactSold(catTotalSold)}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </motion.button>
                                );
                              })}
                            </div>
                          </div>
                        ) : (
                          <>
                            {/* Header Kategori Terpilih + Tombol Kembali ke Daftar Kategori */}
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#93C5FD] bg-white/80 px-3 py-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setItemSearchQuery('');
                                  setSelectedGameFilter('__CATEGORIES__');
                                }}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-[#EFF6FF] px-2.5 py-1.5 font-display text-xs font-bold text-[#003EE0] hover:bg-[#DBEAFE] cursor-pointer"
                              >
                                <ArrowLeft className="h-3.5 w-3.5" />
                                <span>Semua Kategori</span>
                              </button>
                              <span className="font-display text-xs font-extrabold text-[#0F172A]">
                                {itemSearchQuery.trim()
                                  ? `Hasil "${itemSearchQuery.trim()}" (${filteredGameItems.length})`
                                  : selectedGameFilter === 'Semua'
                                    ? `Semua Item (${filteredGameItems.length})`
                                    : `${selectedGameFilter} (${filteredGameItems.length} Item)`}
                              </span>
                            </div>

                            {filteredGameItems.length === 0 ? (
                              <div className="rounded-xl border border-[#93C5FD] bg-white/80 p-6 text-center text-xs text-[#475569]">
                                {itemSearchQuery.trim()
                                  ? <>Tidak ditemukan item dengan kata kunci <strong>&ldquo;{itemSearchQuery.trim()}&rdquo;</strong>.</>
                                  : <>Belum ada item tersedia untuk kategori <strong>{selectedGameFilter}</strong>.</>}
                              </div>
                            ) : (
                              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                                {(() => {
                                  const maxSoldInView = filteredGameItems.reduce(
                                    (max, x) => Math.max(max, x.soldCount || 0),
                                    0
                                  );
                                  return filteredGameItems.map((item) => {
                              const cartEntry = itemCart.find((c) => c.itemId === item.id);
                              const cartQty = cartEntry?.quantity || 0;
                              const selected = cartQty > 0;
                              const soldCount = item.soldCount ?? 0;
                              const itemRating = item.rating ?? 5.0;
                              const isTopSeller =
                                maxSoldInView > 0 && soldCount === maxSoldInView;
                              const deliveryLabel =
                                item.deliveryMethod === 'private_server'
                                  ? 'Private Server'
                                  : item.deliveryMethod === 'trade'
                                    ? 'Via Trade'
                                    : 'Gift In-Game';
                              return (
                                <motion.div
                                  key={item.id}
                                  role="button"
                                  tabIndex={item.inStock ? 0 : -1}
                                  whileHover={item.inStock ? { y: -2 } : undefined}
                                  transition={IOS_SPRING}
                                  onClick={() => {
                                    if (!item.inStock) return;
                                    addItemToCart(item.id);
                                  }}
                                  onKeyDown={(e) => {
                                    if (!item.inStock) return;
                                    if (e.key === 'Enter' || e.key === ' ') {
                                      e.preventDefault();
                                      addItemToCart(item.id);
                                    }
                                  }}
                                  className={`group relative flex flex-col overflow-hidden rounded-2xl border-[1.5px] text-left transition-[border-color,background-color,box-shadow,opacity,transform] duration-200 ${
                                    !item.inStock
                                      ? 'opacity-65 border-[#94A3B8] bg-gradient-to-b from-[#CBD5E1] to-[#E2E8F0] cursor-not-allowed'
                                      : selected
                                        ? 'border-[#003BFF] bg-gradient-to-b from-[#B8D7FF] via-[#D6E8FF] to-[#A4CBFF] ring-2 ring-[#0041E0]/30 shadow-[0_16px_32px_-8px_rgba(0,65,224,0.34)] -translate-y-0.5 cursor-pointer'
                                        : 'border-[#7DB4FF] bg-gradient-to-b from-[#CFE4FF] via-[#E2EEFF] to-[#BBD8FF] shadow-[0_10px_22px_-6px_rgba(0,71,255,0.2)] hover:border-[#0047FF] hover:shadow-[0_14px_28px_-6px_rgba(0,71,255,0.28)] hover:-translate-y-0.5 cursor-pointer'
                                  }`}
                                >
                                  {/* 16:10 Rounded Top Banner Image */}
                                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-gradient-to-br from-[#0D1E4A] via-[#0033B8] to-[#0057E7]">
                                    {item.imageUrl ? (
                                      <Image
                                        src={item.imageUrl}
                                        alt={`${item.game} - ${item.name}`}
                                        fill
                                        sizes="(max-width: 640px) 46vw, 240px"
                                        className="object-cover transition-transform duration-300 group-hover:scale-105"
                                        referrerPolicy="no-referrer"
                                      />
                                    ) : (
                                      <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 px-3 text-center text-white">
                                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 backdrop-blur-xs border border-white/20">
                                          <Gamepad2 className="h-5 w-5 text-white" />
                                        </span>
                                        <span className="font-display text-xs font-bold tracking-wide text-white/95 line-clamp-1">
                                          {item.game}
                                        </span>
                                      </div>
                                    )}

                                    {/* Subtle bottom scrim for visual polish */}
                                    <div
                                      aria-hidden="true"
                                      className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#0F172A]/45 to-transparent"
                                    />

                                    {/* TERPOPULER ribbon badge */}
                                    {isTopSeller && item.inStock && (
                                      <span className="absolute left-0 bottom-0 rounded-tr-xl bg-gradient-to-r from-[#003BFF] to-[#0070F3] px-2.5 py-0.5 font-display text-[9.5px] font-extrabold uppercase tracking-wider text-white shadow-sm">
                                        TERPOPULER
                                      </span>
                                    )}

                                    {/* Selected cart qty badge */}
                                    {selected && (
                                      <motion.span
                                        initial={{ scale: 0.4, opacity: 0 }}
                                        animate={{ scale: 1, opacity: 1 }}
                                        transition={IOS_SPRING}
                                        className="absolute right-2 top-2 flex h-6 min-w-6 items-center justify-center rounded-full bg-[#0041E0] px-1.5 font-mono text-[11px] font-extrabold text-white shadow-[0_2px_8px_rgba(0,46,184,0.45)] ring-2 ring-white"
                                      >
                                        x{cartQty}
                                      </motion.span>
                                    )}

                                    {!item.inStock && (
                                      <div className="absolute inset-0 flex items-center justify-center bg-[#0F172A]/55">
                                        <span className="rounded-md bg-[#0F172A]/90 px-2.5 py-1 text-xs font-bold text-white">
                                          Stok Habis
                                        </span>
                                      </div>
                                    )}
                                  </div>

                                  {/* Crisp Card Content Below Banner */}
                                  <div className="flex flex-1 flex-col justify-between p-2.5 sm:p-3">
                                    <div>
                                      <p className="text-xs font-semibold text-[#003EE0] truncate">
                                        {item.game}
                                      </p>
                                      <h3 className="mt-0.5 font-display text-[13.5px] sm:text-sm font-bold text-[#0F172A] leading-snug line-clamp-2">
                                        {item.name}
                                      </h3>
                                      <p className="mt-0.5 text-xs text-[#526075] truncate">
                                        {deliveryLabel}
                                      </p>
                                      {/* Rating & Terjual real-time */}
                                      <div className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-[#334155]">
                                        <Star className="h-3 w-3 shrink-0 fill-[#F59E0B] text-[#F59E0B]" />
                                        <span className="font-mono font-bold text-[#0F172A]">
                                          {itemRating.toFixed(1)}
                                        </span>
                                        <span className="text-[#94A3B8]">·</span>
                                        <span className="truncate text-[#475569] tabular-nums">
                                          Terjual {formatCompactSold(soldCount)}
                                        </span>
                                      </div>
                                    </div>

                                    <div className="mt-2.5 border-t border-[#EEF2F7] pt-2">
                                      <p className="text-xs text-[#526075]">
                                        Harga
                                      </p>
                                      <div className="mt-0.5 flex items-center justify-between gap-1.5">
                                        <p className="font-mono text-[13px] sm:text-sm font-bold text-[#003EE0] tabular-nums truncate">
                                          {formatIDR(item.price)}
                                        </p>
                                        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[#526075] tabular-nums">
                                          <RobuxCoin3D
                                            className="h-3.5 w-3.5"
                                            sizes="14px"
                                          />
                                          <span>
                                            {formatRobux(item.robuxValue)}
                                          </span>
                                        </span>
                                      </div>

                                      {/* Inline Cart + Beli Sekarang Controls */}
                                      {item.inStock && (
                                        <div
                                          className="mt-2 flex items-center gap-1.5"
                                          onClick={(e) => e.stopPropagation()}
                                        >
                                          {cartQty > 0 ? (
                                            <div className="flex flex-1 items-center justify-between rounded-lg bg-[#0047FF] p-0.5 text-white">
                                              <button
                                                type="button"
                                                onClick={() => updateCartQty(item.id, -1)}
                                                className="flex h-7 w-7 items-center justify-center rounded-md bg-white/15 font-bold hover:bg-white/25 cursor-pointer"
                                              >
                                                −
                                              </button>
                                              <span className="font-mono text-xs font-extrabold">
                                                {cartQty}
                                              </span>
                                              <button
                                                type="button"
                                                onClick={() => updateCartQty(item.id, 1)}
                                                className="flex h-7 w-7 items-center justify-center rounded-md bg-white/15 font-bold hover:bg-white/25 cursor-pointer"
                                              >
                                                +
                                              </button>
                                            </div>
                                          ) : (
                                            <>
                                              <button
                                                type="button"
                                                onClick={() => addItemToCart(item.id)}
                                                aria-label={`Tambah ${item.name} ke keranjang`}
                                                title="Tambah ke Keranjang"
                                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#0047FF]/35 bg-white/90 text-[#003EE0] hover:bg-[#0047FF] hover:text-white transition-colors cursor-pointer"
                                              >
                                                <ShoppingCart className="h-3.5 w-3.5" />
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  addItemToCart(item.id);
                                                  if (isAccountValidated) {
                                                    setStage('checkout');
                                                    smoothScrollToTop();
                                                  } else {
                                                    triggerStep1Focus(
                                                      'Ketik username Roblox lalu klik "Iya, ini akunku" untuk langsung Checkout.'
                                                    );
                                                  }
                                                }}
                                                className="flex-1 h-8 rounded-lg bg-gradient-to-r from-[#16A34A] to-[#059669] px-2 font-display text-[11px] font-extrabold text-white shadow-xs hover:brightness-105 transition-all cursor-pointer truncate"
                                              >
                                                Beli Sekarang
                                              </button>
                                            </>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </motion.div>
                              );
                            });
                                })()}
                          </div>
                        )}
                          </>
                        )}
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>

            {/* Right 4 Columns: Sticky Luxury Ringkasan Pesanan -> Lanjut ke Checkout */}
            <div className="lg:col-span-4 lg:sticky lg:top-20">
              <div className="blx-3d-cyan overflow-hidden rounded-2xl">
                <div
                  aria-hidden="true"
                  className="h-[2px] w-full bg-gradient-to-r from-[#003BFF] via-[#00C2FF] to-[#003BFF]"
                />
                <div className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-[15px] font-bold text-[#0F172A]">
                      Ringkasan Pesanan
                    </h3>
                    <ShoppingBag className="h-4 w-4 text-[#003EE0]" />
                  </div>

                  <div className="mt-3 space-y-2 border-y border-[#EEF2F7] py-3 text-xs">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[#526075]">Akun Roblox</span>
                      {verifiedUser ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#15803D] truncate">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">
                            @{verifiedUser.username}
                          </span>
                        </span>
                      ) : trimmedUsername ? (
                        <span className="font-medium text-[#B45309] truncate">
                          @{trimmedUsername} (belum cek)
                        </span>
                      ) : (
                        <span className="text-[#526075]">Belum divalidasi</span>
                      )}
                    </div>

                    <div className="flex items-start justify-between gap-3">
                      <span className="text-[#526075]">Produk</span>
                      <span className="text-right font-semibold text-[#0F172A]">
                        {selectedSummary.title}
                      </span>
                    </div>

                    {activeService === 'item_game' && resolvedCartItems.length > 0 && (
                      <div className="space-y-1.5 pt-1 max-h-44 overflow-y-auto pr-0.5">
                        {resolvedCartItems.map((ci) => (
                          <div
                            key={ci.itemId}
                            className="flex items-center justify-between gap-2 rounded-lg border border-[#93C5FD]/60 bg-white/80 px-2.5 py-1.5"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="font-display text-[11px] font-bold text-[#0F172A] truncate">
                                {ci.name}
                              </p>
                              <p className="font-mono text-[10px] font-semibold text-[#003EE0]">
                                {formatIDR(ci.unitPrice * ci.quantity)}
                              </p>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => updateCartQty(ci.itemId, -1)}
                                className="flex h-5 w-5 items-center justify-center rounded bg-[#EFF6FF] text-xs font-bold text-[#003EE0] hover:bg-[#DBEAFE] cursor-pointer"
                              >
                                −
                              </button>
                              <span className="w-4 text-center font-mono text-[11px] font-bold text-[#0F172A]">
                                {ci.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateCartQty(ci.itemId, 1)}
                                className="flex h-5 w-5 items-center justify-center rounded bg-[#EFF6FF] text-xs font-bold text-[#003EE0] hover:bg-[#DBEAFE] cursor-pointer"
                              >
                                +
                              </button>
                              <button
                                type="button"
                                onClick={() => removeItemFromCart(ci.itemId)}
                                aria-label={`Hapus ${ci.name}`}
                                className="ml-0.5 flex h-5 w-5 items-center justify-center rounded bg-[#FEE2E2] text-[11px] font-bold text-[#DC2626] cursor-pointer"
                              >
                                ×
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {activeService === 'robux_5hari' &&
                      selectedSummary.gamepassRequired && (
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-[#526075]">Set Gamepass</span>
                          <span className="inline-flex items-center gap-1 font-semibold text-[#003EE0] tabular-nums">
                            <RobuxIcon className="h-3.5 w-3.5" />
                            {formatRobux(selectedSummary.gamepassRequired)}
                          </span>
                        </div>
                      )}
                  </div>

                  <div className="mt-3 flex items-baseline justify-between">
                    <span className="text-[13px] font-semibold text-[#0F172A]">
                      Subtotal
                    </span>
                    <motion.span
                      key={selectedSummary.subtotal}
                      initial={{ opacity: 0.6, y: -3 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.18, ease: IOS_EASE }}
                      className="font-display text-lg font-bold text-[#003EE0] tabular-nums"
                    >
                      {formatIDR(selectedSummary.subtotal)}
                    </motion.span>
                  </div>

                  <AnimatePresence>
                    {stageError && (
                      <motion.div
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="mt-3 flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-2.5 text-xs text-[#991B1B]"
                      >
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{stageError}</span>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {!data.serviceAvailability[activeService] ? (
                    <button
                      type="button"
                      disabled
                      className="mt-3.5 flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-[#FCA5A5] bg-[#FEE2E2] px-4 font-display text-sm font-bold text-[#B91C1C] cursor-not-allowed"
                    >
                      <AlertCircle className="h-4 w-4" />
                      <span>Layanan Sedang Sold Out</span>
                    </button>
                  ) : !scheduleEval.isOpen ? (
                    <button
                      type="button"
                      disabled
                      className="mt-3.5 flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-[#FCD34D] bg-[#FEF3C7] px-4 font-display text-sm font-bold text-[#92400E] cursor-not-allowed"
                    >
                      <Clock className="h-4 w-4" />
                      <span>
                        {countdownText ? `Tutup · Buka dalam ${countdownText}` : 'Pembelian Sedang Tutup'}
                      </span>
                    </button>
                  ) : isAccountValidated ? (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      transition={IOS_SPRING}
                      disabled={!selectedSummary.valid}
                      onClick={handleProceedToCheckout}
                      className="blx-sheen-btn mt-3.5 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#002EB8] via-[#0041E0] to-[#0052D4] px-4 font-display text-sm font-semibold text-white shadow-[0_6px_18px_rgba(0,46,184,0.28)] hover:brightness-105 disabled:opacity-55 cursor-pointer"
                    >
                      <span>Lanjut ke Checkout</span>
                      <ArrowRight className="h-4 w-4" />
                    </motion.button>
                  ) : (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      transition={IOS_SPRING}
                      onClick={() => {
                        if (USERNAME_REGEX.test(trimmedUsername)) {
                          void handleLookupRoblox();
                        } else {
                          triggerStep1Focus(
                            'Masukkan username Roblox pada Langkah 1 lalu klik Cek Akun.'
                          );
                        }
                      }}
                      className="mt-3.5 flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-[#B6CEFA] bg-[#E8F0FE] px-4 font-display text-sm font-semibold text-[#0034BD] transition-colors hover:bg-[#DCE8FD] cursor-pointer"
                    >
                      <Search className="h-4 w-4" />
                      <span>Validasi Akun Dulu</span>
                    </motion.button>
                  )}

                  <p className="mt-2.5 text-center text-xs leading-relaxed text-[#526075]">
                    Metode pembayaran Midtrans & Tripay serta nomor WhatsApp
                    dipilih pada langkah Checkout berikutnya.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Mobile Floating Cart Bar khusus Item Dalam Game */}
          {activeService === 'item_game' && totalCartQty > 0 && (
            <div className="fixed bottom-16 left-3 right-3 z-30 lg:hidden">
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#60A5FA] bg-gradient-to-r from-[#0A1638] via-[#0033B8] to-[#0057E7] px-3.5 py-2.5 text-white shadow-[0_14px_34px_rgba(0,46,184,0.42)]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 border border-white/20">
                    <ShoppingBag className="h-4.5 w-4.5 text-white" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-[#BAE6FD]">
                      Keranjang ({totalCartQty} item)
                    </p>
                    <p className="font-display text-sm font-extrabold text-white tabular-nums truncate">
                      {formatIDR(selectedSummary.subtotal)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (isAccountValidated) {
                      handleProceedToCheckout();
                    } else {
                      triggerStep1Focus(
                        'Ketik username Roblox lalu klik "Iya, ini akunku" terlebih dahulu.'
                      );
                    }
                  }}
                  className="shrink-0 rounded-xl bg-white px-3.5 py-2 font-display text-xs font-extrabold text-[#003BFF] shadow-sm cursor-pointer"
                >
                  {isAccountValidated ? 'Checkout →' : 'Validasi Akun'}
                </button>
              </div>
            </div>
          )}
        </motion.section>
      )}
    </AnimatePresence>
  );
}
