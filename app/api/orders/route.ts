import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { encryptSecret } from '@/lib/crypto';
import { createGatewayPayment } from '@/lib/payments';
import {
  calculatePaymentFee,
  calculateRequiredGamepassPrice,
  calculateUsernameRobuxPrice,
} from '@/lib/pricing';
import { validateAndCalculatePromo } from '@/lib/promo';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { lookupRobloxUser } from '@/lib/roblox-fulfillment';
import {
  isValidEmail,
  isValidGamepassInput,
  isBodySizeAcceptable,
  sanitizePlainText,
} from '@/lib/security';
import { readDatabase, sanitizeOrderForPublic, writeDatabase } from '@/lib/store';
import { fetchTripayLiveChannels } from '@/lib/tripay-channels';
import { isValidWhatsappNumber, normalizeWhatsappNumber } from '@/lib/whatsapp-phone';
import type { OrderRecord, PaymentChannel, ServiceType } from '@/lib/types';

export const dynamic = 'force-dynamic';

const VALID_SERVICES: ServiceType[] = [
  'robux_username',
  'robux_5hari',
  'robux_instan',
  'item_game',
];

const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,20}$/;

function generateInvoiceCode(): string {
  const now = new Date();
  const y = String(now.getFullYear()).slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `BF${y}${m}${d}-${rand}`;
}

