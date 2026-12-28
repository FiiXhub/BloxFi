'use client';

import { motion } from 'motion/react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Loader2,
  PlugZap,
  Save,
  Settings,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import type { PaymentChannel, ServiceType } from '@/lib/types';
import type { AdminDashboardData } from './admin-types';

interface AdminGatewaysPanelProps {
  gatewaysMeta: AdminDashboardData['settings']['gateways'];
  originUrl: string;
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
  testingGateway: 'tripay' | null;
  gatewayTestResults: Partial<Record<'tripay', { ok: boolean; message: string }>>;
  onTripayEnabledChange: (v: boolean) => void;
  onToggleTripayEnabled?: (v: boolean) => void | Promise<void>;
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
  onTestGateway: (gateway: 'tripay') => Promise<void>;
  onClearGatewayKeys: (gateway: 'tripay') => Promise<void>;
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
  onTripayEnabledChange,
  onToggleTripayEnabled,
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
  const [copiedUrl, setCopiedUrl] = useState(false);

  async function copyWebhook() {
    const url = `${originUrl}/api/webhooks/tripay`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  }

  const tripayTest = gatewayTestResults.tripay;

  return (
    <div className="space-y-4">
      {/* Tripay Gateway */}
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
          <button
            type="button"
            disabled={saving}
            onClick={() => {
              const next = !tripayEnabled;
              onTripayEnabledChange(next);
              if (onToggleTripayEnabled) void onToggleTripayEnabled(next);
            }}
            className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs font-bold transition shadow-sm cursor-pointer disabled:opacity-50 ${
              tripayEnabled
                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                tripayEnabled ? 'bg-emerald-200 animate-pulse' : 'bg-slate-400'
              }`}
            />
            {tripayEnabled ? 'Tripay Aktif (ON)' : 'Tripay Nonaktif (OFF)'}
          </button>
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
              placeholder="Contoh: T54782"
              className="mt-1 h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-3 font-mono text-xs text-[#0F172A] placeholder:text-[#5B6B82] focus:border-[#0041E0] focus:bg-white focus:outline-none"
            />
          </div>

          <form onSubmit={(e) => e.preventDefault()} className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#334155]">
                API Key{' '}
                {gatewaysMeta.hasTripayApiKey &&
                  `(${formatKeySourceLabel(gatewaysMeta.tripayApiKeySource)})`}
              </label>
              <input
                type="password"
                autoComplete="new-password"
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
                autoComplete="new-password"
                value={tripayPrivateKey}
                onChange={(e) => onTripayPrivateKeyChange(e.target.value)}
                placeholder="Private Key Tripay"
                className="mt-1 h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-3 font-mono text-xs text-[#0F172A] placeholder:text-[#5B6B82] focus:border-[#0041E0] focus:bg-white focus:outline-none"
              />
            </div>
          </form>

          {/* Callback URL */}
          <div className="rounded-xl border border-[#DCE4F0] bg-[#FAFBFD] p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#526075]">
                Callback URL Tripay
              </p>
              <button
                type="button"
                onClick={() => void copyWebhook()}
                className="inline-flex h-7 items-center gap-1 rounded-md border border-[#DCE4F0] bg-white px-2 text-xs font-semibold text-[#003EE0] hover:border-[#0041E0]/40 cursor-pointer"
              >
                {copiedUrl ? (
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

          {/* Test & Reset */}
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

      {/* Save Tripay button */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#DCE5F2] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-[#475569]">
          Kunci API disimpan terenkripsi AES-256-GCM dan diprioritaskan di atas ENV server.
        </p>
        <motion.button
          type="button"
          whileTap={{ scale: 0.98 }}
          disabled={saving}
          onClick={() => void onSaveGatewaysOnly()}
          className="blx-sheen-btn inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#002EB8] via-[#0041E0] to-[#0052D4] px-5 font-display text-xs font-semibold text-white hover:brightness-105 disabled:opacity-60 cursor-pointer"
        >
          <Save className="h-4 w-4" />
          <span>Simpan Tripay</span>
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

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            { label: 'Banner Pengumuman', value: storeAnnouncement, onChange: onStoreAnnouncementChange, type: 'text' },
            { label: 'URL WhatsApp CS', value: storeWhatsapp, onChange: onStoreWhatsappChange, type: 'url' },
            { label: 'WA Admin Robux Login', value: storeWhatsappAdminLogin, onChange: onStoreWhatsappAdminLoginChange, type: 'url' },
            { label: 'WA Admin Gift Gamepass', value: storeWhatsappAdminGamepass, onChange: onStoreWhatsappAdminGamepassChange, type: 'url' },
            { label: 'Jam Operasional', value: storeHours, onChange: onStoreHoursChange, type: 'text' },
          ].map(({ label, value, onChange, type }) => (
            <div key={label}>
              <label className="block text-xs font-semibold text-[#334155]">{label}</label>
              <input
                type={type}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-3 text-sm text-[#0F172A] focus:border-[#0041E0] focus:bg-white focus:outline-none"
              />
            </div>
          ))}
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold text-[#334155]">Ketersediaan Layanan</p>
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
                  onChange={(e) => onServiceAvailChange({ ...serviceAvail, [svc]: e.target.checked })}
                  className="h-4 w-4 accent-[#0041E0]"
                />
                <span className="truncate">{lbl}</span>
              </label>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#334155]">Kanal Pembayaran</p>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#F0FDF4] border border-[#BBF7D0] px-2.5 py-1 text-[10px] font-bold text-[#15803D]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#15803D] animate-pulse" />
              Otomatis dari Tripay
            </span>
          </div>
          <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-4">
            <p className="text-xs text-[#1E40AF] leading-relaxed">
              <strong>Kanal pembayaran diambil langsung dari akun Tripay kamu secara otomatis.</strong>
              {' '}Aktifkan atau nonaktifkan metode pembayaran di{' '}
              <a href="https://tripay.co.id/member/metode-pembayaran" target="_blank" rel="noopener noreferrer" className="underline font-semibold">
                dashboard Tripay → Metode Pembayaran
              </a>
              {', '}dan website ini akan otomatis menyesuaikan dalam 5 menit.
              Biaya admin juga diambil langsung dari pengaturan Tripay kamu.
            </p>
            {channelsState.length > 0 && (
              <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                {channelsState.map((ch) => (
                  <div
                    key={ch.code}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#DBEAFE] bg-white px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-[#0F172A] truncate">{ch.name}</span>
                    <span className="shrink-0 text-[#526075] tabular-nums">
                      {ch.feeFlat > 0 && ch.feePercent > 0
                        ? `Rp ${ch.feeFlat.toLocaleString('id-ID')} + ${ch.feePercent}%`
                        : ch.feeFlat > 0
                          ? `Rp ${ch.feeFlat.toLocaleString('id-ID')}`
                          : ch.feePercent > 0
                            ? `${ch.feePercent}%`
                            : 'Gratis'}
                    </span>
                  </div>
                ))}
              </div>
            )}
            {channelsState.length === 0 && (
              <p className="mt-2 text-xs text-[#1E40AF] font-medium">
                ⚠ Belum ada kanal — isi API Key dan Merchant Code Tripay di atas, lalu klik Tes Koneksi.
              </p>
            )}
          </div>
        </div>

        <motion.button
          type="button"
          whileTap={{ scale: 0.98 }}
          disabled={saving}
          onClick={onSaveAll}
          className="blx-sheen-btn inline-flex h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#002EB8] via-[#0041E0] to-[#0052D4] px-6 font-display text-xs sm:text-sm font-semibold text-white shadow-[0_6px_18px_rgba(0,65,224,0.22)] hover:brightness-105 disabled:opacity-60 cursor-pointer"
        >
          <Save className="h-4 w-4" />
          <span>Simpan Semua Pengaturan Toko</span>
        </motion.button>
      </div>
    </div>
  );
}
