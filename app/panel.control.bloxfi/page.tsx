'use client';

import Image from 'next/image';
import Link from 'next/link';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Clock,
  CreditCard,
  ExternalLink,
  Gamepad2,
  LogOut,
  MessageCircle,
  Package,
  RefreshCw,
  Settings2,
  ShieldCheck,
  Sliders,
  Star,
  Tag,
  TrendingUp,
  User,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import AdminAuthGate from '@/components/admin/AdminAuthGate';
import {
  AdminOrdersPanel,
  AdminReviewsPanel,
} from '@/components/admin/AdminOrdersAndReviews';
import {
  AdminItemsPanel,
  AdminPricingPanel,
} from '@/components/admin/AdminPricingAndItems';
import {
  AdminGatewaysPanel,
} from '@/components/admin/AdminSystemPanels';
import AdminStockAccounts from '@/components/admin/AdminStockAccounts';
import AdminRobuxStockPanel from '@/components/admin/AdminRobuxStockPanel';
import AdminPromoPanel from '@/components/admin/AdminPromoPanel';
import AdminSchedulePanel from '@/components/admin/AdminSchedulePanel';
import AdminDirectQrisPanel from '@/components/admin/AdminDirectQrisPanel';
import AdminWhatsappPanel from '@/components/admin/AdminWhatsappPanel';
import {
  ADMIN_EASE,
  type AdminDashboardData,
  type AdminTab,
} from '@/components/admin/admin-types';
import { formatIDR, formatRobux } from '@/lib/pricing';
import { smoothScrollToTop } from '@/lib/smooth-scroll';
import { DEFAULT_OPERATING_SCHEDULE } from '@/lib/schedule';
import type {
  GameCategory,
  GameItem,
  InstanBaseRates,
  ItemGameRateConfig,
  OperatingSchedule,
  PaymentChannel,
  RateDisplayMode,
  ServiceType,
  UsernameBaseRates,
} from '@/lib/types';

const TAB_META: Record<AdminTab, { title: string; subtitle: string }> = {
  orders: {
    title: 'Pesanan',
    subtitle: 'Pantau transaksi masuk dan proses kirim otomatis',
  },
  reviews: {
    title: 'Ulasan Pembeli',
    subtitle: 'Moderasi rating dan ulasan pembeli terverifikasi',
  },
  pricing: {
    title: 'Harga Robux',
    subtitle: 'Atur rate dasar dan harga paket satuan semua layanan',
  },
  items: {
    title: 'Katalog Item Game',
    subtitle: 'Tambah item baru, ubah harga, dan kontrol stok',
  },
  promos: {
    title: 'Kode Promo',
    subtitle: 'Buat kode diskon & pantau kuota pemakaian buyer',
  },
  robux_stock: {
    title: 'Stok Robux',
    subtitle: 'Kelola akun Roblox dan saldo stok yang tersedia untuk buyer',
  },
  gateways: {
    title: 'Gateway & Toko',
    subtitle: 'Tripay, kanal bayar, dan pengaturan toko',
  },
  whatsapp: {
    title: 'WhatsApp Bot',
    subtitle: 'Notifikasi order otomatis ke grup admin & buyer',
  },
};

