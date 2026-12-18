import crypto from 'crypto';
import { decryptSecret } from './crypto';
import type { DispatchLogEntry, OrderRecord, StoreSettings } from './types';

export interface RobloxLookupResult {
  found: boolean;
  userId?: number;
  username?: string;
  displayName?: string;
  avatarUrl?: string;
  error?: string;
}

export interface RobloxSessionCheckResult {
  connected: boolean;
  username?: string;
  userId?: number;
  balance?: number;
  isPremium?: boolean;
  error?: string;
}

const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,20}$/;

export async function lookupRobloxUser(
  rawUsername: string
): Promise<RobloxLookupResult> {
  const username = rawUsername.trim();
  if (!USERNAME_REGEX.test(username)) {
    return {
      found: false,
      error: 'Username Roblox harus 3-20 karakter (huruf, angka, atau underscore).',
    };
  }

  try {
    const userRes = await fetch('https://users.roblox.com/v1/usernames/users', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        usernames: [username],
        excludeBannedUsers: true,
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!userRes.ok) {
      return {
        found: false,
        error: 'Server verifikasi Roblox sedang sibuk. Anda tetap bisa melanjutkan order.',
      };
    }

    const userData = (await userRes.json()) as {
      data?: Array<{
        id: number;
        name: string;
        displayName: string;
      }>;
    };

    const user = userData.data?.[0];
    if (!user) {
      return {
        found: false,
        error: `Username "${username}" tidak ditemukan di Roblox. Pastikan penulisan benar.`,
      };
    }

    let avatarUrl: string | undefined;
    try {
      const thumbRes = await fetch(
        `https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${user.id}&size=150x150&format=Png&isCircular=false`,
        {
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(6000),
        }
      );
      if (thumbRes.ok) {
        const thumbData = (await thumbRes.json()) as {
          data?: Array<{ imageUrl?: string }>;
        };
        avatarUrl = thumbData.data?.[0]?.imageUrl;
      }
    } catch {
      // Avatar thumbnail is optional
    }

    return {
      found: true,
      userId: user.id,
      username: user.name,
      displayName: user.displayName,
      avatarUrl,
    };
  } catch {
    return {
      found: false,
      error: 'Koneksi ke API Roblox timeout. Periksa ejaan username lalu lanjutkan.',
    };
  }
}

export function getEffectiveRobloxCookie(settings: StoreSettings): string | null {
  const panelCookie = decryptSecret(settings.robloxAccount.encryptedCookie)?.trim();
  if (panelCookie) return panelCookie;
  const envCookie = process.env.ROBLOX_SECURITY_COOKIE?.trim();
  return envCookie || null;
}

