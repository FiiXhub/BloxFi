'use client';

import { useState } from 'react';
import { motion } from 'motion/react';
import LuxuryConfirmModal from './LuxuryConfirmModal';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  User,
  Wifi,
  WifiOff,
  PauseCircle,
} from 'lucide-react';

interface StockAccount {
  id: number;
  username: string;
  robuxBalance: number;
  isPremium: boolean;
  proxyUrl: string | null;
  status: 'ACTIVE' | 'PAUSED' | 'NEED_RELOGIN';
  cooldownUntil: string | null;
  lastUsedAt: string | null;
  createdAt: string;
}

interface AdminStockAccountsProps {
  token: string;
}

const STATUS_META = {
  ACTIVE: {
    label: 'Aktif',
    style: 'border-[#BBF7D0] bg-[#DCFCE7] text-[#166534]',
    icon: CheckCircle2,
  },
  PAUSED: {
    label: 'Dijeda',
    style: 'border-[#FDE68A] bg-[#FEF3C7] text-[#92400E]',
    icon: PauseCircle,
  },
  NEED_RELOGIN: {
    label: 'Cookie Mati',
    style: 'border-[#FECACA] bg-[#FEE2E2] text-[#991B1B]',
    icon: ShieldAlert,
  },
};

export default function AdminStockAccounts({ token }: AdminStockAccountsProps) {
  const [accounts, setAccounts] = useState<StockAccount[]>([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form tambah akun
  const [showForm, setShowForm] = useState(false);
  const [cookie, setCookie] = useState('');
  const [proxyUrl, setProxyUrl] = useState('');
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [addSuccess, setAddSuccess] = useState<string | null>(null);

  async function loadAccounts() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/stock-accounts', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = (await res.json()) as { accounts?: StockAccount[]; error?: string };
      if (!res.ok || !json.accounts) {
        setError(json.error || 'Gagal memuat akun pengirim.');
        return;
      }
      setAccounts(json.accounts);
      setLoaded(true);
    } catch {
      setError('Koneksi gagal.');
    } finally {
      setLoading(false);
    }
  }

  async function handleAddAccount(e: React.FormEvent) {
    e.preventDefault();
    setAdding(true);
    setAddError(null);
    setAddSuccess(null);
    try {
      const res = await fetch('/api/admin/stock-accounts', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          cookie: cookie.trim(),
          proxyUrl: proxyUrl.trim() || undefined,
        }),
      });
      const json = (await res.json()) as { message?: string; account?: StockAccount; error?: string };
      if (!res.ok) {
        setAddError(json.error || 'Gagal menambahkan akun.');
        return;
      }
      setAddSuccess(`✅ Akun @${json.account?.username} berhasil ditambahkan (${json.account?.robuxBalance?.toLocaleString()} R$)`);
      setCookie('');
      setProxyUrl('');
      await loadAccounts();
    } catch {
      setAddError('Koneksi gagal.');
    } finally {
      setAdding(false);
    }
  }

  async function handleChangeStatus(id: number, status: 'ACTIVE' | 'PAUSED' | 'NEED_RELOGIN') {
    try {
      const res = await fetch(`/api/admin/stock-accounts/${id}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (res.ok) await loadAccounts();
    } catch {
      // silent
    }
  }

  const [pendingDelete, setPendingDelete] = useState<{ id: number; username: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

  function handleDelete(id: number, username: string) {
    setPendingDelete({ id, username });
  }

  async function confirmDeleteAccount() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/stock-accounts/${pendingDelete.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) await loadAccounts();
    } catch {
      // silent
    } finally {
      setDeleting(false);
      setPendingDelete(null);
    }
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-[#0F172A]">
            Akun Pengirim Robux
          </h2>
          <p className="text-xs text-[#526075]">
            Kelola akun Roblox Premium yang digunakan untuk kirim Robux Via Username.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <motion.button
            whileTap={{ scale: 0.96 }}
            onClick={loadAccounts}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#DCE4F0] bg-[#F8FAFD] px-3 text-xs font-semibold text-[#475569] hover:text-[#0F172A] cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </motion.button>
          <motion.button
            whileTap={{ scale: 0.96 }}
            onClick={() => { setShowForm(!showForm); setAddError(null); setAddSuccess(null); }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0047FF] px-3 text-xs font-semibold text-white cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Tambah Akun</span>
          </motion.button>
        </div>
      </div>

      {/* Form tambah akun */}
      {showForm && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-xl border border-[#DCE4F0] bg-white p-5"
        >
          <h3 className="font-display text-sm font-bold text-[#0F172A] mb-4">
            Tambah Akun Pengirim Baru
          </h3>
          <form onSubmit={handleAddAccount} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Cookie .ROBLOSECURITY <span className="text-red-500">*</span>
              </label>
              <textarea
                rows={3}
                value={cookie}
                onChange={(e) => setCookie(e.target.value)}
                placeholder="_|WARNING:-DO_NOT_SHARE_THIS..."
                required
                className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] p-3 text-xs font-mono text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0041E0] focus:bg-white focus:outline-none resize-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Proxy URL <span className="text-[#94A3B8] font-normal">(opsional)</span>
              </label>
              <input
                type="text"
                value={proxyUrl}
                onChange={(e) => setProxyUrl(e.target.value)}
                placeholder="http://user:pass@host:port atau socks5://..."
                className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] p-3 text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0041E0] focus:bg-white focus:outline-none"
              />
            </div>

            {addError && (
              <div className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#991B1B]">
                <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                <span>{addError}</span>
              </div>
            )}
            {addSuccess && (
              <div className="flex items-start gap-2 rounded-lg border border-[#BBF7D0] bg-[#DCFCE7] p-3 text-xs text-[#166534]">
                <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                <span>{addSuccess}</span>
              </div>
            )}

            <div className="flex gap-2">
              <motion.button
                type="submit"
                whileTap={{ scale: 0.97 }}
                disabled={adding || !cookie.trim()}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0047FF] px-4 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
              >
                {adding ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                <span>{adding ? 'Memvalidasi...' : 'Tambah Akun'}</span>
              </motion.button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="inline-flex h-9 items-center rounded-lg border border-[#DCE4F0] px-4 text-xs font-semibold text-[#475569] cursor-pointer"
              >
                Batal
              </button>
            </div>
          </form>
        </motion.div>
      )}

      {/* Load pertama kali */}
      {!loaded && !loading && (
        <div className="rounded-xl border border-[#DCE4F0] bg-white p-8 text-center">
          <User className="mx-auto h-8 w-8 text-[#CBD5E1]" />
          <p className="mt-2 text-sm text-[#526075]">Klik Refresh untuk memuat daftar akun pengirim.</p>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#991B1B]">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Daftar akun */}
      {loaded && accounts.length === 0 && (
        <div className="rounded-xl border border-[#DCE4F0] bg-white p-8 text-center">
          <User className="mx-auto h-8 w-8 text-[#CBD5E1]" />
          <p className="mt-2 text-sm font-semibold text-[#0F172A]">Belum ada akun pengirim</p>
          <p className="mt-1 text-xs text-[#526075]">Tambahkan akun Roblox Premium untuk mulai mengirim Robux.</p>
        </div>
      )}

      {accounts.length > 0 && (
        <div className="space-y-2">
          {accounts.map((acc) => {
            const meta = STATUS_META[acc.status];
            const StatusIcon = meta.icon;
            const isOnCooldown = acc.cooldownUntil && new Date(acc.cooldownUntil) > new Date();
            return (
              <motion.div
                key={acc.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DCE4F0] bg-white p-4"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E8EEF7] bg-[#F8FAFD] text-[#0047FF]">
                    <User className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-display text-sm font-bold text-[#0F172A]">
                        @{acc.username}
                      </p>
                      {acc.isPremium && (
                        <span className="rounded-full bg-[#FEF3C7] px-1.5 py-0.5 text-[10px] font-bold text-[#92400E]">
                          PREMIUM
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-xs text-[#526075]">
                        {acc.robuxBalance.toLocaleString()} R$
                      </span>
                      {acc.proxyUrl && (
                        <span className="flex items-center gap-1 text-[10px] text-[#0047FF]">
                          <Wifi className="h-3 w-3" />
                          <span>Proxy</span>
                        </span>
                      )}
                      {!acc.proxyUrl && (
                        <span className="flex items-center gap-1 text-[10px] text-[#94A3B8]">
                          <WifiOff className="h-3 w-3" />
                          <span>No Proxy</span>
                        </span>
                      )}
                      {isOnCooldown && (
                        <span className="text-[10px] text-[#D97706]">
                          ⏳ Cooldown
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {/* Status badge */}
                  <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold ${meta.style}`}>
                    <StatusIcon className="h-3 w-3" />
                    {meta.label}
                  </span>

                  {/* Toggle status */}
                  {acc.status !== 'ACTIVE' && (
                    <button
                      onClick={() => handleChangeStatus(acc.id, 'ACTIVE')}
                      className="rounded-lg border border-[#BBF7D0] bg-[#DCFCE7] px-2.5 py-1 text-[11px] font-semibold text-[#166534] hover:brightness-95 cursor-pointer"
                    >
                      Aktifkan
                    </button>
                  )}
                  {acc.status === 'ACTIVE' && (
                    <button
                      onClick={() => handleChangeStatus(acc.id, 'PAUSED')}
                      className="rounded-lg border border-[#FDE68A] bg-[#FEF3C7] px-2.5 py-1 text-[11px] font-semibold text-[#92400E] hover:brightness-95 cursor-pointer"
                    >
                      Jeda
                    </button>
                  )}

                  {/* Hapus */}
                  <button
                    onClick={() => handleDelete(acc.id, acc.username)}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[#DC2626] hover:brightness-95 cursor-pointer"
                    aria-label="Hapus akun"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Summary */}
      {accounts.length > 0 && (
        <div className="rounded-xl border border-[#E8EEF7] bg-[#F8FAFD] p-3">
          <div className="flex flex-wrap gap-4 text-xs text-[#526075]">
            <span>Total: <strong className="text-[#0F172A]">{accounts.length} akun</strong></span>
            <span>Aktif: <strong className="text-[#166534]">{accounts.filter(a => a.status === 'ACTIVE').length}</strong></span>
            <span>Total Balance: <strong className="text-[#0047FF]">{accounts.reduce((s, a) => s + a.robuxBalance, 0).toLocaleString()} R$</strong></span>
          </div>
        </div>
      )}
      <LuxuryConfirmModal
        open={Boolean(pendingDelete)}
        title={`Hapus Akun @${pendingDelete?.username || ''}?`}
        message={`Akun @${pendingDelete?.username || ''} akan dihapus permanen dari daftar pengirim Robux. Tindakan ini tidak dapat dibatalkan.`}
        confirmLabel="Ya, Hapus Akun"
        variant="danger"
        busy={deleting}
        onConfirm={confirmDeleteAccount}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