export default function HiddenAdminPage() {
  // In-memory Bearer token only (never stored in localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [needsInitialSetup, setNeedsInitialSetup] = useState(false);
  const [envConfigured, setEnvConfigured] = useState(false);

  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('orders');
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null);
  const [loadingDash, setLoadingDash] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Order filters & revealed passwords (in-memory only)
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [revealedPasswords, setRevealedPasswords] = useState<
    Record<string, string>
  >({});
  const [busyOrderCode, setBusyOrderCode] = useState<string | null>(null);
  const [busyReviewId, setBusyReviewId] = useState<string | null>(null);
  const [serviceFilter, setServiceFilter] = useState<string>('all');
  const [selectedOrderIds, setSelectedOrderIds] = useState<Set<string>>(
    new Set()
  );

  // Editable settings buffers
  const [usernameRates, setUsernameRates] = useState<UsernameBaseRates>({
    rate25: 4500,
    rate50: 8500,
    rate100: 16000,
    rate500: 77500,
  });
  const [gamepassRate, setGamepassRate] = useState(14500);
  const [instanRates, setInstanRates] = useState<InstanBaseRates>({
    rate80: 16000,
    rate500: 76000,
  });
  const [rateDisplayMode, setRateDisplayMode] = useState<RateDisplayMode>('auto');
  const [rateDisplayCustomText, setRateDisplayCustomText] = useState('');
  const [packagesState, setPackagesState] = useState<
    AdminDashboardData['settings']['packages'] | null
  >(null);
  const [itemsState, setItemsState] = useState<GameItem[]>([]);
  const [categoriesState, setCategoriesState] = useState<GameCategory[]>([]);
  const [itemGameRate, setItemGameRate] = useState<ItemGameRateConfig>({
    ratePerRobux: 110,
    regionalRatePerRobux: 110,
    pricingMode: 'global',
  });
  const [operatingSchedule, setOperatingSchedule] = useState<OperatingSchedule>({
    ...DEFAULT_OPERATING_SCHEDULE,
  });
  const [uploadingItemTarget, setUploadingItemTarget] = useState<string | null>(
    null
  );
  const [newItem, setNewItem] = useState({
    game: '',
    name: '',
    description: '',
    robuxValue: '400',
    price: '44000',
    deliveryMethod: 'gift_ingame' as GameItem['deliveryMethod'],
    imageUrl: '',
  });

  // Roblox account & pool inputs
  const [robloxCookieInput, setRobloxCookieInput] = useState('');
  const [robloxGroupId, setRobloxGroupId] = useState('');
  const [autoDispatchOnPaid, setAutoDispatchOnPaid] = useState(true);
  const [maxAutoDispatchRobux, setMaxAutoDispatchRobux] = useState('5000');
  const [checkingRoblox, setCheckingRoblox] = useState(false);
  const [poolBusyId, setPoolBusyId] = useState<string | null>(null);

  // Gateway & Store inputs
  const [tripayEnabled, setTripayEnabled] = useState(true);
  const [tripayProduction, setTripayProduction] = useState(false);
  const [tripayApiKey, setTripayApiKey] = useState('');
  const [tripayPrivateKey, setTripayPrivateKey] = useState('');
  const [tripayMerchantCode, setTripayMerchantCode] = useState('');
  const [channelsState, setChannelsState] = useState<PaymentChannel[]>([]);

  const [storeAnnouncement, setStoreAnnouncement] = useState('');
  const [storeWhatsapp, setStoreWhatsapp] = useState('');
  const [storeWhatsappAdminLogin, setStoreWhatsappAdminLogin] = useState('');
  const [storeWhatsappAdminGamepass, setStoreWhatsappAdminGamepass] = useState('');
  const [storeHours, setStoreHours] = useState('');
  const [serviceAvail, setServiceAvail] = useState<
    Record<ServiceType, boolean>
  >({
    robux_username: true,
    robux_5hari: true,
    robux_instan: true,
    item_game: true,
  });

  const [saving, setSaving] = useState(false);
  const [deletingAllOrders, setDeletingAllOrders] = useState(false);
  const [deletingSelectedOrders, setDeletingSelectedOrders] = useState(false);
  const [deletingAllReviews, setDeletingAllReviews] = useState(false);
  const [testingGateway, setTestingGateway] = useState<
    'tripay' | null
  >(null);
  const [gatewayTestResults, setGatewayTestResults] = useState<
    Partial<Record<'tripay', { ok: boolean; message: string }>>
  >({});
  const [originUrl, setOriginUrl] = useState('https://bloxfi.id');

  useEffect(() => {
    let active = true;
    fetch('/api/admin/auth')
      .then((r) => r.json())
      .then(
        (json: { needsInitialSetup?: boolean; envConfigured?: boolean }) => {
          if (!active) return;
          if (typeof window !== 'undefined') {
            setOriginUrl(window.location.origin);
          }
          setNeedsInitialSetup(Boolean(json.needsInitialSetup));
          setEnvConfigured(Boolean(json.envConfigured));
        }
      )
      .catch(() => { })
      .finally(() => {
        if (active) setAuthChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const fetchDashboard = useCallback(async (authToken: string) => {
    setLoadingDash(true);
    try {
      const res = await fetch('/api/admin/dashboard', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.status === 401) {
        setToken(null);
        return;
      }
      const json = (await res.json()) as AdminDashboardData;
      setDashboard(json);
      setUsernameRates(json.settings.usernameRates);
      setGamepassRate(json.settings.gamepassRatePer100);
      setInstanRates(json.settings.instanRates);
      setRateDisplayMode(json.settings.rateDisplayMode || 'auto');
      setRateDisplayCustomText(json.settings.rateDisplayCustomText || '');
      setPackagesState(json.settings.packages);
      setItemsState(json.settings.gameItems);
      setCategoriesState(json.settings.gameCategories ?? []);
      setItemGameRate(
        json.settings.itemGameRate ?? {
          ratePerRobux: 110,
          regionalRatePerRobux: 110,
          pricingMode: 'global',
        }
      );
      setOperatingSchedule(
        json.settings.operatingSchedule ?? { ...DEFAULT_OPERATING_SCHEDULE }
      );
      setRobloxGroupId(json.settings.robloxAccount.groupId || '');
      setAutoDispatchOnPaid(json.settings.robloxAccount.autoDispatchOnPaid);
      setMaxAutoDispatchRobux(
        String(json.settings.robloxAccount.maxAutoDispatchRobux)
      );
      setTripayEnabled(json.settings.gateways.tripayEnabled);
      setTripayProduction(json.settings.gateways.tripayProduction);
      setTripayMerchantCode(json.settings.gateways.tripayMerchantCode || '');
      setChannelsState(json.settings.paymentChannels);
      setStoreAnnouncement(json.settings.announcement);
      setStoreWhatsapp(json.settings.whatsappUrl);
      setStoreWhatsappAdminLogin(json.settings.whatsappAdminLogin || 'https://wa.me/6285157736502');
      setStoreWhatsappAdminGamepass(json.settings.whatsappAdminGamepass || 'https://wa.me/6281239327759');
      setStoreHours(json.settings.operatingHours);
      setServiceAvail(json.settings.serviceAvailability);
    } catch {
      setFeedback({
        type: 'error',
        text: 'Gagal memuat data dashboard admin.',
      });
    } finally {
      setLoadingDash(false);
    }
  }, []);

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);

    if (needsInitialSetup && passwordInput !== confirmPasswordInput) {
      setAuthError('Konfirmasi password tidak cocok.');
      return;
    }

    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: needsInitialSetup ? 'setup' : 'login',
          password: passwordInput,
        }),
      });
      const json = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !json.token) {
        setAuthError(json.error || 'Autentikasi gagal.');
        return;
      }
      setNeedsInitialSetup(false);
      setPasswordInput('');
      setConfirmPasswordInput('');
      setToken(json.token);
      void fetchDashboard(json.token);
    } catch {
      setAuthError('Koneksi ke server gagal.');
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function patchSettings(
    payload: Record<string, unknown>,
    successMsg: string
  ) {
    if (!token) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { saved?: boolean; error?: string };
      if (!res.ok) {
        setFeedback({
          type: 'error',
          text: json.error || 'Gagal menyimpan pengaturan.',
        });
        return;
      }
      setFeedback({ type: 'success', text: successMsg });
      await fetchDashboard(token);
    } catch {
      setFeedback({ type: 'error', text: 'Koneksi ke server gagal.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleCheckRobloxCookie() {
    if (!token) return;
    setCheckingRoblox(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/roblox/check', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = (await res.json()) as {
        connected?: boolean;
        username?: string;
        balance?: number;
        isPremium?: boolean;
        error?: string;
      };
      if (json.connected) {
        setFeedback({
          type: 'success',
          text: `Terhubung ke @${json.username} (Saldo: ${formatRobux(json.balance ?? 0)} Robux, Premium: ${json.isPremium ? 'Aktif' : 'Tidak'}).`,
        });
      } else {
        setFeedback({
          type: 'error',
          text: json.error || 'Gagal memverifikasi cookie .ROBLOSECURITY.',
        });
      }
      await fetchDashboard(token);
    } catch {
      setFeedback({ type: 'error', text: 'Gagal menghubungi API Roblox.' });
    } finally {
      setCheckingRoblox(false);
    }
  }

  async function callPoolApi(
    payload: Record<string, unknown>,
    busyKey: string
  ): Promise<boolean> {
    if (!token) return false;
    setPoolBusyId(busyKey);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/roblox/pool', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setFeedback({
          type: 'error',
          text: json.error || 'Operasi Pool Roblox gagal.',
        });
        return false;
      }
      setFeedback({
        type: 'success',
        text: json.message || 'Pool Roblox diperbarui.',
      });
      await fetchDashboard(token);
      return true;
    } catch {
      setFeedback({
        type: 'error',
        text: 'Gagal terhubung ke API Pool Roblox.',
      });
      return false;
    } finally {
      setPoolBusyId(null);
    }
  }

  async function handleAddPoolAccount(payload: {
    label: string;
    groupId: string;
    cookie: string;
  }): Promise<boolean> {
    return callPoolApi({ action: 'add', ...payload }, 'new');
  }

  async function handleAddPoolAccountManual(payload: {
    label: string;
    groupId: string;
    username: string;
    userId: number | null;
    initialBalance: number;
  }): Promise<boolean> {
    return callPoolApi({ action: 'add_manual', ...payload }, 'new');
  }

  async function handleCheckPoolAccount(id?: string) {
    await callPoolApi({ action: 'check', id }, id || 'all');
  }

  async function handleTogglePoolAccount(id: string, enabled: boolean) {
    await callPoolApi({ action: 'toggle', id, enabled }, id);
  }

  async function handleUpdatePoolAccount(
    id: string,
    label: string,
    groupId: string
  ) {
    await callPoolApi({ action: 'update', id, label, groupId }, id);
  }

  async function handleDeletePoolAccount(id: string) {
    await callPoolApi({ action: 'delete', id }, id);
  }

  async function handleOrderAction(
    invoiceCode: string,
    payload: Record<string, unknown>
  ) {
    if (!token) return;
    setBusyOrderCode(invoiceCode);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/admin/orders/${encodeURIComponent(invoiceCode)}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        }
      );
      const json = (await res.json()) as {
        loginPassword?: string | null;
        log?: { message: string };
        error?: string;
      };
      if (!res.ok) {
        setFeedback({ type: 'error', text: json.error || 'Aksi gagal.' });
        return;
      }
      if (payload.action === 'reveal_login_password') {
        setRevealedPasswords((prev) => ({
          ...prev,
          [invoiceCode]: json.loginPassword || '(Tidak tersedia)',
        }));
      } else {
        setFeedback({
          type: 'success',
          text: json.log?.message || `Pesanan ${invoiceCode} diperbarui.`,
        });
        await fetchDashboard(token);
      }
    } catch {
      setFeedback({ type: 'error', text: 'Gagal memproses pesanan.' });
    } finally {
      setBusyOrderCode(null);
    }
  }

  async function handleDeleteReview(reviewId: string) {
    if (!token) return;
    setBusyReviewId(reviewId);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/admin/reviews/${encodeURIComponent(reviewId)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      const json = (await res.json()) as { deleted?: boolean; error?: string };
      if (!res.ok) {
        setFeedback({
          type: 'error',
          text: json.error || 'Gagal menghapus ulasan.',
        });
        return;
      }
      setFeedback({
        type: 'success',
        text: 'Ulasan pembeli berhasil dihapus.',
      });
      await fetchDashboard(token);
    } catch {
      setFeedback({
        type: 'error',
        text: 'Koneksi gagal saat menghapus ulasan.',
      });
    } finally {
      setBusyReviewId(null);
    }
  }

  async function handleUploadItemImage(file: File, target: 'new' | string) {
    if (!token) return;
    if (file.size > 3 * 1024 * 1024) {
      setFeedback({
        type: 'error',
        text: 'Ukuran gambar maksimal 3 MB (PNG, JPG, atau WebP).',
      });
      return;
    }

    setUploadingItemTarget(target);
    setFeedback(null);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/admin/uploads/item-image', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const json = (await res.json()) as { imageUrl?: string; error?: string };
      if (!res.ok || !json.imageUrl) {
        setFeedback({
          type: 'error',
          text: json.error || 'Gagal mengunggah gambar item.',
        });
        return;
      }

      if (target === 'new') {
        setNewItem((prev) => ({ ...prev, imageUrl: json.imageUrl || '' }));
        setFeedback({
          type: 'success',
          text: 'Gambar item berhasil diunggah. Lengkapi data lalu klik Tambahkan ke Katalog.',
        });
      } else {
        const nextItems = itemsState.map((item) =>
          item.id === target ? { ...item, imageUrl: json.imageUrl || null } : item
        );
        setItemsState(nextItems);
        await patchSettings(
          { gameItems: nextItems },
          'Gambar item berhasil diperbarui dan langsung tampil di toko.'
        );
      }
    } catch {
      setFeedback({
        type: 'error',
        text: 'Koneksi gagal saat mengunggah gambar item.',
      });
    } finally {
      setUploadingItemTarget(null);
    }
  }

  async function handleTestGateway(gateway: 'tripay') {
    if (!token) return;
    setTestingGateway(gateway);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/gateways/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ gateway }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      const ok = Boolean(res.ok && json.ok);
      const message =
        json.message ||
        json.error ||
        `Pengujian koneksi ${gateway.toUpperCase()} selesai.`;
      setGatewayTestResults((prev) => ({
        ...prev,
        [gateway]: { ok, message },
      }));
      setFeedback({ type: ok ? 'success' : 'error', text: message });
    } catch {
      const msg = `Gagal menghubungi endpoint uji koneksi ${gateway.toUpperCase()}.`;
      setGatewayTestResults((prev) => ({
        ...prev,
        [gateway]: { ok: false, message: msg },
      }));
      setFeedback({ type: 'error', text: msg });
    } finally {
      setTestingGateway(null);
    }
  }

  async function handleClearGatewayKeys(gateway: 'tripay') {
    await patchSettings(
      { gateways: { clearTripayKeys: true } },
      'API Key & Private Key Tripay di Panel Admin telah dihapus.'
    );
    setGatewayTestResults((prev) => ({ ...prev, tripay: undefined }));
  }

  function handleAddGameItem() {
    if (!newItem.name.trim() || !newItem.game.trim()) {
      setFeedback({
        type: 'error',
        text: 'Nama game dan nama item wajib diisi.',
      });
      return;
    }
    const created: GameItem = {
      id: `item-${Date.now()}`,
      game: newItem.game.trim(),
      name: newItem.name.trim(),
      description: newItem.description.trim() || 'Gift langsung in-game.',
      robuxValue: Math.max(1, parseInt(newItem.robuxValue, 10) || 100),
      price: Math.max(1000, parseInt(newItem.price, 10) || 10000),
      deliveryMethod: newItem.deliveryMethod,
      inStock: true,
      imageUrl: newItem.imageUrl || null,
    };
    const nextItems = [created, ...itemsState];
    setItemsState(nextItems);
    setNewItem({ ...newItem, name: '', description: '', imageUrl: '' });
    void patchSettings(
      { gameItems: nextItems },
      `Item "${created.name}" ditambahkan ke katalog.`
    );
  }

  async function handleDeleteSelectedOrders(ids: string[]) {
    if (!token || ids.length === 0) return;
    setDeletingSelectedOrders(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/orders', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ ids }),
      });
      const json = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) { setFeedback({ type: 'error', text: json.error || 'Gagal.' }); return; }
      setSelectedOrderIds(new Set());
      setFeedback({ type: 'success', text: json.message || 'Transaksi terpilih dihapus.' });
      await fetchDashboard(token);
    } catch { setFeedback({ type: 'error', text: 'Koneksi gagal.' }); }
    finally { setDeletingSelectedOrders(false); }
  }

  async function handleDeleteAllOrders() {
    if (!token) return;
    setDeletingAllOrders(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/orders', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) { setFeedback({ type: 'error', text: json.error || 'Gagal.' }); return; }
      setFeedback({ type: 'success', text: json.message || 'Semua transaksi dihapus.' });
      await fetchDashboard(token);
    } catch { setFeedback({ type: 'error', text: 'Koneksi gagal.' }); }
    finally { setDeletingAllOrders(false); }
  }

  async function handleDeleteAllReviews() {
    if (!token) return;
    setDeletingAllReviews(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/reviews', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) { setFeedback({ type: 'error', text: json.error || 'Gagal.' }); return; }
      setFeedback({ type: 'success', text: json.message || 'Semua ulasan dihapus.' });
      await fetchDashboard(token);
    } catch { setFeedback({ type: 'error', text: 'Koneksi gagal.' }); }
    finally { setDeletingAllReviews(false); }
  }

  function selectTab(next: AdminTab) {
    setActiveTab(next);
    setMobileSheetOpen(false);
    smoothScrollToTop();
  }

  if (!token) {
    return (
      <MotionConfig reducedMotion="user">
        <AdminAuthGate
          authChecking={authChecking}
          needsInitialSetup={needsInitialSetup}
          envConfigured={envConfigured}
          passwordInput={passwordInput}
          confirmPasswordInput={confirmPasswordInput}
          authError={authError}
          authSubmitting={authSubmitting}
          onPasswordChange={setPasswordInput}
          onConfirmPasswordChange={setConfirmPasswordInput}
          onSubmit={handleAuthSubmit}
        />
      </MotionConfig>
    );
  }

  const robuxStockAccounts = dashboard?.settings.robuxStockAccounts || [];
  const totalStockBalance = robuxStockAccounts
    .filter((a) => a.enabled)
    .reduce((s, a) => s + a.balance, 0);
  const liveStockText =
    totalStockBalance > 0
      ? `${formatRobux(totalStockBalance)} R$ (${robuxStockAccounts.filter(a => a.enabled).length} akun)`
      : 'Belum ada stok';

  const sidebarItems: Array<{
    id: AdminTab;
    label: string;
    icon: typeof Package;
    count?: number;
  }> = [
      {
        id: 'orders',
        label: 'Pesanan',
        icon: Package,
        count:
          dashboard?.summary.processingOrders || undefined,
      },
      {
        id: 'reviews',
        label: 'Ulasan Pembeli',
        icon: Star,
        count: dashboard?.reviews?.length || undefined,
      },
      { id: 'pricing', label: 'Harga Robux', icon: Sliders },
      {
        id: 'items',
        label: 'Item Game',
        icon: Gamepad2,
        count: itemsState.length || undefined,
      },
      {
        id: 'promos',
        label: 'Kode Promo',
        icon: Tag,
      },
      {
        id: 'robux_stock',
        label: 'Stok Robux',
        icon: ShieldCheck,
        count: robuxStockAccounts.filter(a => a.enabled).length || undefined,
      },
      { id: 'gateways', label: 'Gateway & Toko', icon: CreditCard },
      { id: 'whatsapp' as AdminTab, label: 'WhatsApp Bot', icon: MessageCircle },
    ];

  const isSystemTabActive =
    activeTab === 'promos' ||
    activeTab === 'robux_stock' ||
    activeTab === 'gateways' ||
    activeTab === 'whatsapp';

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen pb-24 lg:pb-10">
        {/* DESKTOP LEFT SIDEBAR (lg+) */}
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-[258px] flex-col border-r border-[#DCE5F2] bg-white/95 backdrop-blur-md lg:flex">
          {/* Brand Lockup */}
          <div className="flex h-16 items-center gap-3 border-b border-[#EEF2F7] px-5">
            <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-xl border border-[#DCE5F2] bg-white shadow-[0_2px_8px_rgba(0,65,224,0.08)]">
              <Image
                src="/assets/aistudio/bf_opsi2_woven_light_8a45ab8f.png"
                alt="BloxFi"
                fill
                sizes="36px"
                className="object-contain p-1"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="min-w-0">
              <p className="font-display text-base font-bold text-[#0F172A] leading-tight truncate">
                BloxFi Admin
              </p>
              <p className="text-xs font-medium text-[#526075] truncate">
                Panel Kontrol
              </p>
            </div>
          </div>

          {/* Navigation Items */}
          <nav
            aria-label="Navigasi Panel Admin"
            className="flex-1 space-y-1 overflow-y-auto px-3 py-4"
          >
            {sidebarItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectTab(item.id)}
                  className={`relative flex h-11 w-full items-center justify-between gap-2 rounded-xl px-3.5 text-[13.5px] font-semibold transition-colors cursor-pointer ${active
                    ? 'text-white'
                    : 'text-[#475569] hover:bg-[#F4F7FB] hover:text-[#0F172A]'
                    }`}
                >
                  {active && (
                    <motion.span
                      layoutId="admin-desktop-sidebar-pill"
                      transition={{
                        type: 'spring',
                        stiffness: 420,
                        damping: 32,
                      }}
                      className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#002EB8] via-[#0041E0] to-[#0052D4] shadow-[0_6px_16px_rgba(0,65,224,0.2)]"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-2.5 truncate">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.count !== undefined && item.count > 0 && (
                    <span
                      className={`relative z-10 rounded-md px-1.5 py-0.5 font-mono text-xs font-bold tabular-nums ${active
                        ? 'bg-white/20 text-white'
                        : 'bg-[#EEF2F7] text-[#334155]'
                        }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Bottom Sidebar Roblox Status + Logout */}
          <div className="border-t border-[#EEF2F7] p-3.5 space-y-2.5">
            <div className="rounded-xl border border-[#DCE5F2] bg-[#FAFBFD] p-3">
              <p className="text-xs font-semibold text-[#526075]">
                Stok Roblox Live
              </p>
              <p className="mt-0.5 font-mono text-sm font-bold text-[#003EE0] tabular-nums truncate">
                {liveStockText}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setToken(null)}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#0F172A] text-xs font-semibold text-white transition-colors hover:bg-[#1E293B] cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Keluar Panel</span>
            </button>
          </div>
        </aside>

        {/* MAIN VIEWPORT SHELL */}
        <div className="lg:pl-[258px]">
          {/* STICKY TOP BAR */}
          <header className="sticky top-0 z-20 border-b border-[#DCE5F2] bg-white/92 backdrop-blur-md">
            <div className="mx-auto flex h-14 sm:h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
              {/* Mobile Brand + Active Title */}
              <div className="flex items-center gap-2.5 min-w-0 lg:hidden">
                <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-lg border border-[#DCE5F2] bg-white">
                  <Image
                    src="/assets/aistudio/bf_opsi2_woven_light_8a45ab8f.png"
                    alt="BloxFi"
                    fill
                    sizes="32px"
                    className="object-contain p-1"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="min-w-0">
                  <p className="font-display text-[15px] font-bold text-[#0F172A] leading-tight truncate whitespace-nowrap">
                    Admin BloxFi
                  </p>
                  <p className="text-xs font-medium text-[#526075] leading-tight truncate">
                    {TAB_META[activeTab].title}
                  </p>
                </div>
              </div>

              {/* Desktop Contextual Breadcrumb */}
              <div className="hidden lg:block min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-medium text-[#526075]">
                  <span>Panel Kontrol</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                  <span className="font-semibold text-[#003EE0]">
                    {TAB_META[activeTab].title}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[#526075] truncate">
                  {TAB_META[activeTab].subtitle}
                </p>
              </div>

              {/* Right Quick Actions */}
              <div className="flex items-center gap-2 shrink-0">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={() => fetchDashboard(token)}
                  aria-label="Muat ulang data dashboard"
                  className="inline-flex h-10 w-10 sm:w-auto items-center justify-center gap-1.5 rounded-xl border border-[#DCE5F2] bg-[#FAFBFD] sm:px-3.5 text-xs font-semibold text-[#334155] hover:border-[#0041E0]/40 hover:text-[#003EE0] whitespace-nowrap cursor-pointer"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${loadingDash ? 'animate-spin text-[#0041E0]' : ''}`}
                  />
                  <span className="hidden sm:inline">Muat Ulang</span>
                </motion.button>

                <Link
                  href="/"
                  className="hidden sm:inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#DCE5F2] bg-white px-3.5 text-xs font-semibold text-[#0F172A] hover:border-[#0041E0]/40 hover:text-[#003EE0] whitespace-nowrap"
                >
                  <span>Lihat Toko</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>

                {/* Mobile quick menu trigger */}
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={() => setMobileSheetOpen(true)}
                  aria-label="Menu sistem dan keluar"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F172A] text-white lg:hidden cursor-pointer"
                >
                  <Settings2 className="h-4 w-4" />
                </motion.button>
              </div>
            </div>
          </header>

          {/* WORKSPACE CONTENT */}
          <main className="mx-auto max-w-6xl px-4 pt-4 sm:px-6 sm:pt-6">
            {/* Animated Feedback Toast Banner */}
            <AnimatePresence>
              {feedback && (
                <motion.div
                  key="admin-feedback"
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2, ease: ADMIN_EASE }}
                  className={`mb-4 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs sm:text-sm font-medium ${feedback.type === 'success'
                    ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
                    : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                    }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {feedback.type === 'success' ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                    ) : (
                      <AlertCircle className="h-4 w-4 shrink-0" />
                    )}
                    <span className="truncate sm:whitespace-normal">
                      {feedback.text}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFeedback(null)}
                    aria-label="Tutup notifikasi"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md hover:bg-black/5 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* LUXURY BANK-CARD MOBILE KPI (< lg) */}
            {dashboard && (
              <motion.section
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, ease: ADMIN_EASE }}
                className="relative mb-4 overflow-hidden rounded-3xl bg-gradient-to-br from-[#0A1638] via-[#102A6B] to-[#0047FF] p-4 text-white shadow-[0_14px_34px_rgba(0,46,184,0.28)] lg:hidden"
              >
                <div className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-white/10 blur-2xl" />
                <div className="pointer-events-none absolute -bottom-10 -left-10 h-32 w-32 rounded-full bg-[#38BDF8]/15 blur-2xl" />

                <div className="relative flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="inline-block h-4 w-6 rounded-sm border border-[#FDE68A]/50 bg-gradient-to-br from-[#FDE68A]/80 to-[#F59E0B]/70 shadow-xs" />
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-white/75">
                        Omzet Terbayar
                      </p>
                    </div>
                    <p className="mt-1.5 font-mono text-2xl font-extrabold tracking-tight text-white tabular-nums">
                      {formatIDR(dashboard.summary.revenuePaid)}
                    </p>
                  </div>

                  <div className="rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-right backdrop-blur-md">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-white/70">
                      Stok Roblox
                    </p>
                    <p className="mt-0.5 font-mono text-xs font-bold text-white tabular-nums">
                      {liveStockText}
                    </p>
                  </div>
                </div>

                <div className="relative mt-4 grid grid-cols-4 gap-1.5 rounded-2xl border border-white/15 bg-white/10 p-2 text-center backdrop-blur-md">
                  <div className="rounded-xl py-1">
                    <p className="text-[10px] font-medium text-white/70">Total</p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-white tabular-nums">
                      {dashboard.summary.totalOrders}
                    </p>
                  </div>
                  <div className="rounded-xl py-1">
                    <p className="text-[10px] font-medium text-white/70">Pending</p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-[#FDE68A] tabular-nums">
                      {dashboard.summary.pendingOrders}
                    </p>
                  </div>
                  <div className="rounded-xl py-1">
                    <p className="text-[10px] font-medium text-white/70">Proses</p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-[#93C5FD] tabular-nums">
                      {dashboard.summary.processingOrders}
                    </p>
                  </div>
                  <div className="rounded-xl py-1">
                    <p className="text-[10px] font-medium text-white/70">Selesai</p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-[#86EFAC] tabular-nums">
                      {dashboard.summary.completedOrders}
                    </p>
                  </div>
                </div>
              </motion.section>
            )}

            {/* DESKTOP VIBRANT KPI METRIC BAND (lg+) */}
            {dashboard && (
              <section className="mb-5 hidden grid-cols-5 gap-3 lg:grid">
                {[
                  {
                    label: 'Total Pesanan',
                    value: String(dashboard.summary.totalOrders),
                    accent: 'text-[#0F172A]',
                    cardClass: 'border-[#CBD5E1] bg-gradient-to-br from-[#F8FAFC] via-white to-[#F1F5F9] shadow-[0_6px_18px_rgba(15,23,42,0.06)]',
                    iconBg: 'bg-gradient-to-br from-[#334155] to-[#0F172A] text-white',
                    icon: Package,
                  },
                  {
                    label: 'Menunggu Bayar',
                    value: String(dashboard.summary.pendingOrders),
                    accent: 'text-[#B45309]',
                    cardClass: 'border-[#FDE68A] bg-gradient-to-br from-[#FFFBEB] via-white to-[#FEF3C7]/70 shadow-[0_6px_18px_rgba(245,158,11,0.1)]',
                    iconBg: 'bg-gradient-to-br from-[#F59E0B] to-[#D97706] text-white',
                    icon: Clock,
                  },
                  {
                    label: 'Perlu Diproses',
                    value: String(dashboard.summary.processingOrders),
                    accent: 'text-[#003EE0]',
                    cardClass: 'border-[#93C5FD] bg-gradient-to-br from-[#EFF6FF] via-white to-[#DBEAFE]/70 shadow-[0_6px_18px_rgba(0,71,255,0.1)]',
                    iconBg: 'bg-gradient-to-br from-[#0047FF] to-[#002EB8] text-white',
                    icon: RefreshCw,
                  },
                  {
                    label: 'Selesai',
                    value: String(dashboard.summary.completedOrders),
                    accent: 'text-[#15803D]',
                    cardClass: 'border-[#86EFAC] bg-gradient-to-br from-[#F0FDF4] via-white to-[#DCFCE7]/70 shadow-[0_6px_18px_rgba(22,163,74,0.1)]',
                    iconBg: 'bg-gradient-to-br from-[#16A34A] to-[#15803D] text-white',
                    icon: CheckCircle2,
                  },
                  {
                    label: 'Omzet Terbayar',
                    value: formatIDR(dashboard.summary.revenuePaid),
                    accent: 'text-white',
                    labelClass: 'text-white/80',
                    cardClass: 'border-[#0047FF] bg-gradient-to-br from-[#0A1638] via-[#0033B8] to-[#0057E7] shadow-[0_10px_24px_rgba(0,71,255,0.22)]',
                    iconBg: 'bg-white/20 text-white',
                    icon: TrendingUp,
                  },
                ].map((kpi, idx) => {
                  const Icon = kpi.icon;
                  return (
                    <motion.div
                      key={kpi.label}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.24,
                        delay: idx * 0.04,
                        ease: ADMIN_EASE,
                      }}
                      whileHover={{ y: -2 }}
                      className={`rounded-2xl border p-4 ${kpi.cardClass}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className={`text-xs font-semibold truncate ${kpi.labelClass || 'text-[#526075]'}`}>
                          {kpi.label}
                        </p>
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg shadow-xs ${kpi.iconBg}`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                      </div>
                      <p
                        className={`mt-2 font-mono text-xl font-bold tabular-nums truncate ${kpi.accent}`}
                      >
                        {kpi.value}
                      </p>
                    </motion.div>
                  );
                })}
              </section>
            )}

            {/* ANIMATED ACTIVE WORKSPACE VIEW */}
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: ADMIN_EASE }}
              >
                {activeTab === 'orders' && (
                  <>
                    <AdminOrdersPanel
                      orders={dashboard?.orders || []}
                      statusFilter={statusFilter}
                      serviceFilter={serviceFilter}
                      orderSearch={orderSearch}
                      busyOrderCode={busyOrderCode}
                      revealedPasswords={revealedPasswords}
                      onStatusFilterChange={setStatusFilter}
                      onServiceFilterChange={setServiceFilter}
                      onOrderSearchChange={setOrderSearch}
                      onOrderAction={handleOrderAction}
                      selectedIds={selectedOrderIds}
                      deletingSelected={deletingSelectedOrders}
                      onSelectedIdsChange={setSelectedOrderIds}
                      onDeleteSelected={handleDeleteSelectedOrders}
                      deletingAll={deletingAllOrders}
                      onDeleteAll={handleDeleteAllOrders}
                    />
                  </>
                )}

                {activeTab === 'reviews' && (
                  <AdminReviewsPanel
                    reviews={dashboard?.reviews || []}
                    busyReviewId={busyReviewId}
                    onDeleteReview={handleDeleteReview}
                    deletingAll={deletingAllReviews}
                    onDeleteAll={handleDeleteAllReviews}
                  />
                )}

                {activeTab === 'promos' && token && (
                  <AdminPromoPanel token={token} onFeedback={setFeedback} />
                )}

                {activeTab === 'pricing' && packagesState && (
                  <AdminPricingPanel
                    usernameRates={usernameRates}
                    gamepassRate={gamepassRate}
                    instanRates={instanRates}
                    rateDisplayMode={rateDisplayMode}
                    rateDisplayCustomText={rateDisplayCustomText}
                    packagesState={packagesState}
                    serviceAvailability={serviceAvail}
                    saving={saving}
                    onUsernameRatesChange={setUsernameRates}
                    onGamepassRateChange={setGamepassRate}
                    onInstanRatesChange={setInstanRates}
                    onRateDisplayModeChange={setRateDisplayMode}
                    onRateDisplayCustomTextChange={setRateDisplayCustomText}
                    onPackagesChange={setPackagesState}
                    onToggleService={async (svc) => {
                      const next = { ...serviceAvail, [svc]: !serviceAvail[svc] };
                      setServiceAvail(next);
                      await patchSettings(
                        { storeInfo: { serviceAvailability: next } },
                        `Status layanan berhasil diubah menjadi ${next[svc] ? 'Aktif' : 'Sold Out'}.`
                      );
                    }}
                    onPatchSettings={patchSettings}
                  />
                )}

                {activeTab === 'items' && token && (
                  <AdminItemsPanel
                    token={token}
                    categories={categoriesState}
                    itemGameRate={itemGameRate}
                    itemsState={itemsState}
                    newItem={newItem}
                    saving={saving}
                    uploadingTarget={uploadingItemTarget}
                    onCategoriesChange={(nextCats, syncedItems) => {
                      setCategoriesState(nextCats);
                      if (syncedItems) setItemsState(syncedItems);
                    }}
                    onItemGameRateChange={setItemGameRate}
                    onSaveItemRate={async (recalcAll) => {
                      await patchSettings(
                        {
                          itemGameRate,
                          recalcGameItems: recalcAll,
                        },
                        recalcAll
                          ? 'Rate Item Game berhasil disimpan & seluruh harga item dihitung ulang.'
                          : 'Rate Item Game berhasil disimpan.'
                      );
                    }}
                    onFeedback={setFeedback}
                    onNewItemChange={setNewItem}
                    onItemsChange={setItemsState}
                    onUploadImage={handleUploadItemImage}
                    onAddGameItem={handleAddGameItem}
                    onSaveCatalog={() =>
                      patchSettings(
                        { gameItems: itemsState },
                        'Perubahan katalog item game tersimpan.'
                      )
                    }
                    onSaveEditedItems={(nextItems) =>
                      patchSettings(
                        { gameItems: nextItems },
                        'Item game berhasil diperbarui & tersinkron ke toko.'
                      )
                    }
                  />
                )}

                {activeTab === 'robux_stock' && dashboard && token && (
                  <AdminRobuxStockPanel
                    token={token}
                    accounts={robuxStockAccounts}
                    onRefresh={() => fetchDashboard(token)}
                  />
                )}

                {activeTab === 'gateways' && dashboard && (
                  <>
                  <AdminGatewaysPanel
                    gatewaysMeta={dashboard.settings.gateways}
                    originUrl={originUrl}
                    tripayEnabled={tripayEnabled}
                    tripayProduction={tripayProduction}
                    tripayApiKey={tripayApiKey}
                    tripayPrivateKey={tripayPrivateKey}
                    tripayMerchantCode={tripayMerchantCode}
                    storeAnnouncement={storeAnnouncement}
                    storeWhatsapp={storeWhatsapp}
                    storeWhatsappAdminLogin={storeWhatsappAdminLogin}
                    storeWhatsappAdminGamepass={storeWhatsappAdminGamepass}
                    storeHours={storeHours}
                    serviceAvail={serviceAvail}
                    channelsState={channelsState}
                    saving={saving}
                    testingGateway={testingGateway}
                    gatewayTestResults={gatewayTestResults}
                    onTripayEnabledChange={setTripayEnabled}
                    onToggleTripayEnabled={async (next) => {
                      await patchSettings(
                        { gateways: { tripayEnabled: next } },
                        next
                          ? 'Tripay Gateway AKTIF dan metode bayar Tripay tampil di Checkout.'
                          : 'Tripay Gateway NONAKTIF dan seluruh metode bayar Tripay disembunyikan dari Checkout.'
                      );
                    }}
                    onTripayProductionChange={setTripayProduction}
                    onTripayApiKeyChange={setTripayApiKey}
                    onTripayPrivateKeyChange={setTripayPrivateKey}
                    onTripayMerchantCodeChange={setTripayMerchantCode}
                    onStoreAnnouncementChange={setStoreAnnouncement}
                    onStoreWhatsappChange={setStoreWhatsapp}
                    onStoreWhatsappAdminLoginChange={setStoreWhatsappAdminLogin}
                    onStoreWhatsappAdminGamepassChange={setStoreWhatsappAdminGamepass}
                    onStoreHoursChange={setStoreHours}
                    onServiceAvailChange={setServiceAvail}
                    onChannelsChange={setChannelsState}
                    onTestGateway={handleTestGateway}
                    onClearGatewayKeys={handleClearGatewayKeys}
                    onSaveGatewaysOnly={async () => {
                      await patchSettings(
                        {
                          gateways: {
                            tripayEnabled,
                            tripayProduction,
                            tripayApiKey: tripayApiKey || undefined,
                            tripayPrivateKey: tripayPrivateKey || undefined,
                            tripayMerchantCode,
                          },
                        },
                        'Konfigurasi Tripay berhasil disimpan terenkripsi.'
                      );
                      setTripayApiKey('');
                      setTripayPrivateKey('');
                    }}
                    onSaveAll={async () => {
                      await patchSettings(
                        {
                          gateways: {
                            tripayEnabled,
                            tripayProduction,
                            tripayApiKey: tripayApiKey || undefined,
                            tripayPrivateKey: tripayPrivateKey || undefined,
                            tripayMerchantCode,
                          },
                          paymentChannels: channelsState,
                          storeInfo: {
                            announcement: storeAnnouncement,
                            whatsappUrl: storeWhatsapp,
                            whatsappAdminLogin: storeWhatsappAdminLogin,
                            whatsappAdminGamepass: storeWhatsappAdminGamepass,
                            operatingHours: storeHours,
                            serviceAvailability: serviceAvail,
                          },
                        },
                        'Pengaturan Tripay dan informasi toko berhasil disimpan.'
                      );
                      setTripayApiKey('');
                      setTripayPrivateKey('');
                    }}
                  />
                  <div className="mt-4">
                    <AdminSchedulePanel
                      schedule={operatingSchedule}
                      saving={saving}
                      onChange={setOperatingSchedule}
                      onSave={() =>
                        patchSettings(
                          { operatingSchedule },
                          'Jadwal buka & tutup pembelian berhasil disimpan.'
                        )
                      }
                    />
                  </div>
                  {token && (
                    <div className="mt-4">
                      <AdminDirectQrisPanel
                        token={token}
                        onFeedback={setFeedback}
                      />
                    </div>
                  )}
                  </>
                )}
                {activeTab === 'whatsapp' && token && (
                  <AdminWhatsappPanel token={token} />
                )}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>

        {/* MOBILE FIXED BOTTOM TAB BAR */}
        <nav
          aria-label="Navigasi Cepat Admin Mobile"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-[#DCE5F2] bg-white/95 backdrop-blur-md lg:hidden"
        >
          <div className="mx-auto grid h-16 max-w-lg grid-cols-5 items-center px-1">
            {(
              [
                { id: 'orders', label: 'Pesanan', icon: Package },
                { id: 'reviews', label: 'Ulasan', icon: Star },
                { id: 'pricing', label: 'Harga', icon: Sliders },
                { id: 'items', label: 'Item', icon: Gamepad2 },
                { id: 'system', label: 'Sistem', icon: Settings2 },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active =
                item.id === 'system'
                  ? isSystemTabActive || mobileSheetOpen
                  : activeTab === item.id && !mobileSheetOpen;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === 'system') {
                      setMobileSheetOpen(true);
                    } else {
                      selectTab(item.id);
                    }
                  }}
                  className={`relative flex h-full flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${active ? 'text-[#003EE0]' : 'text-[#526075]'
                    }`}
                >
                  {active && (
                    <motion.span
                      layoutId="admin-mobile-tab-bar"
                      transition={{
                        type: 'spring',
                        stiffness: 440,
                        damping: 32,
                      }}
                      className="absolute top-0 h-[2.5px] w-9 rounded-full bg-[#0041E0]"
                    />
                  )}
                  <Icon className="h-5 w-5" />
                  <span className="text-xs font-semibold leading-tight">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* MOBILE IOS SLIDE-UP SYSTEM & ACCOUNT SHEET */}
        <AnimatePresence>
          {mobileSheetOpen && (
            <div className="fixed inset-0 z-50 lg:hidden">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                onClick={() => setMobileSheetOpen(false)}
                className="absolute inset-0 bg-[#0F172A]/45 backdrop-blur-xs"
              />
              <motion.div
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={{ type: 'spring', stiffness: 360, damping: 34 }}
                className="absolute inset-x-0 bottom-0 rounded-t-3xl border-t border-[#DCE5F2] bg-white px-5 pt-3 pb-7 shadow-[0_-12px_36px_rgba(15,23,42,0.16)]"
              >
                <div className="mx-auto mb-3.5 h-1.5 w-10 rounded-full bg-[#CBD5E1]" />

                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <h3 className="font-display text-base font-bold text-[#0F172A]">
                      Sistem & Pengaturan
                    </h3>
                    <p className="text-xs text-[#526075]">
                      Kelola pool akun Roblox, payment gateway, dan sesi admin.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileSheetOpen(false)}
                    aria-label="Tutup menu sistem"
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#DCE5F2] text-[#475569] cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => selectTab('promos')}
                    className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-3.5 text-left cursor-pointer ${activeTab === 'promos'
                      ? 'border-[#0041E0] bg-[#EFF6FF]'
                      : 'border-[#DCE5F2] bg-[#FAFBFD]'
                      }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-[#DCE5F2] text-[#0041E0]">
                        <Tag className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-display text-sm font-bold text-[#0F172A]">
                          Kode Promo
                        </p>
                        <p className="text-xs text-[#526075] truncate">
                          Buat diskon persen / nominal &amp; sinkron bot WA
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#526075]" />
                  </button>

                  <button
                    type="button"
                    onClick={() => selectTab('robux_stock')}
                    className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-3.5 text-left cursor-pointer ${activeTab === 'robux_stock'
                      ? 'border-[#0041E0] bg-[#EFF6FF]'
                      : 'border-[#DCE5F2] bg-[#FAFBFD]'
                      }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-[#DCE5F2] text-[#0041E0]">
                        <ShieldCheck className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-display text-sm font-bold text-[#0F172A]">
                          Stok Robux
                        </p>
                        <p className="text-xs text-[#526075] truncate">
                          {robuxStockAccounts.length > 0
                            ? `${robuxStockAccounts.filter(a => a.enabled).length} akun · ${formatRobux(totalStockBalance)} R$`
                            : 'Tambahkan akun Roblox dan saldo'}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#526075]" />
                  </button>

                  <button
                    type="button"
                    onClick={() => selectTab('gateways')}
                    className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-3.5 text-left cursor-pointer ${activeTab === 'gateways'
                      ? 'border-[#0041E0] bg-[#EFF6FF]'
                      : 'border-[#DCE5F2] bg-[#FAFBFD]'
                      }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-[#DCE5F2] text-[#0041E0]">
                        <CreditCard className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-display text-sm font-bold text-[#0F172A]">
                          Tripay & Toko
                        </p>
                        <p className="text-xs text-[#526075] truncate">
                          API keys, webhook, kanal bayar, dan info toko
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#526075]" />
                  </button>

                  <button
                    type="button"
                    onClick={() => selectTab('whatsapp')}
                    className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-3.5 text-left cursor-pointer ${activeTab === 'whatsapp'
                      ? 'border-[#0041E0] bg-[#EFF6FF]'
                      : 'border-[#DCE5F2] bg-[#FAFBFD]'
                      }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-[#DCE5F2] text-[#15803D]">
                        <MessageCircle className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-display text-sm font-bold text-[#0F172A]">
                          WhatsApp Bot
                        </p>
                        <p className="text-xs text-[#526075] truncate">
                          Pairing QR/Code, grup notifikasi, dan reply done
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#526075]" />
                  </button>

                  <div className="grid grid-cols-2 gap-2 pt-2">
                    <Link
                      href="/"
                      onClick={() => setMobileSheetOpen(false)}
                      className="flex h-11 items-center justify-center gap-2 rounded-xl border border-[#DCE5F2] bg-white text-xs font-semibold text-[#0F172A]"
                    >
                      <span>Lihat Toko</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>

                    <button
                      type="button"
                      onClick={() => {
                        setMobileSheetOpen(false);
                        setToken(null);
                      }}
                      className="flex h-11 items-center justify-center gap-2 rounded-xl bg-[#0F172A] text-xs font-semibold text-white cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Keluar Admin</span>
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
