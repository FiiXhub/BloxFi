'use client';

import { useEffect, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import {
  evaluateOperatingSchedule,
  formatWibDateTime,
} from '@/lib/schedule';
import type { ClosedDateRange, OperatingSchedule, ServiceType } from '@/lib/types';
import LuxuryConfirmModal from './LuxuryConfirmModal';

interface AdminSchedulePanelProps {
  schedule: OperatingSchedule;
  saving: boolean;
  onChange: (next: OperatingSchedule) => void;
  onSave: () => Promise<void>;
}

const DAYS = [
  { id: 1, label: 'Sen' },
  { id: 2, label: 'Sel' },
  { id: 3, label: 'Rab' },
  { id: 4, label: 'Kam' },
  { id: 5, label: 'Jum' },
  { id: 6, label: 'Sab' },
  { id: 0, label: 'Min' },
];

const SERVICES: Array<{ id: ServiceType; label: string }> = [
  { id: 'robux_username', label: 'Via Username' },
  { id: 'robux_5hari', label: 'Pending 5 Hari' },
  { id: 'robux_instan', label: 'Via Login' },
  { id: 'item_game', label: 'Item Game' },
];

function buildWibIso(dateStr: string, timeStr: string): string | null {
  if (!dateStr || !timeStr) return null;
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  const tm = /^(\d{1,2}):(\d{2})$/.exec(timeStr);
  if (!dm || !tm) return null;
  const utcMs =
    Date.UTC(Number(dm[1]), Number(dm[2]) - 1, Number(dm[3]), Number(tm[1]), Number(tm[2]), 0, 0) -
    7 * 60 * 60 * 1000;
  return new Date(utcMs).toISOString();
}

export default function AdminSchedulePanel({
  schedule,
  saving,
  onChange,
  onSave,
}: AdminSchedulePanelProps) {
  const [nowTick, setNowTick] = useState(() => new Date());
  const [startDate, setStartDate] = useState('');
  const [startTime, setStartTime] = useState('00:00');
  const [endDate, setEndDate] = useState('');
  const [endTime, setEndTime] = useState('23:59');
  const [rangeReason, setRangeReason] = useState('');
  const [rangeError, setRangeError] = useState<string | null>(null);
  const [pendingDeleteRange, setPendingDeleteRange] = useState<ClosedDateRange | null>(null);

  useEffect(() => {
    const t = setInterval(() => setNowTick(new Date()), 15_000);
    return () => clearInterval(t);
  }, []);

  const liveEval = evaluateOperatingSchedule(schedule, undefined, nowTick);
  const currentWibText = nowTick.toLocaleString('id-ID', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  });

  function toggleDay(dayId: number) {
    const exists = schedule.activeDays.includes(dayId);
    const nextDays = exists
      ? schedule.activeDays.filter((d) => d !== dayId)
      : [...schedule.activeDays, dayId];
    onChange({ ...schedule, activeDays: nextDays });
  }

  function toggleService(svc: ServiceType) {
    const exists = schedule.applyToServices.includes(svc);
    const next = exists
      ? schedule.applyToServices.filter((s) => s !== svc)
      : [...schedule.applyToServices, svc];
    onChange({ ...schedule, applyToServices: next });
  }

  function handleAddClosedRange() {
    setRangeError(null);
    const startIso = buildWibIso(startDate, startTime);
    const endIso = buildWibIso(endDate, endTime);
    if (!startIso || !endIso) {
      setRangeError('Isi tanggal mulai dan tanggal selesai terlebih dahulu.');
      return;
    }
    if (new Date(endIso).getTime() <= new Date(startIso).getTime()) {
      setRangeError('Waktu selesai tutup harus lebih besar dari waktu mulai.');
      return;
    }
    const newRange: ClosedDateRange = {
      id: `rng-${Date.now()}`,
      startAt: startIso,
      endAt: endIso,
      reason: rangeReason.trim() || undefined,
    };
    onChange({
      ...schedule,
      closedDateRanges: [...schedule.closedDateRanges, newRange],
    });
    setStartDate('');
    setEndDate('');
    setRangeReason('');
  }

  return (
    <div className="blx-3d-blue rounded-2xl p-4 sm:p-5 space-y-4">
      {/* Header + Live Status */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#93C5FD]/50 pb-3.5">
        <div className="flex items-start gap-2.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#003BFF] to-[#0088FF] text-white shadow-sm">
            <Clock className="h-5 w-5" />
          </span>
          <div>
            <h3 className="font-display text-base sm:text-lg font-extrabold text-[#0F172A]">
              Jadwal Buka &amp; Tutup Pembelian
            </h3>
            <p className="text-xs text-[#475569]">
              Atur jam operasional harian (WIB) dan jadwal tutup berdasarkan tanggal tertentu. Ditegakkan di UI toko &amp; server anti-bypass.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold shadow-xs ${
              liveEval.isOpen
                ? 'bg-[#16A34A] text-white'
                : 'bg-[#DC2626] text-white'
            }`}
          >
            <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
            <span>{liveEval.isOpen ? 'SEDANG BUKA' : 'SEDANG TUTUP'}</span>
          </span>
          <span className="rounded-lg border border-[#93C5FD] bg-white/85 px-2.5 py-1 font-mono text-[11px] font-bold text-[#0F172A]">
            {currentWibText} WIB
          </span>
        </div>
      </div>

      {/* Master Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#93C5FD] bg-white/80 p-3.5">
        <div>
          <p className="font-display text-sm font-extrabold text-[#0F172A]">
            Aktifkan Jadwal Buka &amp; Tutup Otomatis
          </p>
          <p className="text-xs text-[#475569]">
            Jika nonaktif, pembelian tetap terbuka 24 jam penuh.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onChange({ ...schedule, enabled: !schedule.enabled })}
          className={`h-9 rounded-xl px-4 font-display text-xs font-extrabold transition-all cursor-pointer ${
            schedule.enabled
              ? 'bg-gradient-to-r from-[#16A34A] to-[#059669] text-white shadow-sm'
              : 'border border-[#CBD5E1] bg-white text-[#475569]'
          }`}
        >
          {schedule.enabled ? 'Aktif (Terjadwal)' : 'Nonaktif (24 Jam)'}
        </button>
      </div>

      {/* 1. Jam Operasional Harian */}
      <div className="rounded-2xl border border-[#93C5FD]/80 bg-white/75 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#0047FF]" />
            <h4 className="font-display text-sm font-extrabold text-[#0F172A]">
              1. Jadwal Jam Operasional Harian (WIB)
            </h4>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-bold text-[#334155] cursor-pointer">
            <input
              type="checkbox"
              checked={schedule.dailyEnabled}
              onChange={(e) => onChange({ ...schedule, dailyEnabled: e.target.checked })}
              className="h-4 w-4 rounded accent-[#0047FF]"
            />
            <span>Aktifkan Batas Jam Harian</span>
          </label>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-bold text-[#334155]">Jam Buka (WIB)</label>
            <input
              type="time"
              value={schedule.openTime}
              onChange={(e) => onChange({ ...schedule, openTime: e.target.value })}
              className="mt-1 h-10 w-full rounded-xl border border-[#93C5FD] bg-white px-3 font-mono text-sm font-bold text-[#0F172A]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#334155]">Jam Tutup (WIB)</label>
            <input
              type="time"
              value={schedule.closeTime}
              onChange={(e) => onChange({ ...schedule, closeTime: e.target.value })}
              className="mt-1 h-10 w-full rounded-xl border border-[#93C5FD] bg-white px-3 font-mono text-sm font-bold text-[#0F172A]"
            />
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-xs font-bold text-[#334155]">Hari Buka:</p>
          <div className="flex flex-wrap gap-1.5">
            {DAYS.map((d) => {
              const active = schedule.activeDays.includes(d.id);
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => toggleDay(d.id)}
                  className={`h-8 min-w-11 rounded-lg px-2.5 text-xs font-bold transition-all cursor-pointer ${
                    active
                      ? 'bg-[#0047FF] text-white shadow-xs'
                      : 'border border-[#CBD5E1] bg-white text-[#64748B]'
                  }`}
                >
                  {d.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 2. Jadwal Tutup Berdasarkan Tanggal Tertentu */}
      <div className="rounded-2xl border border-[#93C5FD]/80 bg-white/75 p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-[#0047FF]" />
          <h4 className="font-display text-sm font-extrabold text-[#0F172A]">
            2. Jadwal Tutup / Libur Tanggal Tertentu (WIB)
          </h4>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div className="rounded-xl border border-[#BFDBFE] bg-[#F8FAFF] p-2.5">
            <p className="text-[11px] font-bold text-[#1E3A8A] mb-1.5">Mulai Tutup</p>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="h-9 rounded-lg border border-[#93C5FD] bg-white px-2 text-xs font-semibold text-[#0F172A]"
              />
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="h-9 rounded-lg border border-[#93C5FD] bg-white px-2 font-mono text-xs font-bold text-[#0F172A]"
              />
            </div>
          </div>

          <div className="rounded-xl border border-[#BFDBFE] bg-[#F8FAFF] p-2.5">
            <p className="text-[11px] font-bold text-[#1E3A8A] mb-1.5">Buka Kembali</p>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="h-9 rounded-lg border border-[#93C5FD] bg-white px-2 text-xs font-semibold text-[#0F172A]"
              />
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="h-9 rounded-lg border border-[#93C5FD] bg-white px-2 font-mono text-xs font-bold text-[#0F172A]"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={rangeReason}
            onChange={(e) => setRangeReason(e.target.value)}
            placeholder="Alasan / Pesan tutup (opsional, misal: Libur Tahun Baru)"
            className="h-10 flex-1 rounded-xl border border-[#93C5FD] bg-white px-3 text-xs text-[#0F172A]"
          />
          <button
            type="button"
            onClick={handleAddClosedRange}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#0047FF] px-4 font-display text-xs font-bold text-white hover:brightness-105 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Tambah Jadwal Tutup</span>
          </button>
        </div>

        {rangeError && (
          <p className="text-xs font-semibold text-[#DC2626]">{rangeError}</p>
        )}

        {schedule.closedDateRanges.length > 0 && (
          <div className="space-y-2 pt-1">
            {schedule.closedDateRanges.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-mono font-bold text-[#92400E]">
                    {formatWibDateTime(r.startAt)} → {formatWibDateTime(r.endAt)}
                  </p>
                  {r.reason && (
                    <p className="text-[11px] text-[#78350F]">{r.reason}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setPendingDeleteRange(r)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#FCA5A5] bg-white text-[#DC2626] hover:bg-[#FEE2E2] cursor-pointer"
                  aria-label="Hapus jadwal tutup"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 3. Cakupan Layanan & Pesan Tutup */}
      <div className="rounded-2xl border border-[#93C5FD]/80 bg-white/75 p-4 space-y-3">
        <div>
          <p className="mb-1.5 text-xs font-bold text-[#0F172A]">
            3. Terapkan Jadwal ke Layanan:
          </p>
          <div className="flex flex-wrap gap-2">
            {SERVICES.map((svc) => {
              const active = schedule.applyToServices.includes(svc.id);
              return (
                <button
                  key={svc.id}
                  type="button"
                  onClick={() => toggleService(svc.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold cursor-pointer ${
                    active
                      ? 'border-[#0047FF] bg-[#0047FF] text-white'
                      : 'border-[#CBD5E1] bg-white text-[#475569]'
                  }`}
                >
                  {active && <CheckCircle2 className="h-3.5 w-3.5" />}
                  <span>{svc.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#0F172A] mb-1">
            Pesan yang Ditampilkan ke Pembeli Saat Tutup
          </label>
          <input
            type="text"
            value={schedule.closedMessage}
            onChange={(e) => onChange({ ...schedule, closedMessage: e.target.value })}
            placeholder="Toko sedang di luar jam operasional..."
            className="h-10 w-full rounded-xl border border-[#93C5FD] bg-white px-3 text-xs text-[#0F172A]"
          />
        </div>
      </div>

      {/* Save CTA */}
      <div className="flex justify-end">
        <button
          type="button"
          disabled={saving}
          onClick={() => void onSave()}
          className="blx-sheen-btn inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#003BFF] to-[#0070F3] px-5 font-display text-xs font-extrabold text-white shadow-md hover:brightness-105 disabled:opacity-50 cursor-pointer"
        >
          <Save className="h-4 w-4" />
          <span>Simpan Jadwal Buka &amp; Tutup</span>
        </button>
      </div>

      <LuxuryConfirmModal
        open={Boolean(pendingDeleteRange)}
        title="Hapus Jadwal Tutup?"
        message={
          pendingDeleteRange
            ? `Jadwal tutup ${formatWibDateTime(pendingDeleteRange.startAt)} sampai ${formatWibDateTime(pendingDeleteRange.endAt)} akan dihapus dari daftar.`
            : ''
        }
        confirmLabel="Ya, Hapus Jadwal"
        variant="danger"
        onConfirm={() => {
          if (pendingDeleteRange) {
            onChange({
              ...schedule,
              closedDateRanges: schedule.closedDateRanges.filter(
                (x) => x.id !== pendingDeleteRange.id
              ),
            });
          }
          setPendingDeleteRange(null);
        }}
        onCancel={() => setPendingDeleteRange(null)}
      />
    </div>
  );
}
