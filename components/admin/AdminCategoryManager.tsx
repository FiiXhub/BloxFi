'use client';

import Image from 'next/image';
import { useState } from 'react';
import {
  Calculator,
  FolderPlus,
  Gamepad2,
  Globe,
  ImagePlus,
  Loader2,
  MapPin,
  Pencil,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { formatIDR } from '@/lib/pricing';
import type { GameCategory, GameItem, ItemGameRateConfig } from '@/lib/types';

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

  async function handleDelete(cat: GameCategory) {
    const count = itemsState.filter(
      (i) => i.game.trim().toLowerCase() === cat.name.trim().toLowerCase()
    ).length;
    const msg =
      count > 0
        ? `Kategori "${cat.name}" masih memiliki ${count} item. Hapus kategori ini dari daftar kategori?`
        : `Hapus permanen kategori "${cat.name}"?`;
    if (!window.confirm(msg)) return;
    setBusyId(cat.id);
    try {
      const res = await fetch(
        `/api/admin/categories?id=${encodeURIComponent(cat.id)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      const json = (await res.json()) as { categories?: GameCategory[]; error?: string };
      if (res.ok && Array.isArray(json.categories)) {
        onCategoriesChange(json.categories);
        onFeedback({ type: 'success', text: `Kategori "${cat.name}" dihapus.` });
      }
    } finally {
      setBusyId(null);
    }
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
    </div>
  );
}
