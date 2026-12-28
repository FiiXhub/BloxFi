'use client';

import Image from 'next/image';
import { AnimatePresence, motion } from 'motion/react';
import {
  Clock,
  Gamepad2,
  ImagePlus,
  KeyRound,
  Loader2,
  Pencil,
  Plus,
  Save,
  Trash2,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { RobuxIcon } from '@/components/BrandIcons';
import { formatRobux } from '@/lib/pricing';
import type {
  GameCategory,
  GameItem,
  InstanBaseRates,
  ItemGameRateConfig,
  RateDisplayMode,
  RobuxPackage,
  ServiceType,
  UsernameBaseRates,
} from '@/lib/types';
import { ADMIN_EASE } from './admin-types';
import AdminCategoryManager from './AdminCategoryManager';
import LuxuryConfirmModal from './LuxuryConfirmModal';
import LuxurySelect from './LuxurySelect';

type PackageGroupKey = 'robux_username' | 'robux_5hari' | 'robux_instan';

interface AdminPricingPanelProps {
  usernameRates: UsernameBaseRates;
  gamepassRate: number;
  instanRates: InstanBaseRates;
  rateDisplayMode: RateDisplayMode;
  rateDisplayCustomText: string;
  packagesState: Record<PackageGroupKey, RobuxPackage[]>;
  serviceAvailability?: Record<ServiceType, boolean>;
  saving: boolean;
  onUsernameRatesChange: (next: UsernameBaseRates) => void;
  onGamepassRateChange: (next: number) => void;
  onInstanRatesChange: (next: InstanBaseRates) => void;
  onRateDisplayModeChange: (next: RateDisplayMode) => void;
  onRateDisplayCustomTextChange: (next: string) => void;
  onPackagesChange: (next: Record<PackageGroupKey, RobuxPackage[]>) => void;
  onToggleService?: (service: ServiceType) => Promise<void>;
  onPatchSettings: (
    payload: Record<string, unknown>,
    successMsg: string
  ) => Promise<void>;
}

const PACKAGE_TABS: Array<{ id: PackageGroupKey; label: string }> = [
  { id: 'robux_username', label: 'Via Username' },
  { id: 'robux_5hari', label: 'Pending 5 Hari' },
  { id: 'robux_instan', label: 'Via Login' },
];

function parseCleanInt(raw: string): number {
  const digits = raw.replace(/\D/g, '');
  return digits ? Number(digits) : 0;
}

export function AdminPricingPanel({
  usernameRates,
  gamepassRate,
  instanRates,
  rateDisplayMode,
  rateDisplayCustomText,
  packagesState,
  serviceAvailability,
  saving,
  onUsernameRatesChange,
  onGamepassRateChange,
  onInstanRatesChange,
  onRateDisplayModeChange,
  onRateDisplayCustomTextChange,
  onPackagesChange,
  onToggleService,
  onPatchSettings,
}: AdminPricingPanelProps) {
  const [pkgTab, setPkgTab] = useState<PackageGroupKey>('robux_username');
  const [addPkgOpen, setAddPkgOpen] = useState(false);
  const [newPkgRobux, setNewPkgRobux] = useState('');
  const [newPkgPrice, setNewPkgPrice] = useState('');
  const [newPkgCategory, setNewPkgCategory] = useState<'standard' | 'bundling'>('standard');
  const [confirmDeletePkg, setConfirmDeletePkg] = useState<RobuxPackage | null>(null);

  const estimatePriceForRobux = (robux: number): number => {
    if (!Number.isFinite(robux) || robux <= 0) return 0;
    if (pkgTab === 'robux_username') {
      const perR = (usernameRates.rate100 || 16000) / 100;
      return Math.max(500, Math.round(robux * perR));
    }
    if (pkgTab === 'robux_5hari') {
      const perR = (gamepassRate || 10500) / 100;
      return Math.max(500, Math.round(robux * perR));
    }
    const perR = (instanRates.rate500 || 76000) / 500;
    return Math.max(500, Math.round(robux * perR));
  };

  const handleAddPackage = async () => {
    const r = parseCleanInt(newPkgRobux);
    const p = parseCleanInt(newPkgPrice);
    if (r < 1 || p < 500) return;

    const idPrefix =
      pkgTab === 'robux_username' ? 'usr' : pkgTab === 'robux_5hari' ? 'gp5' : 'ins';
    const newPkg: RobuxPackage = {
      id: `${idPrefix}-${r}-${Date.now().toString(36).slice(-4)}`,
      robux: r,
      price: p,
      enabled: true,
      ...(pkgTab === 'robux_instan' ? { category: newPkgCategory } : {}),
    };

    const nextList = [...packagesState[pkgTab], newPkg].sort((a, b) => a.robux - b.robux);
    const nextPackages = { ...packagesState, [pkgTab]: nextList };
    onPackagesChange(nextPackages);
    setNewPkgRobux('');
    setNewPkgPrice('');
    setAddPkgOpen(false);
    await onPatchSettings(
      { packages: nextPackages },
      `Paket ${formatRobux(r)} Robux (Rp ${p.toLocaleString('id-ID')}) berhasil ditambahkan & langsung tampil di toko!`
    );
  };

  const handleDeletePackage = async (pkg: RobuxPackage) => {
    setConfirmDeletePkg(null);
    const nextList = packagesState[pkgTab].filter((item) => item.id !== pkg.id);
    const nextPackages = { ...packagesState, [pkgTab]: nextList };
    onPackagesChange(nextPackages);
    await onPatchSettings(
      { packages: nextPackages },
      `Paket ${formatRobux(pkg.robux)} Robux berhasil dihapus dari katalog.`
    );
  };

  return (
    <div className="space-y-4">
      {/* 3 Base Rate Control Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Via Username */}
        <motion.div
          whileHover={{ y: -2 }}
          transition={{ duration: 0.2, ease: ADMIN_EASE }}
          className="flex flex-col justify-between rounded-2xl blx-luxury-card p-4 sm:p-5"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#0041E0]">
                  <Zap className="h-4 w-4" />
                </span>
                <h3 className="font-display text-sm sm:text-[15px] font-bold text-[#0F172A]">
                  Rate Via Username
                </h3>
              </div>
              {serviceAvailability && onToggleService && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void onToggleService('robux_username')}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                    serviceAvailability.robux_username
                      ? 'bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]'
                      : 'bg-[#FEE2E2] text-[#B91C1C] border border-[#FCA5A5]'
                  }`}
                >
                  {serviceAvailability.robux_username ? 'Aktif' : 'Sold Out'}
                </button>
              )}
            </div>
            <p className="mt-1.5 text-xs text-[#526075]">
              Ubah base kelipatan lalu hitung ulang semua paket otomatis.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              {(
                [
                  ['rate25', '25 R$'],
                  ['rate50', '50 R$'],
                  ['rate100', '100 R$'],
                  ['rate500', '500 R$'],
                ] as const
              ).map(([field, label]) => (
                <div key={field}>
                  <label className="block text-xs font-semibold text-[#334155]">
                    {label}
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={usernameRates[field] === 0 ? '' : String(usernameRates[field])}
                    onChange={(e) =>
                      onUsernameRatesChange({
                        ...usernameRates,
                        [field]: parseCleanInt(e.target.value),
                      })
                    }
                    className="mt-1 h-10 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-3 font-mono text-sm text-[#0F172A] tabular-nums focus:border-[#0041E0] focus:bg-white focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            disabled={saving}
            onClick={() =>
              onPatchSettings(
                { usernameRates, recalcUsernamePackages: true },
                'Rate Robux Via Username dan seluruh paket berhasil diperbarui.'
              )
            }
            className="blx-sheen-btn mt-4 flex h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#002EB8] via-[#0041E0] to-[#0052D4] text-xs font-semibold text-white hover:brightness-105 disabled:opacity-60 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Terapkan & Hitung Ulang</span>
          </motion.button>
        </motion.div>

        {/* Pending 5 Hari */}
        <motion.div
          whileHover={{ y: -2 }}
          transition={{ duration: 0.2, ease: ADMIN_EASE }}
          className="flex flex-col justify-between rounded-2xl blx-luxury-card p-4 sm:p-5"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#0041E0]">
                  <Clock className="h-4 w-4" />
                </span>
                <h3 className="font-display text-sm sm:text-[15px] font-bold text-[#0F172A]">
                  Rate Pending 5 Hari
                </h3>
              </div>
              {serviceAvailability && onToggleService && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void onToggleService('robux_5hari')}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                    serviceAvailability.robux_5hari
                      ? 'bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]'
                      : 'bg-[#FEE2E2] text-[#B91C1C] border border-[#FCA5A5]'
                  }`}
                >
                  {serviceAvailability.robux_5hari ? 'Aktif' : 'Sold Out'}
                </button>
              )}
            </div>
            <p className="mt-1.5 text-xs text-[#526075]">
              Harga per 100 Robux bersih (pajak 30% Gamepass dihitung otomatis).
            </p>
            <div className="mt-4">
              <label className="block text-xs font-semibold text-[#334155]">
                Harga per 100 R$ (IDR)
              </label>
              <input
                type="text"
                inputMode="numeric"
                placeholder="16000"
                value={gamepassRate === 0 ? '' : String(gamepassRate)}
                onChange={(e) => onGamepassRateChange(parseCleanInt(e.target.value))}
                className="mt-1 h-10 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-3 font-mono text-sm text-[#0F172A] tabular-nums focus:border-[#0041E0] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            disabled={saving}
            onClick={() =>
              onPatchSettings(
                {
                  gamepassRatePer100: gamepassRate,
                  recalcGamepassPackages: true,
                },
                'Rate Robux Pending 5 Hari berhasil diperbarui.'
              )
            }
            className="blx-sheen-btn mt-4 flex h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#002EB8] via-[#0041E0] to-[#0052D4] text-xs font-semibold text-white hover:brightness-105 disabled:opacity-60 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Terapkan & Hitung Ulang</span>
          </motion.button>
        </motion.div>

        {/* Via Login */}
        <motion.div
          whileHover={{ y: -2 }}
          transition={{ duration: 0.2, ease: ADMIN_EASE }}
          className="flex flex-col justify-between rounded-2xl blx-luxury-card p-4 sm:p-5"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#0041E0]">
                  <KeyRound className="h-4 w-4" />
                </span>
                <h3 className="font-display text-sm sm:text-[15px] font-bold text-[#0F172A]">
                  Rate Via Login
                </h3>
              </div>
              {serviceAvailability && onToggleService && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void onToggleService('robux_instan')}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                    serviceAvailability.robux_instan
                      ? 'bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]'
                      : 'bg-[#FEE2E2] text-[#B91C1C] border border-[#FCA5A5]'
                  }`}
                >
                  {serviceAvailability.robux_instan ? 'Aktif' : 'Sold Out'}
                </button>
              )}
            </div>
            <p className="mt-1.5 text-xs text-[#526075]">
              Atur kelipatan 80 dan 500 R$ (otomatis menghitung paket bundling).
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-[#334155]">
                  80 R$
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="16000"
                  value={instanRates.rate80 === 0 ? '' : String(instanRates.rate80)}
                  onChange={(e) =>
                    onInstanRatesChange({
                      ...instanRates,
                      rate80: parseCleanInt(e.target.value),
                    })
                  }
                  className="mt-1 h-10 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-3 font-mono text-sm text-[#0F172A] tabular-nums focus:border-[#0041E0] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334155]">
                  500 R$
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="76000"
                  value={instanRates.rate500 === 0 ? '' : String(instanRates.rate500)}
                  onChange={(e) =>
                    onInstanRatesChange({
                      ...instanRates,
                      rate500: parseCleanInt(e.target.value),
                    })
                  }
                  className="mt-1 h-10 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-3 font-mono text-sm text-[#0F172A] tabular-nums focus:border-[#0041E0] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            disabled={saving}
            onClick={() =>
              onPatchSettings(
                { instanRates, recalcInstanPackages: true },
                'Rate Robux Via Login dan paket bundling berhasil diperbarui.'
              )
            }
            className="blx-sheen-btn mt-4 flex h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#002EB8] via-[#0041E0] to-[#0052D4] text-xs font-semibold text-white hover:brightness-105 disabled:opacity-60 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Terapkan & Hitung Ulang</span>
          </motion.button>
        </motion.div>
      </div>

      {/* Pengaturan Tampilan Rate Mulai di Beranda */}
      <div className="blx-3d-blue rounded-2xl p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex-1 space-y-2">
            <div>
              <h3 className="font-display text-sm sm:text-base font-bold text-[#0F172A]">
                Tampilan &ldquo;Rate Mulai&rdquo; di Halaman Beranda
              </h3>
              <p className="text-xs text-[#526075]">
                Pilih sumber harga yang ingin ditampilkan pada kotak Rate Mulai di Beranda agar selalu akurat dengan stok aktif.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <LuxurySelect
                value={rateDisplayMode}
                onChange={(val) => onRateDisplayModeChange(val as RateDisplayMode)}
                options={[
                  { value: 'auto', label: 'Otomatis (Layanan Aktif)' },
                  { value: 'robux_username_25', label: 'Via Username (per 25 R$)' },
                  { value: 'robux_username_100', label: 'Via Username (per 100 R$)' },
                  { value: 'robux_5hari', label: 'Pending 5 Hari (per 100 R$)' },
                  { value: 'robux_instan_80', label: 'Via Login (per 80 R$)' },
                  { value: 'robux_instan_500', label: 'Via Login (per 500 R$)' },
                  { value: 'custom', label: 'Teks Custom Sendiri' },
                ]}
              />
              {rateDisplayMode === 'custom' && (
                <input
                  type="text"
                  value={rateDisplayCustomText}
                  onChange={(e) => onRateDisplayCustomTextChange(e.target.value)}
                  placeholder="Cth: Mulai Rp 4.500 · Promo!"
                  className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A] focus:border-[#0041E0] focus:outline-none"
                />
              )}
            </div>
          </div>
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            disabled={saving}
            onClick={() =>
              onPatchSettings(
                { rateDisplayMode, rateDisplayCustomText },
                'Pengaturan tampilan Rate Mulai di Beranda berhasil disimpan.'
              )
            }
            className="blx-sheen-btn inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#002EB8] via-[#0041E0] to-[#0052D4] px-4 text-xs font-semibold text-white hover:brightness-105 disabled:opacity-60 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Simpan Rate Mulai</span>
          </motion.button>
        </div>
      </div>

      {/* Fine-tune Individual Packages with Clean Animated Sub-Tabs */}
      <div className="rounded-2xl blx-luxury-card p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-display text-base font-bold text-[#0F172A]">
              Penyesuaian Harga Paket Satuan
            </h3>
            <p className="text-xs text-[#526075]">
              Edit nominal spesifik atau aktif/nonaktifkan paket per kategori.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              disabled={saving}
              onClick={() => setAddPkgOpen(true)}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#003BFF] px-4 text-xs font-extrabold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tambah Paket</span>
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              disabled={saving}
              onClick={() =>
                onPatchSettings(
                  { packages: packagesState },
                  'Daftar harga satuan semua layanan berhasil disimpan.'
                )
              }
              className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#0F172A] px-4 text-xs font-semibold text-white hover:bg-[#1E293B] disabled:opacity-60 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Simpan Semua Paket</span>
            </motion.button>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="mt-4 grid grid-cols-3 gap-1 rounded-xl border border-[#DCE4F0] bg-[#F4F7FB] p-1">
          {PACKAGE_TABS.map((tab) => {
            const active = pkgTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPkgTab(tab.id)}
                className={`relative h-9 rounded-lg px-2 text-xs font-semibold transition-colors cursor-pointer ${
                  active ? 'text-white' : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="admin-pkg-subtab"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-gradient-to-r from-[#002EB8] via-[#0041E0] to-[#0052D4]"
                  />
                )}
                <span className="relative z-10 truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Active Package Grid */}
        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {packagesState[pkgTab].map((pkg, idx) => (
            <div
              key={pkg.id}
              className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition-colors ${
                pkg.enabled
                  ? 'border-[#DCE4F0] bg-[#FAFBFD]'
                  : 'border-[#E2E8F0] bg-[#F8FAFC] opacity-70'
              }`}
            >
              <label className="flex items-center gap-2 text-xs font-mono font-bold text-[#0F172A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={pkg.enabled}
                  onChange={(e) => {
                    const next = { ...packagesState };
                    next[pkgTab] = next[pkgTab].map((item, i) =>
                      i === idx ? { ...item, enabled: e.target.checked } : item
                    );
                    onPackagesChange(next);
                  }}
                  className="h-4 w-4 accent-[#0041E0]"
                />
                <RobuxIcon className="h-3.5 w-3.5 text-[#0041E0]" />
                <span className="tabular-nums">{formatRobux(pkg.robux)}</span>
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label={`Harga ${pkg.robux} Robux`}
                  value={pkg.price === 0 ? '' : String(pkg.price)}
                  onChange={(e) => {
                    const next = { ...packagesState };
                    next[pkgTab] = next[pkgTab].map((item, i) =>
                      i === idx
                        ? { ...item, price: parseCleanInt(e.target.value) }
                        : item
                    );
                    onPackagesChange(next);
                  }}
                  className="h-9 w-24 sm:w-28 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-right font-mono text-xs text-[#0F172A] tabular-nums focus:border-[#0041E0] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setConfirmDeletePkg(pkg)}
                  title={`Hapus paket ${formatRobux(pkg.robux)} Robux`}
                  className="flex h-9 w-8 shrink-0 items-center justify-center rounded-lg border border-red-200 bg-red-50/70 text-red-600 hover:bg-red-100 transition cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Modal Tambah Paket Robux Baru */}
      <AnimatePresence>
        {addPkgOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
            onClick={() => setAddPkgOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-3xl border border-blue-200 bg-white p-5 sm:p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-display text-base font-extrabold text-slate-900">
                    Tambah Paket Robux Baru
                  </h4>
                  <p className="text-xs text-slate-500">
                    Kategori:{' '}
                    <strong className="text-[#003BFF]">
                      {PACKAGE_TABS.find((t) => t.id === pkgTab)?.label}
                    </strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAddPkgOpen(false)}
                  className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Jumlah Robux (R$)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={newPkgRobux}
                    onChange={(e) => {
                      const clean = e.target.value.replace(/\D/g, '');
                      setNewPkgRobux(clean);
                      const num = parseInt(clean, 10);
                      if (num > 0) {
                        setNewPkgPrice(String(estimatePriceForRobux(num)));
                      }
                    }}
                    placeholder="Contoh: 250, 750, 1200"
                    className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 font-mono text-sm font-bold text-slate-900 focus:border-[#003BFF] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Harga Jual (Rp) — otomatis terisi dari rate, bisa diubah bebas
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={newPkgPrice}
                    onChange={(e) => setNewPkgPrice(e.target.value.replace(/\D/g, ''))}
                    placeholder="Contoh: 38000"
                    className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 font-mono text-sm font-bold text-slate-900 focus:border-[#003BFF] focus:bg-white focus:outline-none"
                  />
                </div>

                {pkgTab === 'robux_instan' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Tipe Paket Via Login
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {(['standard', 'bundling'] as const).map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setNewPkgCategory(cat)}
                          className={`rounded-xl border py-2 text-xs font-bold transition cursor-pointer ${
                            newPkgCategory === cat
                              ? 'border-[#003BFF] bg-blue-50 text-[#003BFF]'
                              : 'border-slate-200 bg-white text-slate-600'
                          }`}
                        >
                          {cat === 'standard' ? 'Reguler' : 'Bundling Hemat'}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddPkgOpen(false)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={saving || parseCleanInt(newPkgRobux) < 1 || parseCleanInt(newPkgPrice) < 500}
                  onClick={() => void handleAddPackage()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#003BFF] px-5 py-2.5 text-xs font-extrabold text-white shadow-md shadow-blue-600/25 hover:bg-blue-700 disabled:opacity-45 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Simpan & Tampilkan di Toko
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <LuxuryConfirmModal
        open={Boolean(confirmDeletePkg)}
        title={`Hapus Paket ${confirmDeletePkg ? formatRobux(confirmDeletePkg.robux) : ''} Robux?`}
        message="Paket nominal ini akan dihapus dari katalog toko secara real-time."
        confirmLabel="Ya, Hapus Paket"
        variant="danger"
        onConfirm={() => {
          if (confirmDeletePkg) void handleDeletePackage(confirmDeletePkg);
        }}
        onCancel={() => setConfirmDeletePkg(null)}
      />
    </div>
  );
}

interface AdminItemsPanelProps {
  token: string;
  categories: GameCategory[];
  itemGameRate: ItemGameRateConfig;
  itemsState: GameItem[];
  newItem: {
    game: string;
    name: string;
    description: string;
    robuxValue: string;
    price: string;
    deliveryMethod: GameItem['deliveryMethod'];
    imageUrl: string;
  };
  saving: boolean;
  uploadingTarget: string | null;
  onCategoriesChange: (next: GameCategory[], syncedItems?: GameItem[]) => void;
  onItemGameRateChange: (next: ItemGameRateConfig) => void;
  onSaveItemRate: (recalcAll: boolean) => Promise<void>;
  onFeedback: (fb: { type: 'success' | 'error'; text: string }) => void;
  onNewItemChange: (next: AdminItemsPanelProps['newItem']) => void;
  onItemsChange: (next: GameItem[]) => void;
  onUploadImage: (file: File, target: 'new' | string) => Promise<void>;
  onAddGameItem: () => void;
  onSaveCatalog: () => Promise<void>;
  onSaveEditedItems?: (nextItems: GameItem[]) => Promise<void>;
}

export function AdminItemsPanel({
  token,
  categories,
  itemGameRate,
  itemsState,
  newItem,
  saving,
  uploadingTarget,
  onCategoriesChange,
  onItemGameRateChange,
  onSaveItemRate,
  onFeedback,
  onNewItemChange,
  onItemsChange,
  onUploadImage,
  onAddGameItem,
  onSaveCatalog,
  onSaveEditedItems,
}: AdminItemsPanelProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<GameItem | null>(null);
  const [subTab, setSubTab] = useState<'categories' | 'catalog'>('categories');
  const [filterCategory, setFilterCategory] = useState<string>('Semua');

  const activeRate =
    itemGameRate.pricingMode === 'regional'
      ? itemGameRate.regionalRatePerRobux
      : itemGameRate.ratePerRobux;

  // Filter chip HANYA menampilkan kategori/game yang benar-benar ada di DB (bukan default newItem)
  const categoryOptions = Array.from(
    new Set([
      ...categories.map((c) => c.name),
      ...itemsState.map((i) => i.game),
    ])
  ).filter(Boolean);

  const visibleItems =
    filterCategory === 'Semua'
      ? itemsState
      : itemsState.filter(
          (i) => i.game.trim().toLowerCase() === filterCategory.toLowerCase()
        );

  return (
    <div className="space-y-4">
      {/* Sub-Tabs: Kategori & Rate vs Katalog Item */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#93C5FD] bg-white/80 p-1.5 backdrop-blur-xs">
        <button
          type="button"
          onClick={() => setSubTab('categories')}
          className={`flex-1 sm:flex-none rounded-xl px-4 py-2.5 font-display text-xs font-extrabold transition-all cursor-pointer ${
            subTab === 'categories'
              ? 'bg-gradient-to-r from-[#003BFF] to-[#0070F3] text-white shadow-sm'
              : 'text-[#475569] hover:text-[#0F172A]'
          }`}
        >
          Kategori Game &amp; Rate ({categories.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('catalog')}
          className={`flex-1 sm:flex-none rounded-xl px-4 py-2.5 font-display text-xs font-extrabold transition-all cursor-pointer ${
            subTab === 'catalog'
              ? 'bg-gradient-to-r from-[#003BFF] to-[#0070F3] text-white shadow-sm'
              : 'text-[#475569] hover:text-[#0F172A]'
          }`}
        >
          Katalog Item ({itemsState.length})
        </button>
      </div>

      {subTab === 'categories' && (
        <AdminCategoryManager
          token={token}
          categories={categories}
          itemsState={itemsState}
          itemGameRate={itemGameRate}
          saving={saving}
          onCategoriesChange={onCategoriesChange}
          onItemGameRateChange={onItemGameRateChange}
          onSaveItemRate={onSaveItemRate}
          onFeedback={onFeedback}
        />
      )}

      {/* Edit Item Popup Modal */}
      <AnimatePresence>
        {editingItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setEditingItem(null)}
              className="absolute inset-0 bg-[#0F172A]/55 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.2, ease: ADMIN_EASE }}
              className="relative z-10 w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-4 sm:p-5 shadow-2xl border border-[#93C5FD]"
            >
              <div className="flex items-center justify-between border-b border-[#EEF2F7] pb-3">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#0041E0]">
                    <Pencil className="h-4 w-4" />
                  </span>
                  <h3 className="font-display text-base font-bold text-[#0F172A]">
                    Edit Item Game
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCE4F0] text-[#475569] hover:text-[#0F172A] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#334155]">
                    Kategori / Nama Game Roblox
                  </label>
                  <LuxurySelect
                    value={editingItem.game}
                    onChange={(val) => setEditingItem({ ...editingItem, game: val })}
                    options={Array.from(new Set([...categoryOptions, editingItem.game]))
                      .filter(Boolean)
                      .map((c) => ({ value: c, label: c }))}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155]">
                    Nama Item / Gamepass
                  </label>
                  <input
                    type="text"
                    value={editingItem.name}
                    onChange={(e) =>
                      setEditingItem({ ...editingItem, name: e.target.value })
                    }
                    className="mt-1 h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-3.5 text-sm font-semibold text-[#0F172A] focus:border-[#0041E0] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155]">
                    Deskripsi Singkat
                  </label>
                  <input
                    type="text"
                    value={editingItem.description}
                    onChange={(e) =>
                      setEditingItem({ ...editingItem, description: e.target.value })
                    }
                    className="mt-1 h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-3.5 text-sm text-[#0F172A] focus:border-[#0041E0] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#334155]">
                    Metode Pengiriman
                  </label>
                  <LuxurySelect
                    value={editingItem.deliveryMethod}
                    onChange={(val) =>
                      setEditingItem({
                        ...editingItem,
                        deliveryMethod: val as GameItem['deliveryMethod'],
                      })
                    }
                    options={[
                      { value: 'gift_ingame', label: 'Gift In-Game' },
                      { value: 'trade', label: 'Via Trade' },
                      { value: 'private_server', label: 'Private Server' },
                    ]}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#334155]">
                      Nilai Robux (× Rp {activeRate})
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={editingItem.robuxValue === 0 ? '' : String(editingItem.robuxValue)}
                      onChange={(e) => {
                        const rv = parseCleanInt(e.target.value);
                        setEditingItem({
                          ...editingItem,
                          robuxValue: rv,
                          ...(rv > 0 && activeRate > 0
                            ? { price: Math.round(rv * activeRate) }
                            : {}),
                        });
                      }}
                      className="mt-1 h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-3 font-mono text-sm font-bold text-[#0F172A] tabular-nums focus:border-[#0041E0] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#334155]">
                      Harga (IDR)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={editingItem.price === 0 ? '' : String(editingItem.price)}
                      onChange={(e) =>
                        setEditingItem({
                          ...editingItem,
                          price: parseCleanInt(e.target.value),
                        })
                      }
                      className="mt-1 h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-3 font-mono text-sm font-bold text-[#0F172A] tabular-nums focus:border-[#0041E0] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155]">
                    Tambahan Terjual / Riwayat Lama (Opsional)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="0 (hanya hitung transaksi real website)"
                    value={
                      editingItem.soldCountOffset && editingItem.soldCountOffset > 0
                        ? String(editingItem.soldCountOffset)
                        : ''
                    }
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        soldCountOffset: parseCleanInt(e.target.value),
                      })
                    }
                    className="mt-1 h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-3 font-mono text-sm font-bold text-[#0F172A] tabular-nums focus:border-[#0041E0] focus:bg-white focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-[#526075]">
                    Total tampil di toko = Tambahan ini + Penjualan real otomatis dari order website.
                  </p>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingItem(null)}
                    className="h-10 rounded-xl border border-[#CBD5E1] bg-white px-4 text-xs font-semibold text-[#334155] cursor-pointer"
                  >
                    Batal
                  </button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    disabled={saving || !editingItem.name.trim()}
                    onClick={async () => {
                      const nextItems = itemsState.map((it) =>
                        it.id === editingItem.id
                          ? {
                              ...editingItem,
                              name: editingItem.name.trim(),
                              description: editingItem.description.trim(),
                              robuxValue: Math.max(1, editingItem.robuxValue),
                              price: Math.max(500, editingItem.price),
                            }
                          : it
                      );
                      onItemsChange(nextItems);
                      setEditingItem(null);
                      if (onSaveEditedItems) {
                        await onSaveEditedItems(nextItems);
                      }
                    }}
                    className="blx-sheen-btn inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#002EB8] via-[#0041E0] to-[#0052D4] px-5 text-xs font-bold text-white hover:brightness-105 disabled:opacity-60 cursor-pointer"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>Simpan Perubahan</span>
                  </motion.button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Add Item Popup Modal */}
      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setModalOpen(false)}
              className="absolute inset-0 bg-[#0F172A]/50 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.2, ease: ADMIN_EASE }}
              className="relative z-10 w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-4 sm:p-5 shadow-2xl border border-[#DCE4F0]"
            >
              <div className="flex items-center justify-between border-b border-[#EEF2F7] pb-3">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#0041E0]">
                    <Gamepad2 className="h-4 w-4" />
                  </span>
                  <h3 className="font-display text-base font-bold text-[#0F172A]">
                    Tambah Item Game Baru
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCE4F0] text-[#475569] hover:text-[#0F172A] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 space-y-3">
          {/* Banner Image Uploader for New Item */}
          <div>
            <label className="block text-xs font-semibold text-[#334155]">
              Gambar Banner Item (PNG / JPG / WebP, maks 3 MB)
            </label>
            <div className="mt-1.5 overflow-hidden rounded-xl border border-dashed border-[#94B5FF] bg-[#F8FAFD]">
              {newItem.imageUrl ? (
                <div className="relative aspect-[16/10] w-full bg-[#0F172A]">
                  <Image
                    src={newItem.imageUrl}
                    alt="Preview gambar item baru"
                    fill
                    sizes="360px"
                    className="object-cover"
                    referrerPolicy="no-referrer"
                  />
                  <button
                    type="button"
                    onClick={() => onNewItemChange({ ...newItem, imageUrl: '' })}
                    aria-label="Hapus preview gambar"
                    className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-lg bg-[#0F172A]/80 text-white hover:bg-[#DC2626] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <label className="flex aspect-[16/10] w-full flex-col items-center justify-center gap-1.5 px-4 text-center cursor-pointer hover:bg-[#EFF6FF]/60 transition-colors">
                  {uploadingTarget === 'new' ? (
                    <>
                      <Loader2 className="h-6 w-6 animate-spin text-[#0041E0]" />
                      <span className="text-xs font-semibold text-[#003EE0]">
                        Mengunggah gambar...
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#0041E0]">
                        <ImagePlus className="h-5 w-5" />
                      </span>
                      <span className="text-xs font-semibold text-[#0F172A]">
                        Klik untuk unggah gambar item
                      </span>
                      <span className="text-xs text-[#526075]">
                        Rasio 16:10 direkomendasikan
                      </span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={uploadingTarget !== null}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) {
                        void onUploadImage(file, 'new');
                      }
                    }}
                    className="sr-only"
                  />
                </label>
              )}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#334155]">
              Kategori / Nama Game Roblox
            </label>
            {categoryOptions.length > 0 ? (
              <LuxurySelect
                value={newItem.game || categoryOptions[0]}
                onChange={(val) => onNewItemChange({ ...newItem, game: val })}
                options={categoryOptions.map((c) => ({ value: c, label: c }))}
              />
            ) : (
              <input
                type="text"
                value={newItem.game}
                onChange={(e) =>
                  onNewItemChange({ ...newItem, game: e.target.value })
                }
                placeholder="Contoh: Blox Fruits"
                className="mt-1 h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-3.5 text-sm text-[#0F172A] placeholder:text-[#5B6B82] focus:border-[#0041E0] focus:bg-white focus:outline-none"
              />
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155]">
              Nama Item / Gamepass
            </label>
            <input
              type="text"
              value={newItem.name}
              onChange={(e) =>
                onNewItemChange({ ...newItem, name: e.target.value })
              }
              placeholder="Contoh: Permanent Buddha"
              className="mt-1 h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-3.5 text-sm text-[#0F172A] placeholder:text-[#5B6B82] focus:border-[#0041E0] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155]">
              Deskripsi Singkat
            </label>
            <input
              type="text"
              value={newItem.description}
              onChange={(e) =>
                onNewItemChange({ ...newItem, description: e.target.value })
              }
              placeholder="Gift langsung in-game"
              className="mt-1 h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-3.5 text-sm text-[#0F172A] placeholder:text-[#5B6B82] focus:border-[#0041E0] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#334155]">
              Metode Pengiriman
            </label>
            <LuxurySelect
              value={newItem.deliveryMethod}
              onChange={(val) =>
                onNewItemChange({
                  ...newItem,
                  deliveryMethod: val as GameItem['deliveryMethod'],
                })
              }
              options={[
                { value: 'gift_ingame', label: 'Gift In-Game' },
                { value: 'trade', label: 'Via Trade' },
                { value: 'private_server', label: 'Private Server' },
              ]}
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-[#334155]">
                Nilai Robux (otomatis × Rp {activeRate})
              </label>
              <input
                type="number"
                value={newItem.robuxValue}
                onChange={(e) => {
                  const rv = e.target.value;
                  const num = Number(rv);
                  onNewItemChange({
                    ...newItem,
                    robuxValue: rv,
                    ...(num > 0 && activeRate > 0
                      ? { price: String(Math.round(num * activeRate)) }
                      : {}),
                  });
                }}
                className="mt-1 h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-3 font-mono text-sm text-[#0F172A] tabular-nums focus:border-[#0041E0] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155]">
                Harga (IDR)
              </label>
              <input
                type="number"
                value={newItem.price}
                onChange={(e) =>
                  onNewItemChange({ ...newItem, price: e.target.value })
                }
                className="mt-1 h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-3 font-mono text-sm text-[#0F172A] tabular-nums focus:border-[#0041E0] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  disabled={saving || uploadingTarget !== null}
                  onClick={() => {
                    onAddGameItem();
                    setModalOpen(false);
                  }}
                  className="blx-sheen-btn flex h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#002EB8] via-[#0041E0] to-[#0052D4] text-xs font-semibold text-white hover:brightness-105 disabled:opacity-60 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>Tambahkan ke Katalog</span>
                </motion.button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Active Catalog List (Full Width) */}
      {subTab === 'catalog' && (
      <div className="rounded-2xl blx-luxury-card p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#EEF2F7] pb-3.5">
          <div>
            <h3 className="font-display text-base font-bold text-[#0F172A]">
              Katalog Item Aktif ({visibleItems.length})
            </h3>
            <p className="text-xs text-[#526075]">
              Unggah gambar banner item, atur harga IDR (Rate aktif: Rp {activeRate}/R$), kontrol stok, lalu klik Simpan.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                if (!newItem.game && categoryOptions.length > 0) {
                  onNewItemChange({ ...newItem, game: categoryOptions[0] });
                }
                setModalOpen(true);
              }}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#0047FF] px-3.5 text-xs font-semibold text-white hover:brightness-105 cursor-pointer shadow-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Item Game</span>
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              disabled={saving || uploadingTarget !== null}
              onClick={onSaveCatalog}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#0F172A] px-3.5 text-xs font-semibold text-white hover:bg-[#1E293B] disabled:opacity-60 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Simpan</span>
            </motion.button>
          </div>
        </div>

        {/* Category Filter Chips */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {['Semua', ...categoryOptions].map((catName) => (
            <button
              key={catName}
              type="button"
              onClick={() => setFilterCategory(catName)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                filterCategory === catName
                  ? 'bg-[#0047FF] text-white shadow-xs'
                  : 'border border-[#93C5FD] bg-white/80 text-[#334155] hover:bg-white'
              }`}
            >
              {catName}
            </button>
          ))}
        </div>

        <div className="mt-3.5 grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {visibleItems.map((item) => {
            const idx = itemsState.findIndex((x) => x.id === item.id);
            const isUploadingThis = uploadingTarget === item.id;
            return (
              <div
                key={item.id}
                className="blx-3d-blue flex flex-col justify-between gap-2.5 rounded-2xl p-3 transition-all hover:-translate-y-0.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {/* 16:10 Thumbnail Preview */}
                  <div className="relative h-14 w-22 shrink-0 overflow-hidden rounded-lg border border-[#DCE4F0] bg-gradient-to-br from-[#0D1E4A] via-[#0033B8] to-[#0057E7]">
                    {item.imageUrl ? (
                      <Image
                        src={item.imageUrl}
                        alt={item.name}
                        fill
                        sizes="88px"
                        className="object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-white/90">
                        <Gamepad2 className="h-5 w-5" />
                      </div>
                    )}
                    {isUploadingThis && (
                      <div className="absolute inset-0 flex items-center justify-center bg-[#0F172A]/60">
                        <Loader2 className="h-4 w-4 animate-spin text-white" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#003EE0] truncate">
                      {item.game} · {formatRobux(item.robuxValue)} R$ · Terjual {item.soldCount ?? item.soldCountOffset ?? 0}
                    </p>
                    <p className="font-display text-sm font-bold text-[#0F172A] truncate">
                      {item.name}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <label className="inline-flex h-7 items-center gap-1 rounded-md border border-[#BFDBFE] bg-white px-2 text-xs font-semibold text-[#003EE0] hover:bg-[#EFF6FF] cursor-pointer">
                        <Upload className="h-3 w-3" />
                        <span>
                          {item.imageUrl ? 'Ganti Gambar' : 'Upload Gambar'}
                        </span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          disabled={uploadingTarget !== null}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (file) {
                              void onUploadImage(file, item.id);
                            }
                          }}
                          className="sr-only"
                        />
                      </label>
                      {item.imageUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            onItemsChange(
                              itemsState.map((x, i) =>
                                i === idx ? { ...x, imageUrl: null } : x
                              )
                            )
                          }
                          className="inline-flex h-7 items-center gap-1 rounded-md border border-[#DCE4F0] bg-white px-2 text-xs font-medium text-[#526075] hover:border-[#FECACA] hover:text-[#DC2626] cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                          <span>Hapus Foto</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-[1fr_auto_auto] items-center gap-2 sm:flex sm:shrink-0">
                  <div className="relative">
                    <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-[#64748B]">
                      Rp
                    </span>
                    <input
                      type="number"
                      aria-label={`Harga ${item.name}`}
                      value={item.price}
                      onChange={(e) =>
                        onItemsChange(
                          itemsState.map((x, i) =>
                            i === idx
                              ? { ...x, price: Number(e.target.value) }
                              : x
                          )
                        )
                      }
                      className="h-10 w-full sm:w-32 rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] pl-8 pr-2.5 text-right font-mono text-xs font-semibold text-[#0F172A] tabular-nums focus:border-[#0041E0] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onItemsChange(
                        itemsState.map((x, i) =>
                          i === idx ? { ...x, inStock: !x.inStock } : x
                        )
                      )
                    }
                    className={`h-10 rounded-xl border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                      item.inStock
                        ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                        : 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
                    }`}
                  >
                    {item.inStock ? 'Stok Ada' : 'Habis'}
                  </button>
                  <button
                    type="button"
                    aria-label={`Edit ${item.name}`}
                    onClick={() => setEditingItem({ ...item })}
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#93C5FD] bg-white text-[#0047FF] hover:bg-[#EFF6FF] cursor-pointer"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Hapus ${item.name}`}
                    onClick={() =>
                      onItemsChange(itemsState.filter((_, i) => i !== idx))
                    }
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#FECACA] bg-white text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      )}
    </div>
  );
}
