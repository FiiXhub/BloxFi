'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Loader2,
  QrCode,
  RefreshCw,
  Save,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Upload,
} from 'lucide-react';
import LuxuryConfirmModal from './LuxuryConfirmModal';

interface AdminDirectQrisPanelProps {
  token: string;
  onFeedback: (fb: { type: 'success' | 'error'; text: string }) => void;
}

const PAYMENT_APP_SHORTCUTS: Array<{ label: string; pkg: string }> = [
  { label: 'GoPay', pkg: 'com.gopay.app' },
  { label: 'GoPay Merchant', pkg: 'com.gopay.merchant' },
  { label: 'Gojek', pkg: 'com.gojek.app' },
  { label: 'GoBiz Merchant', pkg: 'com.gojek.partner' },
  { label: 'DANA', pkg: 'id.dana' },
  { label: 'DANA Bisnis', pkg: 'id.dana.merchant' },
  { label: 'ShopeePay', pkg: 'com.shopeepay.id' },
  { label: 'Shopee', pkg: 'com.shopee.id' },
  { label: 'OVO', pkg: 'com.ovo.app' },
  { label: 'OVO Merchant', pkg: 'com.ovo.merchant' },
  { label: 'BRImo', pkg: 'id.co.bri.brimo' },
  { label: 'BCA mobile', pkg: 'com.bca' },
  { label: 'myBCA', pkg: 'com.bca.mybca.omni.android' },
  { label: "Livin' Mandiri", pkg: 'id.co.bankmandiri.livin' },
  { label: 'wondr BNI', pkg: 'id.bni.wondr' },
  { label: 'SeaBank', pkg: 'com.seabank.indonesia' },
];

