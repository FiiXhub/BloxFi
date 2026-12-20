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
                  {midtransProduction ? 'Production' : 'Sandbox'} Â· Sumber:{' '}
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
                  {tripayProduction ? 'Production' : 'Sandbox'} Â· Sumber:{' '}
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
