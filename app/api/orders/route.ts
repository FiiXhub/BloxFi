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
import { convertStaticQrisToDynamic } from '@/lib/qris-emvco';
import { evaluateOperatingSchedule } from '@/lib/schedule';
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
import type { OrderCartItem, OrderRecord, PaymentChannel, ServiceType } from '@/lib/types';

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
      cartItems?: Array<{ itemId?: string; quantity?: number }>;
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
    const liveChannels = settings.gateways.tripayEnabled
      ? await fetchTripayLiveChannels(settings)
      : null;
    const tripayFallback = settings.gateways.tripayEnabled
      ? settings.paymentChannels.filter((c) => c.enabled)
      : [];
    const allChannels: PaymentChannel[] = [
      ...(settings.directQris?.enabled && settings.directQris.staticQrisString?.trim()
        ? [
            {
              code: 'QRIS_DIRECT',
              name: settings.directQris.channelName || 'QRIS Langsung (0% Fee)',
              group: 'QRIS & E-Wallet' as const,
              gateway: 'qris_direct' as const,
              feeFlat: 0,
              feePercent: 0,
              feeMin: 0,
              minAmount: 0,
              enabled: true,
            },
          ]
        : []),
      ...(liveChannels && liveChannels.length > 0 ? liveChannels : tripayFallback),
    ];

    if (!settings.serviceAvailability[serviceType]) {
      return NextResponse.json(
        { error: 'Layanan ini sedang ditutup sementara oleh admin.' },
        { status: 400 }
      );
    }

    // Penegakan jadwal buka & tutup pembelian di sisi server (anti-bypass)
    const schedEval = evaluateOperatingSchedule(settings.operatingSchedule, serviceType);
    if (!schedEval.isOpen) {
      const openInfo = schedEval.nextOpenLabel
        ? ` Dibuka kembali: ${schedEval.nextOpenLabel}.`
        : '';
      return NextResponse.json(
        { error: `${schedEval.reason || 'Pembelian sedang tutup.'}${openInfo}` },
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
    let cartItems: OrderCartItem[] | undefined;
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
      const requestedList: Array<{ itemId: string; quantity: number }> =
        Array.isArray(body.cartItems) && body.cartItems.length > 0
          ? body.cartItems
              .filter((c) => typeof c?.itemId === 'string' && c.itemId.trim())
              .map((c) => ({
                itemId: String(c.itemId).trim(),
                quantity: Math.min(20, Math.max(1, Math.round(Number(c.quantity) || 1))),
              }))
          : body.itemId
            ? [{ itemId: body.itemId, quantity: 1 }]
            : [];

      if (requestedList.length === 0) {
        return NextResponse.json(
          { error: 'Pilih minimal 1 item game di keranjang terlebih dahulu.' },
          { status: 400 }
        );
      }

      // Gabungkan itemId yang duplikat dan validasi harga/stok asli dari DB
      const mergedMap = new Map<string, number>();
      for (const reqItem of requestedList) {
        mergedMap.set(
          reqItem.itemId,
          Math.min(20, (mergedMap.get(reqItem.itemId) || 0) + reqItem.quantity)
        );
      }

      const resolvedCart: OrderCartItem[] = [];
      for (const [id, qty] of mergedMap.entries()) {
        const found = settings.gameItems.find((i) => i.id === id && i.inStock);
        if (!found) {
          return NextResponse.json(
            { error: 'Salah satu item di keranjang tidak ditemukan atau sedang habis stok.' },
            { status: 400 }
          );
        }
        resolvedCart.push({
          itemId: found.id,
          game: found.game,
          name: found.name,
          robuxValue: found.robuxValue,
          unitPrice: found.price,
          quantity: qty,
        });
      }

      robuxAmount = resolvedCart.reduce((acc, c) => acc + c.robuxValue * c.quantity, 0);
      subtotal = resolvedCart.reduce((acc, c) => acc + c.unitPrice * c.quantity, 0);
      cartItems = resolvedCart;
      itemId = resolvedCart[0].itemId;
      const totalQty = resolvedCart.reduce((acc, c) => acc + c.quantity, 0);
      if (resolvedCart.length === 1 && resolvedCart[0].quantity === 1) {
        itemName = resolvedCart[0].name;
        gameName = resolvedCart[0].game;
      } else {
        const uniqueGameNames = Array.from(new Set(resolvedCart.map((c) => c.game)));
        gameName = uniqueGameNames.length === 1 ? uniqueGameNames[0] : `${uniqueGameNames.length} Game`;
        itemName = resolvedCart
          .map((c) => (c.quantity > 1 ? `${c.name} (x${c.quantity})` : c.name))
          .join(', ')
          .slice(0, 140);
        if (totalQty > 1 && !itemName.includes('x')) {
          itemName = `${itemName} (${totalQty} item)`;
        }
      }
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

    // Untuk QRIS_DIRECT (EMVCo Statis->Dinamis): tambahkan kode unik 3 digit anti-bentrok
    const isDirectQris = channel.code === 'QRIS_DIRECT' && channel.gateway === 'qris_direct';
    let uniqueCode: number | undefined;
    let paymentFee = 0;
    let totalAmount = discountedSubtotal;

    if (isDirectQris) {
      if (!settings.directQris?.enabled || !settings.directQris.staticQrisString?.trim()) {
        return NextResponse.json(
          { error: 'QRIS Langsung belum aktif atau QRIS statis belum dikonfigurasi.' },
          { status: 400 }
        );
      }
      if (settings.directQris.useUniqueCode !== false) {
        const oneHourAgoIso = new Date(Date.now() - 65 * 60 * 1000).toISOString();
        const usedTotals = new Set(
          db.orders
            .filter(
              (o) =>
                o.status === 'pending_payment' &&
                o.paymentGateway === 'qris_direct' &&
                o.createdAt > oneHourAgoIso
            )
            .map((o) => o.totalAmount)
        );
        // Cari kode unik 1..999 yang belum dipakai invoice aktif lain
        let candidate = (crypto.randomBytes(2).readUInt16BE(0) % 999) + 1;
        for (let tries = 0; tries < 999; tries++) {
          if (!usedTotals.has(discountedSubtotal + candidate)) break;
          candidate = (candidate % 999) + 1;
        }
        uniqueCode = candidate;
        paymentFee = candidate;
        totalAmount = discountedSubtotal + candidate;
      } else {
        paymentFee = 0;
        totalAmount = discountedSubtotal;
      }
    } else {
      paymentFee = calculatePaymentFee(discountedSubtotal, channel);
      totalAmount = discountedSubtotal + paymentFee;
    }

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
      cartItems,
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
      uniqueCode,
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

    if (isDirectQris && settings.directQris?.staticQrisString) {
      const dynamicQrString = convertStaticQrisToDynamic(
        settings.directQris.staticQrisString,
        totalAmount
      );
      order.paymentMode = 'live';
      order.paymentReference = `QRIS-${invoiceCode}`;
      order.paymentUrl = null;
      order.paymentQrUrl = null;
      order.paymentQrString = dynamicQrString;
      order.paymentPayCode = null;
      order.paymentInstruction = uniqueCode
        ? `Scan QRIS di atas via GoPay, DANA, OVO, ShopeePay, BCA, BRI, Mandiri, atau SeaBank. Nominal ${new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(totalAmount)} (termasuk kode unik +Rp ${uniqueCode}) otomatis terisi & terverifikasi instan!`
        : `Scan QRIS di atas via e-wallet atau m-banking favoritmu. Nominal otomatis terisi & terverifikasi instan!`;
    } else {
      const payment = await createGatewayPayment(order, channel, settings);
      order.paymentMode = payment.mode;
      order.paymentReference = payment.reference;
      order.paymentUrl = payment.paymentUrl;
      order.paymentQrUrl = payment.paymentQrUrl;
      order.paymentQrString = payment.paymentQrString;
      order.paymentPayCode = payment.paymentPayCode;
      order.paymentInstruction = payment.instruction;
    }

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
