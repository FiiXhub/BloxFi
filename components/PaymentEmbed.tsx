'use client';

import { useCallback, useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Loader2,
  ShieldCheck,
  SmartphoneNfc,
  Store,
  Wallet,
} from 'lucide-react';
import { formatIDR } from '@/lib/pricing';

interface PaymentDetail {
  type: 'qris' | 'va' | 'ewallet' | 'retail' | 'sandbox';
  status: 'UNPAID' | 'PAID' | 'EXPIRED' | 'FAILED';
  amount: number;
  expiredAt: string;
  reference: string;
  channelName: string;
  qrUrl?: string | null;
  qrString?: string | null;
  payCode?: string | null;
  checkoutUrl?: string | null;
  instructions: string[];
  error?: string;
}

function CountdownTimer({ expiredAt }: { expiredAt: string }) {
  const [remaining, setRemaining] = useState<string | null>(null);
  const [expiring, setExpiring] = useState(false);

  useEffect(() => {
    function calc() {
      const diff = new Date(expiredAt).getTime() - Date.now();
      if (diff <= 0) {
        setRemaining('Waktu habis');
        setExpiring(true);
        return;
      }
      const h = Math.floor(diff / 3_600_000);
      const m = Math.floor((diff % 3_600_000) / 60_000);
      const s = Math.floor((diff % 60_000) / 1_000);
      setRemaining(
        h > 0
          ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
          : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
      );
      setExpiring(diff < 5 * 60_000);
    }
    calc();
    const id = setInterval(calc, 1000);
    return () => clearInterval(id);
  }, [expiredAt]);

  if (remaining === null) return null;

  return (
    <div
      className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-mono font-bold tabular-nums ${
        expiring ? 'bg-[#FEF2F2] text-[#DC2626]' : 'bg-[#EFF6FF] text-[#0047FF]'
      }`}
    >
      <Clock className="h-3.5 w-3.5" />
      <span>{remaining}</span>
    </div>
  );
}

export interface PaymentEmbedProps {
  invoiceCode: string;
  channelCode: string;
  channelName: string;
  subtotal: number;
  paymentFee: number;
  totalAmount: number;
  paymentMode: 'live' | 'sandbox';
  onSimulateSandbox: () => void;
  simulating: boolean;
  copiedField: string | null;
  onCopy: (field: string, value: string) => void;
}

export default function PaymentEmbed({
  invoiceCode,
  channelCode,
  channelName,
  subtotal,
  paymentFee,
  totalAmount,
  paymentMode,
  onSimulateSandbox,
  simulating,
  copiedField,
  onCopy,
}: PaymentEmbedProps) {
  const [detail, setDetail] = useState<PaymentDetail | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [fetchLoading, setFetchLoading] = useState(true);

  const loadDetail = useCallback(async () => {
    setFetchLoading(true);
    setFetchError(null);
    try {
      const res = await fetch(
        `/api/orders/${encodeURIComponent(invoiceCode)}/payment-detail`,
        { cache: 'no-store' }
      );
      const json = (await res.json()) as PaymentDetail;
      if (!res.ok) {
        setFetchError(json.error || 'Gagal memuat detail pembayaran.');
        return;
      }
      setDetail(json);
    } catch {
      setFetchError('Koneksi gagal.');
    } finally {
      setFetchLoading(false);
    }
  }, [invoiceCode]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  if (fetchLoading) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-8">
        <Loader2 className="h-5 w-5 animate-spin text-[#0047FF]" />
        <p className="text-xs text-[#64748B]">Memuat instruksi pembayaran...</p>
      </div>
    );
  }

  if (fetchError || !detail) {
    return (
      <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-xs text-[#991B1B]">
        <p className="font-semibold">Gagal memuat detail pembayaran</p>
        <p className="mt-0.5">{fetchError}</p>
        <button
          onClick={() => void loadDetail()}
          className="mt-2 font-semibold underline cursor-pointer"
        >
          Coba lagi
        </button>
      </div>
    );
  }

  const displayAmount =
    typeof detail.amount === 'number' && !isNaN(detail.amount)
      ? detail.amount
      : totalAmount;

  return (
    <div className="space-y-4">
      {/* Amount + Timer */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs text-[#64748B]">Total Pembayaran</p>
          <p className="font-mono text-2xl font-bold text-[#0047FF] tabular-nums">
            {formatIDR(displayAmount)}
          </p>
          <div className="mt-1 text-xs text-[#64748B] space-y-0.5">
            <p>Subtotal: {formatIDR(subtotal)}</p>
            {paymentFee > 0 && <p>Biaya Admin: +{formatIDR(paymentFee)}</p>}
          </div>
        </div>
        {detail.expiredAt && <CountdownTimer expiredAt={detail.expiredAt} />}
      </div>

      {/* QRIS — render langsung dari qrString (paling reliable) */}
      {detail.type === 'qris' && detail.qrString && (
        <div className="rounded-xl border border-[#DCE4F0] bg-white p-4 flex flex-col items-center gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0F172A]">
            <SmartphoneNfc className="h-4 w-4 text-[#0047FF]" />
            <span>Scan QR Code dengan aplikasi apapun</span>
          </div>
          <div className="rounded-2xl border border-[#DCE4F0] bg-white p-4 shadow-sm">
            <QRCodeSVG
              value={detail.qrString}
              size={220}
              level="M"
              marginSize={2}
              style={{ display: 'block' }}
              data-qr-svg="true"
            />
          </div>
          <p className="text-center text-xs text-[#64748B]">
            GoPay · DANA · ShopeePay · OVO · m-Banking · dan semua dompet digital
          </p>
          {/* Tombol download QR */}
          <button
            type="button"
            onClick={() => {
              const svg = document.querySelector('[data-qr-svg]') as SVGElement | null;
              if (!svg) return;
              const blob = new Blob([svg.outerHTML], { type: 'image/svg+xml' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = 'qris-bloxfi.svg';
              a.click();
              URL.revokeObjectURL(url);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0047FF] hover:underline cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Unduh QR Code
          </button>
        </div>
      )}

      {/* QRIS — fallback ke qrUrl (gambar dari Tripay) jika tidak ada qrString */}
      {detail.type === 'qris' && !detail.qrString && detail.qrUrl && (
        <div className="rounded-xl border border-[#DCE4F0] bg-white p-4 flex flex-col items-center gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0F172A]">
            <SmartphoneNfc className="h-4 w-4 text-[#0047FF]" />
            <span>Scan QR Code dengan aplikasi apapun</span>
          </div>
          <div className="rounded-2xl border border-[#DCE4F0] bg-white p-3 shadow-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={detail.qrUrl} alt="QR Code Pembayaran" className="h-52 w-52 object-contain" />
          </div>
          <p className="text-center text-xs text-[#64748B]">
            GoPay · DANA · ShopeePay · OVO · m-Banking
          </p>
        </div>
      )}

      {/* QRIS — qrString tidak tersedia dari Tripay API, embed checkout Tripay via iframe */}
      {detail.type === 'qris' && !detail.qrString && !detail.qrUrl && detail.checkoutUrl && (
        <div className="rounded-xl border border-[#DCE4F0] bg-white overflow-hidden">
          <div className="flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#0F172A] bg-[#F8FAFD] border-b border-[#EEF2F7]">
            <SmartphoneNfc className="h-4 w-4 text-[#0047FF]" />
            <span>Scan QR untuk Bayar</span>
            <span className="ml-auto text-[#64748B] font-normal">Powered by Tripay</span>
          </div>
          <iframe
            src={detail.checkoutUrl}
            title="Pembayaran QRIS"
            className="w-full border-0"
            style={{ height: '500px', display: 'block' }}
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-top-navigation"
          />
        </div>
      )}

      {/* QRIS — tidak ada apapun: tampilkan tombol ke halaman Tripay */}
      {detail.type === 'qris' && !detail.qrString && !detail.qrUrl && !detail.checkoutUrl && (
        <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 text-xs text-[#92400E]">
          <p>QR code tidak tersedia. Hubungi CS BloxFi dengan nomor invoice kamu.</p>
        </div>
      )}

      {/* Virtual Account — tampil nomor VA besar, copy, instruksi transfer */}
      {detail.type === 'va' && (
        <div className="rounded-xl border border-[#DCE4F0] bg-white overflow-hidden">
          <div className="bg-[#F8FAFD] border-b border-[#EEF2F7] px-4 py-3 flex items-center gap-2">
            <Building2 className="h-4 w-4 text-[#0047FF]" />
            <span className="text-sm font-bold text-[#0F172A]">Nomor Virtual Account</span>
          </div>
          <div className="p-4 space-y-3">
            {detail.payCode ? (
              <>
                <div className="flex items-center justify-between gap-3 rounded-xl border-2 border-[#BFDBFE] bg-[#EFF6FF] px-4 py-4">
                  <span className="font-mono text-2xl font-bold text-[#0047FF] tracking-widest tabular-nums break-all">
                    {detail.payCode}
                  </span>
                  <button
                    type="button"
                    onClick={() => onCopy('paycode', detail.payCode!)}
                    className="shrink-0 inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#BFDBFE] bg-white px-3 text-xs font-semibold text-[#0047FF] cursor-pointer hover:bg-[#DBEAFE] transition-colors"
                  >
                    {copiedField === 'paycode' ? (
                      <><Check className="h-3.5 w-3.5 text-[#16A34A]" /><span className="text-[#16A34A]">Tersalin</span></>
                    ) : (
                      <><Copy className="h-3.5 w-3.5" /><span>Salin Nomor</span></>
                    )}
                  </button>
                </div>
                <div className="flex items-start gap-2 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] p-3 text-xs text-[#166534]">
                  <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>Transfer tepat <strong>{formatIDR(displayAmount)}</strong> ke nomor di atas melalui mobile banking atau ATM {channelName.replace(' Virtual Account', '')}.</span>
                </div>
              </>
            ) : (
              /* Nomor VA belum ada — tampilkan checkout url sebagai fallback */
              detail.checkoutUrl ? (
                <div className="space-y-2">
                  <p className="text-xs text-[#64748B]">Klik tombol di bawah untuk melihat nomor Virtual Account di halaman pembayaran.</p>
                  <button
                    type="button"
                    onClick={() => { window.location.href = detail.checkoutUrl!; }}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0047FF] text-sm font-semibold text-white hover:bg-[#0036CC] transition-colors cursor-pointer"
                  >
                    <Building2 className="h-4 w-4" />
                    Lihat Nomor {channelName}
                  </button>
                </div>
              ) : (
                <p className="text-xs text-[#64748B] text-center py-4">Nomor VA sedang diproses. Refresh halaman dalam beberapa detik.</p>
              )
            )}
          </div>
        </div>
      )}

      {/* E-Wallet — deeplink langsung ke app tanpa tab baru */}
      {detail.type === 'ewallet' && (detail.payCode || detail.checkoutUrl) && (
        <div className="rounded-xl border border-[#DCE4F0] bg-white overflow-hidden">
          <div className="bg-[#F8FAFD] border-b border-[#EEF2F7] px-4 py-3 flex items-center gap-2">
            <Wallet className="h-4 w-4 text-[#0047FF]" />
            <span className="text-sm font-bold text-[#0F172A]">{channelName}</span>
          </div>
          <div className="p-4 space-y-3">
            {detail.payCode && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3">
                <span className="font-mono text-lg font-bold text-[#0F172A] tabular-nums">{detail.payCode}</span>
                <button type="button" onClick={() => onCopy('paycode', detail.payCode!)}
                  className="shrink-0 inline-flex h-8 items-center gap-1 rounded-lg border border-[#DCE4F0] bg-white px-3 text-xs font-semibold text-[#0047FF] cursor-pointer">
                  {copiedField === 'paycode' ? <><Check className="h-3.5 w-3.5 text-[#16A34A]" /><span className="text-[#16A34A]">Tersalin</span></> : <><Copy className="h-3.5 w-3.5" /><span>Salin</span></>}
                </button>
              </div>
            )}
            {detail.checkoutUrl && (
              <button
                type="button"
                onClick={() => { window.location.href = detail.checkoutUrl!; }}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0047FF] text-sm font-semibold text-white hover:bg-[#0036CC] transition-colors cursor-pointer"
              >
                <Wallet className="h-4 w-4" />
                Lanjutkan Pembayaran via {channelName}
              </button>
            )}
            <p className="text-center text-xs text-[#64748B]">Kamu akan diarahkan ke aplikasi {channelName} untuk menyelesaikan pembayaran</p>
          </div>
        </div>
      )}

      {/* Retail */}
      {detail.type === 'retail' && detail.payCode && (
        <div className="rounded-xl border border-[#DCE4F0] bg-[#FAFBFD] p-4 space-y-3">
          <p className="text-xs font-semibold text-[#0F172A] flex items-center gap-2">
            <Store className="h-4 w-4 text-[#0047FF]" />
            Kode Bayar {channelName}
          </p>
          <div className="flex items-center justify-between gap-3 rounded-lg border border-[#BFDBFE] bg-white px-4 py-3">
            <span className="font-mono text-2xl font-bold text-[#0F172A] tracking-widest tabular-nums">
              {detail.payCode}
            </span>
            <button
              type="button"
              onClick={() => onCopy('paycode', detail.payCode!)}
              className="shrink-0 inline-flex h-8 items-center gap-1 rounded-lg border border-[#DCE4F0] bg-[#EFF6FF] px-3 text-xs font-semibold text-[#0047FF] cursor-pointer"
            >
              {copiedField === 'paycode' ? (
                <Check className="h-3.5 w-3.5 text-[#16A34A]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copiedField === 'paycode' ? 'Tersalin' : 'Salin'}</span>
            </button>
          </div>
          <p className="text-xs text-[#64748B]">
            Tunjukkan kode ini ke kasir {channelName} terdekat
          </p>
        </div>
      )}

      {/* Sandbox */}
      {detail.type === 'sandbox' && (
        <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 text-xs text-[#92400E] space-y-2">
          <p className="font-semibold flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4" />
            Mode Sandbox (Testing)
          </p>
          <p>
            Isi API Key Tripay di panel admin untuk mengaktifkan pembayaran
            nyata.
          </p>
          <button
            type="button"
            disabled={simulating}
            onClick={onSimulateSandbox}
            className="flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-[#0F172A] text-xs font-semibold text-white disabled:opacity-60 cursor-pointer hover:bg-[#1E293B]"
          >
            {simulating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5 text-[#00C8FF]" />
            )}
            Simulasi Pembayaran Sandbox
          </button>
        </div>
      )}

      {/* Instruksi */}
      {detail.instructions.length > 0 && (
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFD] p-4">
          <p className="text-xs font-bold text-[#0F172A] mb-2.5">
            Cara Pembayaran
          </p>
          <ol className="space-y-2">
            {detail.instructions.slice(0, 8).map((step, i) => (
              <li key={i} className="flex items-start gap-2 text-xs text-[#475569]">
                <span className="shrink-0 flex h-5 w-5 items-center justify-center rounded-full bg-[#EFF6FF] text-[10px] font-bold text-[#0047FF]">
                  {i + 1}
                </span>
                <span>{step.replace(/<[^>]*>/g, '')}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