export async function POST(req: NextRequest) {
  // Tolak request body yang terlalu besar (> 32 KB)
  if (!isBodySizeAcceptable(req)) {
    return NextResponse.json({ error: 'Permintaan terlalu besar.' }, { status: 413 });
  }

  const rate = checkRateLimit('create-order', getClientIp(req), 25, 10 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `Terlalu banyak permintaan pesanan dalam waktu singkat. Coba lagi dalam ${rate.retryAfterSeconds} detik.`,
      },
      { status: 429 }
    );
  }

  try {
    const body = (await req.json()) as {
      serviceType?: ServiceType;
      robloxUsername?: string;
      packageId?: string;
      customRobux?: number;
      gamepassUrl?: string;
      itemId?: string;
      loginPassword?: string;
      backupCodeNote?: string;
      ageConfirmation?: '18_plus' | 'under_18_parents_email';
      twoFactorConfirmed?: boolean;
      customerWhatsapp?: string;
      customerEmail?: string;
      paymentChannelCode?: string;
      promoCode?: string;
    };

    const serviceType = body.serviceType;
    if (!serviceType || !VALID_SERVICES.includes(serviceType)) {
      return NextResponse.json(
        { error: 'Jenis layanan tidak valid.' },
        { status: 400 }
      );
    }

    const db = await readDatabase();
    const settings = db.settings;

    // Gabungkan channel live dari Tripay + DB agar channel apapun yang aktif di
    // dashboard Tripay bisa digunakan — tidak hanya yang tersimpan di DB.
    const liveChannels = await fetchTripayLiveChannels(settings);
    const allChannels: PaymentChannel[] = liveChannels && liveChannels.length > 0
      ? liveChannels
      : settings.paymentChannels.filter((c) => c.enabled);

    if (!settings.serviceAvailability[serviceType]) {
      return NextResponse.json(
        { error: 'Layanan ini sedang ditutup sementara oleh admin.' },
        { status: 400 }
      );
    }

    const robloxUsername = (body.robloxUsername || '').trim();
    if (!USERNAME_REGEX.test(robloxUsername)) {
      return NextResponse.json(
        { error: 'Username Roblox harus 3-20 karakter (huruf, angka, atau underscore).' },
        { status: 400 }
      );
    }

    const whatsapp = normalizeWhatsappNumber(body.customerWhatsapp || '');
    if (!isValidWhatsappNumber(whatsapp)) {
      return NextResponse.json(
        { error: 'Nomor WhatsApp tidak valid. Gunakan format 08..., +62..., 62..., atau kode negara internasional (+60, +65, dll).' },
        { status: 400 }
      );
    }

    const cleanEmail =
      typeof body.customerEmail === 'string'
        ? sanitizePlainText(body.customerEmail, 100)
        : '';
    if (cleanEmail && !isValidEmail(cleanEmail)) {
      return NextResponse.json(
        { error: 'Format email yang dimasukkan tidak valid.' },
        { status: 400 }
      );
    }

    const rawGamepassUrl =
      typeof body.gamepassUrl === 'string'
        ? sanitizePlainText(body.gamepassUrl, 220)
        : '';
    if (rawGamepassUrl && !isValidGamepassInput(rawGamepassUrl)) {
      return NextResponse.json(
        {
          error:
            'Link atau ID Gamepass tidak valid. Gunakan angka ID Gamepass atau URL https://www.roblox.com/game-pass/...',
        },
        { status: 400 }
      );
    }
    const cleanGamepassUrl = /^\d{5,15}$/.test(rawGamepassUrl)
      ? `https://www.roblox.com/game-pass/${rawGamepassUrl}`
      : rawGamepassUrl;

    const channel = allChannels.find(
      (c) => c.code === body.paymentChannelCode
    );
    if (!channel) {
      return NextResponse.json(
        { error: 'Pilih metode pembayaran Tripay yang tersedia.' },
        { status: 400 }
      );
    }
    if (channel.gateway === 'tripay' && !settings.gateways.tripayEnabled) {
      return NextResponse.json(
        { error: 'Gateway pembayaran Tripay sedang tidak aktif.' },
        { status: 400 }
      );
    }

    // Validasi invoice ganda: username + layanan yang sama masih punya
    // invoice pending_payment yang dibuat < 1 jam yang lalu.
    if (serviceType !== 'item_game') {
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
      const duplicate = db.orders.find(
        (o) =>
          o.robloxUsername.toLowerCase() === robloxUsername.toLowerCase() &&
          o.serviceType === serviceType &&
          o.status === 'pending_payment' &&
          o.createdAt > oneHourAgo
      );
      if (duplicate) {
        return NextResponse.json(
          {
            error: `Kamu masih memiliki invoice yang belum dibayar (${duplicate.invoiceCode}). Selesaikan pembayaran tersebut terlebih dahulu, atau tunggu hingga invoice kadaluarsa (1 jam).`,
          },
          { status: 400 }
        );
      }
    }

    // Authoritative server-side price computation
    let robuxAmount = 0;
    let subtotal = 0;
    let gamepassPriceRequired: number | undefined;
    let itemId: string | undefined;
    let itemName: string | undefined;
    let gameName: string | undefined;
    let encryptedLoginPassword: string | null = null;

    if (serviceType === 'robux_username') {
      if (body.customRobux && Number.isInteger(body.customRobux)) {
        if (body.customRobux < 25 || body.customRobux > 50000 || body.customRobux % 25 !== 0) {
          return NextResponse.json(
            { error: 'Nominal custom Robux Via Username wajib kelipatan 25 (minimal 25, maksimal 50.000).' },
            { status: 400 }
          );
        }
        const calc = calculateUsernameRobuxPrice(
          body.customRobux,
          settings.usernameRates
        );
        if (!calc) {
          return NextResponse.json(
            { error: 'Nominal custom tidak valid.' },
            { status: 400 }
          );
        }
        robuxAmount = body.customRobux;
        subtotal = calc.price;
      } else {
        const pkg = settings.packages.robux_username.find(
          (p) => p.id === body.packageId && p.enabled
        );
        if (!pkg) {
          return NextResponse.json(
            { error: 'Pilih nominal paket Robux Via Username terlebih dahulu.' },
            { status: 400 }
          );
        }
        robuxAmount = pkg.robux;
        subtotal = pkg.price;
      }

      if (robuxAmount > 500 && !body.twoFactorConfirmed) {
        return NextResponse.json(
          { error: 'Order di atas 500 Robux wajib mengonfirmasi Verifikasi 2 Langkah (2FA) sudah aktif.' },
          { status: 400 }
        );
      }
    } else if (serviceType === 'robux_5hari') {
      const pkg = settings.packages.robux_5hari.find(
        (p) => p.id === body.packageId && p.enabled
      );
      if (!pkg) {
        return NextResponse.json(
          { error: 'Pilih nominal paket Robux 5 Hari terlebih dahulu.' },
          { status: 400 }
        );
      }
      robuxAmount = pkg.robux;
      subtotal = pkg.price;
      gamepassPriceRequired = calculateRequiredGamepassPrice(pkg.robux);
    } else if (serviceType === 'robux_instan') {
      const pkg = settings.packages.robux_instan.find(
        (p) => p.id === body.packageId && p.enabled
      );
      if (!pkg) {
        return NextResponse.json(
          { error: 'Pilih nominal paket Robux Instan (Via Login) terlebih dahulu.' },
          { status: 400 }
        );
      }
      const loginPassword = (body.loginPassword || '').trim();
      if (loginPassword.length < 4) {
        return NextResponse.json(
          { error: 'Password akun Roblox wajib diisi untuk layanan Robux Instan (Via Login).' },
          { status: 400 }
        );
      }
      robuxAmount = pkg.robux;
      subtotal = pkg.price;
      encryptedLoginPassword = encryptSecret(loginPassword);
    } else if (serviceType === 'item_game') {
      const item = settings.gameItems.find(
        (i) => i.id === body.itemId && i.inStock
      );
      if (!item) {
        return NextResponse.json(
          { error: 'Item game tidak ditemukan atau sedang habis stok.' },
          { status: 400 }
        );
      }
      robuxAmount = item.robuxValue;
      subtotal = item.price;
      itemId = item.id;
      itemName = item.name;
      gameName = item.game;
    }

    // Validasi & terapkan kode promo jika dimasukkan buyer
    let appliedPromoCode: string | undefined;
    let discountAmount = 0;
    let discountedSubtotal = subtotal;
    if (typeof body.promoCode === 'string' && body.promoCode.trim()) {
      const promoCheck = validateAndCalculatePromo(
        settings.promoCodes,
        body.promoCode,
        serviceType,
        subtotal
      );
      if (!promoCheck.valid || !promoCheck.promo) {
        return NextResponse.json(
          { error: promoCheck.error || 'Kode promo tidak valid.' },
          { status: 400 }
        );
      }
      appliedPromoCode = promoCheck.promo.code;
      discountAmount = promoCheck.discountAmount;
      discountedSubtotal = promoCheck.finalSubtotal;
      // Naikkan counter pemakaian promo
      promoCheck.promo.usedCount = (promoCheck.promo.usedCount || 0) + 1;
    }

    const paymentFee = calculatePaymentFee(discountedSubtotal, channel);
    const totalAmount = discountedSubtotal + paymentFee;

    // Validasi minimum amount channel (mis. VA Tripay minimum Rp 10.000)
    const channelMinAmount = typeof channel.minAmount === 'number' ? channel.minAmount : 0;
    if (channelMinAmount > 0 && totalAmount < channelMinAmount) {
      return NextResponse.json(
        {
          error: `Metode pembayaran ${channel.name} hanya tersedia untuk transaksi minimal ${new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(channelMinAmount)}. Pilih metode lain seperti QRIS atau DANA.`,
        },
        { status: 400 }
      );
    }

    // Best-effort Roblox username verification
    const lookup = await lookupRobloxUser(robloxUsername);

    const now = new Date().toISOString();
    const invoiceCode = generateInvoiceCode();

    const order: OrderRecord = {
      id: crypto.randomUUID(),
      invoiceCode,
      createdAt: now,
      updatedAt: now,
      serviceType,
      status: 'pending_payment',
      robloxUsername: lookup.found && lookup.username ? lookup.username : robloxUsername,
      robloxUserId: lookup.found && lookup.userId ? lookup.userId : null,
      robloxDisplayName: lookup.found && lookup.displayName ? lookup.displayName : null,
      robloxAvatarUrl: lookup.found && lookup.avatarUrl ? lookup.avatarUrl : null,
      robuxAmount,
      gamepassPriceRequired,
      gamepassUrl: cleanGamepassUrl || undefined,
      itemId,
      itemName,
      gameName,
      encryptedLoginPassword,
      backupCodeNote: sanitizePlainText(body.backupCodeNote, 120) || undefined,
      ageConfirmation:
        body.ageConfirmation === 'under_18_parents_email'
          ? 'under_18_parents_email'
          : body.ageConfirmation === '18_plus'
            ? '18_plus'
            : undefined,
      twoFactorConfirmed: Boolean(body.twoFactorConfirmed),
      customerWhatsapp: whatsapp,
      customerEmail: cleanEmail || undefined,
      subtotal: discountedSubtotal,
      promoCode: appliedPromoCode,
      discountAmount: discountAmount > 0 ? discountAmount : undefined,
      paymentFee,
      totalAmount,
      paymentGateway: channel.gateway,
      paymentChannelCode: channel.code,
      paymentChannelName: channel.name,
      paymentReference: invoiceCode,
      paymentUrl: null,
      paymentQrUrl: null,
      paymentQrString: null,
      paymentPayCode: null,
      paymentInstruction: '',
      paymentMode: 'sandbox',
      paidAt: null,
      completedAt: null,
      dispatchLogs: [
        {
          id: crypto.randomUUID(),
          timestamp: now,
          status: 'queued',
          message: `Invoice ${invoiceCode} dibuat. Menunggu pembayaran via ${channel.name} (${channel.gateway.toUpperCase()}).`,
        },
      ],
    };

    const payment = await createGatewayPayment(order, channel, settings);
    order.paymentMode = payment.mode;
    order.paymentReference = payment.reference;
    order.paymentUrl = payment.paymentUrl;
    order.paymentQrUrl = payment.paymentQrUrl;
    order.paymentQrString = payment.paymentQrString;
    order.paymentPayCode = payment.paymentPayCode;
    order.paymentInstruction = payment.instruction;

    db.orders.unshift(order);
    await writeDatabase(db);

    return NextResponse.json(
      { order: sanitizeOrderForPublic(order) },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: 'Terjadi kesalahan saat membuat pesanan. Silakan coba lagi.' },
      { status: 500 }
    );
  }
}