export default function AdminDirectQrisPanel({
  token,
  onFeedback,
}: AdminDirectQrisPanelProps) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [confirmRotateOpen, setConfirmRotateOpen] = useState(false);

  const [webhookUrl, setWebhookUrl] = useState('https://bloxfi.id/api/webhooks/payment-notification');
  const [directEnabled, setDirectEnabled] = useState(false);
  const [staticQrisString, setStaticQrisString] = useState('');
  const [merchantName, setMerchantName] = useState('');
  const [merchantCity, setMerchantCity] = useState('');
  const [channelName, setChannelName] = useState('QRIS Langsung (0% Fee)');
  const [useUniqueCode, setUseUniqueCode] = useState(true);

  const [listenerEnabled, setListenerEnabled] = useState(false);
  const [hasCredentials, setHasCredentials] = useState(false);
  const [maskedApiKey, setMaskedApiKey] = useState('');
  const [maskedSecret, setMaskedSecret] = useState('');
  const [packagesText, setPackagesText] = useState('');
  const [lastPingAt, setLastPingAt] = useState<string | null>(null);
  const [lastWebhookAt, setLastWebhookAt] = useState<string | null>(null);

  const [pairingCode, setPairingCode] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [testingQr, setTestingQr] = useState(false);
  const [testDynamicResult, setTestDynamicResult] = useState<{
    merchantName: string;
    amount: number;
    dynamicQr: string;
  } | null>(null);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/android-listener', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (res.ok) {
        setWebhookUrl(json.webhookUrl || 'https://bloxfi.id/api/webhooks/payment-notification');
        setDirectEnabled(Boolean(json.directQris?.enabled));
        setStaticQrisString(json.directQris?.staticQrisString || '');
        setMerchantName(json.directQris?.merchantName || '');
        setMerchantCity(json.directQris?.merchantCity || '');
        setChannelName(json.directQris?.channelName || 'QRIS Langsung (0% Fee)');
        setUseUniqueCode(json.directQris?.useUniqueCode !== false);

        setListenerEnabled(Boolean(json.androidListener?.enabled));
        setHasCredentials(Boolean(json.androidListener?.hasCredentials));
        setMaskedApiKey(json.androidListener?.maskedApiKey || '');
        setMaskedSecret(json.androidListener?.maskedWebhookSecret || '');
        setPackagesText((json.androidListener?.monitoredPackages || []).join('\n'));
        setLastPingAt(json.androidListener?.lastPingAt || null);
        setLastWebhookAt(json.androidListener?.lastWebhookAt || null);
      }
    } catch {
      onFeedback({ type: 'error', text: 'Gagal memuat konfigurasi QRIS Direct & Android Listener.' });
    } finally {
      setLoading(false);
    }
  }, [token, onFeedback]);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const activePackageSet = new Set(
    packagesText
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)
  );

  function togglePackageShortcut(pkg: string) {
    const next = new Set(activePackageSet);
    if (next.has(pkg)) next.delete(pkg);
    else next.add(pkg);
    setPackagesText(Array.from(next).join('\n'));
  }

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      onFeedback({ type: 'error', text: 'Gagal menyalin ke clipboard.' });
    }
  }

  async function handleDecodeQrPhoto(file: File) {
    try {
      const Detector = (window as any).BarcodeDetector;
      if (!Detector) {
        onFeedback({
          type: 'error',
          text: 'Browser ini tidak mendukung BarcodeDetector otomatis. Gunakan Chrome/Edge terbaru atau salin teks QRIS statis (000201...) secara manual.',
        });
        return;
      }
      const bitmap = await createImageBitmap(file);
      const detector = new Detector({ formats: ['qr_code'] });
      const results = await detector.detect(bitmap);
      const raw = results?.[0]?.rawValue;
      if (!raw || !String(raw).startsWith('000201')) {
        onFeedback({
          type: 'error',
          text: 'QRIS tidak terbaca dari foto. Pastikan foto QRIS jelas & tidak terpotong, atau tempel string 000201... langsung.',
        });
        return;
      }
      setStaticQrisString(String(raw).trim());
      onFeedback({
        type: 'success',
        text: 'String EMVCo QRIS berhasil dibaca dari foto! Klik Simpan Pengaturan untuk mengaktifkan.',
      });
    } catch {
      onFeedback({
        type: 'error',
        text: 'Gagal membaca QR dari gambar. Tempel string QRIS (000201...) langsung ke kotak teks.',
      });
    }
  }

  async function handleSaveAll() {
    setSaving(true);
    try {
      const monitoredPackages = Array.from(activePackageSet);
      const res = await fetch('/api/admin/android-listener', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          action: 'save_config',
          directQris: {
            enabled: directEnabled,
            staticQrisString: staticQrisString.trim(),
            channelName: channelName.trim(),
            useUniqueCode,
          },
          androidListener: {
            enabled: listenerEnabled,
            monitoredPackages,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        onFeedback({ type: 'error', text: json.error || 'Gagal menyimpan konfigurasi.' });
        return;
      }
      setMerchantName(json.directQris?.merchantName || '');
      setMerchantCity(json.directQris?.merchantCity || '');
      onFeedback({
        type: 'success',
        text: 'Pengaturan QRIS Statis→Dinamis & Android Admin Listener berhasil disimpan!',
      });
    } catch {
      onFeedback({ type: 'error', text: 'Koneksi bermasalah saat menyimpan pengaturan.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleRotateKeys() {
    setRotating(true);
    try {
      const res = await fetch('/api/admin/android-listener', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action: 'rotate_keys' }),
      });
      const json = await res.json();
      if (!res.ok) {
        onFeedback({ type: 'error', text: json.error || 'Gagal generate API Key.' });
        return;
      }
      setHasCredentials(true);
      setMaskedApiKey(json.maskedApiKey || '');
      setMaskedSecret(json.maskedWebhookSecret || '');
      setPairingCode(json.pairingCode || null);
      onFeedback({
        type: 'success',
        text: 'API Key & HMAC Secret baru berhasil dibuat! Salin Kode Pairing 1-Klik ke aplikasi Android Admin.',
      });
    } finally {
      setRotating(false);
      setConfirmRotateOpen(false);
    }
  }

  async function handleRevealAndCopyPairing() {
    try {
      const res = await fetch('/api/admin/android-listener?includePairing=1', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok || !json.pairingCode) {
        onFeedback({
          type: 'error',
          text: 'Klik "Rotasi API Key & Secret Baru" terlebih dahulu untuk membuat kredensial pairing.',
        });
        return;
      }
      setPairingCode(json.pairingCode);
      await copyText('pairing', json.pairingCode);
      onFeedback({
        type: 'success',
        text: 'Kode Pairing 1-Klik (bloxfi-pair://v1...) berhasil disalin! Tempel di aplikasi BloxFi Admin Listener.',
      });
    } catch {
      onFeedback({ type: 'error', text: 'Gagal mengambil kode pairing.' });
    }
  }

  async function handleTestDynamicQr() {
    setTestingQr(true);
    setTestDynamicResult(null);
    try {
      const res = await fetch('/api/admin/android-listener', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          action: 'test_dynamic_qr',
          directQris: { staticQrisString },
          testAmount: 15147,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        onFeedback({ type: 'error', text: json.error || 'QRIS statis tidak valid.' });
        return;
      }
      setTestDynamicResult({
        merchantName: json.merchantName,
        amount: json.amount,
        dynamicQr: json.dynamicQr,
      });
      onFeedback({
        type: 'success',
        text: `EMVCo CRC-16 VALID! Merchant "${json.merchantName}" berhasil dikonversi ke QR Dinamis Rp 15.147.`,
      });
    } finally {
      setTestingQr(false);
    }
  }

  if (loading) {
    return (
      <div className="blx-3d-cyan rounded-2xl p-6 text-center text-xs text-[#475569]">
        <Loader2 className="mx-auto h-5 w-5 animate-spin text-[#0047FF]" />
        <p className="mt-2">Memuat konfigurasi QRIS Statis→Dinamis &amp; Android Listener...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* CARD 1: QRIS Statis -> Dinamis (EMVCo Merchant Sendiri) */}
      <div className="blx-3d-emerald rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#86EFAC]/60 pb-3.5">
          <div className="flex items-start gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#059669] to-[#10B981] text-white shadow-sm">
              <QrCode className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-base sm:text-lg font-extrabold text-[#0F172A]">
                  QRIS Statis → Dinamis (EMVCo Merchant Sendiri)
                </h3>
                <span className="rounded-full bg-[#DCFCE7] border border-[#86EFAC] px-2.5 py-0.5 text-[10px] font-extrabold text-[#15803D]">
                  0% FEE · EMVCo CRC-16
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#334155]">
                Ubah QRIS statis GoPay Merchant / Shopee / DANA Bisnis / Bank menjadi QRIS Dinamis dengan nominal otomatis + kode unik 3 digit.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setDirectEnabled((v) => !v)}
            className={`inline-flex h-9 items-center gap-1.5 rounded-full px-4 font-display text-xs font-extrabold transition-all cursor-pointer ${
              directEnabled
                ? 'bg-[#16A34A] text-white shadow-sm'
                : 'border border-[#CBD5E1] bg-white text-[#475569]'
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${directEnabled ? 'bg-white animate-pulse' : 'bg-[#94A3B8]'}`} />
            <span>{directEnabled ? 'QRIS Langsung Aktif' : 'QRIS Langsung Nonaktif'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
          <div className="lg:col-span-8 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold text-[#0F172A]">
                String QRIS Statis EMVCo (diawali <code className="font-mono">000201...</code>)
              </label>
              <label className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#86EFAC] bg-white px-3 text-[11px] font-bold text-[#15803D] hover:bg-[#F0FDF4] cursor-pointer">
                <Upload className="h-3.5 w-3.5" />
                <span>Scan dari Foto QRIS</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) void handleDecodeQrPhoto(f);
                  }}
                  className="sr-only"
                />
              </label>
            </div>
            <textarea
              rows={3}
              value={staticQrisString}
              onChange={(e) => setStaticQrisString(e.target.value)}
              placeholder="00020101021126610014COM.GO-JEK.WWW..."
              className="w-full rounded-xl border border-[#86EFAC] bg-white p-3 font-mono text-[11.5px] text-[#0F172A] placeholder:text-[#64748B] focus:border-[#059669] focus:outline-none"
            />
            {merchantName && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#86EFAC] bg-white/85 px-3 py-2 text-xs text-[#14532D]">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" />
                <span>
                  Merchant Terdeteksi: <strong>{merchantName}</strong> ({merchantCity})
                </span>
              </div>
            )}
          </div>

          <div className="lg:col-span-4 space-y-2.5">
            <div>
              <label className="block text-xs font-bold text-[#0F172A] mb-1">
                Nama Metode di Checkout
              </label>
              <input
                type="text"
                value={channelName}
                onChange={(e) => setChannelName(e.target.value)}
                placeholder="QRIS Langsung (0% Fee)"
                className="h-10 w-full rounded-xl border border-[#86EFAC] bg-white px-3 text-xs font-semibold text-[#0F172A]"
              />
            </div>

            <label className="flex items-start gap-2 rounded-xl border border-[#86EFAC] bg-white/85 p-2.5 text-xs text-[#14532D] cursor-pointer">
              <input
                type="checkbox"
                checked={useUniqueCode}
                onChange={(e) => setUseUniqueCode(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded accent-[#16A34A]"
              />
              <span>
                <strong>Kode Unik 3 Digit (+Rp 1–999)</strong> — Wajib aktif agar Android Listener mengenali invoice secara 100% akurat!
              </span>
            </label>

            <button
              type="button"
              disabled={testingQr || !staticQrisString.trim()}
              onClick={() => void handleTestDynamicQr()}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-[#059669] bg-white font-display text-xs font-bold text-[#059669] hover:bg-[#ECFDF5] disabled:opacity-50 cursor-pointer"
            >
              {testingQr ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              <span>Uji Konversi EMVCo (Rp 15.147)</span>
            </button>
          </div>
        </div>

        {testDynamicResult && (
          <div className="rounded-xl border border-[#86EFAC] bg-white p-3 text-xs">
            <p className="font-bold text-[#15803D]">
              ✅ Hasil QRIS Dinamis ({testDynamicResult.merchantName} — Rp 15.147):
            </p>
            <p className="mt-1 break-all font-mono text-[10.5px] text-[#334155]">
              {testDynamicResult.dynamicQr}
            </p>
          </div>
        )}
      </div>

      {/* CARD 2: Android Admin Notification Listener (Auto-Verified QRIS) */}
      <div className="blx-3d-blue rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#93C5FD]/60 pb-3.5">
          <div className="flex items-start gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#003BFF] to-[#0088FF] text-white shadow-sm">
              <Smartphone className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-base sm:text-lg font-extrabold text-[#0F172A]">
                  Android Admin Notification Listener (Auto-Verified QRIS)
                </h3>
                <span className="rounded-full bg-[#DBEAFE] border border-[#93C5FD] px-2.5 py-0.5 text-[10px] font-extrabold text-[#003EE0]">
                  HMAC-SHA256
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#334155]">
                Hubungkan aplikasi <strong>BloxFi Admin Listener</strong> di HP Android untuk mendeteksi notifikasi pembayaran QRIS secara real-time dan mengubah order menjadi <strong>PAID</strong> otomatis.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setListenerEnabled((v) => !v)}
            className={`inline-flex h-9 items-center gap-1.5 rounded-full px-4 font-display text-xs font-extrabold transition-all cursor-pointer ${
              listenerEnabled
                ? 'bg-[#16A34A] text-white shadow-sm'
                : 'border border-[#CBD5E1] bg-white text-[#475569]'
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${listenerEnabled ? 'bg-white animate-pulse' : 'bg-[#94A3B8]'}`} />
            <span>{listenerEnabled ? 'Listener Diaktifkan' : 'Listener Nonaktif'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left 6 Cols: Endpoint, API Key, Secret, Pairing 1-Klik */}
          <div className="lg:col-span-6 space-y-3">
            <div>
              <label className="block text-xs font-bold text-[#0F172A] mb-1">
                Endpoint Webhook BloxFi (Tempel di Aplikasi Android Admin)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  readOnly
                  value={webhookUrl}
                  className="h-10 flex-1 rounded-xl border border-[#93C5FD] bg-white px-3 font-mono text-xs text-[#0F172A]"
                />
                <button
                  type="button"
                  onClick={() => void copyText('url', webhookUrl)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#93C5FD] bg-white px-3 text-xs font-bold text-[#003EE0] hover:bg-[#EFF6FF] cursor-pointer"
                >
                  {copiedKey === 'url' ? <Check className="h-3.5 w-3.5 text-[#16A34A]" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>Salin</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="rounded-xl border border-[#93C5FD] bg-white/85 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                  Header X-API-KEY
                </p>
                <p className="mt-1 font-mono text-xs font-bold text-[#0F172A] truncate">
                  {hasCredentials ? maskedApiKey : '(Belum dibuat)'}
                </p>
              </div>
              <div className="rounded-xl border border-[#93C5FD] bg-white/85 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                  HMAC Secret (X-WEBHOOK-SIGNATURE)
                </p>
                <p className="mt-1 font-mono text-xs font-bold text-[#0F172A] truncate">
                  {hasCredentials ? maskedSecret : '(Belum dibuat)'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleRevealAndCopyPairing()}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#16A34A] bg-white px-3.5 font-display text-xs font-bold text-[#15803D] hover:bg-[#F0FDF4] cursor-pointer"
              >
                <Smartphone className="h-4 w-4" />
                <span>Tampilkan &amp; Salin Kode Pairing 1-Klik</span>
              </button>

              <button
                type="button"
                disabled={rotating}
                onClick={() => setConfirmRotateOpen(true)}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#F59E0B] bg-[#FFFBEB] px-3.5 font-display text-xs font-bold text-[#B45309] hover:bg-[#FEF3C7] cursor-pointer disabled:opacity-50"
              >
                {rotating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5" />}
                <span>{hasCredentials ? 'Rotasi API Key & Secret Baru' : 'Generate API Key & Secret'}</span>
              </button>
            </div>

            {pairingCode && (
              <div className="rounded-xl border border-[#86EFAC] bg-[#F0FDF4] p-3 text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#15803D]">Kode Pairing 1-Klik (Rahasia — Jangan Dibagikan!):</span>
                  <button
                    type="button"
                    onClick={() => void copyText('pairing', pairingCode)}
                    className="inline-flex items-center gap-1 rounded-md bg-[#16A34A] px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                  >
                    {copiedKey === 'pairing' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    <span>Salin</span>
                  </button>
                </div>
                <p className="break-all font-mono text-[10.5px] text-[#14532D] select-all">
                  {pairingCode}
                </p>
              </div>
            )}

            {(lastPingAt || lastWebhookAt) && (
              <div className="flex flex-wrap gap-3 text-[11px] font-semibold text-[#334155]">
                {lastPingAt && (
                  <span>Ping Terakhir: {new Date(lastPingAt).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} WIB</span>
                )}
                {lastWebhookAt && (
                  <span>Notif Masuk Terakhir: {new Date(lastWebhookAt).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} WIB</span>
                )}
              </div>
            )}
          </div>

          {/* Right 6 Cols: Monitored Payment App Package Names */}
          <div className="lg:col-span-6 space-y-2.5">
            <div>
              <p className="text-xs font-bold text-[#0F172A]">
                Daftar Package Name Aplikasi Pembayaran yang Dipantau
              </p>
              <p className="text-[11px] text-[#475569]">
                Klik shortcut di bawah atau ketik satu package name per baris (otomatis disinkronkan ke aplikasi BloxFi Admin Listener).
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {PAYMENT_APP_SHORTCUTS.map((item) => {
                const active = activePackageSet.has(item.pkg);
                return (
                  <button
                    key={item.pkg}
                    type="button"
                    onClick={() => togglePackageShortcut(item.pkg)}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition-all cursor-pointer ${
                      active
                        ? 'border-[#16A34A] bg-[#DCFCE7] text-[#15803D]'
                        : 'border-[#CBD5E1] bg-white text-[#475569] hover:border-[#0047FF]'
                    }`}
                  >
                    {item.label} <span className="font-mono text-[10px] opacity-75">({item.pkg})</span>
                  </button>
                );
              })}
            </div>

            <textarea
              rows={5}
              value={packagesText}
              onChange={(e) => setPackagesText(e.target.value)}
              className="w-full rounded-xl border border-[#93C5FD] bg-white p-3 font-mono text-xs text-[#0F172A] focus:border-[#0047FF] focus:outline-none"
            />

            <p className="flex items-center gap-1.5 text-[11px] font-medium text-[#334155]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#0047FF]" />
              <span>Kredensial dienkripsi AES-256-GCM di PostgreSQL. Verifikasi webhook memakai HMAC-SHA256 + deduplikasi event_id.</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#93C5FD]/50 pt-3">
          <button
            type="button"
            onClick={() => void loadConfig()}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#93C5FD] bg-white px-3.5 text-xs font-bold text-[#334155] hover:bg-[#EFF6FF] cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Muat Ulang</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveAll()}
            className="blx-sheen-btn inline-flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#003BFF] to-[#0070F3] px-5 font-display text-xs font-extrabold text-white shadow-md hover:brightness-105 disabled:opacity-50 cursor-pointer"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            <span>Simpan Pengaturan QRIS &amp; Listener</span>
          </button>
        </div>
      </div>

      <LuxuryConfirmModal
        open={confirmRotateOpen}
        title={hasCredentials ? 'Rotasi API Key & HMAC Secret?' : 'Generate API Key & HMAC Secret?'}
        message={
          hasCredentials
            ? 'API Key dan HMAC Secret lama akan langsung tidak berlaku. Anda perlu menempelkan Kode Pairing 1-Klik yang baru ke HP Android Admin.'
            : 'Sistem akan membuat API Key & HMAC Secret acak 256-bit terenkripsi untuk menghubungkan HP Android Admin ke BloxFi.'
        }
        confirmLabel={hasCredentials ? 'Ya, Rotasi Sekarang' : 'Ya, Generate Kredensial'}
        variant={hasCredentials ? 'warning' : 'primary'}
        busy={rotating}
        onConfirm={handleRotateKeys}
        onCancel={() => setConfirmRotateOpen(false)}
      />
    </div>
  );
}
