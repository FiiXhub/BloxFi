'use client';

import { motion } from 'motion/react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Info,
  Loader2,
  PlugZap,
  Plus,
  Power,
  RefreshCw,
  Save,
  Settings,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { formatRobux } from '@/lib/pricing';
import type { PaymentChannel, ServiceType } from '@/lib/types';
import type { AdminDashboardData } from './admin-types';

type PoolItem = AdminDashboardData['settings']['robloxPool'][number];

interface AdminRobloxPanelProps {
  robloxAccount: AdminDashboardData['settings']['robloxAccount'];
  robloxPool: PoolItem[];
  robloxCookieInput: string;
  robloxGroupId: string;
  autoDispatchOnPaid: boolean;
  maxAutoDispatchRobux: string;
  saving: boolean;
  checkingRoblox: boolean;
  poolBusyId: string | null;
  onCookieInputChange: (v: string) => void;
  onGroupIdChange: (v: string) => void;
  onAutoDispatchChange: (v: boolean) => void;
  onMaxAutoDispatchChange: (v: string) => void;
  onSaveRoblox: () => Promise<void>;
  onClearCookie: () => Promise<void>;
  onCheckRoblox: () => Promise<void>;
  onAddPoolAccount: (payload: {
    label: string;
    groupId: string;
    cookie: string;
  }) => Promise<boolean>;
  onAddPoolAccountManual: (payload: {
    label: string;
    groupId: string;
    username: string;
    userId: number | null;
    initialBalance: number;
  }) => Promise<boolean>;
  onCheckPoolAccount: (id?: string) => Promise<void>;
  onTogglePoolAccount: (id: string, enabled: boolean) => Promise<void>;
  onUpdatePoolAccount: (
    id: string,
    label: string,
    groupId: string
  ) => Promise<void>;
  onDeletePoolAccount: (id: string) => Promise<void>;
}

