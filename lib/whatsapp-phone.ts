/**
 * Normalisasi & validasi nomor WhatsApp (Indonesia & Internasional E.164).
 * Mendukung format: 08xxx, +628xxx, 628xxx, 00xxx, serta nomor luar negeri (+60, +65, +1, +44, +81, dll).
 */
export function normalizeWhatsappNumber(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';

  const hasPlus = trimmed.startsWith('+');
  let digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';

  // Prefix internasional 00xxx -> +xxx
  if (!hasPlus && digits.startsWith('00') && digits.length > 8) {
    digits = digits.slice(2);
  }

  // Format lokal Indonesia 08xxx -> 628xxx
  if (digits.startsWith('0')) {
    digits = `62${digits.slice(1)}`;
  } else if (digits.startsWith('620') && digits.length >= 11) {
    // Perbaiki salah ketik +6208xxx / 6208xxx -> 628xxx
    digits = `62${digits.slice(3)}`;
  } else if (!hasPlus && digits.startsWith('8') && digits.length >= 9 && digits.length <= 13) {
    // Nomor HP Indonesia diketik tanpa 0 / 62 (contoh: 81234567890)
    digits = `62${digits}`;
  }

  return `+${digits}`;
}

export function isValidWhatsappNumber(raw: string): boolean {
  const normalized = normalizeWhatsappNumber(raw);
  // Standar E.164: + diikuti kode negara (1-9) dan total 7 sampai 15 digit
  return /^\+[1-9]\d{6,14}$/.test(normalized);
}
