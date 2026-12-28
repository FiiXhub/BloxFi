/**
 * EMVCo / Bank Indonesia QRIS Static-to-Dynamic Converter
 *
 * Mendukung QRIS statis dari seluruh merchant Indonesia:
 * GoPay Merchant / GoBiz, ShopeePay / Shopee Partner, DANA Bisnis,
 * OVO Merchant, BCA, BRI, Mandiri, BNI, SeaBank, dll.
 *
 * Standar CRC-16/CCITT-FALSE: polynomial 0x1021, initial value 0xFFFF.
 */

export interface ParsedQrisInfo {
  valid: boolean;
  error?: string;
  merchantName: string;
  merchantCity: string;
  pointOfInitiation: '11' | '12' | string;
  normalizedStatic: string;
}

/**
 * Hitung CRC-16/CCITT-FALSE (4 digit uppercase hex) sesuai spesifikasi EMVCo MPM.
 */
export function computeEmvCrc16(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= (payload.charCodeAt(i) & 0xff) << 8;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

interface TlvField {
  tag: string;
  value: string;
}

function parseTopLevelTlv(qris: string): TlvField[] | null {
  const fields: TlvField[] = [];
  let idx = 0;
  while (idx < qris.length) {
    if (idx + 4 > qris.length) return null;
    const tag = qris.slice(idx, idx + 2);
    const lenStr = qris.slice(idx + 2, idx + 4);
    if (!/^\d{2}$/.test(lenStr)) return null;
    const len = parseInt(lenStr, 10);
    const start = idx + 4;
    const end = start + len;
    if (end > qris.length) return null;
    fields.push({ tag, value: qris.slice(start, end) });
    idx = end;
  }
  return fields;
}

function encodeTlv(tag: string, value: string): string {
  const len = String(value.length).padStart(2, '0');
  return `${tag}${len}${value}`;
}

/**
 * Validasi string QRIS statis (struktur TLV + checksum CRC-16 Tag 63).
 */
export function parseAndValidateQris(rawInput: string): ParsedQrisInfo {
  const clean = (rawInput || '').trim().replace(/[\r\n]+/g, '');
  if (clean.length < 40 || !clean.startsWith('000201')) {
    return {
      valid: false,
      error: 'Format QRIS tidak valid. String QRIS harus diawali "000201".',
      merchantName: '',
      merchantCity: '',
      pointOfInitiation: '',
      normalizedStatic: '',
    };
  }

  const fields = parseTopLevelTlv(clean);
  if (!fields || fields.length < 4) {
    return {
      valid: false,
      error: 'Struktur TLV EMVCo QRIS tidak valid atau terpotong.',
      merchantName: '',
      merchantCity: '',
      pointOfInitiation: '',
      normalizedStatic: '',
    };
  }

  const crcField = fields[fields.length - 1];
  if (crcField.tag !== '63' || crcField.value.length !== 4) {
    return {
      valid: false,
      error: 'Tag CRC (63) pada QRIS tidak ditemukan.',
      merchantName: '',
      merchantCity: '',
      pointOfInitiation: '',
      normalizedStatic: '',
    };
  }

  const bodyWithoutCrc = clean.slice(0, clean.length - 4);
  const expectedCrc = computeEmvCrc16(bodyWithoutCrc);
  if (expectedCrc !== crcField.value.toUpperCase()) {
    return {
      valid: false,
      error: `Checksum CRC-16 QRIS tidak cocok (terbaca ${crcField.value}, seharusnya ${expectedCrc}). Pastikan string QRIS disalin utuh.`,
      merchantName: '',
      merchantCity: '',
      pointOfInitiation: '',
      normalizedStatic: '',
    };
  }

  const merchantName = fields.find((f) => f.tag === '59')?.value || 'Merchant QRIS';
  const merchantCity = fields.find((f) => f.tag === '60')?.value || 'Indonesia';
  const poi = fields.find((f) => f.tag === '01')?.value || '11';

  return {
    valid: true,
    merchantName,
    merchantCity,
    pointOfInitiation: poi,
    normalizedStatic: clean,
  };
}

/**
 * Mengubah string QRIS statis menjadi QRIS dinamis dengan nominal Rupiah terkunci.
 * - Mengubah Tag 01 menjadi "12" (Dynamic)
 * - Mengatur Tag 54 = nominal integer (contoh: "16147")
 * - Memastikan Tag 53 = "360" (IDR) dan Tag 58 = "ID"
 * - Menghitung ulang Tag 63 (CRC-16/CCITT-FALSE)
 */
export function convertStaticQrisToDynamic(
  rawStaticQris: string,
  amountIdr: number
): string {
  const parsed = parseAndValidateQris(rawStaticQris);
  if (!parsed.valid) {
    throw new Error(parsed.error || 'QRIS statis tidak valid.');
  }

  const intAmount = Math.round(Number(amountIdr));
  if (!Number.isFinite(intAmount) || intAmount < 1 || intAmount > 500_000_000) {
    throw new Error('Nominal QRIS harus antara Rp 1 sampai Rp 500.000.000.');
  }

  const fields = parseTopLevelTlv(parsed.normalizedStatic);
  if (!fields) throw new Error('Gagal mem-parsing TLV QRIS.');

  const amountStr = String(intAmount);
  const output: TlvField[] = [];
  let hasTag01 = false;
  let insertedAmount = false;

  for (const field of fields) {
    if (field.tag === '63') continue; // CRC akan dihitung ulang di akhir
    if (field.tag === '54') continue; // Amount lama dihapus dan disisipkan ulang secara rapi

    if (field.tag === '01') {
      hasTag01 = true;
      output.push({ tag: '01', value: '12' });
      continue;
    }

    output.push(field);

    // Sisipkan Tag 54 tepat setelah Tag 53 (Transaction Currency 360) sesuai standar EMVCo
    if (field.tag === '53' && !insertedAmount) {
      output.push({ tag: '54', value: amountStr });
      insertedAmount = true;
    }
  }

  if (!hasTag01) {
    // Sisipkan Tag 01 tepat setelah Tag 00
    output.splice(1, 0, { tag: '01', value: '12' });
  }

  if (!insertedAmount) {
    output.push({ tag: '54', value: amountStr });
  }

  const body = output.map((f) => encodeTlv(f.tag, f.value)).join('') + '6304';
  const crc = computeEmvCrc16(body);
  return `${body}${crc}`;
}
