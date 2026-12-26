'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  Percent,
  Plus,
  RefreshCw,
  Tag,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { formatIDR } from '@/lib/pricing';
import type { PromoCode, ServiceType } from '@/lib/types';
import LuxuryConfirmModal from './LuxuryConfirmModal';

interface AdminPromoPanelProps {
  token: string;
  onFeedback: (fb: { type: 'success' | 'error'; text: string }) => void;
}

const SERVICE_OPTIONS: Array<{ id: ServiceType; label: string }> = [
  { id: 'robux_username', label: 'Via Username' },
  { id: 'robux_5hari', label: 'Pending 5 Hari' },
  { id: 'robux_instan', label: 'Via Login' },
  { id: 'item_game', label: 'Item Game' },
];

export default function AdminPromoPanel({
  token,
  onFeedback,
}: AdminPromoPanelProps) {
  const [promos, setPromos] = useState<PromoCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pendingDeletePromo, setPendingDeletePromo] = useState<PromoCode | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [discountType, setDiscountType] = useState<'percent' | 'fixed'>('percent');
  const [discountValue, setDiscountValue] = useState('10');
  const [maxDiscount, setMaxDiscount] = useState('');
  const [minOrderAmount, setMinOrderAmount] = useState('15000');
  const [maxUsage, setMaxUsage] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [applicableServices, setApplicableServices] = useState<ServiceType[]>([]);
  const [typeDropdownOpen, setTypeDropdownOpen] = useState(false);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [calMonth, setCalMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [expHour, setExpHour] = useState('23');
  const [expMinute, setExpMinute] = useState('59');

  const MONTH_NAMES = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  const DAY_NAMES = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

  function applyDateParts(year: number, monthIdx: number, day: number, hh = expHour, mm = expMinute) {
    const m = String(monthIdx + 1).padStart(2, '0');
    const d = String(day).padStart(2, '0');
    setExpiresAt(`${year}-${m}-${d}T${hh}:${mm}`);
  }

  function applyQuickDays(days: number) {
    const target = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    setCalMonth(new Date(target.getFullYear(), target.getMonth(), 1));
    setExpHour('23');
    setExpMinute('59');
    applyDateParts(target.getFullYear(), target.getMonth(), target.getDate(), '23', '59');
    setDatePickerOpen(false);
  }

  const formattedExpiresLabel = expiresAt
    ? new Date(expiresAt).toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Selamanya (Tanpa Batas)';

  const fetchPromos = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/promos', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = (await res.json()) as { promos?: PromoCode[] };
      if (res.ok && Array.isArray(json.promos)) {
        setPromos(json.promos);
      }
    } catch {
      onFeedback({ type: 'error', text: 'Gagal memuat daftar kode promo.' });
    } finally {
      setLoading(false);
    }
  }, [token, onFeedback]);

  useEffect(() => {
    void fetchPromos();
  }, [fetchPromos]);

  function resetForm() {
    setCode('');
    setDescription('');
    setDiscountType('percent');
    setDiscountValue('10');
    setMaxDiscount('');
    setMinOrderAmount('15000');
    setMaxUsage('');
    setExpiresAt('');
    setApplicableServices([]);
  }

  function toggleService(svc: ServiceType) {
    setApplicableServices((prev) =>
      prev.includes(svc) ? prev.filter((s) => s !== svc) : [...prev, svc]
    );
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/promos', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          description: description.trim(),
          discountType,
          discountValue: Number(discountValue) || 0,
          maxDiscount:
            discountType === 'percent' && maxDiscount
              ? Number(maxDiscount)
              : null,
          minOrderAmount: Number(minOrderAmount) || 0,
          maxUsage: maxUsage ? Number(maxUsage) : null,
          applicableServices,
          expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
          active: true,
        }),
      });
      const json = (await res.json()) as { promos?: PromoCode[]; error?: string };
      if (!res.ok) {
        onFeedback({ type: 'error', text: json.error || 'Gagal membuat kode promo.' });
        return;
      }
      if (Array.isArray(json.promos)) setPromos(json.promos);
      onFeedback({ type: 'success', text: `Kode promo ${code.trim().toUpperCase()} berhasil dibuat.` });
      resetForm();
      setShowCreateModal(false);
    } catch {
      onFeedback({ type: 'error', text: 'Koneksi bermasalah saat membuat promo.' });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleActive(promo: PromoCode) {
    setBusyId(promo.id);
    try {
      const res = await fetch('/api/admin/promos', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id: promo.id, active: !promo.active }),
      });
      const json = (await res.json()) as { promos?: PromoCode[]; error?: string };
      if (!res.ok) {
        onFeedback({ type: 'error', text: json.error || 'Gagal memperbarui status promo.' });
        return;
      }
      if (Array.isArray(json.promos)) setPromos(json.promos);
      onFeedback({
        type: 'success',
        text: `Kode promo ${promo.code} ${!promo.active ? 'diaktifkan' : 'dinonaktifkan'}.`,
      });
    } finally {
      setBusyId(null);
    }
  }

  function handleDelete(promo: PromoCode) {
    setPendingDeletePromo(promo);
  }

  async function confirmDeletePromo() {
    if (!pendingDeletePromo) return;
    const promo = pendingDeletePromo;
    setBusyId(promo.id);
    try {
      const res = await fetch(`/api/admin/promos?id=${encodeURIComponent(promo.id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = (await res.json()) as { promos?: PromoCode[]; error?: string };
      if (!res.ok) {
        onFeedback({ type: 'error', text: json.error || 'Gagal menghapus promo.' });
        return;
      }
      if (Array.isArray(json.promos)) setPromos(json.promos);
      onFeedback({ type: 'success', text: `Kode promo ${promo.code} dihapus.` });
    } finally {
      setBusyId(null);
      setPendingDeletePromo(null);
    }
  }

  return (
    <div className="space-y-4">
      {/* Header Action Bar */}
      <div className="blx-3d-blue rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base sm:text-lg font-extrabold text-[#0F172A] flex items-center gap-2">
            <Tag className="h-5 w-5 text-[#0047FF]" />
            <span>Kode Promo &amp; Diskon</span>
          </h2>
          <p className="mt-0.5 text-xs text-[#475569]">
            Buat kode diskon untuk buyer di Checkout. Tersinkron otomatis dengan Bot WhatsApp (`addpromo`, `promo`).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void fetchPromos()}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#93C5FD] bg-white/85 px-3 text-xs font-semibold text-[#0F172A] hover:bg-white cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="blx-sheen-btn inline-flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#003BFF] to-[#0070F3] px-4 font-display text-xs font-bold text-white shadow-[0_6px_16px_rgba(0,71,255,0.28)] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Buat Kode Promo</span>
          </button>
        </div>
      </div>

      {/* Promo List */}
      {loading ? (
        <div className="blx-3d-cyan rounded-2xl p-8 text-center text-sm text-[#475569]">
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#0047FF]" />
          <p className="mt-2">Memuat daftar kode promo...</p>
        </div>
      ) : promos.length === 0 ? (
        <div className="blx-3d-indigo rounded-2xl p-8 text-center">
          <Tag className="mx-auto h-9 w-9 text-[#0047FF]/60" />
          <p className="mt-2 font-display text-sm font-bold text-[#0F172A]">
            Belum ada kode promo
          </p>
          <p className="mt-1 text-xs text-[#475569]">
            Klik tombol &ldquo;Buat Kode Promo&rdquo; atau ketik <code className="font-mono font-bold">addpromo BLOXFI10 persen 10 20000 50 7</code> di grup Bot WhatsApp.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {promos.map((p) => {
            const expired = Boolean(p.expiresAt && Date.now() > new Date(p.expiresAt).getTime());
            const exhausted = Boolean(p.maxUsage && p.usedCount >= p.maxUsage);
            const isLive = p.active && !expired && !exhausted;
            const usagePct =
              p.maxUsage && p.maxUsage > 0
                ? Math.min(100, Math.round((p.usedCount / p.maxUsage) * 100))
                : 0;

            return (
              <div
                key={p.id}
                className={`rounded-2xl p-4 ${
                  isLive ? 'blx-3d-emerald' : 'blx-3d-amber'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-[#0A1638] px-2.5 py-1 font-mono text-sm font-extrabold tracking-wider text-white">
                        {p.code}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          isLive
                            ? 'bg-[#16A34A] text-white'
                            : 'bg-[#F59E0B] text-white'
                        }`}
                      >
                        {expired
                          ? 'Kedaluwarsa'
                          : exhausted
                            ? 'Kuota Habis'
                            : p.active
                              ? 'Aktif'
                              : 'Nonaktif'}
                      </span>
                    </div>
                    <p className="mt-2 font-display text-base font-extrabold text-[#0F172A]">
                      {p.discountType === 'percent'
                        ? `Diskon ${p.discountValue}%${p.maxDiscount ? ` (Maks ${formatIDR(p.maxDiscount)})` : ''}`
                        : `Potongan ${formatIDR(p.discountValue)}`}
                    </p>
                    {p.description && (
                      <p className="mt-0.5 text-xs text-[#475569]">{p.description}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={() => void handleToggleActive(p)}
                      className={`h-8 rounded-lg px-2.5 text-xs font-bold cursor-pointer ${
                        p.active
                          ? 'border border-[#F59E0B] bg-white/80 text-[#B45309]'
                          : 'bg-[#16A34A] text-white'
                      }`}
                    >
                      {p.active ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={() => void handleDelete(p)}
                      aria-label={`Hapus promo ${p.code}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#FCA5A5] bg-white/80 text-[#DC2626] hover:bg-[#FEE2E2] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl border border-white/60 bg-white/65 p-2.5 text-xs">
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-[#64748B]">Min. Belanja</p>
                    <p className="font-mono font-bold text-[#0F172A]">
                      {p.minOrderAmount > 0 ? formatIDR(p.minOrderAmount) : 'Tanpa Min.'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-[#64748B]">Pemakaian</p>
                    <p className="font-mono font-bold text-[#0F172A]">
                      {p.usedCount} / {p.maxUsage ? p.maxUsage : '∞'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-[#64748B]">Layanan</p>
                    <p className="font-semibold text-[#0F172A] truncate">
                      {p.applicableServices.length === 0
                        ? 'Semua Layanan'
                        : p.applicableServices.join(', ')}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-[#64748B]">Berlaku Sampai</p>
                    <p className="font-semibold text-[#0F172A]">
                      {p.expiresAt
                        ? new Date(p.expiresAt).toLocaleDateString('id-ID', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                            timeZone: 'Asia/Jakarta',
                          })
                        : 'Selamanya'}
                    </p>
                  </div>
                </div>

                {p.maxUsage && p.maxUsage > 0 && (
                  <div className="mt-2.5">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/80">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#0047FF] to-[#00B8F5]"
                        style={{ width: `${usagePct}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create Promo Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A1638]/55 p-4 backdrop-blur-xs">
          <div className="blx-3d-blue w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl p-5 shadow-2xl">
            <div className="flex items-center justify-between gap-2 border-b border-[#93C5FD]/50 pb-3">
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#003BFF] to-[#0088FF] text-white">
                  <Percent className="h-4.5 w-4.5" />
                </span>
                <div>
                  <h3 className="font-display text-base font-extrabold text-[#0F172A]">
                    Buat Kode Promo Baru
                  </h3>
                  <p className="text-xs text-[#475569]">Langsung aktif di halaman Checkout buyer</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/80 text-[#334155] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="mt-4 space-y-3.5 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-bold text-[#0F172A]">Kode Promo *</label>
                  <input
                    type="text"
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="BLOXFI10"
                    className="h-10 w-full rounded-xl border border-[#93C5FD] bg-white px-3 font-mono text-sm font-bold uppercase text-[#0F172A]"
                  />
                </div>
                <div className="relative">
                  <label className="mb-1 block font-bold text-[#0F172A]">Tipe Diskon *</label>
                  <button
                    type="button"
                    onClick={() => {
                      setTypeDropdownOpen((o) => !o);
                      setDatePickerOpen(false);
                    }}
                    className="flex h-10 w-full items-center justify-between gap-2 rounded-xl border border-[#93C5FD] bg-white px-3 text-left font-semibold text-[#0F172A] shadow-xs transition-all hover:border-[#0047FF] focus:border-[#0047FF] focus:outline-none cursor-pointer"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#003BFF] to-[#0070F3] text-white">
                        {discountType === 'percent' ? (
                          <Percent className="h-3.5 w-3.5" />
                        ) : (
                          <Wallet className="h-3.5 w-3.5" />
                        )}
                      </span>
                      <span>
                        {discountType === 'percent' ? 'Persentase (%)' : 'Nominal Tetap (Rp)'}
                      </span>
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#475569] transition-transform ${
                        typeDropdownOpen ? 'rotate-180 text-[#0047FF]' : ''
                      }`}
                    />
                  </button>

                  {typeDropdownOpen && (
                    <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 overflow-hidden rounded-2xl border border-[#93C5FD] bg-white p-1.5 shadow-[0_16px_36px_rgba(0,46,184,0.2)]">
                      {[
                        {
                          id: 'percent' as const,
                          title: 'Persentase (%)',
                          sub: 'Potongan persen dari subtotal',
                          icon: Percent,
                        },
                        {
                          id: 'fixed' as const,
                          title: 'Nominal Tetap (Rp)',
                          sub: 'Potongan rupiah langsung',
                          icon: Wallet,
                        },
                      ].map((opt) => {
                        const Icon = opt.icon;
                        const active = discountType === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setDiscountType(opt.id);
                              setTypeDropdownOpen(false);
                            }}
                            className={`flex w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-left transition-all cursor-pointer ${
                              active
                                ? 'bg-gradient-to-r from-[#003BFF] to-[#0070F3] text-white shadow-sm'
                                : 'text-[#0F172A] hover:bg-[#EFF6FF]'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                                  active ? 'bg-white/20 text-white' : 'bg-[#DBEAFE] text-[#0047FF]'
                                }`}
                              >
                                <Icon className="h-3.5 w-3.5" />
                              </span>
                              <div className="min-w-0">
                                <p className="text-xs font-bold leading-tight">{opt.title}</p>
                                <p className={`text-[10px] ${active ? 'text-white/80' : 'text-[#64748B]'}`}>
                                  {opt.sub}
                                </p>
                              </div>
                            </div>
                            {active && <Check className="h-4 w-4 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-bold text-[#0F172A]">
                    {discountType === 'percent' ? 'Nilai Diskon (%) *' : 'Potongan Harga (Rp) *'}
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={discountType === 'percent' ? 90 : 10000000}
                    value={discountValue}
                    onChange={(e) => setDiscountValue(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#93C5FD] bg-white px-3 font-mono text-sm font-bold text-[#0F172A]"
                  />
                </div>
                {discountType === 'percent' ? (
                  <div>
                    <label className="mb-1 block font-bold text-[#0F172A]">
                      Maks. Potongan (Rp, Opsional)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={maxDiscount}
                      onChange={(e) => setMaxDiscount(e.target.value)}
                      placeholder="Contoh: 20000"
                      className="h-10 w-full rounded-xl border border-[#93C5FD] bg-white px-3 font-mono text-sm text-[#0F172A]"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="mb-1 block font-bold text-[#0F172A]">
                      Minimal Belanja (Rp)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={minOrderAmount}
                      onChange={(e) => setMinOrderAmount(e.target.value)}
                      placeholder="0 = tanpa minimum"
                      className="h-10 w-full rounded-xl border border-[#93C5FD] bg-white px-3 font-mono text-sm text-[#0F172A]"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {discountType === 'percent' && (
                  <div>
                    <label className="mb-1 block font-bold text-[#0F172A]">Min. Belanja (Rp)</label>
                    <input
                      type="number"
                      min={0}
                      value={minOrderAmount}
                      onChange={(e) => setMinOrderAmount(e.target.value)}
                      className="h-10 w-full rounded-xl border border-[#93C5FD] bg-white px-3 font-mono text-sm text-[#0F172A]"
                    />
                  </div>
                )}
                <div>
                  <label className="mb-1 block font-bold text-[#0F172A]">Kuota Pakai</label>
                  <input
                    type="number"
                    min={1}
                    value={maxUsage}
                    onChange={(e) => setMaxUsage(e.target.value)}
                    placeholder="Kosong = Unlimited"
                    className="h-10 w-full rounded-xl border border-[#93C5FD] bg-white px-3 font-mono text-sm text-[#0F172A]"
                  />
                </div>
                <div className="relative">
                  <label className="mb-1 block font-bold text-[#0F172A]">Kadaluarsa</label>
                  <button
                    type="button"
                    onClick={() => {
                      setDatePickerOpen((o) => !o);
                      setTypeDropdownOpen(false);
                    }}
                    className="flex h-10 w-full items-center justify-between gap-2 rounded-xl border border-[#93C5FD] bg-white px-3 text-left text-xs font-semibold text-[#0F172A] shadow-xs transition-all hover:border-[#0047FF] cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <Calendar className="h-3.5 w-3.5 shrink-0 text-[#0047FF]" />
                      <span className="truncate">{formattedExpiresLabel}</span>
                    </span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 shrink-0 text-[#475569] transition-transform ${
                        datePickerOpen ? 'rotate-180 text-[#0047FF]' : ''
                      }`}
                    />
                  </button>

                  {datePickerOpen && (
                    <div className="mt-2 rounded-2xl border border-[#93C5FD] bg-gradient-to-b from-white via-[#F5F9FF] to-[#EAF3FF] p-3.5 shadow-[0_18px_40px_rgba(0,46,184,0.2)] sm:absolute sm:right-0 sm:top-[calc(100%+4px)] sm:z-30 sm:mt-0 sm:w-[300px]">
                      {/* Quick Presets */}
                      <div className="mb-3 flex flex-wrap gap-1.5">
                        {[
                          { label: '+1 Hari', days: 1 },
                          { label: '+3 Hari', days: 3 },
                          { label: '+7 Hari', days: 7 },
                          { label: '+30 Hari', days: 30 },
                        ].map((preset) => (
                          <button
                            key={preset.days}
                            type="button"
                            onClick={() => applyQuickDays(preset.days)}
                            className="rounded-lg border border-[#93C5FD] bg-white px-2.5 py-1 text-[11px] font-bold text-[#003EE0] hover:bg-[#0047FF] hover:text-white transition-colors cursor-pointer"
                          >
                            {preset.label}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => {
                            setExpiresAt('');
                            setDatePickerOpen(false);
                          }}
                          className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11px] font-bold text-[#475569] hover:bg-[#F1F5F9] cursor-pointer"
                        >
                          Selamanya
                        </button>
                      </div>

                      {/* Month Header */}
                      <div className="mb-2 flex items-center justify-between rounded-xl bg-gradient-to-r from-[#003BFF] to-[#0070F3] px-2.5 py-1.5 text-white">
                        <button
                          type="button"
                          onClick={() =>
                            setCalMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))
                          }
                          className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer"
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </button>
                        <span className="font-display text-xs font-bold">
                          {MONTH_NAMES[calMonth.getMonth()]} {calMonth.getFullYear()}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setCalMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))
                          }
                          className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </div>

                      {/* Days of Week */}
                      <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-[#64748B] mb-1">
                        {DAY_NAMES.map((d) => (
                          <span key={d} className="py-1">{d}</span>
                        ))}
                      </div>

                      {/* Calendar Grid */}
                      {(() => {
                        const y = calMonth.getFullYear();
                        const m = calMonth.getMonth();
                        const firstDay = new Date(y, m, 1).getDay();
                        const daysInMonth = new Date(y, m + 1, 0).getDate();
                        const selectedDateObj = expiresAt ? new Date(expiresAt) : null;
                        const cells: Array<number | null> = [
                          ...Array(firstDay).fill(null),
                          ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
                        ];
                        return (
                          <div className="grid grid-cols-7 gap-1">
                            {cells.map((day, idx) => {
                              if (day === null) return <span key={`empty-${idx}`} />;
                              const isSelected = Boolean(
                                selectedDateObj &&
                                  selectedDateObj.getFullYear() === y &&
                                  selectedDateObj.getMonth() === m &&
                                  selectedDateObj.getDate() === day
                              );
                              return (
                                <button
                                  key={day}
                                  type="button"
                                  onClick={() => applyDateParts(y, m, day)}
                                  className={`flex h-8 w-full items-center justify-center rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                    isSelected
                                      ? 'bg-gradient-to-br from-[#003BFF] to-[#0088FF] text-white shadow-sm'
                                      : 'text-[#0F172A] hover:bg-[#DBEAFE]'
                                  }`}
                                >
                                  {day}
                                </button>
                              );
                            })}
                          </div>
                        );
                      })()}

                      {/* Time Row */}
                      <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#BFDBFE] pt-2.5">
                        <span className="flex items-center gap-1 text-[11px] font-bold text-[#334155]">
                          <Clock className="h-3.5 w-3.5 text-[#0047FF]" />
                          <span>Jam (WIB)</span>
                        </span>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={expHour}
                            onChange={(e) => {
                              const hh = e.target.value;
                              setExpHour(hh);
                              if (expiresAt) {
                                const dt = new Date(expiresAt);
                                applyDateParts(dt.getFullYear(), dt.getMonth(), dt.getDate(), hh, expMinute);
                              }
                            }}
                            className="h-8 rounded-lg border border-[#93C5FD] bg-white px-2 font-mono text-xs font-bold text-[#0F172A]"
                          >
                            {Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0')).map((h) => (
                              <option key={h} value={h}>{h}</option>
                            ))}
                          </select>
                          <span className="font-bold text-[#475569]">:</span>
                          <select
                            value={expMinute}
                            onChange={(e) => {
                              const mm = e.target.value;
                              setExpMinute(mm);
                              if (expiresAt) {
                                const dt = new Date(expiresAt);
                                applyDateParts(dt.getFullYear(), dt.getMonth(), dt.getDate(), expHour, mm);
                              }
                            }}
                            className="h-8 rounded-lg border border-[#93C5FD] bg-white px-2 font-mono text-xs font-bold text-[#0F172A]"
                          >
                            {['00', '15', '30', '45', '59'].map((m) => (
                              <option key={m} value={m}>{m}</option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => setDatePickerOpen(false)}
                            className="h-8 rounded-lg bg-[#0047FF] px-3 text-xs font-bold text-white cursor-pointer"
                          >
                            OK
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="mb-1 block font-bold text-[#0F172A]">
                  Deskripsi Singkat (Opsional)
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Promo Akhir Tahun Diskon 10%"
                  className="h-10 w-full rounded-xl border border-[#93C5FD] bg-white px-3 text-sm text-[#0F172A]"
                />
              </div>

              <div>
                <label className="mb-1.5 block font-bold text-[#0F172A]">
                  Berlaku Untuk Layanan (kosongkan = Semua Layanan)
                </label>
                <div className="flex flex-wrap gap-2">
                  {SERVICE_OPTIONS.map((svc) => {
                    const active = applicableServices.includes(svc.id);
                    return (
                      <button
                        key={svc.id}
                        type="button"
                        onClick={() => toggleService(svc.id)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold cursor-pointer ${
                          active
                            ? 'border-[#0047FF] bg-[#0047FF] text-white'
                            : 'border-[#93C5FD] bg-white/80 text-[#334155]'
                        }`}
                      >
                        {active && <CheckCircle2 className="h-3.5 w-3.5" />}
                        <span>{svc.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="h-10 rounded-xl border border-[#CBD5E1] bg-white px-4 font-semibold text-[#334155] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="blx-sheen-btn inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-[#003BFF] to-[#0070F3] px-5 font-display font-bold text-white cursor-pointer disabled:opacity-50"
                >
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                  <span>Simpan Kode Promo</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <LuxuryConfirmModal
        open={Boolean(pendingDeletePromo)}
        title={`Hapus Kode Promo "${pendingDeletePromo?.code || ''}"?`}
        message={`Kode promo "${pendingDeletePromo?.code || ''}" akan dihapus permanen dan tidak bisa digunakan lagi oleh buyer di Checkout.`}
        confirmLabel="Ya, Hapus Promo"
        variant="danger"
        busy={busyId !== null}
        onConfirm={confirmDeletePromo}
        onCancel={() => setPendingDeletePromo(null)}
      />
    </div>
  );
}
