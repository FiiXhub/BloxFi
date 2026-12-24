'use client';

import Image from 'next/image';
import { AnimatePresence, motion } from 'motion/react';
import {
  BadgeCheck,
  Check,
  ChevronDown,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  Package,
  Search,
  Send,
  Star,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { RobuxIcon } from '@/components/BrandIcons';
import ConfirmModal from '@/components/ConfirmModal';
import { formatIDR, formatRobux } from '@/lib/pricing';
import type { OrderStatus, ReviewRecord } from '@/lib/types';
import {
  ADMIN_EASE,
  ORDER_STATUS_META,
  SERVICE_NAMES,
  type AdminOrder,
} from './admin-types';

// ─── ViaLoginCard — kartu kredensial terstruktur dengan toggle hide/show ─────

function ViaLoginCard({
  order,
  copiedId,
  onCopy,
  onReveal,
  revealedPassword,
  isBusy,
}: {
  order: AdminOrder;
  copiedId: string | null;
  onCopy: (key: string, value: string) => void;
  onReveal: () => void;
  revealedPassword?: string;
  isBusy: boolean;
}) {
  const [showPw, setShowPw] = useState(false);
  const [copiedAll, setCopiedAll] = useState(false);

  const displayPw = revealedPassword
    ? showPw ? revealedPassword : '●'.repeat(revealedPassword.length)
    : '●●●●●●●●';

  const handleCopyAll = async () => {
    const lines: string[] = [
      `Username: ${order.robloxUsername}`,
      `Password: ${revealedPassword || '(belum direveal)'}`,
    ];
    if (order.backupCodeNote) lines.push(`Backup Code: ${order.backupCodeNote}`);
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2000);
    } catch { /* ignore */ }
  };

  return (
    <div className="mt-2 rounded-xl border border-[#BFDBFE] bg-gradient-to-br from-[#EFF6FF] to-[#F8FAFD] p-3 space-y-2">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <div className="h-5 w-5 rounded-lg bg-[#0047FF] flex items-center justify-center shrink-0">
            <svg className="h-3 w-3 text-white" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
          </div>
          <p className="text-xs font-bold text-[#0047FF]">Kredensial Via Login</p>
        </div>
        {/* Salin Semua */}
        <button
          type="button"
          onClick={() => void handleCopyAll()}
          disabled={!revealedPassword}
          className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#BFDBFE] bg-white px-2.5 text-[11px] font-bold text-[#0047FF] cursor-pointer hover:bg-[#DBEAFE] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          title={!revealedPassword ? 'Reveal password dulu sebelum salin semua' : 'Salin semua kredensial'}
        >
          {copiedAll ? <Check className="h-3 w-3 text-[#16A34A]" /> : <Copy className="h-3 w-3" />}
          <span>{copiedAll ? '✓ Disalin' : 'Salin Semua'}</span>
        </button>
      </div>

      {/* Username */}
      <div className="flex items-center justify-between gap-2 rounded-lg bg-white border border-[#DBEAFE] px-3 py-2">
        <div className="min-w-0">
          <p className="text-[10px] font-bold text-[#64748B] uppercase tracking-wide">Username</p>
          <p className="font-mono text-xs font-bold text-[#0F172A] truncate">@{order.robloxUsername}</p>
        </div>
        <button type="button" onClick={() => onCopy(`usn-${order.id}`, order.robloxUsername)}
          className="shrink-0 inline-flex h-7 items-center gap-1 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-2 text-[11px] font-semibold text-[#0047FF] cursor-pointer hover:bg-[#DBEAFE]">
          {copiedId === `usn-${order.id}` ? <Check className="h-3 w-3 text-[#16A34A]" /> : <Copy className="h-3 w-3" />}
          <span>{copiedId === `usn-${order.id}` ? 'Disalin' : 'Salin'}</span>
        </button>
      </div>

      {/* Password */}
      <div className="flex items-center justify-between gap-2 rounded-lg bg-white border border-[#DBEAFE] px-3 py-2">
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold text-[#64748B] uppercase tracking-wide">Password</p>
          <p className="font-mono text-xs font-bold text-[#0F172A] break-all">{displayPw}</p>
        </div>
        <div className="flex gap-1 shrink-0">
          {/* Reveal / hide toggle */}
          <button type="button" disabled={isBusy}
            onClick={() => {
              if (revealedPassword) {
                setShowPw(p => !p);
              } else {
                onReveal();
              }
            }}
            className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-2 text-[11px] font-semibold text-[#0047FF] cursor-pointer hover:bg-[#DBEAFE] disabled:opacity-50">
            {isBusy ? <Loader2 className="h-3 w-3 animate-spin" /> : showPw && revealedPassword ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
            <span>{revealedPassword ? (showPw ? 'Sembunyikan' : 'Lihat') : 'Reveal'}</span>
          </button>
          {/* Salin password */}
          {revealedPassword && (
            <button type="button" onClick={() => onCopy(`pw-${order.id}`, revealedPassword)}
              className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-2 text-[11px] font-semibold text-[#0047FF] cursor-pointer hover:bg-[#DBEAFE]">
              {copiedId === `pw-${order.id}` ? <Check className="h-3 w-3 text-[#16A34A]" /> : <Copy className="h-3 w-3" />}
              <span>Salin</span>
            </button>
          )}
        </div>
      </div>

      {/* Backup Code */}
      {order.backupCodeNote && (
        <div className="flex items-center justify-between gap-2 rounded-lg bg-white border border-[#DBEAFE] px-3 py-2">
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold text-[#64748B] uppercase tracking-wide">Backup Code 2FA</p>
            <p className="font-mono text-xs font-bold text-[#0047FF] break-all">{order.backupCodeNote}</p>
          </div>
          <button type="button" onClick={() => onCopy(`bc-${order.id}`, order.backupCodeNote!)}
            className="shrink-0 inline-flex h-7 items-center gap-1 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-2 text-[11px] font-semibold text-[#0047FF] cursor-pointer hover:bg-[#DBEAFE]">
            {copiedId === `bc-${order.id}` ? <Check className="h-3 w-3 text-[#16A34A]" /> : <Copy className="h-3 w-3" />}
            <span>{copiedId === `bc-${order.id}` ? 'Disalin' : 'Salin'}</span>
          </button>
        </div>
      )}
    </div>
  );
}

interface AdminOrdersPanelProps {
  orders: AdminOrder[];
  statusFilter: string;
  serviceFilter: string;
  orderSearch: string;
  busyOrderCode: string | null;
  revealedPasswords: Record<string, string>;
  deletingAll?: boolean;
  selectedIds?: Set<string>;
  deletingSelected?: boolean;
  onStatusFilterChange: (next: string) => void;
  onServiceFilterChange: (next: string) => void;
  onOrderSearchChange: (next: string) => void;
  onSelectedIdsChange?: (next: Set<string>) => void;
  onDeleteSelected?: (ids: string[]) => void;
  onOrderAction: (
    invoiceCode: string,
    payload: Record<string, unknown>
  ) => Promise<void>;
  onDeleteAll?: () => void;
}

// ─── StatusDropdown — custom dropdown yang mewah untuk ubah status order ──────

const STATUS_OPTIONS: Array<{
  value: OrderStatus;
  label: string;
  badgeClass: string;
  dotColor: string;
}> = [
  { value: 'pending_payment', label: 'Menunggu Bayar', badgeClass: 'text-[#B45309] bg-[#FEF3C7] border-[#FDE68A]', dotColor: 'bg-[#F59E0B]' },
  { value: 'paid',            label: 'Dibayar',         badgeClass: 'text-[#0369A1] bg-[#E0F2FE] border-[#BAE6FD]', dotColor: 'bg-[#0EA5E9]' },
  { value: 'processing',      label: 'Diproses',        badgeClass: 'text-[#003EE0] bg-[#EFF6FF] border-[#BFDBFE]', dotColor: 'bg-[#0047FF]' },
  { value: 'completed',       label: 'Selesai',         badgeClass: 'text-[#15803D] bg-[#F0FDF4] border-[#BBF7D0]', dotColor: 'bg-[#16A34A]' },
  { value: 'failed',          label: 'Gagal',           badgeClass: 'text-[#B91C1C] bg-[#FEF2F2] border-[#FECACA]', dotColor: 'bg-[#EF4444]' },
  { value: 'cancelled',       label: 'Dibatalkan',      badgeClass: 'text-[#475569] bg-[#F1F5F9] border-[#E2E8F0]', dotColor: 'bg-[#94A3B8]' },
];

function StatusDropdown({
  value,
  onChange,
  disabled,
}: {
  value: OrderStatus;
  onChange: (s: OrderStatus) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useState<HTMLDivElement | null>(null);
  const domRef = containerRef[0];
  const setDomRef = containerRef[1];

  const current = STATUS_OPTIONS.find(o => o.value === value) ?? STATUS_OPTIONS[0];

  // Close on outside click
  useState(() => {
    const handler = (e: MouseEvent) => {
      if (domRef && !domRef.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  });

  return (
    <div className="relative" ref={setDomRef as unknown as React.Ref<HTMLDivElement>}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen(p => !p)}
        className={`inline-flex h-10 min-w-[150px] items-center justify-between gap-2 rounded-xl border px-3 text-xs font-semibold transition-all cursor-pointer select-none ${current.badgeClass} ${open ? 'ring-2 ring-[#0047FF]/20' : ''} disabled:opacity-50 disabled:cursor-not-allowed`}
      >
        <span className="flex items-center gap-1.5">
          <span className={`h-2 w-2 rounded-full shrink-0 ${current.dotColor}`} />
          {current.label}
        </span>
        <svg className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7"/></svg>
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-1.5 w-52 overflow-hidden rounded-2xl border border-[#DCE4F0] bg-white shadow-[0_8px_32px_rgba(15,23,42,0.14)]">
          <div className="p-1.5 space-y-0.5">
            {STATUS_OPTIONS.map((opt) => {
              const isActive = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => { onChange(opt.value); setOpen(false); }}
                  className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition-colors cursor-pointer ${
                    isActive ? `${opt.badgeClass} border` : 'text-[#334155] hover:bg-[#F8FAFD]'
                  }`}
                >
                  <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${opt.dotColor}`} />
                  <span className="flex-1">{opt.label}</span>
                  {isActive && (
                    <svg className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

const STATUS_FILTERS: Array<{ id: string; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'pending_payment', label: 'Pending' },
  { id: 'paid', label: 'Dibayar' },
  { id: 'processing', label: 'Diproses' },
  { id: 'completed', label: 'Selesai' },
  { id: 'failed', label: 'Gagal' },
  { id: 'cancelled', label: 'Batal' },
];

const SERVICE_FILTERS: Array<{ id: string; label: string }> = [
  { id: 'all', label: 'Semua Layanan' },
  { id: 'robux_username', label: 'Via Username' },
  { id: 'robux_instan', label: 'Via Login' },
  { id: 'robux_5hari', label: 'Pending 5 Hari' },
  { id: 'item_game', label: 'Item Game' },
];

export function AdminOrdersPanel({
  orders,
  statusFilter,
  serviceFilter,
  orderSearch,
  busyOrderCode,
  revealedPasswords,
  deletingAll,
  selectedIds,
  deletingSelected,
  onStatusFilterChange,
  onServiceFilterChange,
  onOrderSearchChange,
  onSelectedIdsChange,
  onDeleteSelected,
  onOrderAction,
  onDeleteAll,
}: AdminOrdersPanelProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [confirmDeleteSelected, setConfirmDeleteSelected] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  function toggleOrderExpanded(invoiceCode: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(invoiceCode)) next.delete(invoiceCode);
      else next.add(invoiceCode);
      return next;
    });
  }

  const activeSelectedIds = selectedIds ?? new Set<string>();
  const selectedCount = activeSelectedIds.size;

  function toggleOrderSelected(invoiceCode: string, checked: boolean) {
    if (!onSelectedIdsChange) return;
    const next = new Set(activeSelectedIds);
    if (checked) {
      next.add(invoiceCode);
    } else {
      next.delete(invoiceCode);
    }
    onSelectedIdsChange(next);
  }

  const filteredOrders = orders.filter((order) => {
    if (statusFilter !== 'all' && order.status !== statusFilter) return false;
    if (serviceFilter !== 'all' && order.serviceType !== serviceFilter) return false;
    if (orderSearch.trim()) {
      const q = orderSearch.trim().toLowerCase();
      return (
        order.invoiceCode.toLowerCase().includes(q) ||
        order.robloxUsername.toLowerCase().includes(q) ||
        order.customerWhatsapp.toLowerCase().includes(q)
      );
    }
    return true;
  });

  async function handleCopy(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(key);
      setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 1600);
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div className="rounded-2xl blx-luxury-card p-4 sm:p-5">
      <ConfirmModal
        open={confirmDeleteAll}
        title="Hapus Semua Transaksi?"
        message={`Seluruh ${orders.length} transaksi akan dihapus permanen dari database. Tindakan ini tidak dapat dibatalkan.`}
        confirmLabel="Ya, Hapus Semua"
        cancelLabel="Batal"
        variant="danger"
        loading={deletingAll}
        onConfirm={() => { onDeleteAll?.(); setConfirmDeleteAll(false); }}
        onCancel={() => !deletingAll && setConfirmDeleteAll(false)}
      />
      <ConfirmModal
        open={confirmDeleteSelected}
        title="Hapus Transaksi Terpilih?"
        message={`${selectedCount} transaksi terpilih akan dihapus permanen dari database. Tindakan ini tidak dapat dibatalkan.`}
        confirmLabel="Ya, Hapus Terpilih"
        cancelLabel="Batal"
        variant="danger"
        loading={deletingSelected}
        onConfirm={() => {
          onDeleteSelected?.(Array.from(activeSelectedIds));
          setConfirmDeleteSelected(false);
        }}
        onCancel={() => !deletingSelected && setConfirmDeleteSelected(false)}
      />
      {/* Header + Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-base sm:text-lg font-bold text-[#0F172A]">
            Daftar Transaksi Masuk
          </h2>
          <p className="text-xs text-[#526075]">
            Kelola status pesanan, kirim otomatis via .ROBLOSECURITY, atau cek
            kredensial order login.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedCount > 0 && onDeleteSelected && (
            <button
              type="button"
              onClick={() => setConfirmDeleteSelected(true)}
              disabled={deletingSelected}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#DC2626] px-3 text-xs font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-60 cursor-pointer shrink-0"
            >
              {deletingSelected ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
              <span>Hapus Terpilih ({selectedCount})</span>
            </button>
          )}
          {orders.length > 0 && onDeleteAll && (
            <button
              type="button"
              onClick={() => setConfirmDeleteAll(true)}
              disabled={deletingAll}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#FECACA] bg-white px-3 text-xs font-semibold text-[#DC2626] hover:bg-[#FEF2F2] disabled:opacity-60 cursor-pointer shrink-0"
            >
              {deletingAll ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
              <span>Hapus Semua</span>
            </button>
          )}
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5B6B82]" />
            <input
              type="text"
              value={orderSearch}
              onChange={(e) => onOrderSearchChange(e.target.value)}
              placeholder="Cari invoice, username, WA..."
              className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] pl-9 pr-9 text-sm text-[#0F172A] placeholder:text-[#5B6B82] focus:border-[#0041E0] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0041E0]/15"
            />
            {orderSearch && (
              <button
                type="button"
                onClick={() => onOrderSearchChange('')}
                aria-label="Hapus pencarian"
                className="absolute right-2 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-md text-[#526075] hover:bg-[#E8EEF6] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Compact Select Filters (No Horizontal Scrollbar) */}
      <div className="mt-3 grid grid-cols-2 gap-2 border-b border-[#EEF2F7] pb-3 sm:hidden">
        <div>
          <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-[#64748B]">
            Status
          </label>
          <select
            value={statusFilter}
            onChange={(e) => onStatusFilterChange(e.target.value)}
            className="h-9 w-full rounded-xl border border-[#DCE4F0] bg-[#F8FAFD] px-2.5 text-xs font-semibold text-[#0F172A] focus:border-[#0041E0] focus:bg-white focus:outline-none"
          >
            {STATUS_FILTERS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-[#64748B]">
            Layanan
          </label>
          <select
            value={serviceFilter}
            onChange={(e) => onServiceFilterChange(e.target.value)}
            className="h-9 w-full rounded-xl border border-[#DCE4F0] bg-[#F8FAFD] px-2.5 text-xs font-semibold text-[#0F172A] focus:border-[#0041E0] focus:bg-white focus:outline-none"
          >
            {SERVICE_FILTERS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Desktop Filter Pills (sm+) */}
      <div className="mt-3 hidden sm:flex flex-wrap gap-1.5 border-b border-[#EEF2F7] pb-2.5">
        {STATUS_FILTERS.map((item) => {
          const active = statusFilter === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onStatusFilterChange(item.id)}
              className={`h-8 shrink-0 rounded-lg px-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-[#0F172A] text-white shadow-xs'
                  : 'border border-[#DCE4F0] bg-[#FAFBFD] text-[#475569] hover:border-[#0041E0]/40 hover:text-[#0F172A]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="mt-2 hidden sm:flex flex-wrap gap-1.5 border-b border-[#EEF2F7] pb-2.5">
        {SERVICE_FILTERS.map((item) => {
          const active = serviceFilter === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onServiceFilterChange(item.id)}
              className={`h-7 shrink-0 rounded-lg px-2.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-[#0047FF] text-white shadow-xs'
                  : 'border border-[#DCE4F0] bg-[#FAFBFD] text-[#526075] hover:text-[#0F172A]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Orders Feed */}
      {filteredOrders.length === 0 ? (
        <div className="mt-5 rounded-xl border border-dashed border-[#CBD5E1] bg-[#FAFBFD] px-4 py-12 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-[#DCE4F0] bg-white text-[#0041E0]">
            <Package className="h-5 w-5" />
          </div>
          <p className="mt-3 font-display text-sm font-bold text-[#0F172A]">
            Belum Ada Pesanan Ditemukan
          </p>
          <p className="mt-1 text-xs text-[#526075]">
            Transaksi baru dari toko BloxFi akan tampil otomatis secara real
            time di sini.
          </p>
        </div>
      ) : (
        <div className="mt-3.5 space-y-2">
          {filteredOrders.map((order, idx) => {
            const statusMeta = ORDER_STATUS_META[order.status];
            const isBusy = busyOrderCode === order.invoiceCode;
            const isExpanded = expandedIds.has(order.invoiceCode);
            return (
              <motion.div
                key={order.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.2,
                  delay: Math.min(idx * 0.02, 0.15),
                  ease: ADMIN_EASE,
                }}
                className={`rounded-2xl border border-[#DCE4F0] border-l-4 ${
                  order.status === 'completed'
                    ? 'border-l-[#16A34A]'
                    : order.status === 'paid' || order.status === 'processing'
                      ? 'border-l-[#0047FF]'
                      : order.status === 'pending_payment'
                        ? 'border-l-[#F59E0B]'
                        : 'border-l-[#94A3B8]'
                } bg-white shadow-[0_2px_10px_rgba(15,23,42,0.03)] transition-all hover:border-[#93C5FD]`}
              >
                {/* Compact Header Row (Foto 3 style — klik untuk buka dropdown detail) */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => toggleOrderExpanded(order.invoiceCode)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggleOrderExpanded(order.invoiceCode);
                    }
                  }}
                  className="flex items-center justify-between gap-2.5 p-3 sm:px-4 sm:py-3 cursor-pointer select-none"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <input
                      type="checkbox"
                      aria-label={`Pilih pesanan ${order.invoiceCode}`}
                      checked={activeSelectedIds.has(order.invoiceCode)}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) =>
                        toggleOrderSelected(order.invoiceCode, e.target.checked)
                      }
                      className="h-4 w-4 shrink-0 cursor-pointer accent-[#0041E0]"
                    />
                    <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-xl border border-[#DCE4F0] bg-[#F8FAFD]">
                      {order.robloxAvatarUrl ? (
                        <Image
                          src={order.robloxAvatarUrl}
                          alt={order.robloxUsername}
                          fill
                          sizes="36px"
                          className="object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[#0041E0]">
                          <User className="h-4 w-4" />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1 text-[11px]">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCopy(`inv-${order.id}`, order.invoiceCode);
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-[#DCE4F0] bg-[#F8FAFD] px-1.5 py-0.5 font-mono font-bold text-[#0F172A] hover:border-[#0041E0]/40 cursor-pointer"
                          title="Salin kode invoice"
                        >
                          <span>{order.invoiceCode}</span>
                          {copiedId === `inv-${order.id}` ? (
                            <Check className="h-2.5 w-2.5 text-[#16A34A]" />
                          ) : (
                            <Copy className="h-2.5 w-2.5 text-[#526075]" />
                          )}
                        </button>

                        <span
                          className={`inline-flex items-center rounded-md border px-1.5 py-0.5 font-semibold ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>

                        <span className="inline-flex items-center rounded-md border border-[#DBEAFE] bg-[#EFF6FF] px-1.5 py-0.5 font-semibold text-[#003EE0]">
                          {SERVICE_NAMES[order.serviceType]}
                        </span>
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <p className="font-display text-xs sm:text-sm font-bold text-[#0F172A] truncate">
                          {order.robloxDisplayName && order.robloxDisplayName.toLowerCase() !== order.robloxUsername.toLowerCase()
                            ? `${order.robloxDisplayName} (@${order.robloxUsername})`
                            : `@${order.robloxUsername}`}
                        </p>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCopy(`user-${order.id}`, order.robloxUsername);
                          }}
                          className="inline-flex h-5 items-center gap-1 rounded-md border border-[#BFDBFE] bg-[#EFF6FF] px-1.5 text-[10px] font-bold text-[#0047FF] hover:bg-[#DBEAFE] cursor-pointer"
                          title="Salin username Roblox"
                        >
                          {copiedId === `user-${order.id}` ? (
                            <Check className="h-2.5 w-2.5 text-[#16A34A]" />
                          ) : (
                            <Copy className="h-2.5 w-2.5" />
                          )}
                          <span>{copiedId === `user-${order.id}` ? 'Disalin' : 'Salin'}</span>
                        </button>

                        <span className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-[#FAFBFD] px-1.5 py-0.5 text-[10px] font-bold text-[#003EE0] tabular-nums">
                          {order.itemName ? (
                            <span className="text-[#0F172A] truncate max-w-[140px]">
                              {order.itemName}
                            </span>
                          ) : (
                            <>
                              <RobuxIcon className="h-3 w-3" />
                              <span>{formatRobux(order.robuxAmount)} R$</span>
                            </>
                          )}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="hidden sm:inline font-mono text-xs font-bold text-[#0F172A] tabular-nums">
                      {formatIDR(order.totalAmount)}
                    </span>
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFD] text-[#475569] transition-transform ${
                        isExpanded ? 'rotate-180 text-[#0047FF] border-[#BFDBFE] bg-[#EFF6FF]' : ''
                      }`}
                    >
                      <ChevronDown className="h-4 w-4" />
                    </span>
                  </div>
                </div>

                {/* Collapsible Dropdown Detail Panel */}
                <AnimatePresence initial={false}>
                  {isExpanded && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2, ease: ADMIN_EASE }}
                      className="overflow-hidden border-t border-[#EEF2F7]"
                    >
                      <div className="p-3 sm:p-4 space-y-3 bg-[#FAFBFD]/60">
                        {/* Compact 4-Metric Strip */}
                        <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#EEF2F7] bg-white px-2.5 py-2 text-[11px] sm:grid-cols-4">
                          <div className="min-w-0">
                            <span className="block text-[10px] text-[#64748B]">WhatsApp</span>
                            <button
                              type="button"
                              onClick={() =>
                                handleCopy(`wa-${order.id}`, order.customerWhatsapp)
                              }
                              className="inline-flex items-center gap-1 font-mono font-semibold text-[#0F172A] hover:text-[#003EE0] cursor-pointer truncate max-w-full"
                              title="Salin WhatsApp pembeli"
                            >
                              <span className="truncate">{order.customerWhatsapp}</span>
                              {copiedId === `wa-${order.id}` ? (
                                <Check className="h-2.5 w-2.5 shrink-0 text-[#16A34A]" />
                              ) : (
                                <Copy className="h-2.5 w-2.5 shrink-0 text-[#64748B]" />
                              )}
                            </button>
                          </div>
                          <div>
                            <span className="block text-[10px] text-[#64748B]">Total Bayar</span>
                            <strong className="font-mono font-bold text-[#0F172A] tabular-nums">
                              {formatIDR(order.totalAmount)}
                            </strong>
                          </div>
                          <div className="min-w-0">
                            <span className="block text-[10px] text-[#64748B]">Metode</span>
                            <span className="block font-medium text-[#334155] truncate">
                              {order.paymentChannelName}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <span className="block text-[10px] text-[#64748B]">Waktu</span>
                            <span className="block font-medium text-[#334155] truncate">
                              {new Date(order.createdAt).toLocaleString('id-ID', {
                                day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
                              })}
                            </span>
                          </div>
                        </div>

                        {order.gamepassPriceRequired && (
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#BAE6FD] bg-[#F0F9FF] px-2.5 py-1.5 text-[11px] text-[#0369A1]">
                            <p className="font-mono font-semibold truncate">
                              Wajib Gamepass: {formatRobux(order.gamepassPriceRequired)} R$
                              {order.gamepassUrl ? ` · ${order.gamepassUrl}` : ''}
                            </p>
                            {order.gamepassUrl && (
                              <button
                                type="button"
                                onClick={() => handleCopy(`gp-${order.id}`, order.gamepassUrl!)}
                                className="inline-flex h-6 items-center gap-1 rounded-md border border-[#7DD3FC] bg-white px-2 text-[11px] font-bold text-[#0369A1] hover:bg-[#E0F2FE] cursor-pointer"
                              >
                                {copiedId === `gp-${order.id}` ? <Check className="h-3 w-3 text-[#16A34A]" /> : <Copy className="h-3 w-3" />}
                                <span>{copiedId === `gp-${order.id}` ? 'Disalin' : 'Salin Link'}</span>
                              </button>
                            )}
                          </div>
                        )}

                        {order.serviceType === 'robux_instan' && order.hasLoginPassword && (
                          <ViaLoginCard
                            order={order}
                            copiedId={copiedId}
                            onCopy={handleCopy}
                            onReveal={() => onOrderAction(order.invoiceCode, { action: 'reveal_login_password' })}
                            revealedPassword={revealedPasswords[order.invoiceCode]}
                            isBusy={isBusy}
                          />
                        )}

                        {order.serviceType !== 'robux_instan' && order.backupCodeNote && (
                          <p className="text-xs text-[#475569]">
                            Catatan 2FA/Backup: {order.backupCodeNote}
                          </p>
                        )}

                        {/* Actions */}
                        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
                          <StatusDropdown
                            value={order.status}
                            disabled={isBusy}
                            onChange={(newStatus) =>
                              onOrderAction(order.invoiceCode, {
                                action: 'update_status',
                                status: newStatus,
                              })
                            }
                          />

                          {(order.serviceType === 'robux_username' ||
                            order.serviceType === 'robux_instan' ||
                            order.serviceType === 'item_game') &&
                            (order.status === 'paid' || order.status === 'processing') && (
                            <motion.button
                              type="button"
                              whileTap={{ scale: 0.96 }}
                              disabled={isBusy}
                              onClick={() =>
                                onOrderAction(order.invoiceCode, { action: 'mark_sent' })
                              }
                              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#15803D] via-[#16A34A] to-[#15803D] px-3.5 text-xs font-semibold text-white hover:brightness-105 disabled:opacity-60 cursor-pointer shadow-xs"
                            >
                              {isBusy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Check className="h-3.5 w-3.5" />
                              )}
                              <span>Tandai Selesai</span>
                            </motion.button>
                          )}

                          {order.serviceType === 'robux_5hari' &&
                            (order.status === 'paid' || order.status === 'processing') && (
                            <motion.button
                              type="button"
                              whileTap={{ scale: 0.96 }}
                              disabled={isBusy}
                              onClick={() =>
                                onOrderAction(order.invoiceCode, {
                                  action: 'dispatch_5hari',
                                })
                              }
                              className="blx-sheen-btn inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#002EB8] via-[#0041E0] to-[#0052D4] px-3.5 text-xs font-semibold text-white hover:brightness-105 disabled:opacity-60 cursor-pointer shadow-xs"
                            >
                              {isBusy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Send className="h-3.5 w-3.5" />
                              )}
                              <span>Kirim Otomatis</span>
                            </motion.button>
                          )}
                        </div>

                        {order.dispatchLogs.length > 0 && (
                          <div className="border-t border-[#E8EEF6] pt-2 text-[11px] text-[#526075]">
                            Log terakhir:{' '}
                            <span className="font-medium text-[#334155]">
                              {
                                order.dispatchLogs[order.dispatchLogs.length - 1]
                                  ?.message
                              }
                            </span>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface AdminReviewsPanelProps {
  reviews: ReviewRecord[];
  busyReviewId: string | null;
  onDeleteReview: (reviewId: string) => Promise<void>;
  deletingAll?: boolean;
  onDeleteAll?: () => void;
}

export function AdminReviewsPanel({
  reviews,
  busyReviewId,
  onDeleteReview,
  deletingAll,
  onDeleteAll,
}: AdminReviewsPanelProps) {
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const avgRating =
    reviews.length > 0
      ? (
          reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
        ).toFixed(1)
      : null;

  return (
    <div className="rounded-2xl blx-luxury-card p-4 sm:p-5">
      <ConfirmModal
        open={confirmDeleteAll}
        title="Hapus Semua Ulasan?"
        message={`Seluruh ${reviews.length} ulasan akan dihapus permanen dari database. Tindakan ini tidak dapat dibatalkan.`}
        confirmLabel="Ya, Hapus Semua"
        cancelLabel="Batal"
        variant="danger"
        loading={deletingAll}
        onConfirm={() => { onDeleteAll?.(); setConfirmDeleteAll(false); }}
        onCancel={() => !deletingAll && setConfirmDeleteAll(false)}
      />
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEF2F7] pb-4">
        <div>
          <h2 className="font-display text-base sm:text-lg font-bold text-[#0F172A]">
            Moderasi Ulasan Pembeli
          </h2>
          <p className="text-xs text-[#526075]">
            Ulasan terverifikasi dari pembeli yang telah menyelesaikan transaksi
            di BloxFi.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {reviews.length > 0 && onDeleteAll && (
            <button
              type="button"
              onClick={() => setConfirmDeleteAll(true)}
              disabled={deletingAll}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#FECACA] bg-white px-3 text-xs font-semibold text-[#DC2626] hover:bg-[#FEF2F2] disabled:opacity-60 cursor-pointer"
            >
              {deletingAll ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
              <span>Hapus Semua</span>
            </button>
          )}
          <div className="flex items-center gap-2 rounded-xl border border-[#DCE4F0] bg-[#FAFBFD] px-3 py-2 text-xs">
            <Star className="h-4 w-4 fill-[#F59E0B] text-[#F59E0B]" />
            <span className="font-mono font-bold text-[#0F172A] tabular-nums">
              {avgRating ? `${avgRating} / 5.0` : 'Belum ada rating'}
            </span>
            <span className="text-[#526075]">· {reviews.length} ulasan</span>
          </div>
        </div>
      </div>

      {reviews.length === 0 ? (
        <div className="mt-5 rounded-xl border border-dashed border-[#CBD5E1] bg-[#FAFBFD] px-4 py-12 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-[#DCE4F0] bg-white text-[#0041E0]">
            <Star className="h-5 w-5" />
          </div>
          <p className="mt-3 font-display text-sm font-bold text-[#0F172A]">
            Belum Ada Ulasan Masuk
          </p>
          <p className="mt-1 text-xs text-[#526075]">
            Ulasan pembeli terverifikasi akan muncul otomatis di sini dan di
            beranda toko.
          </p>
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-3 xl:grid-cols-2">
          {reviews.map((rev, idx) => (
            <motion.div
              key={rev.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.22,
                delay: Math.min(idx * 0.03, 0.18),
                ease: ADMIN_EASE,
              }}
              className="flex flex-col justify-between gap-3 rounded-2xl border border-[#DCE4F0] bg-white p-3.5 sm:p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)] transition-all hover:border-[#93C5FD]"
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-[#DCE4F0] bg-[#F8FAFD]">
                    {rev.robloxAvatarUrl ? (
                      <Image
                        src={rev.robloxAvatarUrl}
                        alt={rev.robloxUsername}
                        fill
                        sizes="40px"
                        className="object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[#0041E0]">
                        <User className="h-4 w-4" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 font-display text-sm font-bold text-[#0F172A]">
                        @{rev.robloxUsername}
                        <BadgeCheck className="h-3.5 w-3.5 text-[#0041E0]" />
                      </span>
                      <span className="rounded-md border border-[#E2E8F0] bg-[#F8FAFD] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#526075]">
                        {rev.invoiceCode}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] font-medium text-[#526075] truncate">
                      <span className="font-semibold text-[#003EE0]">{SERVICE_NAMES[rev.serviceType]}</span>
                      {' · '}
                      {rev.itemName
                        ? `${rev.gameName}: ${rev.itemName}`
                        : `${formatRobux(rev.robuxAmount)} R$`}
                    </p>
                  </div>
                </div>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  disabled={busyReviewId === rev.id}
                  onClick={() => onDeleteReview(rev.id)}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#FECACA] bg-white text-[#DC2626] hover:bg-[#FEF2F2] disabled:opacity-50 cursor-pointer"
                  title="Hapus ulasan"
                >
                  {busyReviewId === rev.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                </motion.button>
              </div>

              <div className="rounded-xl border border-[#EEF2F7] bg-[#F8FAFD] px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`h-3 w-3 ${
                          star <= rev.rating
                            ? 'fill-[#F59E0B] text-[#F59E0B]'
                            : 'fill-[#E2E8F0] text-[#CBD5E1]'
                        }`}
                      />
                    ))}
                    <span className="ml-1 font-mono text-[11px] font-bold text-[#0F172A]">
                      {rev.rating}.0
                    </span>
                  </div>
                  <span className="text-[10px] text-[#64748B]">
                    {new Date(rev.createdAt).toLocaleString('id-ID', {
                      day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
                    })}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#334155] whitespace-pre-line break-words">
                  {rev.comment}
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