function PoolAccountRow({
  account,
  busy,
  onCheck,
  onToggle,
  onUpdate,
  onDelete,
}: {
  account: PoolItem;
  busy: boolean;
  onCheck: (id: string) => Promise<void>;
  onToggle: (id: string, enabled: boolean) => Promise<void>;
  onUpdate: (id: string, label: string, groupId: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [labelEdit, setLabelEdit] = useState(account.label);
  const [groupEdit, setGroupEdit] = useState(account.groupId);
  const isDirty =
    labelEdit.trim() !== account.label || groupEdit.trim() !== account.groupId;

  return (
    <div
      className={`rounded-xl border p-3.5 sm:p-4 transition-colors ${
        account.enabled
          ? 'border-[#DCE4F0] bg-[#FAFBFD]'
          : 'border-[#E2E8F0] bg-[#F8FAFC] opacity-75'
      }`}
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-display text-sm font-bold text-[#0F172A]">
              {account.accountUsername
                ? `@${account.accountUsername}`
                : account.label}
            </span>
            <span
              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${
                account.enabled
                  ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                  : 'border-[#E2E8F0] bg-white text-[#526075]'
              }`}
            >
              {account.enabled ? 'Aktif' : 'Jeda'}
            </span>
            {account.isPremium && (
              <span className="inline-flex items-center rounded-md border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-0.5 text-xs font-semibold text-[#003EE0]">
                Premium
              </span>
            )}
            <span className="font-mono text-xs font-bold text-[#003EE0] tabular-nums">
              {account.accountBalance !== null
                ? `${formatRobux(account.accountBalance)} R$`
                : 'Belum dicek'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#526075]">
            <span>Label: {account.label}</span>
            <span>·</span>
            <span>
              Group ID: {account.groupId ? account.groupId : 'Ikut Global'}
            </span>
            {account.lastUsedAt && (
              <>
                <span>·</span>
                <span>
                  Terakhir kirim:{' '}
                  {new Date(account.lastUsedAt).toLocaleString('id-ID')}
                </span>
              </>
            )}
            {account.lastCheckedAt && (
              <>
                <span>·</span>
                <span>
                  Dicek:{' '}
                  {new Date(account.lastCheckedAt).toLocaleString('id-ID')}
                </span>
              </>
            )}
          </div>

          {account.lastError && (
            <p className="inline-flex items-center gap-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1 text-xs font-medium text-[#991B1B]">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{account.lastError}</span>
            </p>
          )}
          {!account.hasCookie && (
            <p className="inline-flex items-center gap-1.5 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-1 text-xs font-medium text-[#92400E]">
              <span>👤 Akun manual — pengiriman via Roblox Game Client + Mark as Sent</span>
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {account.hasCookie && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void onCheck(account.id)}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-3 text-xs font-semibold text-[#003EE0] hover:bg-[#DBEAFE] disabled:opacity-50 cursor-pointer"
          >
            {busy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            <span>Cek Saldo</span>
          </button>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={() => void onToggle(account.id, !account.enabled)}
            className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold disabled:opacity-50 cursor-pointer ${
              account.enabled
                ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309] hover:bg-[#FEF3C7]'
                : 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D] hover:bg-[#DCFCE7]'
            }`}
          >
            <Power className="h-3.5 w-3.5" />
            <span>{account.enabled ? 'Jeda' : 'Aktifkan'}</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => void onDelete(account.id)}
            aria-label={`Hapus ${account.label}`}
            className="inline-flex h-10 items-center justify-center rounded-xl border border-[#FECACA] bg-white px-3 text-xs font-semibold text-[#DC2626] hover:bg-[#FEF2F2] disabled:opacity-50 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Inline Label & Group ID Editor */}
      <div className="mt-3 grid grid-cols-1 gap-2 border-t border-[#E8EEF6] pt-3 sm:grid-cols-12 sm:items-center">
        <div className="sm:col-span-5">
          <input
            type="text"
            value={labelEdit}
            onChange={(e) => setLabelEdit(e.target.value)}
            placeholder="Label akun (misal: Akun Utama 1)"
            className="h-10 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A] placeholder:text-[#5B6B82] focus:border-[#0041E0] focus:outline-none"
          />
        </div>
        <div className="sm:col-span-5">
          <input
            type="text"
            value={groupEdit}
            onChange={(e) => setGroupEdit(e.target.value)}
            placeholder="Group ID Payout khusus (opsional)"
            className="h-10 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 font-mono text-xs text-[#0F172A] placeholder:text-[#5B6B82] focus:border-[#0041E0] focus:outline-none"
          />
        </div>
        <div className="sm:col-span-2">
          <button
            type="button"
            disabled={busy || !isDirty}
            onClick={() => void onUpdate(account.id, labelEdit, groupEdit)}
            className="inline-flex h-10 w-full items-center justify-center gap-1 rounded-lg bg-[#0F172A] px-3 text-xs font-semibold text-white hover:bg-[#1E293B] disabled:opacity-40 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Simpan</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function AdminRobloxPanel({
  robloxAccount,
  robloxPool,
  robloxCookieInput,
  robloxGroupId,
  autoDispatchOnPaid,
  maxAutoDispatchRobux,
  saving,
  checkingRoblox,
  poolBusyId,
  onCookieInputChange,
  onGroupIdChange,
  onAutoDispatchChange,
  onMaxAutoDispatchChange,
  onSaveRoblox,
  onClearCookie,
  onCheckRoblox,
  onAddPoolAccount,
  onAddPoolAccountManual,
  onCheckPoolAccount,
  onTogglePoolAccount,
  onUpdatePoolAccount,
  onDeletePoolAccount,
}: AdminRobloxPanelProps) {
  const [poolLabel, setPoolLabel] = useState('');
  const [poolGroupId, setPoolGroupId] = useState('');
  const [poolCookie, setPoolCookie] = useState('');
  const [addingPool, setAddingPool] = useState(false);

  // Manual add state
  const [addMode, setAddMode] = useState<'cookie' | 'manual'>('manual');
  const [manualUsername, setManualUsername] = useState('');
  const [manualUserId, setManualUserId] = useState('');
  const [manualBalance, setManualBalance] = useState('0');

  const enabledPool = robloxPool.filter((a) => a.enabled);
  const totalPoolBalance = enabledPool.reduce(
    (sum, a) => sum + (a.accountBalance ?? 0),
    0
  );

  async function handleAddPoolSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAddingPool(true);
    try {
      if (addMode === 'manual') {
        const uid = manualUserId.trim() ? parseInt(manualUserId.trim(), 10) : null;
        const bal = parseFloat(manualBalance) || 0;
        const ok = await onAddPoolAccountManual({
          label: poolLabel,
          groupId: poolGroupId,
          username: manualUsername.trim(),
          userId: uid && !isNaN(uid) && uid > 0 ? uid : null,
          initialBalance: Math.max(0, Math.round(bal)),
        });
        if (ok) {
          setPoolLabel('');
          setPoolGroupId('');
          setManualUsername('');
          setManualUserId('');
          setManualBalance('0');
        }
      } else {
        const ok = await onAddPoolAccount({
          label: poolLabel,
          groupId: poolGroupId,
          cookie: poolCookie,
        });
        if (ok) {
          setPoolLabel('');
          setPoolGroupId('');
          setPoolCookie('');
        }
      }
    } finally {
      setAddingPool(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Pool Overview & Batch Check Bar */}
      <div className="rounded-2xl blx-luxury-card p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#0041E0]">
              <Users className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-[#0F172A]">
                Multi-Akun Roblox Cookie Pool ({enabledPool.length}/{robloxPool.length} Aktif)
              </h2>
              <p className="text-xs text-[#526075]">
                Mode aktif:{' '}
                <span className="font-semibold text-[#B45309]">
                  Semi-Otomatis (PENDING_MANUAL_REVIEW)
                </span>{' '}
                — worker memilih akun pool, admin kirim Robux manual via
                Roblox Game Client, lalu klik Mark as Sent di tab Pesanan.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="rounded-xl border border-[#DCE4F0] bg-[#FAFBFD] px-3.5 py-2">
              <p className="text-xs text-[#526075]">Total Saldo Pool</p>
              <p className="font-mono text-sm font-bold text-[#003EE0] tabular-nums">
                {formatRobux(totalPoolBalance)} R$
              </p>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              disabled={poolBusyId !== null || enabledPool.length === 0}
              onClick={() => void onCheckPoolAccount()}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#0F172A] px-4 text-xs font-semibold text-white hover:bg-[#1E293B] disabled:opacity-50 cursor-pointer"
            >
              {poolBusyId === 'all' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4 text-[#38BDF8]" />
              )}
              <span>Cek Semua Akun Pool</span>
            </motion.button>
          </div>
        </div>

        {/* Concise Coolify Incognito Workflow Guide */}
        <div className="mt-4 rounded-xl border border-[#BAE6FD] bg-[#F0F9FF] p-3.5 text-xs leading-relaxed text-[#0C4A6E]">
          <p className="flex items-center gap-1.5 font-display text-xs font-bold text-[#0C4A6E]">
            <Info className="h-4 w-4 shrink-0 text-[#0041E0]" />
            <span>Alur Ambil 10+ Cookie Hemat RAM di Coolify (KVM 2 / Laptop)</span>
          </p>
          <ol className="mt-1.5 space-y-1 pl-4 list-decimal">
            <li>
              Jalankan 1 container browser (Firefox/Chromium) di Coolify hanya
              saat mengambil cookie.
            </li>
            <li>
              Buka jendela Incognito satu per satu: login Akun 1, salin{' '}
              <code className="font-mono font-semibold">.ROBLOSECURITY</code>,
              lalu simpan ke Pool di bawah.
            </li>
            <li>
              <strong>Tutup jendela Incognito tanpa klik Log Out</strong> di
              Roblox agar sesi cookie tetap hidup di server Roblox, lalu ulangi
              untuk Akun 2 sampai 10+.
            </li>
            <li>
              Setelah selesai, <strong>Stop container browser</strong> di
              Coolify. Pengiriman otomatis BloxFi berjalan 100% via worker HTTP
              ringan tanpa browser sama sekali.
            </li>
          </ol>
        </div>
      </div>

      {/* Add Account to Pool + Pool List */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
        {/* Left: Add New Pool Account */}
        <form
          onSubmit={handleAddPoolSubmit}
          className="lg:col-span-5 rounded-2xl blx-luxury-card p-4 sm:p-5 space-y-3.5"
        >
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#0041E0]">
              <Plus className="h-4 w-4" />
            </span>
            <div>
              <h3 className="font-display text-base font-bold text-[#0F172A]">
                Tambah Akun ke Pool
              </h3>
              <p className="text-xs text-[#526075]">
                {addMode === 'manual'
                  ? 'Daftar tanpa cookie — saldo dipotong otomatis saat Mark as Sent.'
                  : 'Cookie langsung diverifikasi & dienkripsi AES-256-GCM.'}
              </p>
            </div>
          </div>

          {/* Tab toggle Cookie / Manual */}
          <div className="flex rounded-xl border border-[#DCE4F0] bg-[#F4F7FB] p-1 gap-1">
            <button
              type="button"
              onClick={() => setAddMode('manual')}
              className={`flex-1 h-9 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                addMode === 'manual'
                  ? 'bg-white text-[#0F172A] shadow-sm border border-[#DCE4F0]'
                  : 'text-[#526075] hover:text-[#0F172A]'
              }`}
            >
              👤 Tambah Manual
            </button>
            <button
              type="button"
              onClick={() => setAddMode('cookie')}
              className={`flex-1 h-9 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                addMode === 'cookie'
                  ? 'bg-white text-[#0F172A] shadow-sm border border-[#DCE4F0]'
                  : 'text-[#526075] hover:text-[#0F172A]'
              }`}
            >
              🍪 Dengan Cookie
            </button>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#334155]">
              Label Akun (Opsional)
            </label>
            <input
              type="text"
              value={poolLabel}
              onChange={(e) => setPoolLabel(e.target.value)}
              placeholder={addMode === 'manual' ? 'Contoh: Akun Utama 1' : 'Contoh: Stok 1 (otomatis @username jika kosong)'}
              className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-3.5 text-sm text-[#0F172A] placeholder:text-[#5B6B82] focus:border-[#0041E0] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#334155]">
              Group ID Payout Khusus Akun (Opsional)
            </label>
            <input
              type="text"
              value={poolGroupId}
              onChange={(e) => setPoolGroupId(e.target.value)}
              placeholder="Kosongkan untuk ikut Group ID Global"
              className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-3.5 font-mono text-sm text-[#0F172A] placeholder:text-[#5B6B82] focus:border-[#0041E0] focus:bg-white focus:outline-none"
            />
          </div>

          {addMode === 'manual' ? (
            <>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">
                  Username Roblox <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={manualUsername}
                  onChange={(e) => setManualUsername(e.target.value)}
                  placeholder="Contoh: RobloxUser123"
                  className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-3.5 text-sm text-[#0F172A] placeholder:text-[#5B6B82] focus:border-[#0041E0] focus:bg-white focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#334155]">
                    User ID Roblox (Opsional)
                  </label>
                  <input
                    type="number"
                    value={manualUserId}
                    onChange={(e) => setManualUserId(e.target.value)}
                    placeholder="Contoh: 123456789"
                    min={1}
                    className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-3.5 font-mono text-sm text-[#0F172A] placeholder:text-[#5B6B82] focus:border-[#0041E0] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#334155]">
                    Saldo Awal (R$)
                  </label>
                  <input
                    type="number"
                    value={manualBalance}
                    onChange={(e) => setManualBalance(e.target.value)}
                    min={0}
                    className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-3.5 font-mono text-sm text-[#0F172A] tabular-nums focus:border-[#0041E0] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
              <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
                ℹ️ Akun manual tidak memiliki cookie — pengiriman dilakukan admin via Roblox Game Client.
                Kuota <code className="font-mono">daily_sent</code> dan <code className="font-mono">monthly_sent</code> akan
                dipotong otomatis saat admin klik <strong>Mark as Sent</strong> di tab Pesanan.
              </div>
            </>
          ) : (
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155]">
                Cookie .ROBLOSECURITY
              </label>
              <textarea
                rows={3}
                required
                value={poolCookie}
                onChange={(e) => setPoolCookie(e.target.value)}
                placeholder="_|WARNING:-DO-NOT-SHARE-THIS.--Sharing-this-will-allow-someone-to-log-in-as-you..."
                className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] p-3 font-mono text-xs text-[#0F172A] placeholder:text-[#5B6B82] focus:border-[#0041E0] focus:bg-white focus:outline-none"
              />
            </div>
          )}

          <motion.button
            type="submit"
            whileTap={{ scale: 0.98 }}
            disabled={addingPool || poolBusyId !== null}
            className="blx-sheen-btn inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#002EB8] via-[#0041E0] to-[#0052D4] px-5 text-xs font-semibold text-white hover:brightness-105 disabled:opacity-60 cursor-pointer"
          >
            {addingPool ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ShieldCheck className="h-4 w-4" />
            )}
            <span>
              {addMode === 'manual' ? 'Tambahkan ke Pool' : 'Verifikasi & Simpan ke Pool'}
            </span>
          </motion.button>
        </form>

        {/* Right: Pool Accounts List */}
        <div className="lg:col-span-7 rounded-2xl blx-luxury-card p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-[#0F172A]">
              Daftar Akun Roblox Terdaftar ({robloxPool.length})
            </h3>
            <span className="text-xs font-medium text-[#526075]">
              Rotasi Terlama + Failover
            </span>
          </div>

          {robloxPool.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#FAFBFD] px-4 py-10 text-center">
              <Users className="mx-auto h-7 w-7 text-[#0041E0]" />
              <p className="mt-2.5 font-display text-sm font-bold text-[#0F172A]">
                Pool Akun Roblox Masih Kosong
              </p>
              <p className="mt-1 text-xs text-[#526075]">
                Tambahkan akun via tab <strong>Tambah Manual</strong> (tanpa
                cookie, cukup Username + Saldo) atau tab{' '}
                <strong>Dengan Cookie</strong> (verifikasi otomatis ke Roblox).
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {robloxPool.map((acc) => (
                <PoolAccountRow
                  key={acc.id}
                  account={acc}
                  busy={poolBusyId === acc.id || poolBusyId === 'all'}
                  onCheck={(id) => onCheckPoolAccount(id)}
                  onToggle={onTogglePoolAccount}
                  onUpdate={onUpdatePoolAccount}
                  onDelete={onDeletePoolAccount}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Global Auto-Dispatch Settings & Legacy Single-Cookie Fallback */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-2xl blx-luxury-card p-4 sm:p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#0041E0]">
              <Settings className="h-5 w-5" />
            </span>
            <div>
              <h3 className="font-display text-base sm:text-lg font-bold text-[#0F172A]">
                Aturan Global Auto-Dispatch & Fallback
              </h3>
              <p className="text-xs text-[#526075]">
                Berlaku untuk seluruh Pool maupun fallback single cookie ENV.
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#334155]">
                  Group ID Global (Fallback Payout)
                </label>
                <input
                  type="text"
                  value={robloxGroupId}
                  onChange={(e) => onGroupIdChange(e.target.value)}
                  placeholder="Contoh: 12345678"
                  className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-3.5 font-mono text-sm text-[#0F172A] placeholder:text-[#5B6B82] focus:border-[#0041E0] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#334155]">
                  Batas Maksimal Auto-Kirim (R$)
                </label>
                <input
                  type="number"
                  value={maxAutoDispatchRobux}
                  onChange={(e) => onMaxAutoDispatchChange(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-3.5 font-mono text-sm text-[#0F172A] tabular-nums focus:border-[#0041E0] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#334155]">
                Cookie Fallback Tunggal (Opsional jika Pool kosong){' '}
                {robloxAccount.hasCookie &&
                  `(Sumber: ${robloxAccount.cookieSource.toUpperCase()})`}
              </label>
              <textarea
                rows={2}
                value={robloxCookieInput}
                onChange={(e) => onCookieInputChange(e.target.value)}
                placeholder="Kosongkan jika sudah memakai Multi-Akun Pool di atas"
                className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] p-3 font-mono text-xs text-[#0F172A] placeholder:text-[#5B6B82] focus:border-[#0041E0] focus:bg-white focus:outline-none"
              />
            </div>

            <label className="flex items-start gap-3 rounded-xl border border-[#DCE4F0] bg-[#FAFBFD] p-3.5 text-xs font-medium text-[#0F172A] cursor-pointer">
              <input
                type="checkbox"
                checked={autoDispatchOnPaid}
                onChange={(e) => onAutoDispatchChange(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#0041E0]"
              />
              <span>
                Aktifkan kirim Robux otomatis segera setelah webhook Midtrans
                atau Tripay menerima status PAID.{' '}
                <span className="text-[#B45309] font-semibold">
                  (Mode saat ini: Semi-Otomatis — worker memilih akun pool,
                  pengiriman manual oleh admin via Roblox Game Client, lalu
                  konfirmasi Mark as Sent di tab Pesanan. Centang ini hanya
                  berlaku jika AUTO_SEND_ENABLED=true di server.)
                </span>
              </span>
            </label>

            <div className="flex flex-wrap gap-2.5">
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                disabled={saving}
                onClick={onSaveRoblox}
                className="blx-sheen-btn inline-flex h-11 items-center gap-2 rounded-xl bg-gradient-to-r from-[#002EB8] via-[#0041E0] to-[#0052D4] px-5 text-xs font-semibold text-white hover:brightness-105 disabled:opacity-60 cursor-pointer"
              >
                <Save className="h-4 w-4" />
                <span>Simpan Aturan Global</span>
              </motion.button>

              {robloxAccount.cookieSource === 'panel' && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={onClearCookie}
                  className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#FECACA] bg-white px-4 text-xs font-semibold text-[#DC2626] hover:bg-[#FEF2F2] disabled:opacity-60 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Hapus Cookie Fallback</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right: Fallback Session Status */}
        <div className="lg:col-span-5 flex flex-col justify-between rounded-2xl blx-luxury-card p-4 sm:p-6">
          <div>
            <h3 className="font-display text-base font-bold text-[#0F172A]">
              Status Cookie Fallback / ENV
            </h3>
            <p className="mt-0.5 text-xs text-[#526075]">
              Hanya dipakai otomatis jika daftar Pool Akun kosong.
            </p>

            <div className="mt-4 divide-y divide-[#EEF2F7] rounded-xl border border-[#DCE4F0] bg-[#FAFBFD] px-4 text-xs">
              <div className="flex items-center justify-between py-3">
                <span className="text-[#526075]">Status Cookie</span>
                <span className="font-semibold text-[#0F172A]">
                  {robloxAccount.hasCookie
                    ? `Aktif (${robloxAccount.cookieSource})`
                    : 'Tidak dipakai'}
                </span>
              </div>
              <div className="flex items-center justify-between py-3">
                <span className="text-[#526075]">Akun Fallback</span>
                <span className="font-mono font-semibold text-[#0F172A]">
                  {robloxAccount.accountUsername
                    ? `@${robloxAccount.accountUsername}`
                    : '-'}
                </span>
              </div>
              <div className="flex items-center justify-between py-3">
                <span className="text-[#526075]">Roblox Premium</span>
                <span className="font-semibold text-[#0F172A]">
                  {robloxAccount.accountUsername
                    ? robloxAccount.isPremium
                      ? 'Aktif'
                      : 'Tidak Aktif'
                    : '-'}
                </span>
              </div>
              <div className="flex items-center justify-between py-3">
                <span className="text-[#526075]">Saldo Fallback</span>
                <span className="font-mono text-sm font-bold text-[#003EE0] tabular-nums">
                  {robloxAccount.accountBalance !== null
                    ? `${formatRobux(robloxAccount.accountBalance)} R$`
                    : '-'}
                </span>
              </div>
            </div>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            disabled={checkingRoblox}
            onClick={onCheckRoblox}
            className="mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#DCE4F0] bg-white text-xs font-semibold text-[#0F172A] hover:border-[#0041E0]/40 disabled:opacity-60 cursor-pointer"
          >
            {checkingRoblox ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#0041E0]" />
            ) : (
              <ShieldCheck className="h-4 w-4 text-[#0041E0]" />
            )}
            <span>Cek Cookie Fallback</span>
          </motion.button>
        </div>
      </div>
    </div>
  );
}

interface AdminGatewaysPanelProps {
  gatewaysMeta: AdminDashboardData['settings']['gateways'];
  originUrl: string;
  midtransEnabled: boolean;
  midtransProduction: boolean;
  midtransServerKey: string;
  midtransClientKey: string;
  tripayEnabled: boolean;
  tripayProduction: boolean;
  tripayApiKey: string;
  tripayPrivateKey: string;
  tripayMerchantCode: string;
  storeAnnouncement: string;
  storeWhatsapp: string;
  storeWhatsappAdminLogin: string;
  storeWhatsappAdminGamepass: string;
  storeHours: string;
  serviceAvail: Record<ServiceType, boolean>;
  channelsState: PaymentChannel[];
  saving: boolean;
  testingGateway: 'midtrans' | 'tripay' | null;
  gatewayTestResults: Partial<
    Record<'midtrans' | 'tripay', { ok: boolean; message: string }>
  >;
  onMidtransEnabledChange: (v: boolean) => void;
  onMidtransProductionChange: (v: boolean) => void;
  onMidtransServerKeyChange: (v: string) => void;
  onMidtransClientKeyChange: (v: string) => void;
  onTripayEnabledChange: (v: boolean) => void;
  onTripayProductionChange: (v: boolean) => void;
  onTripayApiKeyChange: (v: string) => void;
  onTripayPrivateKeyChange: (v: string) => void;
  onTripayMerchantCodeChange: (v: string) => void;
  onStoreAnnouncementChange: (v: string) => void;
  onStoreWhatsappChange: (v: string) => void;
  onStoreWhatsappAdminLoginChange: (v: string) => void;
  onStoreWhatsappAdminGamepassChange: (v: string) => void;
  onStoreHoursChange: (v: string) => void;
  onServiceAvailChange: (v: Record<ServiceType, boolean>) => void;
  onChannelsChange: (v: PaymentChannel[]) => void;
  onTestGateway: (gateway: 'midtrans' | 'tripay') => Promise<void>;
  onClearGatewayKeys: (gateway: 'midtrans' | 'tripay') => Promise<void>;
  onSaveGatewaysOnly: () => Promise<void>;
  onSaveAll: () => Promise<void>;
}

function formatKeySourceLabel(source: 'panel' | 'env' | 'none'): string {
  if (source === 'panel') return 'Panel Admin';
  if (source === 'env') return 'ENV Server';
  return 'Belum Diisi';
}

export function AdminGatewaysPanel({
  gatewaysMeta,
  originUrl,
  midtransEnabled,
  midtransProduction,
  midtransServerKey,
  midtransClientKey,
  tripayEnabled,
  tripayProduction,
  tripayApiKey,
  tripayPrivateKey,
  tripayMerchantCode,
  storeAnnouncement,
  storeWhatsapp,
  storeWhatsappAdminLogin,
  storeWhatsappAdminGamepass,
  storeHours,
  serviceAvail,
  channelsState,
  saving,
  testingGateway,
  gatewayTestResults,
  onMidtransEnabledChange,
  onMidtransProductionChange,
  onMidtransServerKeyChange,
  onMidtransClientKeyChange,
  onTripayEnabledChange,
  onTripayProductionChange,
  onTripayApiKeyChange,
  onTripayPrivateKeyChange,
  onTripayMerchantCodeChange,
  onStoreAnnouncementChange,
  onStoreWhatsappChange,
  onStoreWhatsappAdminLoginChange,
  onStoreWhatsappAdminGamepassChange,
  onStoreHoursChange,
  onServiceAvailChange,
  onChannelsChange,
  onTestGateway,
  onClearGatewayKeys,
  onSaveGatewaysOnly,
  onSaveAll,
}: AdminGatewaysPanelProps) {
  const [copiedUrl, setCopiedUrl] = useState<'midtrans' | 'tripay' | null>(null);

  async function copyWebhook(kind: 'midtrans' | 'tripay') {
    const url = `${originUrl}/api/webhooks/${kind}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(kind);
      setTimeout(() => setCopiedUrl((prev) => (prev === kind ? null : prev)), 1800);
    } catch {
      // ignore clipboard errors
    }
  }

  const midtransTest = gatewayTestResults.midtrans;
  const tripayTest = gatewayTestResults.tripay;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Midtrans */}
        <div className="rounded-2xl blx-luxury-card p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#0041E0]">
                <CreditCard className="h-4 w-4" />
              </span>
              <div>
                <h3 className="font-display text-base font-bold text-[#0F172A]">
                  Midtrans Gateway
                </h3>
                <p className="text-xs text-[#526075]">
                  {midtransProduction ? 'Production' : 'Sandbox'} · Sumber:{' '}
                  <strong className="text-[#0F172A]">
                    {formatKeySourceLabel(gatewaysMeta.midtransKeySource)}
                  </strong>
                </p>
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F172A] cursor-pointer">
              <input
                type="checkbox"
                checked={midtransEnabled}
                onChange={(e) => onMidtransEnabledChange(e.target.checked)}
                className="h-4 w-4 accent-[#0041E0]"
              />
              <span>Aktif</span>
            </label>
          </div>

          <label className="flex items-center gap-2 text-xs text-[#475569] cursor-pointer">
            <input
              type="checkbox"
              checked={midtransProduction}
              onChange={(e) => onMidtransProductionChange(e.target.checked)}
              className="h-4 w-4 accent-[#0041E0]"
            />
            <span>Mode Production (matikan untuk Sandbox)</span>
          </label>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-[#334155]">
                Midtrans Server Key{' '}
                {gatewaysMeta.hasMidtransServerKey &&
                  `(Aktif dari ${formatKeySourceLabel(gatewaysMeta.midtransKeySource)})`}
              </label>
              <input
                type="password"
                value={midtransServerKey}
                onChange={(e) => onMidtransServerKeyChange(e.target.value)}
                placeholder="Isi Server Key baru (SB-Mid-server-... atau Mid-server-...)"
                className="mt-1 h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-3 font-mono text-xs text-[#0F172A] placeholder:text-[#5B6B82] focus:border-[#0041E0] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#334155]">
                Midtrans Client Key
              </label>
              <input
                type="text"
                value={midtransClientKey}
                onChange={(e) => onMidtransClientKeyChange(e.target.value)}
                placeholder="SB-Mid-client-... atau Mid-client-..."
                className="mt-1 h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-3 font-mono text-xs text-[#0F172A] placeholder:text-[#5B6B82] focus:border-[#0041E0] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="rounded-xl border border-[#DCE4F0] bg-[#FAFBFD] p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#526075]">
                  Webhook Notification URL
                </p>
                <button
                  type="button"
                  onClick={() => copyWebhook('midtrans')}
                  className="inline-flex h-7 items-center gap-1 rounded-md border border-[#DCE4F0] bg-white px-2 text-xs font-semibold text-[#003EE0] hover:border-[#0041E0]/40 cursor-pointer"
                >
                  {copiedUrl === 'midtrans' ? (
                    <>
                      <Check className="h-3 w-3 text-[#16A34A]" />
                      <span className="text-[#16A34A]">Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>Salin</span>
                    </>
                  )}
                </button>
              </div>
              <p className="mt-1 font-mono text-xs text-[#003EE0] break-all">
                {originUrl}/api/webhooks/midtrans
              </p>
            </div>

            {/* Live Midtrans Test & Reset Actions */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={testingGateway !== null || saving}
                onClick={() => void onTestGateway('midtrans')}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 text-xs font-semibold text-[#003EE0] hover:bg-[#DBEAFE] disabled:opacity-60 cursor-pointer"
              >
                {testingGateway === 'midtrans' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <PlugZap className="h-3.5 w-3.5" />
                )}
                <span>Tes Koneksi Midtrans</span>
              </button>

              {gatewaysMeta.midtransKeySource === 'panel' && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void onClearGatewayKeys('midtrans')}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#FECACA] bg-white px-3 text-xs font-semibold text-[#DC2626] hover:bg-[#FEF2F2] disabled:opacity-60 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Reset Key</span>
                </button>
              )}
            </div>

            {midtransTest && (
              <div
                className={`flex items-start gap-2 rounded-xl border p-3 text-xs font-medium ${
                  midtransTest.ok
                    ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
                    : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                }`}
              >
                {midtransTest.ok ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <span>{midtransTest.message}</span>
              </div>
            )}
          </div>
        </div>

        {/* Tripay */}
        <div className="rounded-2xl blx-luxury-card p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#0041E0]">
                <CreditCard className="h-4 w-4" />
              </span>
              <div>
                <h3 className="font-display text-base font-bold text-[#0F172A]">
                  Tripay Gateway
                </h3>
                <p className="text-xs text-[#526075]">
                  {tripayProduction ? 'Production' : 'Sandbox'} · Sumber:{' '}
                  <strong className="text-[#0F172A]">
                    {formatKeySourceLabel(gatewaysMeta.tripayApiKeySource)}
                  </strong>
                </p>
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F172A] cursor-pointer">
              <input
                type="checkbox"
                checked={tripayEnabled}
                onChange={(e) => onTripayEnabledChange(e.target.checked)}
                className="h-4 w-4 accent-[#0041E0]"
              />
              <span>Aktif</span>
            </label>
          </div>

          <label className="flex items-center gap-2 text-xs text-[#475569] cursor-pointer">
            <input
              type="checkbox"
              checked={tripayProduction}
              onChange={(e) => onTripayProductionChange(e.target.checked)}
              className="h-4 w-4 accent-[#0041E0]"
            />
            <span>Mode Production (matikan untuk Sandbox)</span>
          </label>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-[#334155]">
                Tripay Merchant Code
              </label>
              <input
                type="text"
                value={tripayMerchantCode}
                onChange={(e) => onTripayMerchantCodeChange(e.target.value)}
                placeholder="Contoh: T12345"
                className="mt-1 h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-3 font-mono text-xs text-[#0F172A] placeholder:text-[#5B6B82] focus:border-[#0041E0] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#334155]">
                  API Key{' '}
                  {gatewaysMeta.hasTripayApiKey &&
                    `(${formatKeySourceLabel(gatewaysMeta.tripayApiKeySource)})`}
                </label>
                <input
                  type="password"
                  value={tripayApiKey}
                  onChange={(e) => onTripayApiKeyChange(e.target.value)}
                  placeholder="DEV-... / Live Key"
                  className="mt-1 h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-3 font-mono text-xs text-[#0F172A] placeholder:text-[#5B6B82] focus:border-[#0041E0] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334155]">
                  Private Key{' '}
                  {gatewaysMeta.hasTripayPrivateKey &&
                    `(${formatKeySourceLabel(gatewaysMeta.tripayPrivateKeySource)})`}
                </label>
                <input
                  type="password"
                  value={tripayPrivateKey}
                  onChange={(e) => onTripayPrivateKeyChange(e.target.value)}
                  placeholder="Private Key Tripay"
                  className="mt-1 h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-3 font-mono text-xs text-[#0F172A] placeholder:text-[#5B6B82] focus:border-[#0041E0] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="rounded-xl border border-[#DCE4F0] bg-[#FAFBFD] p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#526075]">
                  Callback URL Tripay
                </p>
                <button
                  type="button"
                  onClick={() => copyWebhook('tripay')}
                  className="inline-flex h-7 items-center gap-1 rounded-md border border-[#DCE4F0] bg-white px-2 text-xs font-semibold text-[#003EE0] hover:border-[#0041E0]/40 cursor-pointer"
                >
                  {copiedUrl === 'tripay' ? (
                    <>
                      <Check className="h-3 w-3 text-[#16A34A]" />
                      <span className="text-[#16A34A]">Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>Salin</span>
                    </>
                  )}
                </button>
              </div>
              <p className="mt-1 font-mono text-xs text-[#003EE0] break-all">
                {originUrl}/api/webhooks/tripay
              </p>
            </div>

            {/* Live Tripay Test & Reset Actions */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={testingGateway !== null || saving}
                onClick={() => void onTestGateway('tripay')}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 text-xs font-semibold text-[#003EE0] hover:bg-[#DBEAFE] disabled:opacity-60 cursor-pointer"
              >
                {testingGateway === 'tripay' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <PlugZap className="h-3.5 w-3.5" />
                )}
                <span>Tes Koneksi Tripay</span>
              </button>

              {(gatewaysMeta.tripayApiKeySource === 'panel' ||
                gatewaysMeta.tripayPrivateKeySource === 'panel') && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void onClearGatewayKeys('tripay')}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#FECACA] bg-white px-3 text-xs font-semibold text-[#DC2626] hover:bg-[#FEF2F2] disabled:opacity-60 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Reset Key</span>
                </button>
              )}
            </div>

            {tripayTest && (
              <div
                className={`flex items-start gap-2 rounded-xl border p-3 text-xs font-medium ${
                  tripayTest.ok
                    ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
                    : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                }`}
              >
                {tripayTest.ok ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <span>{tripayTest.message}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Quick Direct Save Bar for Midtrans & Tripay */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#DCE5F2] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-[#475569]">
          Kunci API yang disimpan di Panel Admin dienkripsi AES-256-GCM dan
          langsung diprioritaskan di atas pengaturan server ENV.
        </p>
        <motion.button
          type="button"
          whileTap={{ scale: 0.98 }}
          disabled={saving}
          onClick={() => void onSaveGatewaysOnly()}
          className="blx-sheen-btn inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#002EB8] via-[#0041E0] to-[#0052D4] px-5 font-display text-xs font-semibold text-white hover:brightness-105 disabled:opacity-60 cursor-pointer"
        >
          <Save className="h-4 w-4" />
          <span>Simpan Midtrans & Tripay</span>
        </motion.button>
      </div>

      {/* Store Info & Service Availability */}
      <div className="rounded-2xl blx-luxury-card p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#0041E0]">
            <Settings className="h-4 w-4" />
          </span>
          <h3 className="font-display text-base font-bold text-[#0F172A]">
            Pengaturan Toko & Kanal Pembayaran
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-[#334155]">
              Banner Pengumuman
            </label>
            <input
              type="text"
              value={storeAnnouncement}
              onChange={(e) => onStoreAnnouncementChange(e.target.value)}
              className="mt-1 h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-3 text-sm text-[#0F172A] focus:border-[#0041E0] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155]">
              URL WhatsApp CS
            </label>
            <input
              type="url"
              value={storeWhatsapp}
              onChange={(e) => onStoreWhatsappChange(e.target.value)}
              className="mt-1 h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-3 text-sm text-[#0F172A] focus:border-[#0041E0] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155]">
              WA Admin Robux Login
            </label>
            <input
              type="url"
              value={storeWhatsappAdminLogin}
              onChange={(e) => onStoreWhatsappAdminLoginChange(e.target.value)}
              placeholder="https://wa.me/628..."
              className="mt-1 h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-3 text-sm text-[#0F172A] focus:border-[#25D366] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155]">
              WA Admin Gift Gamepass
            </label>
            <input
              type="url"
              value={storeWhatsappAdminGamepass}
              onChange={(e) => onStoreWhatsappAdminGamepassChange(e.target.value)}
              placeholder="https://wa.me/628..."
              className="mt-1 h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-3 text-sm text-[#0F172A] focus:border-[#A855F7] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155]">
              Jam Operasional
            </label>
            <input
              type="text"
              value={storeHours}
              onChange={(e) => onStoreHoursChange(e.target.value)}
              className="mt-1 h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-3 text-sm text-[#0F172A] focus:border-[#0041E0] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold text-[#334155]">
            Ketersediaan Layanan di Toko
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(
              [
                ['robux_username', 'Via Username'],
                ['robux_5hari', 'Pending 5 Hari'],
                ['robux_instan', 'Via Login'],
                ['item_game', 'Item Game'],
              ] as const
            ).map(([svc, lbl]) => (
              <label
                key={svc}
                className="flex items-center gap-2 rounded-xl border border-[#DCE4F0] bg-[#FAFBFD] px-3 py-2.5 text-xs font-semibold text-[#0F172A] cursor-pointer hover:border-[#0041E0]/40"
              >
                <input
                  type="checkbox"
                  checked={serviceAvail[svc]}
                  onChange={(e) =>
                    onServiceAvailChange({
                      ...serviceAvail,
                      [svc]: e.target.checked,
                    })
                  }
                  className="h-4 w-4 accent-[#0041E0]"
                />
                <span className="truncate">{lbl}</span>
              </label>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold text-[#334155]">
            Kanal Pembayaran Aktif
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {channelsState.map((ch, idx) => (
              <label
                key={ch.code}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#DCE4F0] bg-[#FAFBFD] px-3 py-2.5 text-xs cursor-pointer hover:border-[#0041E0]/40"
              >
                <span className="flex items-center gap-2 font-medium text-[#0F172A] min-w-0">
                  <input
                    type="checkbox"
                    checked={ch.enabled}
                    onChange={(e) =>
                      onChannelsChange(
                        channelsState.map((c, i) =>
                          i === idx ? { ...c, enabled: e.target.checked } : c
                        )
                      )
                    }
                    className="h-4 w-4 shrink-0 accent-[#0041E0]"
                  />
                  <span className="truncate">{ch.name}</span>
                </span>
                <span className="shrink-0 font-mono text-xs uppercase text-[#526075]">
                  {ch.gateway}
                </span>
              </label>
            ))}
          </div>
        </div>

        <div className="pt-1">
          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            disabled={saving}
            onClick={onSaveAll}
            className="blx-sheen-btn inline-flex h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#002EB8] via-[#0041E0] to-[#0052D4] px-6 font-display text-xs sm:text-sm font-semibold text-white shadow-[0_6px_18px_rgba(0,65,224,0.22)] hover:brightness-105 disabled:opacity-60 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            <span>Simpan Semua Pengaturan Gateway & Toko</span>
          </motion.button>
        </div>
      </div>
    </div>
  );
}
