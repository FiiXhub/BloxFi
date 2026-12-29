'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { QRCodeSVG } from 'qrcode.react';
import {
  Building2,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Loader2,
  MapPin,
  Plus,
  QrCode,
  RefreshCw,
  Save,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import LuxuryConfirmModal from '@/components/admin/LuxuryConfirmModal';
import type { QrisProfile } from '@/lib/types';

interface AdminDirectQrisPanelProps {
  token: string;
  onFeedback: (fb: { type: 'success' | 'error'; text: string } | null) => void;
}

const PAYMENT_APP_SHORTCUTS: Array<{ label: string; pkg: string; group: string }> = [
  { label: 'Shopee Partner', pkg: 'com.shopee.merchant.id', group: 'Merchant' },
  { label: 'ShopeePay Merchant', pkg: 'com.shopeepay.merchant.id', group: 'Merchant' },
  { label: 'GoBiz Merchant', pkg: 'com.gojek.partner', group: 'Merchant' },
  { label: 'GoPay Merchant', pkg: 'com.gopay.merchant', group: 'Merchant' },
  { label: 'DANA Bisnis', pkg: 'id.dana.merchant', group: 'Merchant' },
  { label: 'OVO Merchant', pkg: 'com.ovo.merchant', group: 'Merchant' },
  { label: 'Merchant BCA', pkg: 'com.bca.merchant', group: 'Merchant' },
  { label: 'BRImerchant', pkg: 'id.co.bri.brimerchant', group: 'Merchant' },
  { label: "Livin' Merchant", pkg: 'id.co.bankmandiri.merchant', group: 'Merchant' },
  { label: 'GoPay', pkg: 'com.gopay.app', group: 'E-Wallet' },
  { label: 'Gojek', pkg: 'com.gojek.app', group: 'E-Wallet' },
  { label: 'DANA', pkg: 'id.dana', group: 'E-Wallet' },
  { label: 'ShopeePay', pkg: 'com.shopeepay.id', group: 'E-Wallet' },
  { label: 'Shopee', pkg: 'com.shopee.id', group: 'E-Wallet' },
  { label: 'OVO', pkg: 'com.ovo.app', group: 'E-Wallet' },
  { label: 'BRImo', pkg: 'id.co.bri.brimo', group: 'Bank' },
  { label: 'BCA mobile', pkg: 'com.bca', group: 'Bank' },
  { label: 'myBCA', pkg: 'com.bca.mybca.omni.android', group: 'Bank' },
  { label: "Livin' Mandiri", pkg: 'id.co.bankmandiri.livin', group: 'Bank' },
  { label: 'wondr BNI', pkg: 'id.co.bni.wondr', group: 'Bank' },
  { label: 'SeaBank', pkg: 'com.seabank.indonesia', group: 'Bank' },
];

function getAcquirerStyle(code: string): {
  badge: string;
  cardBg: string;
  ring: string;
} {
  switch (code) {
    case 'gopay':
      return {
        badge: 'bg-emerald-600 text-white',
        cardBg: 'from-emerald-50 via-teal-50/70 to-white border-emerald-200',
        ring: 'ring-emerald-500/30',
      };
    case 'dana':
      return {
        badge: 'bg-sky-600 text-white',
        cardBg: 'from-sky-50 via-blue-50/70 to-white border-sky-200',
        ring: 'ring-sky-500/30',
      };
    case 'shopee':
      return {
        badge: 'bg-orange-500 text-white',
        cardBg: 'from-orange-50 via-amber-50/70 to-white border-orange-200',
        ring: 'ring-orange-500/30',
      };
    case 'ovo':
      return {
        badge: 'bg-purple-600 text-white',
        cardBg: 'from-purple-50 via-violet-50/70 to-white border-purple-200',
        ring: 'ring-purple-500/30',
      };
    case 'bca':
    case 'bri':
    case 'mandiri':
    case 'bni':
    case 'seabank':
      return {
        badge: 'bg-[#003BFF] text-white',
        cardBg: 'from-blue-50 via-indigo-50/70 to-white border-blue-200',
        ring: 'ring-blue-500/30',
      };
    default:
      return {
        badge: 'bg-indigo-600 text-white',
        cardBg: 'from-indigo-50 via-blue-50/60 to-white border-indigo-200',
        ring: 'ring-indigo-500/30',
      };
  }
}

/**
 * Decode QR di sisi browser menggunakan jsQR + Canvas (100% kompatibel di semua browser
 * Windows/Mac/Android/iOS — tanpa bergantung pada BarcodeDetector).
 */
async function decodeQrInBrowser(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const maxDim = 1200;
        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        if (w > maxDim || h > maxDim) {
          const scale = Math.min(maxDim / w, maxDim / h);
          w = Math.round(w * scale);
          h = Math.round(h * scale);
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          URL.revokeObjectURL(url);
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const imageData = ctx.getImageData(0, 0, w, h);
        const decoded = jsQR(imageData.data, w, h, {
          inversionAttempts: 'attemptBoth',
        });
        URL.revokeObjectURL(url);
        resolve(decoded?.data?.trim() || null);
      } catch {
        URL.revokeObjectURL(url);
        resolve(null);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

export function AdminDirectQrisPanel({
  token: adminToken,
  onFeedback,
}: AdminDirectQrisPanelProps) {
  const onNotify = useCallback(
    (type: 'success' | 'error', text: string) => onFeedback({ type, text }),
    [onFeedback]
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [uploadingQr, setUploadingQr] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [webhookUrl, setWebhookUrl] = useState('https://bloxfi.id/api/webhooks/payment-notification');
  const [directEnabled, setDirectEnabled] = useState(false);
  const [channelName, setChannelName] = useState('QRIS Langsung (0% Fee)');
  const [useUniqueCode, setUseUniqueCode] = useState(true);
  const [profiles, setProfiles] = useState<QrisProfile[]>([]);
  const [activeProfileId, setActiveProfileId] = useState<string | null>(null);

  const [listenerEnabled, setListenerEnabled] = useState(false);
  const [hasCredentials, setHasCredentials] = useState(false);
  const [maskedApiKey, setMaskedApiKey] = useState('');
  const [maskedWebhookSecret, setMaskedWebhookSecret] = useState('');
  const [monitoredPackagesText, setMonitoredPackagesText] = useState('');
  const [lastPingAt, setLastPingAt] = useState<string | null>(null);
  const [lastWebhookAt, setLastWebhookAt] = useState<string | null>(null);

  const [testModal, setTestModal] = useState<{
    profileId: string;
    merchantName: string;
    merchantCity: string;
    acquirerName: string;
    nmid: string;
    amount: number;
    dynamicQr: string;
  } | null>(null);
  const [testAmountInput, setTestAmountInput] = useState('1000');
  const [testingQr, setTestingQr] = useState(false);
  const [confirmRotateOpen, setConfirmRotateOpen] = useState(false);
  const [confirmDeleteProfile, setConfirmDeleteProfile] = useState<QrisProfile | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/android-listener', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memuat konfigurasi QRIS.');

      setWebhookUrl(data.webhookUrl || 'https://bloxfi.id/api/webhooks/payment-notification');
      setDirectEnabled(Boolean(data.directQris?.enabled));
      setChannelName(data.directQris?.channelName || 'QRIS Langsung (0% Fee)');
      setUseUniqueCode(data.directQris?.useUniqueCode !== false);
      setProfiles(Array.isArray(data.directQris?.profiles) ? data.directQris.profiles : []);
      setActiveProfileId(data.directQris?.activeProfileId || null);

      setListenerEnabled(Boolean(data.androidListener?.enabled));
      setHasCredentials(Boolean(data.androidListener?.hasCredentials));
      setMaskedApiKey(data.androidListener?.maskedApiKey || '');
      setMaskedWebhookSecret(data.androidListener?.maskedWebhookSecret || '');
      setMonitoredPackagesText((data.androidListener?.monitoredPackages || []).join('\n'));
      setLastPingAt(data.androidListener?.lastPingAt || null);
      setLastWebhookAt(data.androidListener?.lastWebhookAt || null);
    } catch (err: any) {
      onNotify('error', err?.message || 'Gagal memuat konfigurasi QRIS.');
    } finally {
      setLoading(false);
    }
  }, [adminToken, onNotify]);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const activeProfile =
    profiles.find((p) => p.id === activeProfileId) || profiles[0] || null;

  const selectedPackagesSet = new Set(
    monitoredPackagesText
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)
  );

  const togglePackage = (pkg: string) => {
    const next = new Set(selectedPackagesSet);
    if (next.has(pkg)) next.delete(pkg);
    else next.add(pkg);
    setMonitoredPackagesText(Array.from(next).join('\n'));
  };

  const copyText = async (key: string, text: string, successMsg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onNotify('success', successMsg);
      setTimeout(() => setCopiedKey(null), 2200);
    } catch {
      onNotify('error', 'Gagal menyalin ke clipboard.');
    }
  };

  /**
   * Upload foto QRIS -> Dual-Engine decode (Browser jsQR + Server Sharp/jsQR fallback)
   * -> otomatis simpan sebagai profil QR baru, deteksi Acquirer/Merchant, & tampilkan visual QR!
   */
  const handleUploadQrImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadingQr(true);
    try {
      // 1) Coba decode cepat di browser pakai jsQR (works in Chrome/Firefox/Edge/Safari/Mobile)
      let qrString = await decodeQrInBrowser(file);

      // 2) Jika foto beresolusi tinggi/gelap/miring & browser belum ketemu, pakai server Sharp + jsQR multi-pass
      if (!qrString) {
        const fd = new FormData();
        fd.append('file', file);
        const decRes = await fetch('/api/admin/android-listener/decode-qr', {
          method: 'POST',
          headers: { Authorization: `Bearer ${adminToken}` },
          body: fd,
        });
        const decData = await decRes.json();
        if (!decRes.ok) {
          throw new Error(decData.error || 'Gagal membaca QR Code dari gambar.');
        }
        qrString = decData.qrString;
      }

      if (!qrString) {
        throw new Error('Kode QR tidak ditemukan pada gambar. Pastikan kotak QRIS terlihat jelas.');
      }

      // 3) Simpan langsung ke daftar Multi-QR & jadikan aktif + auto-link package Android
      const addRes = await fetch('/api/admin/android-listener', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          action: 'add_qris_profile',
          staticQrisString: qrString,
          setActive: true,
          autoLinkPackages: true,
        }),
      });
      const addData = await addRes.json();
      if (!addRes.ok) {
        throw new Error(addData.error || 'Gambar QR bukan QRIS statis EMVCo yang valid.');
      }

      setProfiles(addData.directQris?.profiles || []);
      setActiveProfileId(addData.directQris?.activeProfileId || null);
      if (Array.isArray(addData.monitoredPackages)) {
        setMonitoredPackagesText(addData.monitoredPackages.join('\n'));
      }

      const prof = addData.profile as QrisProfile;
      onNotify(
        'success',
        `QRIS ${prof.acquirerName} (${prof.merchantName} · ${prof.merchantCity}) berhasil dibaca & dijadikan QR Utama!`
      );
    } catch (err: any) {
      onNotify('error', err?.message || 'Gagal memproses gambar QRIS.');
    } finally {
      setUploadingQr(false);
    }
  };

  const handleSetActiveProfile = async (profile: QrisProfile) => {
    setSaving(true);
    try {
      const res = await fetch('/api/admin/android-listener', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          action: 'set_active_qris',
          profileId: profile.id,
          autoLinkPackages: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengaktifkan QRIS.');

      setProfiles(data.directQris?.profiles || []);
      setActiveProfileId(data.directQris?.activeProfileId || profile.id);
      if (Array.isArray(data.monitoredPackages)) {
        setMonitoredPackagesText(data.monitoredPackages.join('\n'));
      }
      onNotify(
        'success',
        `QR Utama diganti ke ${profile.acquirerName} (${profile.merchantName}). Klik Sync di aplikasi Android Admin.`
      );
    } catch (err: any) {
      onNotify('error', err?.message || 'Gagal mengganti QR aktif.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProfile = async (profile: QrisProfile) => {
    setConfirmDeleteProfile(null);
    setSaving(true);
    try {
      const res = await fetch('/api/admin/android-listener', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          action: 'delete_qris_profile',
          profileId: profile.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menghapus QRIS.');

      setProfiles(data.directQris?.profiles || []);
      setActiveProfileId(data.directQris?.activeProfileId || null);
      setDirectEnabled(Boolean(data.directQris?.enabled));
      onNotify('success', `QRIS ${profile.merchantName} berhasil dihapus.`);
    } catch (err: any) {
      onNotify('error', err?.message || 'Gagal menghapus QRIS.');
    } finally {
      setSaving(false);
    }
  };

  const handleTestDynamicQr = async (profileId?: string, customAmount?: number) => {
    const parsedInput = Math.round(Number(String(testAmountInput).replace(/\D/g, '')));
    const amt = Math.max(1, customAmount ?? (parsedInput > 0 ? parsedInput : 1000));
    const targetPid = profileId || testModal?.profileId || activeProfile?.id || '';
    setTestingQr(true);
    try {
      const res = await fetch('/api/admin/android-listener', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          action: 'test_dynamic_qr',
          profileId: targetPid,
          testAmount: amt,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menguji konversi QRIS.');
      setTestModal({
        profileId: targetPid,
        merchantName: data.merchantName,
        merchantCity: data.merchantCity,
        acquirerName: data.acquirerName || 'QRIS Merchant',
        nmid: data.nmid || '',
        amount: data.amount,
        dynamicQr: data.dynamicQr,
      });
    } catch (err: any) {
      onNotify('error', err?.message || 'QRIS belum valid.');
    } finally {
      setTestingQr(false);
    }
  };

  const handleToggleDirectEnabled = async () => {
    const nextVal = !directEnabled;
    if (nextVal && !activeProfile) {
      onNotify('error', 'Upload minimal 1 foto QRIS Merchant terlebih dahulu sebelum mengaktifkan.');
      return;
    }
    setDirectEnabled(nextVal);
    setSaving(true);
    try {
      const res = await fetch('/api/admin/android-listener', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          action: 'save_config',
          directQris: {
            enabled: nextVal,
            channelName,
            useUniqueCode,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengubah status QRIS Langsung.');
      onNotify(
        'success',
        nextVal
          ? 'QRIS Langsung (0% Fee) AKTIF dan langsung tampil di Checkout!'
          : 'QRIS Langsung dinonaktifkan dari Checkout.'
      );
    } catch (err: any) {
      setDirectEnabled(!nextVal);
      onNotify('error', err?.message || 'Gagal mengubah status QRIS Langsung.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleListenerEnabled = async () => {
    const nextVal = !listenerEnabled;
    setListenerEnabled(nextVal);
    setSaving(true);
    try {
      const res = await fetch('/api/admin/android-listener', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          action: 'save_config',
          androidListener: {
            enabled: nextVal,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengubah status Listener.');
      onNotify(
        'success',
        nextVal ? 'Android Admin Listener AKTIF!' : 'Android Admin Listener dinonaktifkan.'
      );
    } catch (err: any) {
      setListenerEnabled(!nextVal);
      onNotify('error', err?.message || 'Gagal mengubah status Listener.');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const monitoredPackages = monitoredPackagesText
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await fetch('/api/admin/android-listener', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          action: 'save_config',
          directQris: {
            enabled: directEnabled,
            channelName,
            useUniqueCode,
          },
          androidListener: {
            enabled: listenerEnabled,
            monitoredPackages,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan pengaturan.');
      onNotify('success', 'Pengaturan Multi-QRIS & Android Listener berhasil disimpan!');
      await loadConfig();
    } catch (err: any) {
      onNotify('error', err?.message || 'Gagal menyimpan pengaturan.');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyPairing = async () => {
    try {
      const res = await fetch('/api/admin/android-listener?includePairing=1', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await res.json();
      if (!res.ok || !data.pairingCode) {
        throw new Error(
          data.error || 'Generate API Key & Secret terlebih dahulu sebelum menyalin kode pairing.'
        );
      }
      await copyText(
        'pairing',
        data.pairingCode,
        'Kode Pairing 1-Klik disalin! Buka aplikasi BloxFi Admin Listener di HP lalu tekan Tempel Pairing.'
      );
    } catch (err: any) {
      onNotify('error', err?.message || 'Gagal mengambil kode pairing.');
    }
  };

  const handleRotateKeys = async () => {
    setConfirmRotateOpen(false);
    setRotating(true);
    try {
      const res = await fetch('/api/admin/android-listener', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ action: 'rotate_keys' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal merotasi kunci.');
      setHasCredentials(true);
      setMaskedApiKey(data.maskedApiKey || '');
      setMaskedWebhookSecret(data.maskedWebhookSecret || '');
      if (data.pairingCode) {
        await navigator.clipboard.writeText(data.pairingCode).catch(() => {});
      }
      onNotify(
        'success',
        'API Key & HMAC Secret baru berhasil dibuat dan Kode Pairing 1-Klik otomatis disalin!'
      );
    } catch (err: any) {
      onNotify('error', err?.message || 'Gagal merotasi kunci.');
    } finally {
      setRotating(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-3xl border border-blue-200 bg-gradient-to-br from-blue-50 via-indigo-50/70 to-sky-50 p-6 flex items-center gap-3 text-sm font-semibold text-blue-700">
        <Loader2 className="h-4 w-4 animate-spin" />
        Memuat konfigurasi Multi-QRIS EMVCo & Android Listener...
      </div>
    );
  }

  const activeStyle = getAcquirerStyle(activeProfile?.acquirerCode || 'qris');

  return (
    <div className="space-y-5">
      {/* Hidden universal image uploader */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleUploadQrImage}
      />

      {/* ─── CARD 1: MULTI-QRIS STATIS -> DINAMIS (VISUAL QR, NO RAW STRING) ─── */}
      <div className="rounded-3xl border border-emerald-200/90 bg-gradient-to-br from-emerald-50 via-teal-50/60 to-sky-50/70 p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md shadow-emerald-500/25">
              <QrCode className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-extrabold text-slate-900">
                  Multi-QRIS Statis → Dinamis (EMVCo Otomatis)
                </h3>
                <span className="rounded-full bg-emerald-100 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                  0% FEE · AUTO-DETECT MERCHANT
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-600">
                Upload foto QRIS dari GoBiz, GoPay Merchant, Shopee, DANA Bisnis, OVO, BCA, BRI, Mandiri, atau SeaBank. Sistem otomatis mendeteksi merchant dan menghasilkan QR Dinamis dengan nominal terkunci.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingQr}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-[#003BFF] px-4 py-2 text-xs font-extrabold text-white shadow-md shadow-blue-600/25 hover:bg-blue-700 transition disabled:opacity-50"
            >
              {uploadingQr ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              {uploadingQr ? 'Membaca QR...' : '+ Upload Foto QRIS'}
            </button>

            <button
              type="button"
              onClick={handleToggleDirectEnabled}
              disabled={saving}
              className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs font-bold transition shadow-sm ${
                directEnabled
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  directEnabled ? 'bg-emerald-200 animate-pulse' : 'bg-slate-400'
                }`}
              />
              {directEnabled ? 'QRIS Langsung Aktif' : 'QRIS Langsung Nonaktif'}
            </button>
          </div>
        </div>

        {/* ─── QR AKTIF SAAT INI (VISUAL) ─── */}
        {activeProfile ? (
          <div
            className={`rounded-2xl border bg-gradient-to-br ${activeStyle.cardBg} p-4 sm:p-5 shadow-sm ring-1 ${activeStyle.ring}`}
          >
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
              {/* Visual QR Frame */}
              <div className="shrink-0 flex flex-col items-center">
                <div className="rounded-2xl bg-white p-3 shadow-md border border-slate-200/80">
                  <QRCodeSVG
                    value={activeProfile.staticQrisString}
                    size={136}
                    level="M"
                    marginSize={0}
                  />
                </div>
                <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-extrabold text-white shadow-sm">
                  <Star className="h-3 w-3 fill-current" />
                  QR AKTIF CHECKOUT
                </span>
              </div>

              {/* Merchant Info & Controls */}
              <div className="flex-1 w-full space-y-3 text-center sm:text-left">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold shadow-sm ${activeStyle.badge}`}
                  >
                    <Building2 className="h-3.5 w-3.5" />
                    {activeProfile.acquirerName}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/90 border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700">
                    <MapPin className="h-3 w-3 text-blue-600" />
                    {activeProfile.merchantCity || 'Indonesia'}
                  </span>
                  {activeProfile.nmid && (
                    <span className="rounded-full bg-white/90 border border-slate-200 px-2.5 py-1 font-mono text-[10px] font-bold text-slate-600">
                      NMID: {activeProfile.nmid}
                    </span>
                  )}
                </div>

                <div>
                  <div className="text-lg font-extrabold text-slate-900">
                    {activeProfile.merchantName}
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Saat pembeli checkout, QR ini otomatis diubah menjadi <strong>QRIS Dinamis EMVCo</strong> dengan nominal terkunci (+ kode unik 3 digit) sehingga pembeli tidak bisa mengubah nominal pembayaran.
                  </p>
                </div>

                {activeProfile.recommendedPackages.length > 0 && (
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5 text-[11px]">
                    <span className="font-bold text-slate-600">App HP Terhubung:</span>
                    {activeProfile.recommendedPackages.map((pkg) => (
                      <span
                        key={pkg}
                        className="rounded-lg bg-white border border-blue-200 px-2 py-0.5 font-mono text-[10px] font-bold text-blue-700"
                      >
                        {pkg}
                      </span>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">
                      Nama Metode di Checkout
                    </label>
                    <input
                      type="text"
                      value={channelName}
                      onChange={(e) => setChannelName(e.target.value)}
                      placeholder="QRIS Langsung (0% Fee)"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-col justify-end gap-1">
                    <label className="text-[11px] font-bold text-slate-700 block">
                      Nominal Tes QR Dinamis (Rp)
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={testAmountInput}
                        onChange={(e) => setTestAmountInput(e.target.value.replace(/\D/g, ''))}
                        placeholder="1000"
                        className="w-28 rounded-xl border border-emerald-200 bg-white px-3 py-2 font-mono text-xs font-bold text-slate-900 focus:border-emerald-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleTestDynamicQr(activeProfile.id)}
                        disabled={testingQr}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-3 py-2 text-xs font-extrabold text-white shadow-sm hover:opacity-95 transition disabled:opacity-50"
                      >
                        {testingQr ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="h-3.5 w-3.5" />
                        )}
                        Preview QR
                      </button>
                    </div>
                  </div>
                </div>

                <label className="flex items-start gap-2.5 rounded-xl bg-white/85 border border-emerald-200 p-2.5 cursor-pointer text-left">
                  <input
                    type="checkbox"
                    checked={useUniqueCode}
                    onChange={(e) => setUseUniqueCode(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-emerald-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span className="text-[11px] text-slate-700 leading-relaxed">
                    <strong className="text-slate-900">Kode Unik 3 Digit (+Rp 1–999)</strong> — Wajib aktif agar Android Listener mengenali setiap invoice dengan akurasi 100% tanpa salah cocok.
                  </span>
                </label>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border-2 border-dashed border-emerald-300 bg-white/75 p-7 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600">
              <QrCode className="h-6 w-6" />
            </div>
            <h4 className="mt-3 text-sm font-extrabold text-slate-900">
              Belum Ada QRIS Merchant Tersimpan
            </h4>
            <p className="mt-1 text-xs text-slate-600 max-w-md mx-auto">
              Upload gambar/screenshot QRIS Statis dari GoBiz, DANA Bisnis, Shopee Partner, OVO Merchant, atau Bank Anda. Sistem langsung mendeteksi merchant dan menampilkan visual QR-nya di sini.
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingQr}
              className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-[#003BFF] px-5 py-2.5 text-xs font-extrabold text-white shadow-md shadow-blue-600/25 hover:bg-blue-700 transition"
            >
              <Upload className="h-4 w-4" />
              Upload Foto QRIS Pertama
            </button>
          </div>
        )}

        {/* ─── GALERI MULTI-QR MERCHANT TERSIMPAN ─── */}
        {profiles.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                Koleksi QRIS Merchant ({profiles.length})
              </h4>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingQr}
                className="inline-flex items-center gap-1 rounded-xl bg-white border border-emerald-200 px-3 py-1.5 text-[11px] font-bold text-emerald-700 hover:bg-emerald-50 transition"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah QR Merchant Lain
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {profiles.map((prof) => {
                const isActive = prof.id === activeProfile?.id;
                const st = getAcquirerStyle(prof.acquirerCode);
                return (
                  <div
                    key={prof.id}
                    className={`rounded-2xl border p-3.5 transition ${
                      isActive
                        ? 'border-emerald-400 bg-white shadow-md ring-2 ring-emerald-500/20'
                        : 'border-slate-200/90 bg-white/85 hover:border-blue-300'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="shrink-0 rounded-xl bg-white p-1.5 border border-slate-200 shadow-xs">
                        <QRCodeSVG
                          value={prof.staticQrisString}
                          size={58}
                          level="L"
                          marginSize={0}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-extrabold ${st.badge}`}
                        >
                          {prof.acquirerName}
                        </span>
                        <div className="mt-1 truncate text-xs font-extrabold text-slate-900">
                          {prof.merchantName}
                        </div>
                        <div className="truncate text-[11px] text-slate-500">
                          {prof.merchantCity}
                          {prof.nmid ? ` · ${prof.nmid.slice(0, 14)}` : ''}
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center gap-1.5">
                      {isActive ? (
                        <span className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-emerald-50 border border-emerald-200 py-1.5 text-[11px] font-extrabold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Aktif di Checkout
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleSetActiveProfile(prof)}
                          disabled={saving}
                          className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-[#003BFF] py-1.5 text-[11px] font-bold text-white hover:bg-blue-700 transition"
                        >
                          Jadikan QR Utama
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleTestDynamicQr(prof.id)}
                        title="Tes QR Dinamis"
                        className="rounded-xl border border-slate-200 bg-slate-50 p-1.5 text-slate-600 hover:bg-blue-50 hover:text-blue-700 transition"
                      >
                        <QrCode className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteProfile(prof)}
                        title="Hapus QRIS"
                        className="rounded-xl border border-red-200 bg-red-50/70 p-1.5 text-red-600 hover:bg-red-100 transition"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* ─── CARD 2: ANDROID ADMIN NOTIFICATION LISTENER (AUTO-VERIFIED QRIS) ─── */}
      <div className="rounded-3xl border border-blue-200/90 bg-gradient-to-br from-blue-50 via-indigo-50/70 to-sky-50/80 p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#003BFF] to-indigo-600 text-white shadow-md shadow-blue-600/25">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-extrabold text-slate-900">
                  Android Admin Notification Listener (Auto-Verified QRIS)
                </h3>
                <span className="rounded-full bg-blue-100 border border-blue-200 px-2.5 py-0.5 text-[11px] font-bold text-blue-700">
                  HMAC-SHA256 · HEMAT BATERAI
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-600">
                Hubungkan aplikasi <strong>BloxFi Admin Listener</strong> di HP Admin. Setiap notifikasi pembayaran masuk otomatis memverifikasi invoice jadi <strong>PAID</strong> dan langsung sinkron dengan QR aktif di atas.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleToggleListenerEnabled}
            disabled={saving}
            className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs font-bold transition shadow-sm ${
              listenerEnabled
                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                listenerEnabled ? 'bg-emerald-200 animate-pulse' : 'bg-slate-400'
              }`}
            />
            {listenerEnabled ? 'Listener Diaktifkan' : 'Listener Nonaktif'}
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Kiri: Endpoint & Kredensial */}
          <div className="rounded-2xl border border-blue-200/80 bg-white/90 p-4 space-y-3.5">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                Endpoint Webhook BloxFi
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  readOnly
                  value={webhookUrl}
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700"
                />
                <button
                  type="button"
                  onClick={() => copyText('url', webhookUrl, 'Endpoint webhook disalin.')}
                  className="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100 transition"
                >
                  {copiedKey === 'url' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  Salin
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Header X-API-KEY
                </div>
                <div className="mt-0.5 font-mono text-xs font-bold text-slate-800 truncate">
                  {hasCredentials ? maskedApiKey : 'Belum dibuat'}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  HMAC Secret
                </div>
                <div className="mt-0.5 font-mono text-xs font-bold text-slate-800 truncate">
                  {hasCredentials ? maskedWebhookSecret : 'Belum dibuat'}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleCopyPairing}
                disabled={!hasCredentials}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-45 transition"
              >
                {copiedKey === 'pairing' ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Smartphone className="h-3.5 w-3.5" />
                )}
                Salin Kode Pairing 1-Klik
              </button>

              <button
                type="button"
                onClick={() => setConfirmRotateOpen(true)}
                disabled={rotating}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100 transition"
              >
                {rotating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <KeyRound className="h-3.5 w-3.5" />
                )}
                {hasCredentials ? 'Rotasi API Key & Secret' : 'Generate API Key & Secret'}
              </button>
            </div>

            <div className="rounded-xl border border-blue-200 bg-blue-50/75 p-3 text-[11px] text-blue-900 space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-blue-600" />
                Keamanan Berlapis & Sync 1-Klik
              </div>
              <p className="text-blue-800/90 leading-relaxed">
                Kredensial dienkripsi <strong>AES-256-GCM</strong>. Setiap pergantian QR aktif atau daftar aplikasi di panel ini dapat langsung disinkronkan dari tombol <strong>Sync dari Server</strong> di aplikasi Android tanpa perlu pairing ulang.
              </p>
              {(lastPingAt || lastWebhookAt) && (
                <div className="pt-1 flex flex-wrap gap-3 text-[10px] font-semibold text-blue-700">
                  {lastPingAt && (
                    <span>Sync/Ping terakhir: {new Date(lastPingAt).toLocaleString('id-ID')}</span>
                  )}
                  {lastWebhookAt && (
                    <span>Webhook terakhir: {new Date(lastWebhookAt).toLocaleString('id-ID')}</span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Kanan: Package Aplikasi Pembayaran */}
          <div className="rounded-2xl border border-blue-200/80 bg-white/90 p-4 space-y-3">
            <div>
              <div className="text-xs font-bold text-slate-800">
                Aplikasi Pembayaran yang Dipantau HP Admin
              </div>
              <p className="text-[11px] text-slate-500">
                Pilih hanya aplikasi merchant yang menerima QRIS agar HP Admin super hemat baterai (&lt;1%/hari).
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {PAYMENT_APP_SHORTCUTS.map((item) => {
                const active = selectedPackagesSet.has(item.pkg);
                return (
                  <button
                    key={item.pkg}
                    type="button"
                    onClick={() => togglePackage(item.pkg)}
                    className={`rounded-xl px-2.5 py-1 text-[11px] font-bold border transition ${
                      active
                        ? 'border-emerald-400 bg-emerald-50 text-emerald-800 shadow-xs'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {active ? '✓ ' : ''}
                    {item.label}
                  </button>
                );
              })}
            </div>

            <textarea
              rows={3}
              value={monitoredPackagesText}
              onChange={(e) => setMonitoredPackagesText(e.target.value)}
              placeholder="Satu package name per baris..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-[11px] text-slate-700 focus:border-blue-500 focus:bg-white focus:outline-none"
            />

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {selectedPackagesSet.size} aplikasi dipilih
              </span>

              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#003BFF] px-4 py-2 text-xs font-extrabold text-white shadow-md shadow-blue-600/25 hover:bg-blue-700 disabled:opacity-50 transition"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                Simpan Pengaturan QRIS & Listener
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ─── MODAL PREVIEW VISUAL QR DINAMIS (TES SCAN LANGSUNG) ─── */}
      {testModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
          onClick={() => setTestModal(null)}
        >
          <div
            className="w-full max-w-sm rounded-3xl border border-blue-200 bg-white p-6 shadow-2xl space-y-4 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-[11px] font-extrabold text-emerald-700">
                <Sparkles className="h-3.5 w-3.5" />
                QRIS Dinamis EMVCo Valid
              </span>
              <button
                type="button"
                onClick={() => setTestModal(null)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mx-auto inline-block rounded-2xl border-2 border-blue-100 bg-white p-4 shadow-md">
              <QRCodeSVG value={testModal.dynamicQr} size={210} level="M" marginSize={0} />
            </div>

            <div>
              <div className="text-xs font-bold text-blue-600">{testModal.acquirerName}</div>
              <div className="text-base font-extrabold text-slate-900">
                {testModal.merchantName}
              </div>
              <div className="text-xs text-slate-500">
                {testModal.merchantCity}
                {testModal.nmid ? ` · NMID ${testModal.nmid}` : ''}
              </div>
              <div className="mt-2 inline-block rounded-xl bg-blue-50 border border-blue-200 px-4 py-1.5 text-sm font-extrabold text-[#003BFF]">
                Nominal Terkunci: Rp {testModal.amount.toLocaleString('id-ID')}
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="text"
                inputMode="numeric"
                value={testAmountInput}
                onChange={(e) => setTestAmountInput(e.target.value.replace(/\D/g, ''))}
                placeholder="Masukkan nominal Rp"
                className="flex-1 rounded-xl border border-blue-200 bg-blue-50/50 px-3 py-2 font-mono text-xs font-bold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => handleTestDynamicQr(testModal.profileId)}
                disabled={testingQr}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#003BFF] px-3.5 py-2 text-xs font-extrabold text-white hover:bg-blue-700 disabled:opacity-50 transition"
              >
                {testingQr ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                Ubah Nominal
              </button>
            </div>

            <p className="text-[11px] text-slate-500 leading-relaxed">
              Scan QR di atas pakai GoPay / DANA / ShopeePay / M-Banking — nominal <strong>Rp {testModal.amount.toLocaleString('id-ID')}</strong> akan langsung terisi otomatis!
            </p>
          </div>
        </div>
      )}

      <LuxuryConfirmModal
        open={confirmRotateOpen}
        title="Rotasi API Key & HMAC Secret Baru?"
        message="Kunci lama akan langsung dinonaktifkan. Setelah rotasi, salin Kode Pairing 1-Klik yang baru ke aplikasi BloxFi Admin Listener di HP Admin."
        confirmLabel="Ya, Generate Kunci Baru"
        variant="warning"
        onConfirm={handleRotateKeys}
        onCancel={() => setConfirmRotateOpen(false)}
      />

      <LuxuryConfirmModal
        open={Boolean(confirmDeleteProfile)}
        title={`Hapus QRIS ${confirmDeleteProfile?.merchantName || ''}?`}
        message="Profil QRIS ini akan dihapus dari daftar merchant. Jika ini adalah QR aktif, sistem akan otomatis memindahkan QR aktif ke profil lain yang tersisa."
        confirmLabel="Ya, Hapus QRIS"
        variant="danger"
        onConfirm={() => {
          if (confirmDeleteProfile) void handleDeleteProfile(confirmDeleteProfile);
        }}
        onCancel={() => setConfirmDeleteProfile(null)}
      />
    </div>
  );
}

export default AdminDirectQrisPanel;