export async function verifyRobloxAdminSession(
  cookie: string
): Promise<RobloxSessionCheckResult> {
  if (!cookie || cookie.trim().length < 20) {
    return {
      connected: false,
      error: 'Cookie .ROBLOSECURITY belum dikonfigurasi.',
    };
  }

  const cookieHeader = `.ROBLOSECURITY=${cookie.trim()}`;

  try {
    const authRes = await fetch('https://users.roblox.com/v1/users/authenticated', {
      headers: {
        Cookie: cookieHeader,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(9000),
    });

    if (!authRes.ok) {
      return {
        connected: false,
        error: `Cookie .ROBLOSECURITY tidak valid atau kedaluwarsa (HTTP ${authRes.status}).`,
      };
    }

    const authUser = (await authRes.json()) as {
      id: number;
      name: string;
      displayName: string;
    };

    const [currencyRes, premiumRes] = await Promise.all([
      fetch(`https://economy.roblox.com/v1/users/${authUser.id}/currency`, {
        headers: { Cookie: cookieHeader, Accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
      }),
      fetch(
        `https://premiumfeatures.roblox.com/v1/users/${authUser.id}/validate-membership`,
        {
          headers: { Cookie: cookieHeader, Accept: 'application/json' },
          signal: AbortSignal.timeout(8000),
        }
      ),
    ]);

    let balance = 0;
    if (currencyRes.ok) {
      const currencyData = (await currencyRes.json()) as { robux?: number };
      balance = currencyData.robux ?? 0;
    }

    let isPremium = false;
    if (premiumRes.ok) {
      const rawPremium = await premiumRes.text();
      isPremium = rawPremium.trim() === 'true';
    }

    return {
      connected: true,
      username: authUser.name,
      userId: authUser.id,
      balance,
      isPremium,
    };
  } catch {
    return {
      connected: false,
      error: 'Gagal terhubung ke server Roblox. Coba lagi beberapa saat.',
    };
  }
}

async function fetchRobloxCsrfToken(cookie: string): Promise<string | null> {
  try {
    const res = await fetch('https://auth.roblox.com/v2/logout', {
      method: 'POST',
      headers: {
        Cookie: `.ROBLOSECURITY=${cookie.trim()}`,
      },
      signal: AbortSignal.timeout(8000),
    });
    return res.headers.get('x-csrf-token');
  } catch {
    return null;
  }
}

function extractGamepassId(input?: string): string | null {
  if (!input) return null;
  const trimmed = input.trim();
  if (/^\d{5,15}$/.test(trimmed)) return trimmed;
  const match = trimmed.match(/roblox\.com\/game-pass\/(\d+)/i);
  return match ? match[1] : null;
}

async function executeSingleAccountDispatch(params: {
  order: OrderRecord;
  cookie: string;
  groupId: string;
  requiredBalance: number;
  gamepassInfo?: {
    passId: string;
    productId: number;
    expectedPrice: number;
    creatorId?: number;
  };
  makeLog: (
    status: DispatchLogEntry['status'],
    message: string,
    providerResponse?: string
  ) => DispatchLogEntry;
}): Promise<{
  delivered: boolean;
  nextStatus: OrderRecord['status'];
  log: DispatchLogEntry;
  session?: RobloxSessionCheckResult;
  hardStop?: boolean;
  errorSummary?: string;
}> {
  const { order, cookie, groupId, requiredBalance, gamepassInfo, makeLog } =
    params;

  const session = await verifyRobloxAdminSession(cookie);
  if (!session.connected || !session.userId) {
    const err = session.error || 'Sesi akun Roblox gagal diverifikasi.';
    return {
      delivered: false,
      nextStatus: 'processing',
      session,
      errorSummary: err,
      log: makeLog('failed', err),
    };
  }

  if ((session.balance ?? 0) < requiredBalance) {
    const err = `Saldo @${session.username} (${session.balance ?? 0} Robux) tidak cukup untuk ${requiredBalance} Robux.`;
    return {
      delivered: false,
      nextStatus: 'processing',
      session,
      errorSummary: err,
      log: makeLog('failed', err),
    };
  }

  const csrfToken = await fetchRobloxCsrfToken(cookie);
  if (!csrfToken) {
    const err = `Gagal memperoleh X-CSRF-TOKEN untuk akun @${session.username}.`;
    return {
      delivered: false,
      nextStatus: 'processing',
      session,
      errorSummary: err,
      log: makeLog('failed', err),
    };
  }

  // Case A: Robux 5 Hari (Gamepass)
  if (order.serviceType === 'robux_5hari' && gamepassInfo) {
    try {
      const buyRes = await fetch(
        `https://economy.roblox.com/v1/purchases/products/${gamepassInfo.productId}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Cookie: `.ROBLOSECURITY=${cookie.trim()}`,
            'x-csrf-token': csrfToken,
          },
          body: JSON.stringify({
            expectedCurrency: 1,
            expectedPrice: gamepassInfo.expectedPrice,
            expectedSellerId: gamepassInfo.creatorId,
          }),
          signal: AbortSignal.timeout(10000),
        }
      );

      const buyText = await buyRes.text();
      if (buyRes.ok) {
        return {
          delivered: true,
          nextStatus: 'completed',
          session,
          log: makeLog(
            'success',
            `Gamepass #${gamepassInfo.passId} (${gamepassInfo.expectedPrice} Robux) berhasil dibeli otomatis oleh akun @${session.username}. Status pending 5-8 hari dari Roblox.`,
            buyText.slice(0, 200)
          ),
        };
      }

      const err = `Akun @${session.username} ditolak Roblox saat beli Gamepass (HTTP ${buyRes.status}).`;
      return {
        delivered: false,
        nextStatus: 'processing',
        session,
        errorSummary: err,
        log: makeLog('failed', err, buyText.slice(0, 200)),
      };
    } catch {
      const err = `Timeout saat membeli Gamepass via akun @${session.username}.`;
      return {
        delivered: false,
        nextStatus: 'processing',
        session,
        errorSummary: err,
        log: makeLog('failed', err),
      };
    }
  }

  // Case B: Robux Via Username -> Automated Group Payout
  if (groupId && order.robloxUserId) {
    try {
      const payoutRes = await fetch(
        `https://groups.roblox.com/v1/groups/${encodeURIComponent(groupId)}/payouts`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Cookie: `.ROBLOSECURITY=${cookie.trim()}`,
            'x-csrf-token': csrfToken,
          },
          body: JSON.stringify({
            PayoutType: 'FixedAmount',
            Recipients: [
              {
                recipientId: order.robloxUserId,
                recipientType: 'User',
                amount: order.robuxAmount,
              },
            ],
          }),
          signal: AbortSignal.timeout(10000),
        }
      );

      const payoutText = await payoutRes.text();
      if (payoutRes.ok) {
        return {
          delivered: true,
          nextStatus: 'completed',
          session,
          log: makeLog(
            'success',
            `Berhasil mengirim ${order.robuxAmount} Robux ke @${order.robloxUsername} otomatis dari akun @${session.username}.`,
            payoutText.slice(0, 200)
          ),
        };
      }

      const err = `Payout otomatis dari @${session.username} mengembalikan HTTP ${payoutRes.status}.`;
      return {
        delivered: false,
        nextStatus: 'processing',
        session,
        errorSummary: err,
        log: makeLog('queued', err, payoutText.slice(0, 200)),
      };
    } catch {
      const err = `Koneksi payout Roblox timeout pada akun @${session.username}.`;
      return {
        delivered: false,
        nextStatus: 'processing',
        session,
        errorSummary: err,
        log: makeLog('queued', err),
      };
    }
  }

  return {
    delivered: false,
    nextStatus: 'processing',
    session,
    hardStop: true,
    errorSummary: 'Group ID payout belum diisi.',
    log: makeLog(
      'queued',
      `Akun @${session.username} terverifikasi (saldo ${session.balance ?? 0} Robux). Group ID belum diisi sehingga menunggu pengiriman manual admin (1-60 menit).`
    ),
  };
}

