'use client';

import { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Loader2,
  RefreshCw,
  ShieldCheck,
  SmartphoneNfc,
  Store,
  Wallet,
} from 'lucide-react';
import { formatIDR } from '@/lib/pricing';

const BLOXFI_LOGO_PATH = '/assets/aistudio/bf_opsi2_woven_light_8a45ab8f.png';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

async function downloadLuxuryQrisPng(
  qrString: string,
  invoiceCode: string,
  displayAmount: number
): Promise<void> {
  const W = 900;
  const H = 1160;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // 1. Soft Sapphire Outer Background
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, '#E6EEFF');
  bgGrad.addColorStop(0.5, '#F3F7FF');
  bgGrad.addColorStop(1, '#E4ECFF');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // 2. Main White Luxury Card
  const pad = 44;
  ctx.save();
  ctx.shadowColor = 'rgba(0, 59, 255, 0.14)';
  ctx.shadowBlur = 36;
  ctx.shadowOffsetY = 14;
  drawRoundedRect(ctx, pad, pad, W - pad * 2, H - pad * 2, 40);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  drawRoundedRect(ctx, pad, pad, W - pad * 2, H - pad * 2, 40);
  ctx.strokeStyle = '#D5E3FF';
  ctx.lineWidth = 2;
  ctx.stroke();

  // 3. Royal Sapphire Top Header Banner
  ctx.save();
  drawRoundedRect(ctx, pad, pad, W - pad * 2, 168, 40);
  ctx.clip();
  const hdrGrad = ctx.createLinearGradient(pad, pad, W - pad, pad + 168);
  hdrGrad.addColorStop(0, '#003BFF');
  hdrGrad.addColorStop(0.6, '#1D4ED8');
  hdrGrad.addColorStop(1, '#4338CA');
  ctx.fillStyle = hdrGrad;
  ctx.fillRect(pad, pad, W - pad * 2, 168);
  ctx.restore();

  // Load BloxFi Logo (best-effort)
  const logoImg = await new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = BLOXFI_LOGO_PATH;
  });

  if (logoImg) {
    drawRoundedRect(ctx, pad + 36, pad + 42, 84, 84, 22);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.drawImage(logoImg, pad + 46, pad + 52, 64, 64);
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 40px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('BloxFi', pad + 140, pad + 86);

  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = '600 22px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText('QRIS Pembayaran Otomatis · bloxfi.id', pad + 140, pad + 120);

  // 4. High-Resolution QR Code Canvas (Error Correction H for center logo)
  const qrSize = 590;
  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, qrString, {
    width: qrSize,
    margin: 2,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#0A1638',
      light: '#FFFFFF',
    },
  });

  const qrX = Math.round((W - qrSize) / 2);
  const qrY = pad + 206;

  // Frame around QR
  drawRoundedRect(ctx, qrX - 18, qrY - 18, qrSize + 36, qrSize + 36, 28);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#DCE6FF';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.drawImage(qrCanvas, qrX, qrY, qrSize, qrSize);

  // Center BloxFi Logo Badge inside QR (safe <= 20% width for level H)
  if (logoImg) {
    const badgeSize = 112;
    const bx = Math.round((W - badgeSize) / 2);
    const by = Math.round(qrY + (qrSize - badgeSize) / 2);
    ctx.save();
    ctx.shadowColor = 'rgba(10, 22, 56, 0.16)';
    ctx.shadowBlur = 12;
    drawRoundedRect(ctx, bx, by, badgeSize, badgeSize, 26);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.restore();
    drawRoundedRect(ctx, bx, by, badgeSize, badgeSize, 26);
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.drawImage(logoImg, bx + 14, by + 14, badgeSize - 28, badgeSize - 28);
  }

  // 5. Total Bayar & Invoice Footer
  const infoY = qrY + qrSize + 64;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#64748B';
  ctx.font = '700 22px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText('TOTAL PEMBAYARAN (TERKUNCI OTOMATIS)', W / 2, infoY);

  ctx.fillStyle = '#003BFF';
  ctx.font = '800 54px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText(formatIDR(displayAmount), W / 2, infoY + 62);

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 24px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`Invoice: ${invoiceCode}`, W / 2, infoY + 108);

  ctx.fillStyle = '#64748B';
  ctx.font = '500 20px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText('GoPay · DANA · ShopeePay · OVO · BCA · BRI · Mandiri · SeaBank', W / 2, infoY + 150);

  // Trigger clean PNG download
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png', 1.0)
  );
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `QRIS-BloxFi-${invoiceCode}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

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
      if (diff <= 0) { setRemaining('Waktu habis'); setExpiring(true); return; }
      const h = Math.floor(diff / 3_600_000);
      const m = Math.floor((diff % 3_600_000) / 60_000);
      const s = Math.floor((diff % 60_000) / 1_000);
      setRemaining(h > 0 ? `${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}` : `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`);
      setExpiring(diff < 5 * 60_000);
    }
    calc();
    const id = setInterval(calc, 1000);
    return () => clearInterval(id);
  }, [expiredAt]);

  if (remaining === null) return null;
  return (
    <div className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-mono font-bold tabular-nums border ${expiring ? 'border-[#FECACA] bg-[#FEF2F2] text-[#DC2626]' : 'border-[#BFDBFE] bg-[#EFF6FF] text-[#0047FF]'}`}>
      <Clock className="h-3 w-3" />
      <span>{remaining}</span>
    </div>
  );
}

