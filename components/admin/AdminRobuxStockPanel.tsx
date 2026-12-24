'use client';

import Image from 'next/image';
import { motion } from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  User,
} from 'lucide-react';
import { useState } from 'react';
import { formatRobux } from '@/lib/pricing';
import type { RobloxStockAccount } from '@/lib/types';
import ConfirmModal from '@/components/ConfirmModal';
import { ADMIN_EASE } from './admin-types';

interface AdminRobuxStockPanelProps {
  token: string;
  accounts: RobloxStockAccount[];
  onRefresh: () => Promise<void>;
}

export default function AdminRobuxStockPanel({
  token,
  accounts,
  onRefresh,
}: AdminRobuxStockPanelProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Modal konfirmasi hapus
  const [confirmDelete, setConfirmDelete] = useState<RobloxStockAccount | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Form tambah akun baru
  const [showForm, setShowForm] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newBalance, setNewBalance] = useState('');
  const [adding, setAdding] = useState(false);

  // Form edit saldo per akun
  const [editId, setEditId] = useState<string | null>(null);
  const [editBalance, setEditBalance] = useState('');

  const totalBalance = accounts
    .filter((a) => a.enabled)
    .reduce((s, a) => s + a.balance, 0);

  async function callApi(body: Record<string, unknown>, busyKey?: string) {
    if (busyKey) setBusyId(busyKey);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch('/api/admin/robux-stock', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });
      const json = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setError(json.error || 'Operasi gagal.');
        return false;
      }
      setSuccess(json.message || 'Berhasil.');
      await onRefresh();
      return true;
    } catch {
      setError('Koneksi gagal.');
      return false;
    } finally {
      if (busyKey) setBusyId(null);
    }
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setAdding(true);
    const ok = await callApi({
      action: 'add',
      username: newUsername.trim(),
      balance: parseInt(newBalance, 10) || 0,
    });
    if (ok) {
      setNewUsername('');
      setNewBalance('');
      setShowForm(false);
    }
    setAdding(false);
  }

  async function handleUpdateBalance(id: string) {
    const bal = parseInt(editBalance, 10);
    if (isNaN(bal) || bal < 0) {
      setError('Saldo harus angka positif.');
      return;
    }
    const ok = await callApi({ action: 'update', id, balance: bal }, id);
    if (ok) setEditId(null);
  }

  async function handleToggle(acc: RobloxStockAccount) {
    await callApi({ action: 'toggle', id: acc.id, enabled: !acc.enabled }, acc.id);
  }

  async function handleDelete(acc: RobloxStockAccount) {
    setConfirmDelete(acc);
  }

  async function handleConfirmDelete() {
    if (!confirmDelete) return;
    setDeleting(true);
    await callApi({ action: 'delete', id: confirmDelete.id }, confirmDelete.id);
    setDeleting(false);
    setConfirmDelete(null);
  }

  return (
    <div className="space-y-4">
      <ConfirmModal
        open={confirmDelete !== null}
        title="Hapus Akun Stok?"
        message={`Akun @${confirmDelete?.username} akan dihapus dari daftar stok Robux. Tindakan ini tidak bisa dibatalkan.`}
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        variant="danger"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => !deleting && setConfirmDelete(null)}
      />
      {/* Header */}
      <div className="rounded-2xl blx-luxury-card p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#0F172A]">
              Stok Akun Robux
            </h2>
            <p className="text-xs text-[#526075]">
              Daftarkan akun Roblox kamu beserta saldo R$ yang tersedia.
              Saldo total tampil di halaman utama toko sebagai stok live.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:flex sm:items-center sm:shrink-0">
            <div className="rounded-xl border border-[#DCE4F0] bg-[#FAFBFD] px-3.5 py-2 flex items-center justify-between sm:block">
              <p className="text-xs text-[#526075]">Total Stok Aktif</p>
              <p className="font-mono text-sm font-bold text-[#003EE0] tabular-nums">
                {formatRobux(totalBalance)} R$
              </p>
            </div>
            <motion.button
              whileTap={{ scale: 0.96 }}
              onClick={() => { setShowForm(!showForm); setError(null); setSuccess(null); }}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#0047FF] px-3.5 text-xs font-semibold text-white cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tambah Akun</span>
            </motion.button>
          </div>
        </div>

        {/* Feedback */}
        {error && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#991B1B]">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-3 text-xs text-[#166534]">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{success}</span>
          </div>
        )}
      </div>

      {/* Form tambah akun */}
      {showForm && (
        <motion.form
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={handleAdd}
          className="rounded-2xl blx-luxury-card p-4 sm:p-5 space-y-3"
        >
          <h3 className="font-display text-sm font-bold text-[#0F172A]">
            Tambah Akun Stok Baru
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155]">
                Username Roblox <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                placeholder="Contoh: RobloxUser123"
                className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-3.5 text-sm text-[#0F172A] placeholder:text-[#5B6B82] focus:border-[#0041E0] focus:outline-none"
              />
              <p className="mt-1 text-xs text-[#526075]">
                Avatar akan diambil otomatis dari Roblox.
              </p>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155]">
                Saldo Awal (R$) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                required
                min={0}
                value={newBalance}
                onChange={(e) => setNewBalance(e.target.value)}
                placeholder="Contoh: 10000"
                className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-3.5 font-mono text-sm text-[#0F172A] tabular-nums focus:border-[#0041E0] focus:outline-none"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <motion.button
              type="submit"
              whileTap={{ scale: 0.97 }}
              disabled={adding}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#0047FF] px-4 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
            >
              {adding ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
              <span>{adding ? 'Menambahkan...' : 'Tambahkan'}</span>
            </motion.button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="inline-flex h-10 items-center rounded-xl border border-[#DCE4F0] px-4 text-xs font-semibold text-[#475569] cursor-pointer"
            >
              Batal
            </button>
          </div>
        </motion.form>
      )}

      {/* Daftar akun */}
      {accounts.length === 0 ? (
        <div className="rounded-2xl blx-luxury-card p-10 text-center">
          <User className="mx-auto h-8 w-8 text-[#CBD5E1]" />
          <p className="mt-2 font-display text-sm font-bold text-[#0F172A]">
            Belum ada akun stok
          </p>
          <p className="mt-1 text-xs text-[#526075]">
            Tambahkan akun Roblox kamu dengan saldo R$ yang tersedia.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {accounts.map((acc, idx) => (
            <motion.div
              key={acc.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, delay: idx * 0.04, ease: ADMIN_EASE }}
              className={`rounded-2xl blx-luxury-card p-3.5 sm:p-4 flex flex-col justify-between gap-3 ${!acc.enabled ? 'opacity-60' : ''}`}
            >
              <div className="flex items-start justify-between gap-3">
                {/* Kiri: avatar + info */}
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-[#DCE4F0] bg-white">
                    {acc.avatarUrl ? (
                      <Image
                        src={acc.avatarUrl}
                        alt={acc.username}
                        fill
                        sizes="48px"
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
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-display text-sm font-bold text-[#0F172A]">
                        @{acc.username}
                      </p>
                      <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${
                        acc.enabled
                          ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                          : 'border-[#E2E8F0] bg-white text-[#526075]'
                      }`}>
                        {acc.enabled ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </div>
                    {/* Saldo — inline edit */}
                    {editId === acc.id ? (
                      <div className="mt-1.5 flex items-center gap-2">
                        <input
                          type="number"
                          value={editBalance}
                          onChange={(e) => setEditBalance(e.target.value)}
                          min={0}
                          className="h-8 w-32 rounded-lg border border-[#CBD5E1] bg-white px-2 font-mono text-xs tabular-nums focus:border-[#0041E0] focus:outline-none"
                          autoFocus
                        />
                        <span className="text-xs text-[#526075]">R$</span>
                        <button
                          onClick={() => handleUpdateBalance(acc.id)}
                          disabled={busyId === acc.id}
                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#0047FF] px-2.5 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
                        >
                          {busyId === acc.id ? <Loader2 className="h-3 w-3 animate-spin" /> : 'Simpan'}
                        </button>
                        <button
                          onClick={() => setEditId(null)}
                          className="text-xs text-[#526075] cursor-pointer hover:text-[#0F172A]"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => { setEditId(acc.id); setEditBalance(String(acc.balance)); }}
                        className="mt-1 inline-flex items-center gap-1 font-mono text-sm font-bold text-[#003EE0] tabular-nums hover:underline cursor-pointer"
                      >
                        {formatRobux(acc.balance)} R$
                        <span className="text-xs font-normal text-[#526075]">(klik untuk ubah)</span>
                      </button>
                    )}
                    {acc.lastUpdatedAt && (
                      <p className="text-xs text-[#94A3B8]">
                        Diperbarui: {new Date(acc.lastUpdatedAt).toLocaleString('id-ID')}
                      </p>
                    )}
                  </div>
                </div>

                {/* Kanan: actions */}
                <div className="grid grid-cols-[1fr_auto] items-center gap-2 sm:flex sm:shrink-0">
                  <motion.button
                    whileTap={{ scale: 0.96 }}
                    disabled={busyId === acc.id}
                    onClick={() => handleToggle(acc)}
                    className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold disabled:opacity-50 cursor-pointer ${
                      acc.enabled
                        ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
                        : 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                    }`}
                  >
                    {busyId === acc.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : acc.enabled ? (
                      'Nonaktifkan'
                    ) : (
                      'Aktifkan'
                    )}
                  </motion.button>
                  <motion.button
                    whileTap={{ scale: 0.96 }}
                    disabled={busyId === acc.id}
                    onClick={() => handleDelete(acc)}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#FECACA] bg-white text-[#DC2626] hover:bg-[#FEF2F2] disabled:opacity-50 cursor-pointer"
                    aria-label="Hapus"
                  >
                    <Trash2 className="h-4 w-4" />
                  </motion.button>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Refresh */}
      <div className="flex justify-center pt-1">
        <button
          onClick={async () => { setLoading(true); await onRefresh(); setLoading(false); }}
          disabled={loading}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#DCE4F0] bg-white px-4 text-xs font-semibold text-[#475569] hover:text-[#0F172A] disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Muat Ulang</span>
        </button>
      </div>
    </div>
  );
}