/**
 * Executes automated Robux fulfillment via lightweight HTTP requests using the
 * Multi-Account Roblox Cookie Pool (or fallback single cookie) tanpa headless browser.
 * Never logs or exposes raw cookies.
 */
export async function executeAutoRobuxDispatch(
  order: OrderRecord,
  settings: StoreSettings
): Promise<{
  delivered: boolean;
  nextStatus: OrderRecord['status'];
  log: DispatchLogEntry;
}> {
  const now = new Date().toISOString();
  const makeLog = (
    status: DispatchLogEntry['status'],
    message: string,
    providerResponse?: string
  ): DispatchLogEntry => ({
    id: crypto.randomUUID(),
    timestamp: now,
    status,
    message,
    providerResponse,
  });

  if (order.serviceType === 'robux_instan' || order.serviceType === 'item_game') {
    return {
      delivered: false,
      nextStatus: 'processing',
      log: makeLog(
        'queued',
        'Pembayaran terverifikasi. Pesanan masuk antrean proses tim admin BloxFi.'
      ),
    };
  }

  if (order.robuxAmount > settings.robloxAccount.maxAutoDispatchRobux) {
    return {
      delivered: false,
      nextStatus: 'processing',
      log: makeLog(
        'queued',
        `Nominal ${order.robuxAmount} Robux melewati batas auto-kirim (${settings.robloxAccount.maxAutoDispatchRobux}). Menunggu konfirmasi admin.`
      ),
    };
  }

  const requiredBalance =
    order.serviceType === 'robux_5hari' && order.gamepassPriceRequired
      ? order.gamepassPriceRequired
      : order.robuxAmount;

  // Pre-validate Gamepass once before iterating any Roblox pool accounts
  let gamepassInfo:
    | {
        passId: string;
        productId: number;
        expectedPrice: number;
        creatorId?: number;
      }
    | undefined;

  if (order.serviceType === 'robux_5hari') {
    const passId = extractGamepassId(order.gamepassUrl);
    if (!passId) {
      return {
        delivered: false,
        nextStatus: 'processing',
        log: makeLog(
          'queued',
          'Link / ID Gamepass belum terdeteksi otomatis. Admin akan memeriksa Gamepass secara manual.'
        ),
      };
    }

    try {
      const infoRes = await fetch(
        `https://apis.roblox.com/game-passes/v1/game-passes/${passId}/product-info`,
        {
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(8000),
        }
      );

      if (!infoRes.ok) {
        return {
          delivered: false,
          nextStatus: 'processing',
          log: makeLog(
            'failed',
            `Gamepass ID ${passId} tidak dapat dibaca dari API Roblox (HTTP ${infoRes.status}).`
          ),
        };
      }

      const info = (await infoRes.json()) as {
        ProductId?: number;
        PriceInRobux?: number;
        Creator?: { Id?: number };
      };

      const expectedPrice = order.gamepassPriceRequired || order.robuxAmount;
      if (!info.ProductId || info.PriceInRobux !== expectedPrice) {
        return {
          delivered: false,
          nextStatus: 'processing',
          log: makeLog(
            'failed',
            `Harga Gamepass (${info.PriceInRobux ?? 0} Robux) tidak sesuai nominal wajib (${expectedPrice} Robux).`
          ),
        };
      }

      gamepassInfo = {
        passId,
        productId: info.ProductId,
        expectedPrice,
        creatorId: info.Creator?.Id,
      };
    } catch {
      return {
        delivered: false,
        nextStatus: 'processing',
        log: makeLog(
          'failed',
          'Timeout saat membaca detail Gamepass dari API Roblox. Pesanan dialihkan ke admin.'
        ),
      };
    }
  }

  // 1. Multi-Account Roblox Cookie Pool with LRU Rotation + Automatic Failover
  const pool = Array.isArray(settings.robloxPool) ? settings.robloxPool : [];
  if (pool.length > 0) {
    const enabledAccounts = pool.filter(
      (acc) => acc.enabled && Boolean(acc.encryptedCookie)
    );

    if (enabledAccounts.length === 0) {
      return {
        delivered: false,
        nextStatus: 'processing',
        log: makeLog(
          'queued',
          'Semua akun Roblox di Pool sedang nonaktif. Pesanan masuk antrean admin.'
        ),
      };
    }

    // Prioritize accounts whose cached balance is unknown or >= requiredBalance;
    // sort least-recently-used first (null lastUsedAt first, then oldest timestamp),
    // tie-broken by highest cached balance.
    const lruSort = (
      a: (typeof enabledAccounts)[number],
      b: (typeof enabledAccounts)[number]
    ) => {
      const aTime = a.lastUsedAt ? new Date(a.lastUsedAt).getTime() : 0;
      const bTime = b.lastUsedAt ? new Date(b.lastUsedAt).getTime() : 0;
      if (aTime !== bTime) return aTime - bTime;
      return (b.accountBalance ?? 0) - (a.accountBalance ?? 0);
    };

    const eligibleFirst = enabledAccounts
      .filter(
        (acc) =>
          acc.accountBalance === null || acc.accountBalance >= requiredBalance
      )
      .sort(lruSort);

    const candidates =
      eligibleFirst.length > 0
        ? eligibleFirst
        : [...enabledAccounts].sort(lruSort).slice(0, 3);

    const errors: string[] = [];
    for (const poolAcc of candidates) {
      const decrypted = decryptSecret(poolAcc.encryptedCookie)?.trim();
      if (!decrypted) {
        poolAcc.lastError = 'Cookie gagal didekripsi';
        errors.push(`${poolAcc.label}: cookie tidak terbaca`);
        continue;
      }

      const effectiveGroupId = (
        poolAcc.groupId ||
        settings.robloxAccount.groupId ||
        ''
      ).trim();

      const attempt = await executeSingleAccountDispatch({
        order,
        cookie: decrypted,
        groupId: effectiveGroupId,
        requiredBalance,
        gamepassInfo,
        makeLog,
      });

      const checkedAt = new Date().toISOString();
      poolAcc.lastCheckedAt = checkedAt;

      if (attempt.session?.connected) {
        poolAcc.accountUsername =
          attempt.session.username || poolAcc.accountUsername;
        poolAcc.accountUserId =
          attempt.session.userId || poolAcc.accountUserId;
        poolAcc.isPremium = Boolean(attempt.session.isPremium);
        poolAcc.accountBalance =
          attempt.session.balance ?? poolAcc.accountBalance;
      }

      if (attempt.delivered) {
        poolAcc.lastUsedAt = checkedAt;
        poolAcc.lastError = null;
        if (typeof poolAcc.accountBalance === 'number') {
          poolAcc.accountBalance = Math.max(
            0,
            poolAcc.accountBalance - requiredBalance
          );
        }
        return {
          delivered: true,
          nextStatus: attempt.nextStatus,
          log: attempt.log,
        };
      }

      poolAcc.lastError =
        attempt.errorSummary || 'Pengiriman otomatis tidak berhasil.';
      errors.push(
        `@${poolAcc.accountUsername || poolAcc.label}: ${poolAcc.lastError}`
      );

      if (attempt.hardStop && order.serviceType === 'robux_username') {
        // Keep trying next pool account in case another account has its own Group ID configured
        continue;
      }
    }

    return {
      delivered: false,
      nextStatus: 'processing',
      log: makeLog(
        'queued',
        `Sudah mencoba ${candidates.length} akun Pool Roblox (${errors.slice(-1)[0] || 'saldo/sesi belum memenuhi'}). Pesanan masuk antrean admin.`
      ),
    };
  }

  // 2. Legacy Single Cookie / ENV ROBLOX_SECURITY_COOKIE Fallback
  const cookie = getEffectiveRobloxCookie(settings);
  if (!cookie) {
    return {
      delivered: false,
      nextStatus: 'processing',
      log: makeLog(
        'queued',
        'Pembayaran diterima. Cookie .ROBLOSECURITY belum aktif di server sehingga pesanan dialihkan ke antrean admin.'
      ),
    };
  }

  const singleResult = await executeSingleAccountDispatch({
    order,
    cookie,
    groupId: settings.robloxAccount.groupId.trim(),
    requiredBalance,
    gamepassInfo,
    makeLog,
  });

  if (singleResult.session?.connected) {
    settings.robloxAccount.lastCheckedAt = now;
    settings.robloxAccount.accountUsername =
      singleResult.session.username || null;
    settings.robloxAccount.accountUserId = singleResult.session.userId || null;
    settings.robloxAccount.isPremium = Boolean(singleResult.session.isPremium);
    settings.robloxAccount.accountBalance = singleResult.delivered
      ? Math.max(0, (singleResult.session.balance ?? 0) - requiredBalance)
      : (singleResult.session.balance ?? null);
  }

  return {
    delivered: singleResult.delivered,
    nextStatus: singleResult.nextStatus,
    log: singleResult.log,
  };
}