function CopyButton({ value, label = 'Salin' }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* ignore */ }
  };
  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-all cursor-pointer shrink-0 ${copied ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]' : 'border-[#DCE4F0] bg-white text-[#0047FF] hover:border-[#BFDBFE] hover:bg-[#EFF6FF]'}`}
    >
      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      <span>{copied ? 'Tersalin!' : label}</span>
    </button>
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
  invoiceCode, channelCode, channelName, subtotal, paymentFee, totalAmount,
  paymentMode, onSimulateSandbox, simulating,
}: PaymentEmbedProps) {
  const [detail, setDetail] = useState<PaymentDetail | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [fetchLoading, setFetchLoading] = useState(true);

  const loadDetail = useCallback(async () => {
    setFetchLoading(true);
    setFetchError(null);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(invoiceCode)}/payment-detail`, { cache: 'no-store' });
      const json = (await res.json()) as PaymentDetail;
      if (!res.ok) { setFetchError(json.error || 'Gagal memuat detail pembayaran.'); return; }
      setDetail(json);
    } catch { setFetchError('Koneksi gagal. Coba refresh halaman.'); }
    finally { setFetchLoading(false); }
  }, [invoiceCode]);

  useEffect(() => { void loadDetail(); }, [loadDetail]);

  if (fetchLoading) return (
    <div className="flex flex-col items-center justify-center gap-3 py-10">
      <div className="relative">
        <div className="h-12 w-12 rounded-full border-2 border-[#E2E8F0]" />
        <Loader2 className="absolute inset-0 h-12 w-12 animate-spin text-[#0047FF]" />
      </div>
      <p className="text-sm text-[#64748B]">Memuat instruksi pembayaran...</p>
    </div>
  );

  if (fetchError || !detail) return (
    <div className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-5">
      <p className="font-semibold text-sm text-[#991B1B]">Gagal memuat detail pembayaran</p>
      <p className="mt-1 text-xs text-[#B91C1C]">{fetchError}</p>
      <button onClick={() => void loadDetail()}
        className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#991B1B] px-4 text-xs font-semibold text-white cursor-pointer hover:bg-[#7F1D1D] transition-colors">
        <RefreshCw className="h-3.5 w-3.5" /> Coba lagi
      </button>
    </div>
  );

  const displayAmount = typeof detail.amount === 'number' && !isNaN(detail.amount) ? detail.amount : totalAmount;

  return (
    <div className="space-y-4">
      {/* ── Header: total + timer ── */}
      <div className="rounded-2xl border border-[#DCE4F0] bg-gradient-to-br from-white to-[#F8FAFD] p-4 shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#64748B]">Total Pembayaran</p>
            <p className="mt-0.5 font-mono text-3xl font-bold text-[#0047FF] tabular-nums tracking-tight">
              {formatIDR(displayAmount)}
            </p>
            <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-[#64748B]">
              <span>Subtotal: {formatIDR(subtotal)}</span>
              {paymentFee > 0 && <span>Biaya Admin: +{formatIDR(paymentFee)}</span>}
            </div>
          </div>
          {detail.expiredAt && <CountdownTimer expiredAt={detail.expiredAt} />}
        </div>
      </div>

      {/* ── QRIS: render dari qrString dengan Logo BloxFi & Unduh PNG HD Mewah ── */}
      {detail.type === 'qris' && detail.qrString && (
        <div className="rounded-2xl border border-[#BFDBFE] bg-gradient-to-b from-[#F5F8FF] via-white to-[#EEF4FF] overflow-hidden shadow-[0_8px_28px_rgba(0,59,255,0.08)]">
          <div className="border-b border-[#DCE7FF] bg-gradient-to-r from-[#003BFF] via-[#1D4ED8] to-[#4338CA] px-4 py-3 flex items-center gap-2 text-white">
            <SmartphoneNfc className="h-4 w-4 text-white" />
            <span className="text-sm font-extrabold">Scan QR Code</span>
            <span className="ml-auto rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold text-white">
              QRIS Universal
            </span>
          </div>
          <div className="p-5 flex flex-col items-center gap-4">
            <div className="relative rounded-3xl bg-white p-4 shadow-[0_10px_30px_rgba(0,59,255,0.12)] border-2 border-[#DCE7FF]">
              <QRCodeSVG
                value={detail.qrString}
                size={216}
                level="H"
                marginSize={2}
                fgColor="#0A1638"
                bgColor="#FFFFFF"
                imageSettings={{
                  src: BLOXFI_LOGO_PATH,
                  height: 44,
                  width: 44,
                  excavate: true,
                }}
                style={{ display: 'block' }}
              />
            </div>
            <p className="text-center text-xs text-[#475569] leading-relaxed font-medium">
              GoPay · DANA · ShopeePay · OVO · m-Banking<br/>dan semua dompet digital yang mendukung QRIS
            </p>
            <button
              type="button"
              onClick={() => void downloadLuxuryQrisPng(detail.qrString!, invoiceCode, displayAmount)}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#003BFF] to-[#1D4ED8] px-5 py-2.5 text-xs font-extrabold text-white shadow-md shadow-blue-600/25 hover:brightness-105 transition cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" /> Unduh QR Code (PNG HD)
            </button>
          </div>
        </div>
      )}

      {/* ── QRIS fallback: qrUrl ── */}
      {detail.type === 'qris' && !detail.qrString && detail.qrUrl && (
        <div className="rounded-2xl border border-[#DCE4F0] bg-white overflow-hidden shadow-sm">
          <div className="border-b border-[#EEF2F7] bg-gradient-to-r from-[#EFF6FF] to-[#F8FAFD] px-4 py-3 flex items-center gap-2">
            <SmartphoneNfc className="h-4 w-4 text-[#0047FF]" />
            <span className="text-sm font-bold text-[#0F172A]">Scan QR Code</span>
          </div>
          <div className="p-5 flex flex-col items-center gap-3">
            <div className="rounded-2xl bg-white p-3 shadow-[0_4px_24px_rgba(0,71,255,0.08)] border border-[#E2E8F0]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={detail.qrUrl} alt="QR Code" className="h-52 w-52 object-contain" />
            </div>
            <p className="text-center text-xs text-[#64748B]">GoPay · DANA · ShopeePay · OVO · m-Banking</p>
          </div>
        </div>
      )}

      {/* ── QRIS fallback: checkout URL iframe ── */}
      {detail.type === 'qris' && !detail.qrString && !detail.qrUrl && detail.checkoutUrl && (
        <div className="rounded-2xl border border-[#DCE4F0] bg-white overflow-hidden shadow-sm">
          <div className="border-b border-[#EEF2F7] bg-gradient-to-r from-[#EFF6FF] to-[#F8FAFD] px-4 py-3 flex items-center gap-2">
            <SmartphoneNfc className="h-4 w-4 text-[#0047FF]" />
            <span className="text-sm font-bold text-[#0F172A]">Halaman Pembayaran QRIS</span>
          </div>
          <iframe src={detail.checkoutUrl} title="Pembayaran QRIS" className="w-full border-0" style={{ height: '500px', display: 'block' }} sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-top-navigation" />
        </div>
      )}

      {/* ── Virtual Account ── */}
      {detail.type === 'va' && (
        <div className="rounded-2xl border border-[#DCE4F0] bg-white overflow-hidden shadow-sm">
          <div className="border-b border-[#EEF2F7] bg-gradient-to-r from-[#EFF6FF] to-[#F8FAFD] px-4 py-3 flex items-center gap-2">
            <Building2 className="h-4 w-4 text-[#0047FF]" />
            <span className="text-sm font-bold text-[#0F172A]">Nomor Virtual Account</span>
            <span className="ml-auto text-xs font-semibold text-[#0047FF]">{channelName.replace(' Virtual Account','')}</span>
          </div>
          <div className="p-5 space-y-4">
            {detail.payCode ? (
              <>
                <div className="rounded-2xl border-2 border-[#BFDBFE] bg-gradient-to-br from-[#EFF6FF] to-[#F8FAFD] p-4">
                  <p className="mb-2 text-xs font-semibold text-[#0047FF] uppercase tracking-wide">Nomor Rekening</p>
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-mono text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-widest tabular-nums break-all leading-tight">
                      {detail.payCode.match(/.{1,4}/g)?.join(' ')}
                    </span>
                    <CopyButton value={detail.payCode} label="Salin" />
                  </div>
                </div>
                <div className="flex items-start gap-3 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-3.5">
                  <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-[#15803D]" />
                  <div>
                    <p className="text-xs font-bold text-[#15803D]">Transfer tepat {formatIDR(displayAmount)}</p>
                    <p className="text-xs text-[#166534] mt-0.5">Transfer ke nomor di atas melalui mobile banking atau ATM {channelName.replace(' Virtual Account','')}. Nominal harus tepat, tidak kurang, tidak lebih.</p>
                  </div>
                </div>
              </>
            ) : detail.checkoutUrl ? (
              <div className="space-y-3">
                <p className="text-sm text-[#64748B]">Klik tombol di bawah untuk melihat nomor Virtual Account di halaman pembayaran.</p>
                <a href={detail.checkoutUrl} className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0047FF] text-sm font-semibold text-white hover:bg-[#0036CC] transition-colors cursor-pointer">
                  <Building2 className="h-4 w-4" /> Lihat Nomor {channelName}
                </a>
              </div>
            ) : (
              <p className="text-xs text-center text-[#64748B] py-4">Nomor VA sedang diproses. Refresh halaman dalam beberapa detik.</p>
            )}
          </div>
        </div>
      )}

      {/* ── E-Wallet ── */}
      {detail.type === 'ewallet' && (detail.payCode || detail.checkoutUrl) && (
        <div className="rounded-2xl border border-[#DCE4F0] bg-white overflow-hidden shadow-sm">
          <div className="border-b border-[#EEF2F7] bg-gradient-to-r from-[#EFF6FF] to-[#F8FAFD] px-4 py-3 flex items-center gap-2">
            <Wallet className="h-4 w-4 text-[#0047FF]" />
            <span className="text-sm font-bold text-[#0F172A]">{channelName}</span>
          </div>
          <div className="p-5 space-y-3">
            {detail.payCode && (
              <div className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] p-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-xl font-bold text-[#0F172A] tabular-nums">{detail.payCode}</span>
                  <CopyButton value={detail.payCode} />
                </div>
              </div>
            )}
            {detail.checkoutUrl && (
              <>
                <a href={detail.checkoutUrl} className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#002EB8] via-[#0041E0] to-[#0052D4] text-sm font-bold text-white shadow-[0_6px_18px_rgba(0,65,224,0.25)] hover:brightness-105 transition-all cursor-pointer">
                  <Wallet className="h-4 w-4" />
                  Lanjutkan Pembayaran via {channelName}
                  <ArrowRight className="h-4 w-4" />
                </a>
                <p className="text-center text-xs text-[#64748B]">Kamu akan diarahkan ke halaman pembayaran {channelName}</p>
              </>
            )}
          </div>
        </div>
      )}

      {/* ── Retail ── */}
      {detail.type === 'retail' && detail.payCode && (
        <div className="rounded-2xl border border-[#DCE4F0] bg-white overflow-hidden shadow-sm">
          <div className="border-b border-[#EEF2F7] bg-gradient-to-r from-[#EFF6FF] to-[#F8FAFD] px-4 py-3 flex items-center gap-2">
            <Store className="h-4 w-4 text-[#0047FF]" />
            <span className="text-sm font-bold text-[#0F172A]">Kode Bayar {channelName}</span>
          </div>
          <div className="p-5 space-y-3">
            <div className="rounded-2xl border-2 border-[#BFDBFE] bg-gradient-to-br from-[#EFF6FF] to-[#F8FAFD] p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono text-3xl font-bold text-[#0047FF] tracking-widest tabular-nums">{detail.payCode}</span>
                <CopyButton value={detail.payCode} />
              </div>
            </div>
            <p className="text-xs text-[#64748B] flex items-center gap-1.5">
              <Store className="h-3.5 w-3.5 shrink-0 text-[#0047FF]" />
              Tunjukkan kode ini ke kasir {channelName} terdekat dan bayar {formatIDR(displayAmount)}.
            </p>
          </div>
        </div>
      )}

      {/* ── Sandbox ── */}
      {detail.type === 'sandbox' && (
        <div className="rounded-2xl border border-[#FDE68A] bg-gradient-to-br from-[#FFFBEB] to-[#FEF9C3] overflow-hidden shadow-sm">
          <div className="border-b border-[#FDE68A] px-4 py-3 flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#B45309]" />
            <span className="text-sm font-bold text-[#92400E]">Mode Testing (Sandbox)</span>
          </div>
          <div className="p-5 space-y-3">
            <p className="text-sm text-[#78350F]">Isi API Key Tripay di panel admin untuk mengaktifkan pembayaran nyata di production.</p>
            <button type="button" disabled={simulating} onClick={onSimulateSandbox}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-[#0F172A] text-sm font-semibold text-white disabled:opacity-60 cursor-pointer hover:bg-[#1E293B] transition-colors shadow-sm">
              {simulating ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4 text-[#38BDF8]" />}
              Simulasi Pembayaran Sandbox
            </button>
          </div>
        </div>
      )}

      {/* ── Instruksi ── */}
      {detail.instructions.length > 0 && detail.type !== 'sandbox' && (
        <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFD] overflow-hidden">
          <div className="border-b border-[#EEF2F7] px-4 py-2.5">
            <p className="text-xs font-bold text-[#334155] uppercase tracking-wide">Cara Pembayaran</p>
          </div>
          <ol className="p-4 space-y-2.5">
            {detail.instructions.slice(0, 8).map((step, i) => (
              <li key={i} className="flex items-start gap-3 text-xs text-[#475569]">
                <span className="shrink-0 flex h-5 w-5 items-center justify-center rounded-full bg-[#0047FF] text-[10px] font-bold text-white">{i + 1}</span>
                <span className="leading-relaxed">{step.replace(/<[^>]*>/g, '')}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
