'use client';

import { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Loader2,
  MessageCircle,
  Phone,
  Power,
  QrCode,
  RefreshCw,
  Shield,
  Smartphone,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

interface WaStatus {
  status: 'disconnected' | 'connecting' | 'connected' | 'pairing_qr' | 'pairing_code';
  qrCode: string | null;
  pairingCode: string | null;
  botPhone: string | null;
  groupJid: string | null;
  notifyNewOrder: boolean;
  notifyComplete: boolean;
  isConnected: boolean;
  connectedAt: string | null;
  error?: string | null;
}

interface WaGroup {
  jid: string;
  name: string;
}

interface AdminWhatsappPanelProps {
  token: string;
}

const ADMIN_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export default function AdminWhatsappPanel({ token }: AdminWhatsappPanelProps) {
  const [status, setStatus] = useState<WaStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [method, setMethod] = useState<'qr' | 'pairing'>('qr');
  const [phone, setPhone] = useState('');
  const [groups, setGroups] = useState<WaGroup[]>([]);
  const [loadingGroups, setLoadingGroups] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState('');
  const [savingGroup, setSavingGroup] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  // Simpan QR/pairing code di state lokal agar tidak hilang saat status berubah (v2)
  const [savedQr, setSavedQr] = useState<string | null>(null);
  const [savedPairingCode, setSavedPairingCode] = useState<string | null>(null);

  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/whatsapp/status', { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) {
        const data = await res.json() as WaStatus;
        setStatus(data);
        // Simpan QR/pairing code saat pertama kali dapat, jangan hapus sampai connected atau user reset
        if (data.qrCode) setSavedQr(data.qrCode);
        if (data.pairingCode) setSavedPairingCode(data.pairingCode);
        // Reset saved codes saat sudah connected atau disconnected manual
        if (data.status === 'connected') {
          setSavedQr(null);
          setSavedPairingCode(null);
        }
        if (data.status === 'disconnected' && data.error) {
          setSavedQr(null);
          setSavedPairingCode(null);
          setFeedback({ type: 'error', text: data.error });
        }
      }
    } catch { /* ignore */ }
    finally { setLoading(false); }
  }, [token]);

  useEffect(() => {
    void fetchStatus();
    const interval = setInterval(fetchStatus, 3000);
    return () => clearInterval(interval);
  }, [fetchStatus]);

  async function handleConnect() {
    if (method === 'pairing' && !phone.trim()) {
      setFeedback({ type: 'error', text: 'Masukkan nomor WhatsApp bot terlebih dahulu.' });
      return;
    }
    setConnecting(true);
    setFeedback(null);
    setSavedQr(null);
    setSavedPairingCode(null);
    try {
      const res = await fetch('/api/admin/whatsapp/connect', {
        method: 'POST',
        headers,
        body: JSON.stringify({ method, phone: phone.replace(/[^\d]/g, '') }),
      });
      const data = await res.json() as WaStatus & { message?: string };
      if (!res.ok) {
        setFeedback({ type: 'error', text: (data as { message?: string }).message ?? 'Gagal memulai koneksi.' });
      }
      await fetchStatus();
    } catch {
      setFeedback({ type: 'error', text: 'Koneksi gagal. Coba lagi.' });
    } finally {
      setConnecting(false);
    }
  }

  async function handleDisconnect() {
    setDisconnecting(true);
    try {
      await fetch('/api/admin/whatsapp/status', { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
      setGroups([]);
      setSelectedGroup('');
      setSavedQr(null);
      setSavedPairingCode(null);
      setFeedback({ type: 'success', text: 'WhatsApp Bot berhasil diputus.' });
      await fetchStatus();
    } catch {
      setFeedback({ type: 'error', text: 'Gagal memutus koneksi.' });
    } finally {
      setDisconnecting(false);
    }
  }

  async function handleLoadGroups() {
    setLoadingGroups(true);
    try {
      const res = await fetch('/api/admin/whatsapp/groups', { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json() as { groups?: WaGroup[]; error?: string };
      if (res.ok && data.groups) {
        setGroups(data.groups);
        if (status?.groupJid) setSelectedGroup(status.groupJid);
      } else {
        setFeedback({ type: 'error', text: data.error || 'Gagal memuat grup.' });
      }
    } catch {
      setFeedback({ type: 'error', text: 'Gagal memuat grup.' });
    } finally {
      setLoadingGroups(false);
    }
  }

  async function handleSaveGroup() {
    if (!selectedGroup) return;
    setSavingGroup(true);
    try {
      const res = await fetch('/api/admin/whatsapp/groups', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          groupJid: selectedGroup,
          groupName: groups.find((g) => g.jid === selectedGroup)?.name || 'Admin BloxFi',
          notifyNewOrder: true,
          notifyComplete: true,
        }),
      });
      const data = await res.json() as { saved?: boolean; message?: string; error?: string };
      if (res.ok) {
        setFeedback({ type: 'success', text: data.message || 'Grup berhasil disimpan.' });
        await fetchStatus();
      } else {
        setFeedback({ type: 'error', text: data.error || 'Gagal simpan grup.' });
      }
    } catch {
      setFeedback({ type: 'error', text: 'Gagal simpan grup.' });
    } finally {
      setSavingGroup(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-[#0047FF]" />
      </div>
    );
  }

  const isConnected = status?.status === 'connected';
  const isPairing = status?.status === 'pairing_qr' || status?.status === 'pairing_code';
  const isConnecting = status?.status === 'connecting' || connecting;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="rounded-2xl blx-luxury-card p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
              isConnected ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]' :
              isPairing ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]' :
              'border-[#E2E8F0] bg-[#F8FAFD] text-[#64748B]'
            }`}>
              {isConnected ? <Wifi className="h-5 w-5" /> :
               isPairing ? <Loader2 className="h-5 w-5 animate-spin" /> :
               <WifiOff className="h-5 w-5" />}
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#0F172A]">WhatsApp Bot</h2>
              <p className={`text-xs font-semibold ${
                isConnected ? 'text-[#15803D]' :
                isPairing ? 'text-[#B45309]' :
                'text-[#64748B]'
              }`}>
                {isConnected ? `Terhubung · +${status?.botPhone}` :
                 isPairing ? 'Menunggu pairing...' :
                 isConnecting ? 'Menghubungkan...' :
                 'Belum terhubung'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button type="button" onClick={() => void fetchStatus()}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#DCE4F0] bg-white px-3 text-xs font-semibold text-[#475569] hover:text-[#0F172A] cursor-pointer">
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
            {isConnected && (
              <button type="button" disabled={disconnecting} onClick={() => void handleDisconnect()}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 text-xs font-semibold text-[#DC2626] hover:bg-[#FEE2E2] disabled:opacity-60 cursor-pointer">
                {disconnecting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Power className="h-3.5 w-3.5" />}
                Putus Koneksi
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Feedback */}
      <AnimatePresence>
        {feedback && (
          <motion.div
            initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className={`flex items-start gap-2 rounded-xl border p-3 text-xs ${
              feedback.type === 'success' ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]' :
              'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
            }`}>
            {feedback.type === 'success' ? <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" /> : <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />}
            <span>{feedback.text}</span>
            <button onClick={() => setFeedback(null)} className="ml-auto cursor-pointer"><X className="h-3.5 w-3.5" /></button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Panel koneksi — tampil jika belum connected */}
      {!isConnected && (
        <div className="rounded-2xl blx-luxury-card p-4 sm:p-5 space-y-4">
          <h3 className="font-display text-sm font-bold text-[#0F172A] flex items-center gap-2">
            <Smartphone className="h-4 w-4 text-[#0047FF]" />
            Hubungkan WhatsApp Bot
          </h3>

          {/* Method selector */}
          <div className="grid grid-cols-2 gap-2">
            {(['qr', 'pairing'] as const).map((m) => (
              <button key={m} type="button" onClick={() => setMethod(m)}
                className={`flex items-center gap-2 rounded-xl border p-3 text-left text-xs font-semibold transition-all cursor-pointer ${
                  method === m ? 'border-[#0047FF] bg-[#EFF6FF] text-[#0047FF] ring-1 ring-[#0047FF]/20' :
                  'border-[#DCE4F0] bg-white text-[#475569] hover:border-[#BFDBFE]'
                }`}>
                {m === 'qr' ? <QrCode className="h-4 w-4 shrink-0" /> : <Smartphone className="h-4 w-4 shrink-0" />}
                <div>
                  <p className="font-bold">{m === 'qr' ? 'Scan QR Code' : '8-Digit Code'}</p>
                  <p className={`font-normal ${method === m ? 'text-[#0047FF]/70' : 'text-[#94A3B8]'}`}>
                    {m === 'qr' ? 'Scan dengan kamera' : 'Tanpa scan'}
                  </p>
                </div>
              </button>
            ))}
          </div>

          {/* Phone input untuk pairing code */}
          {method === 'pairing' && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#334155]">
                <Phone className="inline h-3.5 w-3.5 mr-1 text-[#0047FF]" />
                Nomor WhatsApp Bot (dengan kode negara)
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="6281234567890"
                className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFD] px-3.5 font-mono text-sm text-[#0F172A] placeholder:text-[#94A3B8] placeholder:font-sans focus:border-[#0047FF] focus:outline-none"
              />
            </div>
          )}

          <button type="button" disabled={isConnecting} onClick={() => void handleConnect()}
            className="blx-sheen-btn flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#002EB8] via-[#0041E0] to-[#0052D4] font-display text-sm font-semibold text-white shadow-[0_6px_18px_rgba(0,46,184,0.25)] hover:brightness-105 disabled:opacity-60 cursor-pointer">
            {isConnecting ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageCircle className="h-4 w-4" />}
            {isConnecting ? 'Menghubungkan...' : 'Hubungkan Sekarang'}
          </button>
        </div>
      )}

      {/* QR Code display */}
      {(status?.status === 'pairing_qr' || savedQr) && !isConnected && (status?.qrCode || savedQr) && (
        <motion.div
          initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl blx-luxury-card p-5 flex flex-col items-center gap-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
            <QrCode className="h-4 w-4 text-[#0047FF]" />
            Scan QR Code dengan WhatsApp
          </div>
          <div className="rounded-2xl border border-[#DCE4F0] bg-white p-4 shadow-sm">
            <QRCodeSVG value={(status?.qrCode || savedQr)!} size={220} level="M" marginSize={1} />
          </div>
          <div className="text-center text-xs text-[#64748B] space-y-1">
            <p>WhatsApp → <strong>⋮</strong> → Perangkat Tertaut → Tautkan Perangkat</p>
            <p className="text-[#94A3B8]">QR refresh otomatis setiap 20 detik</p>
          </div>
          <button type="button" onClick={() => { setSavedQr(null); setSavedPairingCode(null); }}
            className="text-xs text-[#94A3B8] hover:text-[#64748B] cursor-pointer">
            Batal
          </button>
        </motion.div>
      )}

      {/* Pairing Code display */}
      {(status?.status === 'pairing_code' || savedPairingCode) && !isConnected && (status?.pairingCode || savedPairingCode) && (
        <motion.div
          initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl blx-luxury-card p-5 flex flex-col items-center gap-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
            <Smartphone className="h-4 w-4 text-[#0047FF]" />
            Masukkan Kode Ini di WhatsApp
          </div>
          <div className="rounded-2xl border-2 border-[#BFDBFE] bg-[#EFF6FF] px-8 py-4">
            <span className="font-mono text-4xl font-bold text-[#0047FF] tracking-[0.3em]">
              {status?.pairingCode || savedPairingCode}
            </span>
          </div>
          <div className="text-center text-xs text-[#64748B] space-y-1">
            <p>WhatsApp → <strong>⋮</strong> → Perangkat Tertaut → Tautkan dengan nomor telepon</p>
            <p>Masukkan kode 8 digit di atas</p>
          </div>
          <button type="button" onClick={() => { setSavedQr(null); setSavedPairingCode(null); }}
            className="text-xs text-[#94A3B8] hover:text-[#64748B] cursor-pointer">
            Batal / Coba Lagi
          </button>
        </motion.div>
      )}

      {/* Panel grup — tampil setelah connected */}
      {isConnected && (
        <div className="rounded-2xl blx-luxury-card p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold text-[#0F172A] flex items-center gap-2">
              <Users className="h-4 w-4 text-[#0047FF]" />
              Pilih Grup Notifikasi
            </h3>
            {status?.groupJid && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] px-2 py-0.5 text-[11px] font-semibold text-[#15803D]">
                <Check className="h-3 w-3" /> Grup aktif
              </span>
            )}
          </div>

          <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-3.5 text-xs text-[#0047FF] space-y-1">
            <p className="font-bold flex items-center gap-1.5">
              <Shield className="h-3.5 w-3.5" /> Cara menggunakan bot di grup:
            </p>
            <ul className="space-y-0.5 text-[#0047FF]/80 ml-5 list-disc">
              <li>Tambahkan nomor bot ke grup WhatsApp kamu</li>
              <li>Pilih grup dari daftar di bawah</li>
              <li>Order baru otomatis dikirim ke grup ini</li>
              <li>Reply pesan order dengan <strong>done</strong> untuk selesaikan transaksi</li>
            </ul>
          </div>

          {groups.length === 0 ? (
            <button type="button" disabled={loadingGroups} onClick={() => void handleLoadGroups()}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#DCE4F0] bg-white text-xs font-semibold text-[#475569] hover:border-[#0047FF] hover:text-[#0047FF] disabled:opacity-60 cursor-pointer transition-colors">
              {loadingGroups ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Users className="h-3.5 w-3.5" />}
              {loadingGroups ? 'Memuat grup...' : 'Muat Daftar Grup'}
            </button>
          ) : (
            <div className="space-y-2">
              <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                {groups.map((g) => (
                  <button key={g.jid} type="button"
                    onClick={() => setSelectedGroup(g.jid)}
                    className={`w-full flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium transition-all cursor-pointer ${
                      selectedGroup === g.jid
                        ? 'border-[#0047FF] bg-[#EFF6FF] text-[#0047FF] ring-1 ring-[#0047FF]/15'
                        : 'border-[#DCE4F0] bg-white text-[#334155] hover:border-[#BFDBFE]'
                    }`}>
                    <div className={`h-8 w-8 shrink-0 flex items-center justify-center rounded-lg border ${
                      selectedGroup === g.jid ? 'border-[#BFDBFE] bg-[#DBEAFE]' : 'border-[#E2E8F0] bg-[#F8FAFD]'
                    }`}>
                      <Users className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold truncate">{g.name}</p>
                      <p className={`text-[10px] truncate ${selectedGroup === g.jid ? 'text-[#0047FF]/60' : 'text-[#94A3B8]'}`}>
                        {g.jid.split('@')[0]}
                      </p>
                    </div>
                    {selectedGroup === g.jid && <Check className="h-4 w-4 shrink-0" />}
                  </button>
                ))}
              </div>

              <button type="button" disabled={!selectedGroup || savingGroup} onClick={() => void handleSaveGroup()}
                className="blx-sheen-btn flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#15803D] via-[#16A34A] to-[#15803D] text-xs font-semibold text-white hover:brightness-105 disabled:opacity-60 cursor-pointer shadow-sm">
                {savingGroup ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                Simpan & Aktifkan Grup
              </button>
            </div>
          )}
        </div>
      )}

      {/* Info status */}
      {isConnected && status?.groupJid && (
        <div className="rounded-2xl border border-[#BBF7D0] bg-[#F0FDF4] p-4 text-xs text-[#166534] space-y-2">
          <p className="font-bold flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4" /> Bot aktif dan siap menerima order
          </p>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg bg-white border border-[#BBF7D0] p-2.5">
              <p className="text-[#64748B] text-[10px] uppercase tracking-wide font-bold">Notif Order Baru</p>
              <p className="font-semibold mt-0.5">{status.notifyNewOrder ? '✅ Aktif' : '❌ Nonaktif'}</p>
            </div>
            <div className="rounded-lg bg-white border border-[#BBF7D0] p-2.5">
              <p className="text-[#64748B] text-[10px] uppercase tracking-wide font-bold">Notif Selesai ke Buyer</p>
              <p className="font-semibold mt-0.5">{status.notifyComplete ? '✅ Aktif' : '❌ Nonaktif'}</p>
            </div>
          </div>
          {status.connectedAt && (
            <p className="text-[#166534]/70">
              Terhubung sejak: {new Date(status.connectedAt).toLocaleString('id-ID')}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
