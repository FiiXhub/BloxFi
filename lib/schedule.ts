import type { OperatingSchedule, ServiceType } from './types';

export const DEFAULT_OPERATING_SCHEDULE: OperatingSchedule = {
  enabled: false,
  dailyEnabled: true,
  openTime: '08:00',
  closeTime: '23:00',
  activeDays: [0, 1, 2, 3, 4, 5, 6],
  closedDateRanges: [],
  applyToServices: ['robux_username', 'robux_5hari', 'robux_instan', 'item_game'],
  closedMessage: 'Toko sedang di luar jam operasional. Pembelian akan dibuka kembali sesuai jadwal.',
};

export interface ScheduleEvaluation {
  isOpen: boolean;
  reason: string | null;
  nextOpenAt: string | null; // ISO UTC timestamp
  nextOpenLabel: string | null;
}

function parseHHMM(raw: string, fallbackMinutes: number): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec((raw || '').trim());
  if (!m) return fallbackMinutes;
  const h = Math.min(23, Math.max(0, Number(m[1])));
  const min = Math.min(59, Math.max(0, Number(m[2])));
  return h * 60 + min;
}

/**
 * Mengambil komponen waktu saat ini pada zona waktu Asia/Jakarta (UTC+7 / WIB).
 */
function getWibParts(date: Date): {
  year: number;
  month: number;
  day: number;
  dayOfWeek: number;
  hour: number;
  minute: number;
  minutesOfDay: number;
} {
  // WIB selalu UTC+7 tanpa DST
  const wibMs = date.getTime() + 7 * 60 * 60 * 1000;
  const d = new Date(wibMs);
  const hour = d.getUTCHours();
  const minute = d.getUTCMinutes();
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth(),
    day: d.getUTCDate(),
    dayOfWeek: d.getUTCDay(),
    hour,
    minute,
    minutesOfDay: hour * 60 + minute,
  };
}

function wibDateToUtcIso(year: number, month: number, day: number, minutesOfDay: number): string {
  const h = Math.floor(minutesOfDay / 60);
  const m = minutesOfDay % 60;
  const utcMs = Date.UTC(year, month, day, h, m, 0, 0) - 7 * 60 * 60 * 1000;
  return new Date(utcMs).toISOString();
}

export function formatWibDateTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '-';
  return `${dt.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  })} WIB`;
}

/**
 * Evaluasi apakah layanan tertentu sedang BUKA atau TUTUP berdasarkan jadwal WIB.
 */
export function evaluateOperatingSchedule(
  schedule: OperatingSchedule | undefined,
  serviceType?: ServiceType,
  now: Date = new Date()
): ScheduleEvaluation {
  if (!schedule || !schedule.enabled) {
    return { isOpen: true, reason: null, nextOpenAt: null, nextOpenLabel: null };
  }

  // Jika serviceType diberikan dan tidak termasuk dalam daftar layanan yang mengikuti jadwal -> tetap buka
  if (
    serviceType &&
    Array.isArray(schedule.applyToServices) &&
    schedule.applyToServices.length > 0 &&
    !schedule.applyToServices.includes(serviceType)
  ) {
    return { isOpen: true, reason: null, nextOpenAt: null, nextOpenLabel: null };
  }

  const nowMs = now.getTime();

  // 1. Cek rentang tanggal tutup / libur khusus terlebih dahulu
  const ranges = Array.isArray(schedule.closedDateRanges) ? schedule.closedDateRanges : [];
  for (const r of ranges) {
    const startMs = new Date(r.startAt).getTime();
    const endMs = new Date(r.endAt).getTime();
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) continue;
    if (nowMs >= startMs && nowMs < endMs) {
      const nextIso = new Date(endMs).toISOString();
      return {
        isOpen: false,
        reason: r.reason?.trim() || schedule.closedMessage || DEFAULT_OPERATING_SCHEDULE.closedMessage,
        nextOpenAt: nextIso,
        nextOpenLabel: formatWibDateTime(nextIso),
      };
    }
  }

  // 2. Cek jadwal jam operasional harian (WIB)
  if (schedule.dailyEnabled) {
    const wib = getWibParts(now);
    const activeDays =
      Array.isArray(schedule.activeDays) && schedule.activeDays.length > 0
        ? schedule.activeDays
        : [0, 1, 2, 3, 4, 5, 6];
    const openMin = parseHHMM(schedule.openTime, 8 * 60);
    const closeMin = parseHHMM(schedule.closeTime, 23 * 60);

    let isWithinDaily = false;
    if (openMin === closeMin) {
      // Sama = buka 24 jam pada hari aktif
      isWithinDaily = activeDays.includes(wib.dayOfWeek);
    } else if (openMin < closeMin) {
      // Normal di hari yang sama (misal 08:00 - 23:00)
      isWithinDaily =
        activeDays.includes(wib.dayOfWeek) &&
        wib.minutesOfDay >= openMin &&
        wib.minutesOfDay < closeMin;
    } else {
      // Lintas tengah malam (misal 18:00 - 02:00)
      const prevDay = (wib.dayOfWeek + 6) % 7;
      isWithinDaily =
        (activeDays.includes(wib.dayOfWeek) && wib.minutesOfDay >= openMin) ||
        (activeDays.includes(prevDay) && wib.minutesOfDay < closeMin);
    }

    if (!isWithinDaily) {
      // Cari waktu buka berikutnya dalam 8 hari ke depan
      let nextIso: string | null = null;
      for (let offsetDays = 0; offsetDays <= 7; offsetDays++) {
        const candidateWib = new Date(
          Date.UTC(wib.year, wib.month, wib.day + offsetDays)
        );
        const dow = candidateWib.getUTCDay();
        if (!activeDays.includes(dow)) continue;
        if (offsetDays === 0 && wib.minutesOfDay >= openMin) continue;
        nextIso = wibDateToUtcIso(
          candidateWib.getUTCFullYear(),
          candidateWib.getUTCMonth(),
          candidateWib.getUTCDate(),
          openMin
        );
        break;
      }

      return {
        isOpen: false,
        reason:
          schedule.closedMessage?.trim() ||
          `Pembelian buka pukul ${schedule.openTime} – ${schedule.closeTime} WIB.`,
        nextOpenAt: nextIso,
        nextOpenLabel: nextIso ? formatWibDateTime(nextIso) : `${schedule.openTime} WIB`,
      };
    }
  }

  return { isOpen: true, reason: null, nextOpenAt: null, nextOpenLabel: null };
}
