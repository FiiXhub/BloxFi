/**
 * EMVCo / Bank Indonesia QRIS Static-to-Dynamic Converter & Acquirer Detector
 *
 * Mendukung QRIS statis dari seluruh merchant Indonesia:
 * GoPay Merchant / GoBiz, ShopeePay / Shopee Partner, DANA Bisnis,
 * OVO Merchant, BCA, BRI, Mandiri, BNI, SeaBank, LinkAja, BSI, CIMB Niaga, dll.
 *
 * Standar CRC-16/CCITT-FALSE: polynomial 0x1021, initial value 0xFFFF.
 */

export interface AcquirerInfo {
  acquirerCode: string;
  acquirerName: string;
  acquirerDomain: string;
  recommendedPackages: string[];
}

export interface ParsedQrisInfo extends AcquirerInfo {
  valid: boolean;
  error?: string;
  merchantName: string;
  merchantCity: string;
  nmid: string;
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

interface AcquirerMatcher {
  match: RegExp;
  code: string;
  name: string;
  packages: string[];
}

const ACQUIRER_MATCHERS: AcquirerMatcher[] = [
  {
    match: /GO-?JEK|GOPAY|MIDTRANS|GOBIZ/i,
    code: 'gopay',
    name: 'GoPay Merchant / GoBiz',
    packages: ['com.gojek.partner', 'com.gopay.merchant', 'com.gopay.app'],
  },
  {
    match: /SHOPEE|AIRPAY|SPAY/i,
    code: 'shopee',
    name: 'ShopeePay / Shopee Partner',
    packages: [
      'com.shopee.merchant.id',
      'com.shopeepay.merchant.id',
      'com.shopee.food.merchant.id',
      'com.airpay.indonesia',
      'com.shopeepay.id',
      'com.shopee.id',
    ],
  },
  {
    match: /DANA\.WWW|ID\.DANA/i,
    code: 'dana',
    name: 'DANA Bisnis / DANA',
    packages: ['id.dana.merchant', 'id.dana'],
  },
  {
    match: /OVO|NOBUBANK|NOBU/i,
    code: 'ovo',
    name: 'OVO Merchant / Nobu',
    packages: ['com.ovo.merchant', 'com.ovo.app'],
  },
  {
    match: /\.BCA\.|CO\.BCA|BCA\.WWW/i,
    code: 'bca',
    name: 'BCA Merchant / myBCA',
    packages: ['com.bca.merchant', 'com.bca', 'com.bca.mybca.omni.android'],
  },
  {
    match: /\.BRI\.|CO\.BRI|BRIMO/i,
    code: 'bri',
    name: 'BRI Merchant / BRImo',
    packages: ['id.co.bri.brimerchant', 'id.co.bri.brimo'],
  },
  {
    match: /BANKMANDIRI|MANDIRI|LIVIN/i,
    code: 'mandiri',
    name: "Mandiri / Livin' Merchant",
    packages: ['id.co.bankmandiri.merchant', 'id.co.bankmandiri.livin'],
  },
  {
    match: /\.BNI\.|CO\.BNI|WONDR/i,
    code: 'bni',
    name: 'BNI / wondr',
    packages: ['id.co.bni.wondr'],
  },
  {
    match: /SEABANK|BANKKESEJAHTERAAN/i,
    code: 'seabank',
    name: 'SeaBank Indonesia',
    packages: ['com.seabank.indonesia'],
  },
  {
    match: /LINKAJA|FINARYA|TELKOMSEL/i,
    code: 'linkaja',
    name: 'LinkAja Merchant',
    packages: ['com.telkom.mwallet'],
  },
  {
    match: /BSI|BANKBSI|SYARIAH/i,
    code: 'bsi',
    name: 'BSI Merchant',
    packages: ['com.bsm.activity2'],
  },
  {
    match: /CIMB|OCTO/i,
    code: 'cimb',
    name: 'CIMB Niaga / OCTO',
    packages: ['id.co.cimbniaga.mobile.android'],
  },
  {
    match: /MAYBANK|PERMATA|DANAMON|MEGA|BTN|BTPN|JENIUS|JAGO|OCBC|PANIN|SINARMAS/i,
    code: 'bank',
    name: 'Bank Merchant QRIS',
    packages: [],
  },
  {
    match: /DOKU|XENDIT|PAYFAZZ|FAZZ|ESHPAY|OTTOPAY|FLIP|KREDIVO|AKULAKU/i,
    code: 'aggregator',
    name: 'QRIS Payment Aggregator',
    packages: [],
  },
];

function detectAcquirerAndNmid(fields: TlvField[]): AcquirerInfo & { nmid: string } {
  let detectedDomain = '';
  let nmid = '';

  // Tag 26..51 adalah Merchant Account Information (Tag 51 biasanya NMID Nasional ID.CO.QRIS.WWW)
  const merchantTags = fields.filter((f) => {
    const num = parseInt(f.tag, 10);
    return Number.isFinite(num) && num >= 26 && num <= 51;
  });

  // 1) Cari domain acquirer spesifik (prioritaskan Tag 26..50 sebelum Tag 51 umum)
  for (const mt of merchantTags) {
    const sub = parseTopLevelTlv(mt.value);
    if (!sub) continue;
    const domain = sub.find((s) => s.tag === '00')?.value || '';
    const sub02 = sub.find((s) => s.tag === '02')?.value || '';

    if (!nmid && sub02 && /^ID\d{8,}/i.test(sub02)) {
      nmid = sub02;
    }

    if (mt.tag !== '51' && domain && !detectedDomain) {
      detectedDomain = domain;
    }
  }

  // Fallback jika hanya ada Tag 51
  if (!detectedDomain) {
    const tag51 = merchantTags.find((f) => f.tag === '51');
    const sub51 = tag51 ? parseTopLevelTlv(tag51.value) : null;
    detectedDomain = sub51?.find((s) => s.tag === '00')?.value || 'ID.CO.QRIS.WWW';
    if (!nmid) {
      nmid = sub51?.find((s) => s.tag === '02')?.value || '';
    }
  }

  // Cocokkan dengan daftar Acquirer Indonesia
  for (const m of ACQUIRER_MATCHERS) {
    if (m.match.test(detectedDomain)) {
      return {
        acquirerCode: m.code,
        acquirerName: m.name,
        acquirerDomain: detectedDomain,
        recommendedPackages: [...m.packages],
        nmid,
      };
    }
  }

  return {
    acquirerCode: 'qris',
    acquirerName: detectedDomain && detectedDomain !== 'ID.CO.QRIS.WWW'
      ? `QRIS (${detectedDomain})`
      : 'QRIS Merchant Nasional',
    acquirerDomain: detectedDomain || 'ID.CO.QRIS.WWW',
    recommendedPackages: [],
    nmid,
  };
}

/**
 * Validasi string QRIS statis (struktur TLV + checksum CRC-16 Tag 63 + deteksi Acquirer & NMID).
 */
export function parseAndValidateQris(rawInput: string): ParsedQrisInfo {
  const emptyError = (error: string): ParsedQrisInfo => ({
    valid: false,
    error,
    merchantName: '',
    merchantCity: '',
    nmid: '',
    acquirerCode: 'qris',
    acquirerName: '',
    acquirerDomain: '',
    recommendedPackages: [],
    pointOfInitiation: '',
    normalizedStatic: '',
  });

  const clean = (rawInput || '').trim().replace(/[\r\n]+/g, '');
  if (clean.length < 40 || !clean.startsWith('000201')) {
    return emptyError('Format QRIS tidak valid. Gambar/QR harus berisi kode QRIS standar Indonesia (EMVCo).');
  }

  const fields = parseTopLevelTlv(clean);
  if (!fields || fields.length < 4) {
    return emptyError('Struktur TLV EMVCo QRIS tidak valid atau terpotong.');
  }

  const crcField = fields[fields.length - 1];
  if (crcField.tag !== '63' || crcField.value.length !== 4) {
    return emptyError('Tag CRC (63) pada QRIS tidak ditemukan.');
  }

  const bodyWithoutCrc = clean.slice(0, clean.length - 4);
  const expectedCrc = computeEmvCrc16(bodyWithoutCrc);
  if (expectedCrc !== crcField.value.toUpperCase()) {
    return emptyError(
      `Checksum CRC-16 QRIS tidak cocok (terbaca ${crcField.value}, seharusnya ${expectedCrc}). Pastikan gambar QRIS jelas dan utuh.`
    );
  }

  const merchantName = fields.find((f) => f.tag === '59')?.value || 'Merchant QRIS';
  const merchantCity = fields.find((f) => f.tag === '60')?.value || 'Indonesia';
  const poi = fields.find((f) => f.tag === '01')?.value || '11';
  const acq = detectAcquirerAndNmid(fields);

  return {
    valid: true,
    merchantName,
    merchantCity,
    nmid: acq.nmid,
    acquirerCode: acq.acquirerCode,
    acquirerName: acq.acquirerName,
    acquirerDomain: acq.acquirerDomain,
    recommendedPackages: acq.recommendedPackages,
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
    output.splice(1, 0, { tag: '01', value: '12' });
  }

  if (!insertedAmount) {
    output.push({ tag: '54', value: amountStr });
  }

  const body = output.map((f) => encodeTlv(f.tag, f.value)).join('') + '6304';
  const crc = computeEmvCrc16(body);
  return `${body}${crc}`;
}
