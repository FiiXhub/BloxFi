'use client';

import Image from 'next/image';
import { useState } from 'react';
import {
  Calculator,
  CheckCircle2,
  Download,
  FolderPlus,
  Gamepad2,
  Globe,
  ImagePlus,
  Link2,
  Loader2,
  MapPin,
  Pencil,
  Save,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { formatIDR } from '@/lib/pricing';
import type { GameCategory, GameItem, ItemGameRateConfig } from '@/lib/types';
import LuxuryConfirmModal from './LuxuryConfirmModal';

interface AdminCategoryManagerProps {
  token: string;
  categories: GameCategory[];
  itemsState: GameItem[];
  itemGameRate: ItemGameRateConfig;
  saving: boolean;
  onCategoriesChange: (next: GameCategory[], syncedItems?: GameItem[]) => void;
  onItemGameRateChange: (next: ItemGameRateConfig) => void;
  onSaveItemRate: (recalcAll: boolean) => Promise<void>;
  onFeedback: (fb: { type: 'success' | 'error'; text: string }) => void;
}

export default function AdminCategoryManager({
  token,
  categories,
  itemsState,
  itemGameRate,
  saving,
  onCategoriesChange,
  onItemGameRateChange,
  onSaveItemRate,
  onFeedback,
}: AdminCategoryManagerProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [badge, setBadge] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [uploading, setUploading] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  // Auto-Import dari Link Game Roblox
  const [robloxLink, setRobloxLink] = useState('');
  const [fetchingRoblox, setFetchingRoblox] = useState(false);
  const [committingImport, setCommittingImport] = useState(false);
  const [importPreview, setImportPreview] = useState<{
    placeId: string;
    universeId: number;
    gameName: string;
    coverUrl: string | null;
    badge: string;
    gamepasses: Array<{
      gamepassId: number;
      name: string;
      description: string;
      robuxValue: number;
      imageUrl: string | null;
      selected: boolean;
    }>;
  } | null>(null);

  async function handleFetchRobloxGame() {
    if (!robloxLink.trim()) return;
    setFetchingRoblox(true);
    setImportPreview(null);
    try {
      const res = await fetch('/api/admin/categories/import-roblox', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ mode: 'preview', gameUrl: robloxLink.trim() }),
      });
      const json = (await res.json()) as {
        placeId?: string;
        universeId?: number;
        gameName?: string;
        coverUrl?: string | null;
        gamepasses?: Array<{
          gamepassId: number;
          name: string;
          description: string;
          robuxValue: number;
          imageUrl: string | null;
        }>;
        error?: string;
      };
      if (!res.ok || !json.gameName) {
        onFeedback({
          type: 'error',
          text: json.error || 'Gagal mengambil data game dari link Roblox.',
        });
        return;
      }
      setImportPreview({
        placeId: json.placeId || '',
        universeId: json.universeId || 0,
        gameName: json.gameName,
        coverUrl: json.coverUrl || null,
        badge: 'Populer',
        gamepasses: (json.gamepasses || []).map((gp) => ({
          ...gp,
          selected: true,
        })),
      });
      onFeedback({
        type: 'success',
        text: `Berhasil mendeteksi "${json.gameName}" beserta ${(json.gamepasses || []).length} Gamepass!`,
      });
    } catch {
      onFeedback({ type: 'error', text: 'Koneksi bermasalah saat menghubungi Roblox.' });
    } finally {
      setFetchingRoblox(false);
    }
  }

  async function handleCommitRobloxImport() {
    if (!importPreview) return;
    const chosen = importPreview.gamepasses.filter((gp) => gp.selected);
    setCommittingImport(true);
    try {
      const res = await fetch('/api/admin/categories/import-roblox', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          mode: 'commit',
          categoryName: importPreview.gameName,
          coverUrl: importPreview.coverUrl,
          subtitle: 'Gift Gamepass & Item In-Game',
          badge: importPreview.badge,
          items: chosen.map((gp) => ({
            gamepassId: gp.gamepassId,
            name: gp.name,
            description: gp.description,
            robuxValue: gp.robuxValue,
            price: Math.max(500, Math.round(gp.robuxValue * activeRate)),
            imageUrl: gp.imageUrl,
          })),
        }),
      });
      const json = (await res.json()) as {
        imported?: boolean;
        addedCount?: number;
        updatedCount?: number;
        categories?: GameCategory[];
        gameItems?: GameItem[];
        error?: string;
      };
      if (!res.ok || !json.imported || !Array.isArray(json.categories)) {
        onFeedback({ type: 'error', text: json.error || 'Gagal mengimport ke katalog.' });
        return;
      }
      onCategoriesChange(json.categories, json.gameItems);
      onFeedback({
        type: 'success',
        text: `Kategori "${importPreview.gameName}" & ${json.addedCount || 0} item baru (${json.updatedCount || 0} diperbarui) berhasil masuk ke Toko!`,
      });
      setImportPreview(null);
      setRobloxLink('');
    } catch {
      onFeedback({ type: 'error', text: 'Koneksi bermasalah saat menyimpan import.' });
    } finally {
      setCommittingImport(false);
    }
  }

  const activeRate =
    itemGameRate.pricingMode === 'regional'
      ? itemGameRate.regionalRatePerRobux
      : itemGameRate.ratePerRobux;

  function openCreateModal() {
    setEditingId(null);
    setName('');
    setSubtitle('Gift Gamepass & Item In-Game');
    setBadge('');
    setImageUrl('');
    setSortOrder(String(categories.length));
    setModalOpen(true);
  }

  function openEditModal(cat: GameCategory) {
    setEditingId(cat.id);
    setName(cat.name);
    setSubtitle(cat.subtitle || '');
    setBadge(cat.badge || '');
    setImageUrl(cat.imageUrl || '');
    setSortOrder(String(cat.sortOrder ?? 0));
    setModalOpen(true);
  }

  async function uploadImageFile(file: File, target: 'modal' | string) {
    setUploading(target);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/admin/uploads/item-image', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      });
      const json = (await res.json()) as { imageUrl?: string; error?: string };
      if (!res.ok || !json.imageUrl) {
        onFeedback({ type: 'error', text: json.error || 'Gagal mengunggah gambar kategori.' });
        return;
      }

      if (target === 'modal') {
        setImageUrl(json.imageUrl);
      } else {
        const patchRes = await fetch('/api/admin/categories', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ id: target, imageUrl: json.imageUrl }),
        });
        const patchJson = (await patchRes.json()) as {
          categories?: GameCategory[];
          error?: string;
        };
        if (patchRes.ok && Array.isArray(patchJson.categories)) {
          onCategoriesChange(patchJson.categories);
          onFeedback({ type: 'success', text: 'Gambar kategori berhasil diperbarui.' });
        } else {
          onFeedback({ type: 'error', text: patchJson.error || 'Gagal menyimpan gambar kategori.' });
        }
      }
    } catch {
      onFeedback({ type: 'error', text: 'Koneksi bermasalah saat upload gambar.' });
    } finally {
      setUploading(null);
    }
  }

  async function handleSubmitModal(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    try {
      const method = editingId ? 'PATCH' : 'POST';
      const payload = {
        ...(editingId ? { id: editingId } : {}),
        name: name.trim(),
        subtitle: subtitle.trim(),
        badge: badge.trim(),
        imageUrl: imageUrl || null,
        sortOrder: Number(sortOrder) || 0,
      };
      const res = await fetch('/api/admin/categories', {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        categories?: GameCategory[];
        gameItems?: GameItem[];
        error?: string;
      };
      if (!res.ok || !Array.isArray(json.categories)) {
        onFeedback({ type: 'error', text: json.error || 'Gagal menyimpan kategori.' });
        return;
      }
      onCategoriesChange(json.categories, json.gameItems);
      onFeedback({
        type: 'success',
        text: editingId
          ? `Kategori "${name.trim()}" berhasil diperbarui.`
          : `Kategori "${name.trim()}" berhasil ditambahkan.`,
      });
      setModalOpen(false);
    } catch {
      onFeedback({ type: 'error', text: 'Koneksi bermasalah saat menyimpan kategori.' });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleActive(cat: GameCategory) {
    setBusyId(cat.id);
    try {
      const res = await fetch('/api/admin/categories', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id: cat.id, active: !cat.active }),
      });
      const json = (await res.json()) as { categories?: GameCategory[]; error?: string };
      if (res.ok && Array.isArray(json.categories)) {
        onCategoriesChange(json.categories);
        onFeedback({
          type: 'success',
          text: `Kategori "${cat.name}" ${!cat.active ? 'ditampilkan' : 'disembunyikan'} di toko.`,
        });
      }
    } finally {
      setBusyId(null);
    }
  }

  function handleDelete(cat: GameCategory) {
    const count = itemsState.filter(
      (i) => i.game.trim().toLowerCase() === cat.name.trim().toLowerCase()
    ).length;
    setConfirmState({
      title: `Hapus Kategori "${cat.name}"?`,
      message:
        count > 0
          ? `Tindakan ini akan menghapus kategori "${cat.name}" BESERTA seluruh ${count} item game di dalamnya secara permanen.`
          : `Kategori "${cat.name}" akan dihapus permanen dari daftar kategori toko.`,
      confirmLabel: count > 0 ? `Ya, Hapus Kategori & ${count} Item` : 'Ya, Hapus Kategori',
      onConfirm: async () => {
        setBusyId(cat.id);
        try {
          const res = await fetch(
            `/api/admin/categories?id=${encodeURIComponent(cat.id)}&deleteItems=true`,
            {
              method: 'DELETE',
              headers: { Authorization: `Bearer ${token}` },
            }
          );
          const json = (await res.json()) as {
            categories?: GameCategory[];
            gameItems?: GameItem[];
            error?: string;
          };
          if (res.ok && Array.isArray(json.categories)) {
            onCategoriesChange(json.categories, json.gameItems);
            onFeedback({
              type: 'success',
              text:
                count > 0
                  ? `Kategori "${cat.name}" dan ${count} item di dalamnya berhasil dihapus.`
                  : `Kategori "${cat.name}" dihapus.`,
            });
          }
        } finally {
          setBusyId(null);
          setConfirmState(null);
        }
      },
    });
  }

  // Deteksi grup item yatim (ada di Katalog Item tapi kategorinya tidak ada di Daftar Kategori)
  const orphanGameGroups = (() => {
    const catSet = new Set(categories.map((c) => c.name.trim().toLowerCase()));
    const map = new Map<string, { game: string; count: number; coverUrl: string | null }>();
    for (const it of itemsState) {
      const key = it.game.trim().toLowerCase();
      if (!key || catSet.has(key)) continue;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
        if (!existing.coverUrl && it.imageUrl) existing.coverUrl = it.imageUrl;
      } else {
        map.set(key, { game: it.game.trim(), count: 1, coverUrl: it.imageUrl || null });
      }
    }
    return Array.from(map.values());
  })();

  async function handleRestoreOrphanCategory(group: {
    game: string;
    count: number;
    coverUrl: string | null;
  }) {
    setBusyId(`restore-${group.game}`);
    try {
      const res = await fetch('/api/admin/categories', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: group.game,
          subtitle: 'Gift Gamepass & Item In-Game',
          imageUrl: group.coverUrl,
          sortOrder: categories.length,
          active: true,
        }),
      });
      const json = (await res.json()) as { categories?: GameCategory[]; error?: string };
      if (res.ok && Array.isArray(json.categories)) {
        onCategoriesChange(json.categories);
        onFeedback({
          type: 'success',
          text: `Kategori "${group.game}" berhasil dipulihkan (${group.count} item tersinkron).`,
        });
      } else {
        onFeedback({ type: 'error', text: json.error || 'Gagal memulihkan kategori.' });
      }
    } finally {
      setBusyId(null);
    }
  }

  function handleDeleteOrphanItems(gameName: string, count: number) {
    setConfirmState({
      title: `Hapus ${count} Item Tanpa Kategori?`,
      message: `Seluruh ${count} item milik "${gameName}" akan dihapus permanen dari Katalog Item.`,
      confirmLabel: `Ya, Hapus ${count} Item`,
      onConfirm: async () => {
        setBusyId(`del-orphan-${gameName}`);
        try {
          const res = await fetch('/api/admin/categories', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ action: 'delete_orphan_items', gameName }),
          });
          const json = (await res.json()) as {
            categories?: GameCategory[];
            gameItems?: GameItem[];
            error?: string;
          };
          if (res.ok && Array.isArray(json.gameItems)) {
            onCategoriesChange(json.categories || categories, json.gameItems);
            onFeedback({
              type: 'success',
              text: `Seluruh ${count} item "${gameName}" berhasil dibersihkan.`,
            });
          } else {
            onFeedback({ type: 'error', text: json.error || 'Gagal menghapus item.' });
          }
        } finally {
          setBusyId(null);
          setConfirmState(null);
        }
      },
    });
  }

  return (
    <div className="space-y-4">
      {/* Rate Item Game Card (Global vs Regional) */}
      <div className="blx-3d-cyan rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#93C5FD]/40 pb-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#003BFF] to-[#0088FF] text-white shadow-xs">
              <Calculator className="h-4.5 w-4.5" />
            </span>
            <div>
              <h3 className="font-display text-base font-extrabold text-[#0F172A]">
                Rate Harga Item Game (Global / Regional)
              </h3>
              <p className="text-xs text-[#475569]">
                Atur rate per 1 Robux (misal 110 → 500 R$ = {formatIDR(500 * activeRate)}). Harga item otomatis terhitung saat tambah item atau hitung ulang serentak.
              </p>
            </div>
          </div>

          {/* Mode Selector: Global vs Regional */}
          <div className="inline-flex rounded-xl border border-[#93C5FD] bg-white/85 p-1">
            <button
              type="button"
              onClick={() =>
                onItemGameRateChange({ ...itemGameRate, pricingMode: 'global' })
              }
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                itemGameRate.pricingMode === 'global'
                  ? 'bg-gradient-to-r from-[#003BFF] to-[#0070F3] text-white shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <Globe className="h-3.5 w-3.5" />
              <span>Rate Global</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onItemGameRateChange({ ...itemGameRate, pricingMode: 'regional' })
              }
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                itemGameRate.pricingMode === 'regional'
                  ? 'bg-gradient-to-r from-[#059669] to-[#10B981] text-white shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <MapPin className="h-3.5 w-3.5" />
              <span>Rate Regional</span>
            </button>
          </div>
        </div>

        <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-3 items-end">
          <div>
            <label className="block text-xs font-bold text-[#0F172A]">
              Rate Global (Rp / 1 R$)
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={itemGameRate.ratePerRobux === 0 ? '' : String(itemGameRate.ratePerRobux)}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, '');
                onItemGameRateChange({
                  ...itemGameRate,
                  ratePerRobux: digits ? Number(digits) : 0,
                });
              }}
              placeholder="110"
              className="mt-1 h-10 w-full rounded-xl border border-[#93C5FD] bg-white px-3 font-mono text-sm font-bold text-[#0F172A]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#0F172A]">
              Rate Regional Indo (Rp / 1 R$)
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={
                itemGameRate.regionalRatePerRobux === 0
                  ? ''
                  : String(itemGameRate.regionalRatePerRobux)
              }
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, '');
                onItemGameRateChange({
                  ...itemGameRate,
                  regionalRatePerRobux: digits ? Number(digits) : 0,
                });
              }}
              placeholder="110"
              className="mt-1 h-10 w-full rounded-xl border border-[#93C5FD] bg-white px-3 font-mono text-sm font-bold text-[#0F172A]"
            />
          </div>
          <div className="flex flex-col gap-1.5 sm:flex-row">
            <button
              type="button"
              disabled={saving}
              onClick={() => void onSaveItemRate(true)}
              className="blx-sheen-btn inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#003BFF] to-[#0070F3] px-3.5 font-display text-xs font-bold text-white shadow-sm cursor-pointer disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Terapkan ke Semua Item</span>
            </button>
          </div>
        </div>
      </div>

      {/* Auto-Import Kategori + Semua Gamepass dari Link Roblox */}
      <div className="blx-3d-indigo rounded-2xl p-4 sm:p-5">
        <div className="flex items-start gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#4F46E5] to-[#0047FF] text-white shadow-xs">
            <Sparkles className="h-4.5 w-4.5" />
          </span>
          <div>
            <h3 className="font-display text-base font-extrabold text-[#0F172A]">
              Import Otomatis dari Link Game Roblox
            </h3>
            <p className="text-xs text-[#475569]">
              Cukup tempel link game Roblox (contoh: <code className="font-mono text-[11px]">roblox.com/id/games/6911148748/...</code>) → nama game, banner HD kategori, seluruh Gamepass, foto icon, &amp; harga otomatis terisi!
            </p>
          </div>
        </div>

        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4F46E5]" />
            <input
              type="text"
              value={robloxLink}
              onChange={(e) => setRobloxLink(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleFetchRobloxGame();
                }
              }}
              placeholder="Tempel link game Roblox atau Place ID (contoh: 6911148748)"
              className="h-10.5 w-full rounded-xl border border-[#A5B4FC] bg-white pl-9.5 pr-3 text-xs sm:text-sm font-medium text-[#0F172A] placeholder:text-[#64748B] focus:border-[#4F46E5] focus:outline-none"
            />
          </div>
          <button
            type="button"
            disabled={fetchingRoblox || !robloxLink.trim()}
            onClick={() => void handleFetchRobloxGame()}
            className="blx-sheen-btn inline-flex h-10.5 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#0047FF] px-4 font-display text-xs font-bold text-white shadow-sm hover:brightness-105 disabled:opacity-50 cursor-pointer"
          >
            {fetchingRoblox ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            <span>{fetchingRoblox ? 'Mengambil Data...' : 'Ambil Data Otomatis'}</span>
          </button>
        </div>

        {/* Preview Hasil Auto-Fetch Roblox */}
        {importPreview && (
          <div className="mt-4 rounded-2xl border border-[#818CF8] bg-white/90 p-3.5 sm:p-4 space-y-3.5 shadow-sm">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative aspect-[16/9] w-full sm:w-44 shrink-0 overflow-hidden rounded-xl border border-[#C7D2FE] bg-[#0A1638]">
                {importPreview.coverUrl ? (
                  <Image
                    src={importPreview.coverUrl}
                    alt={importPreview.gameName}
                    fill
                    sizes="180px"
                    className="object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-white">
                    <Gamepad2 className="h-6 w-6" />
                  </div>
                )}
              </div>
              <div className="flex-1 space-y-2 min-w-0">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-[#334155]">
                      Nama Kategori (bisa diedit)
                    </label>
                    <input
                      type="text"
                      value={importPreview.gameName}
                      onChange={(e) =>
                        setImportPreview({ ...importPreview, gameName: e.target.value })
                      }
                      className="mt-0.5 h-9 w-full rounded-lg border border-[#C7D2FE] bg-white px-2.5 text-xs font-bold text-[#0F172A]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#334155]">
                      Badge (Opsional)
                    </label>
                    <input
                      type="text"
                      value={importPreview.badge}
                      onChange={(e) =>
                        setImportPreview({ ...importPreview, badge: e.target.value })
                      }
                      placeholder="Populer"
                      className="mt-0.5 h-9 w-full rounded-lg border border-[#C7D2FE] bg-white px-2.5 text-xs text-[#0F172A]"
                    />
                  </div>
                </div>
                <p className="text-[11px] text-[#475569]">
                  Place ID: <span className="font-mono font-bold">{importPreview.placeId}</span> · Terdeteksi <strong>{importPreview.gamepasses.length} Gamepass</strong> · Rate aktif: <strong>Rp {activeRate}/R$</strong>
                </p>
              </div>
            </div>

            {importPreview.gamepasses.length > 0 && (
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0F172A]">
                    Pilih Gamepass yang ingin di-import ({importPreview.gamepasses.filter((g) => g.selected).length}/{importPreview.gamepasses.length})
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setImportPreview({
                          ...importPreview,
                          gamepasses: importPreview.gamepasses.map((g) => ({ ...g, selected: true })),
                        })
                      }
                      className="text-[11px] font-bold text-[#0047FF] hover:underline cursor-pointer"
                    >
                      Pilih Semua
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setImportPreview({
                          ...importPreview,
                          gamepasses: importPreview.gamepasses.map((g) => ({ ...g, selected: false })),
                        })
                      }
                      className="text-[11px] font-semibold text-[#64748B] hover:underline cursor-pointer"
                    >
                      Batal Semua
                    </button>
                  </div>
                </div>

                <div className="grid max-h-60 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                  {importPreview.gamepasses.map((gp) => (
                    <label
                      key={gp.gamepassId}
                      className={`flex items-center gap-2.5 rounded-xl border p-2 cursor-pointer transition-all ${
                        gp.selected
                          ? 'border-[#0047FF] bg-[#EFF6FF]'
                          : 'border-[#E2E8F0] bg-[#F8FAFC] opacity-65'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={gp.selected}
                        onChange={() =>
                          setImportPreview({
                            ...importPreview,
                            gamepasses: importPreview.gamepasses.map((x) =>
                              x.gamepassId === gp.gamepassId
                                ? { ...x, selected: !x.selected }
                                : x
                            ),
                          })
                        }
                        className="h-4 w-4 shrink-0 rounded accent-[#0047FF]"
                      />
                      <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-[#BFDBFE] bg-white">
                        {gp.imageUrl ? (
                          <Image
                            src={gp.imageUrl}
                            alt={gp.name}
                            fill
                            sizes="40px"
                            className="object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[#0047FF]">
                            <Gamepad2 className="h-4 w-4" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-[#0F172A] truncate">{gp.name}</p>
                        <p className="font-mono text-[11px] font-semibold text-[#003EE0]">
                          {gp.robuxValue} R$ → {formatIDR(Math.max(500, Math.round(gp.robuxValue * activeRate)))}
                        </p>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#E0E7FF] pt-3">
              <button
                type="button"
                onClick={() => setImportPreview(null)}
                className="h-9 rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-xs font-semibold text-[#475569] cursor-pointer"
              >
                Tutup
              </button>
              <button
                type="button"
                disabled={committingImport}
                onClick={() => void handleCommitRobloxImport()}
                className="blx-sheen-btn inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#16A34A] to-[#059669] px-4 font-display text-xs font-bold text-white shadow-sm hover:brightness-105 disabled:opacity-50 cursor-pointer"
              >
                {committingImport ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                <span>
                  Import Kategori &amp; {importPreview.gamepasses.filter((g) => g.selected).length} Item Sekarang
                </span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Banner Self-Healing jika ada item di Katalog yang kategorinya terlepas */}
      {orphanGameGroups.length > 0 && (
        <div className="blx-3d-amber rounded-2xl p-4 space-y-2.5">
          <div>
            <p className="font-display text-sm font-extrabold text-[#92400E]">
              ⚠️ Ditemukan Item Tanpa Kategori ({orphanGameGroups.length} Game)
            </p>
            <p className="text-xs text-[#78350F]">
              Item di bawah masih ada di Katalog Item tetapi kategorinya belum/tidak ada di daftar Kategori Game. Pilih pulihkan atau hapus itemnya:
            </p>
          </div>
          <div className="space-y-2">
            {orphanGameGroups.map((grp) => (
              <div
                key={grp.game}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#FDE68A] bg-white/85 px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="font-display text-xs font-extrabold text-[#0F172A] truncate">
                    {grp.game}
                  </p>
                  <p className="text-[11px] font-semibold text-[#B45309]">
                    {grp.count} item di Katalog Item
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={busyId !== null}
                    onClick={() => void handleRestoreOrphanCategory(grp)}
                    className="h-8 rounded-lg bg-[#0047FF] px-3 text-[11px] font-bold text-white hover:brightness-105 cursor-pointer disabled:opacity-50"
                  >
                    + Pulihkan Jadi Kategori
                  </button>
                  <button
                    type="button"
                    disabled={busyId !== null}
                    onClick={() => void handleDeleteOrphanItems(grp.game, grp.count)}
                    className="h-8 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-3 text-[11px] font-bold text-[#DC2626] hover:bg-[#FEE2E2] cursor-pointer disabled:opacity-50"
                  >
                    Hapus {grp.count} Item
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Category List Card */}
      <div className="blx-luxury-card rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#93C5FD]/40 pb-3.5">
          <div>
            <h3 className="font-display text-base font-extrabold text-[#0F172A]">
              Kategori Item Game ({categories.length})
            </h3>
            <p className="text-xs text-[#475569]">
              Upload gambar kategori yang tampil di halaman Toko. Ketika buyer klik kategori, seluruh item di dalamnya langsung tampil.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="blx-sheen-btn inline-flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#003BFF] to-[#0070F3] px-4 font-display text-xs font-bold text-white shadow-sm cursor-pointer"
          >
            <FolderPlus className="h-4 w-4" />
            <span>Tambah Kategori</span>
          </button>
        </div>

        {categories.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-[#93C5FD] bg-white/60 p-8 text-center">
            <Gamepad2 className="mx-auto h-8 w-8 text-[#0047FF]/60" />
            <p className="mt-2 font-display text-sm font-bold text-[#0F172A]">
              Belum ada kategori game
            </p>
            <p className="mt-0.5 text-xs text-[#475569]">
              Klik &ldquo;Tambah Kategori&rdquo; untuk membuat kategori game beserta gambarnya.
            </p>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((cat) => {
              const itemCount = itemsState.filter(
                (i) => i.game.trim().toLowerCase() === cat.name.trim().toLowerCase()
              ).length;
              const isUploadingThis = uploading === cat.id;

              return (
                <div
                  key={cat.id}
                  className="blx-3d-blue overflow-hidden rounded-2xl flex flex-col justify-between"
                >
                  {/* Top Image Cover */}
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-gradient-to-br from-[#0A1638] via-[#0033B8] to-[#0057E7]">
                    {cat.imageUrl ? (
                      <Image
                        src={cat.imageUrl}
                        alt={cat.name}
                        fill
                        sizes="(max-width: 640px) 92vw, 320px"
                        className="object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-white/90">
                        <Gamepad2 className="h-7 w-7" />
                        <span className="text-[11px] font-semibold">Belum ada gambar</span>
                      </div>
                    )}
                    {isUploadingThis && (
                      <div className="absolute inset-0 flex items-center justify-center bg-[#0A1638]/65">
                        <Loader2 className="h-5 w-5 animate-spin text-white" />
                      </div>
                    )}
                    <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold text-white shadow-xs ${
                          cat.active ? 'bg-[#16A34A]' : 'bg-[#64748B]'
                        }`}
                      >
                        {cat.active ? 'Aktif' : 'Disembunyikan'}
                      </span>
                      {cat.badge && (
                        <span className="rounded-full bg-[#F59E0B] px-2 py-0.5 text-[10px] font-bold text-white shadow-xs">
                          {cat.badge}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Body */}
                  <div className="p-3 space-y-2.5">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-display text-sm font-extrabold text-[#0F172A] truncate">
                          {cat.name}
                        </h4>
                        <span className="shrink-0 rounded-md bg-white/85 px-2 py-0.5 font-mono text-[11px] font-bold text-[#003EE0]">
                          {itemCount} Item
                        </span>
                      </div>
                      {cat.subtitle && (
                        <p className="mt-0.5 text-[11px] text-[#475569] truncate">
                          {cat.subtitle}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <label className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-lg border border-[#93C5FD] bg-white px-2 text-[11px] font-bold text-[#003EE0] hover:bg-[#EFF6FF] cursor-pointer">
                        <Upload className="h-3 w-3" />
                        <span>{cat.imageUrl ? 'Ganti Foto' : 'Upload Foto'}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          disabled={uploading !== null}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (f) void uploadImageFile(f, cat.id);
                          }}
                          className="sr-only"
                        />
                      </label>
                      <button
                        type="button"
                        disabled={busyId === cat.id}
                        onClick={() => openEditModal(cat)}
                        className="inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[11px] font-bold text-[#334155] hover:border-[#0047FF] hover:text-[#0047FF] cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={busyId === cat.id}
                        onClick={() => void handleToggleActive(cat)}
                        className={`h-8 rounded-lg px-2.5 text-[11px] font-bold cursor-pointer ${
                          cat.active
                            ? 'border border-[#FDE68A] bg-white text-[#B45309]'
                            : 'bg-[#16A34A] text-white'
                        }`}
                      >
                        {cat.active ? 'Hide' : 'Show'}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === cat.id}
                        onClick={() => void handleDelete(cat)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#FCA5A5] bg-white text-[#DC2626] hover:bg-[#FEE2E2] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create / Edit Category Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A1638]/55 p-4 backdrop-blur-xs">
          <div className="blx-3d-blue w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#93C5FD]/50 pb-3">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#003BFF] to-[#0088FF] text-white">
                  <FolderPlus className="h-4 w-4" />
                </span>
                <h3 className="font-display text-base font-extrabold text-[#0F172A]">
                  {editingId ? 'Edit Kategori Game' : 'Tambah Kategori Game'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/85 text-[#334155] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitModal} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-bold text-[#0F172A]">
                  Gambar Cover Kategori (PNG/JPG/WebP, maks 3 MB)
                </label>
                <div className="overflow-hidden rounded-2xl border-2 border-dashed border-[#60A5FA] bg-white/80">
                  {imageUrl ? (
                    <div className="relative aspect-[16/9] w-full bg-[#0A1638]">
                      <Image
                        src={imageUrl}
                        alt="Preview kategori"
                        fill
                        sizes="360px"
                        className="object-cover"
                        referrerPolicy="no-referrer"
                      />
                      <button
                        type="button"
                        onClick={() => setImageUrl('')}
                        className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-lg bg-[#0A1638]/80 text-white hover:bg-[#DC2626] cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <label className="flex aspect-[16/9] w-full flex-col items-center justify-center gap-1.5 cursor-pointer hover:bg-[#EFF6FF]">
                      {uploading === 'modal' ? (
                        <Loader2 className="h-6 w-6 animate-spin text-[#0047FF]" />
                      ) : (
                        <>
                          <ImagePlus className="h-6 w-6 text-[#0047FF]" />
                          <span className="font-bold text-[#0F172A]">Klik untuk upload gambar kategori</span>
                          <span className="text-[11px] text-[#526075]">Rasio 16:9 direkomendasikan</span>
                        </>
                      )}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        disabled={uploading !== null}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          if (f) void uploadImageFile(f, 'modal');
                        }}
                        className="sr-only"
                      />
                    </label>
                  )}
                </div>
              </div>

              <div>
                <label className="mb-1 block font-bold text-[#0F172A]">Nama Kategori Game *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Blox Fruits"
                  className="h-10 w-full rounded-xl border border-[#93C5FD] bg-white px-3 text-sm font-semibold text-[#0F172A]"
                />
              </div>

              <div>
                <label className="mb-1 block font-bold text-[#0F172A]">Deskripsi Singkat</label>
                <input
                  type="text"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="Permanent Fruit & Gamepass"
                  className="h-10 w-full rounded-xl border border-[#93C5FD] bg-white px-3 text-sm text-[#0F172A]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block font-bold text-[#0F172A]">Badge (Opsional)</label>
                  <input
                    type="text"
                    value={badge}
                    onChange={(e) => setBadge(e.target.value)}
                    placeholder="Populer / Baru"
                    className="h-10 w-full rounded-xl border border-[#93C5FD] bg-white px-3 text-sm text-[#0F172A]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-[#0F172A]">Urutan Tampil</label>
                  <input
                    type="number"
                    min={0}
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#93C5FD] bg-white px-3 font-mono text-sm text-[#0F172A]"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-10 rounded-xl border border-[#CBD5E1] bg-white px-4 font-semibold text-[#334155] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting || uploading !== null}
                  className="blx-sheen-btn inline-flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#003BFF] to-[#0070F3] px-5 font-display font-bold text-white cursor-pointer disabled:opacity-50"
                >
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  <span>{editingId ? 'Simpan Perubahan' : 'Buat Kategori'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <LuxuryConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title || ''}
        message={confirmState?.message || ''}
        confirmLabel={confirmState?.confirmLabel}
        variant="danger"
        busy={busyId !== null}
        onConfirm={() => confirmState?.onConfirm()}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
