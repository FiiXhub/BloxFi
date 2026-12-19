/**
 * BloxFi — Roblox API client helper.
 *
 * KEAMANAN: Cookie .ROBLOSECURITY tidak pernah di-log ke console/file.
 * Semua fungsi yang menerima cookie akan sanitize sebelum logging.
 */
import { HttpsProxyAgent } from 'https-proxy-agent';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface RobloxUserInfo {
  userId: number;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  isActive: boolean;
}

export interface AccountInfo {
  userId: number;
  username: string;
  robuxBalance: number;
  isPremium: boolean;
}

export interface TransferConfig {
  /** URL endpoint dari hasil capture Network tab */
  endpoint: string;
  /** HTTP method (POST, PATCH, dll) */
  method: string;
  /**
   * Template body JSON dengan placeholder dinamis:
   * {{targetUserId}}, {{targetUsername}}, {{amountRobux}},
   * {{invoiceCode}}, {{accountType}}, {{senderUserId}}
   *
   * Jika endpoint butuh field dinamis tambahan dari response sebelumnya,
   * adapter akan inject via fieldOverrides sebelum kirim.
   */
  bodyTemplate: string;
  /** Extra headers statis (selain Cookie & X-CSRF-TOKEN) */
  extraHeaders?: Record<string, string>;
  /** HTTP status code yang dianggap sukses (default: 200) */
  successStatus?: number;
}

export interface TransferRequest {
  targetUserId: number;
  targetUsername: string;
  amountRobux: number;
  invoiceCode: string;
  accountType: string;
  senderUserId: number | null;
  /** Override field tambahan yang inject ke body setelah template dirender */
  fieldOverrides?: Record<string, string | number>;
}

export interface TransferResult {
  success: boolean;
  reason?: string;
  /** Raw response dari Roblox untuk audit */
  rawResponse?: unknown;
}

// ─── Cookie sanitizer — TIDAK PERNAH log cookie ──────────────────────────────

function sanitizeForLog(input: string): string {
  // Hapus nilai cookie .ROBLOSECURITY dari string apapun sebelum logging
  return input.replace(
    /(_\|WARNING[^"'\s;]{0,2000}|[A-Za-z0-9+/=]{100,})/g,
    '[REDACTED_COOKIE]'
  );
}

// ─── Proxy agent factory ──────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function makeAgent(proxyUrl?: string | null): Promise<any> {
  if (!proxyUrl) return undefined;
  if (proxyUrl.startsWith('socks')) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { SocksProxyAgent } = require('socks-proxy-agent') as {
      SocksProxyAgent: new (url: string) => unknown;
    };
    return new SocksProxyAgent(proxyUrl);
  }
  return new HttpsProxyAgent(proxyUrl);
}

// ─── CSRF token dengan auto-retry ────────────────────────────────────────────

/**
 * Ambil X-CSRF-TOKEN dari Roblox.
 * Auto-retry jika response tidak mengandung token (network blip).
 * Cookie tidak di-log.
 */
export async function fetchCsrfToken(
  cookie: string,
  proxyUrl?: string | null,
  attempt = 1
): Promise<string> {
  const agent = await makeAgent(proxyUrl);
  const res = await fetch('https://auth.roblox.com/v2/logout', {
    method: 'POST',
    headers: {
      Cookie: `.ROBLOSECURITY=${cookie}`,
      'Content-Type': 'application/json',
    },
    // @ts-expect-error — node agent
    agent,
  });

  const csrf = res.headers.get('x-csrf-token');
  if (!csrf) {
    if (attempt < 3) {
      await new Promise((r) => setTimeout(r, 1000 * attempt));
      return fetchCsrfToken(cookie, proxyUrl, attempt + 1);
    }
    throw new Error('CSRF_FETCH_FAILED');
  }
  return csrf;
}

// ─── Roblox user lookup ───────────────────────────────────────────────────────

export async function lookupRobloxUser(
  username: string
): Promise<RobloxUserInfo | null> {
  const res = await fetch('https://users.roblox.com/v1/usernames/users', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ usernames: [username], excludeBannedUsers: false }),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    data: Array<{ id: number; name: string; displayName: string }>;
  };
  const user = data.data[0];
  if (!user) return null;

  let avatarUrl: string | null = null;
  try {
    const ar = await fetch(
      `https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${user.id}&size=150x150&format=Png`
    );
    if (ar.ok) {
      const ad = (await ar.json()) as { data: Array<{ imageUrl: string }> };
      avatarUrl = ad.data[0]?.imageUrl ?? null;
    }
  } catch { /* avatar not critical */ }

  return {
    userId: user.id,
    username: user.name,
    displayName: user.displayName,
    avatarUrl,
    isActive: true,
  };
}

// ─── Validate sender account cookie ──────────────────────────────────────────

export async function validateSenderAccount(
  cookie: string,
  proxyUrl?: string | null
): Promise<AccountInfo> {
  const agent = await makeAgent(proxyUrl);
  const headers = {
    Cookie: `.ROBLOSECURITY=${cookie}`,
    'Content-Type': 'application/json',
  };

  // @ts-expect-error
  const userRes = await fetch('https://users.roblox.com/v1/users/authenticated', { headers, agent });
  if (userRes.status === 401) throw new Error('COOKIE_INVALID');
  if (!userRes.ok) throw new Error(`ROBLOX_API_ERROR:${userRes.status}`);
  const user = (await userRes.json()) as { id: number; name: string };

  // @ts-expect-error
  const balRes = await fetch(`https://economy.roblox.com/v1/users/${user.id}/currency`, { headers, agent });
  const balance = balRes.ok ? ((await balRes.json()) as { robux: number }).robux : 0;

  // @ts-expect-error
  const premRes = await fetch(`https://premiumfeatures.roblox.com/v1/users/${user.id}/validate-membership`, { headers, agent });
  const isPremium = premRes.ok ? ((await premRes.json()) as boolean) : false;

  return { userId: user.id, username: user.name, robuxBalance: balance, isPremium: isPremium === true };
}

// ─── executeRobuxTransfer ─────────────────────────────────────────────────────
//
// GUARD: AUTO_SEND_ENABLED=false (default) → pending_manual_review
//
// Env vars yang mengontrol:
//   AUTO_SEND_ENABLED              "true" / "false" (default false)
//   ROBUX_TRANSFER_ENDPOINT        URL dari capture Network tab
//   ROBUX_TRANSFER_METHOD          HTTP method (default POST)
//   ROBUX_TRANSFER_BODY_TEMPLATE   JSON template dengan placeholder
//   ROBUX_TRANSFER_EXTRA_HEADERS   JSON object header tambahan (opsional)
//   ROBUX_TRANSFER_SUCCESS_STATUS  HTTP status sukses (default 200)
//
// Placeholder di ROBUX_TRANSFER_BODY_TEMPLATE:
//   {{targetUserId}}    → user ID penerima
//   {{targetUsername}}  → username penerima
//   {{amountRobux}}     → jumlah Robux
//   {{invoiceCode}}     → kode invoice
//   {{accountType}}     → 18_PLUS | KIDS_SELECT
//   {{senderUserId}}    → user ID akun pengirim
//   + field dinamis tambahan dari fieldOverrides (hasil pre-flight request)
//
// Error yang dikenali worker untuk circuit breaker:
//   COOKIE_INVALID       → akun jadi NEED_RELOGIN
//   RATE_LIMITED         → akun cooldown
//   CHALLENGE            → akun PAUSED + catat last_challenge_at
//   LIMIT_DAILY          → skip ke akun berikutnya
//   LIMIT_MONTHLY        → skip ke akun berikutnya
//   PENDING_MANUAL_REVIEW → order masuk antrian review, tidak gagal
// ─────────────────────────────────────────────────────────────────────────────

export async function executeRobuxTransfer(
  account: {
    id: number;
    cookie: string;       // sudah didekripsi — TIDAK BOLEH di-log
    proxyUrl: string | null;
    userId: number | null;
    username: string;
    dailySent: number;
    monthlySent: number;
  },
  order: {
    id: number;
    invoiceCode: string;
    targetUserId: number;
    targetUsername: string;
    amountRobux: number;
    accountType: string;
  },
  csrfToken: string
): Promise<TransferResult> {

  const autoSendEnabled = process.env.AUTO_SEND_ENABLED === 'true';

  // ── Guard: mode belum aktif ──────────────────────────────────────────────
  if (!autoSendEnabled) {
    console.log(
      `[BloxFi] PENDING_MANUAL_REVIEW — AUTO_SEND_ENABLED=false. ` +
      `Invoice: ${order.invoiceCode}, Amount: ${order.amountRobux}R$, ` +
      `Target: @${order.targetUsername}`
    );
    throw new Error('PENDING_MANUAL_REVIEW');
  }

  // ── Guard: cek limit harian dan bulanan ──────────────────────────────────
  if (account.dailySent + order.amountRobux > 5000) {
    console.warn(
      `[BloxFi] LIMIT_DAILY — @${account.username} sudah kirim ` +
      `${account.dailySent}R$ hari ini, limit 5000R$/hari.`
    );
    throw new Error('LIMIT_DAILY');
  }
  if (account.monthlySent + order.amountRobux > 10000) {
    console.warn(
      `[BloxFi] LIMIT_MONTHLY — @${account.username} sudah kirim ` +
      `${account.monthlySent}R$ bulan ini, limit 10000R$/bulan.`
    );
    throw new Error('LIMIT_MONTHLY');
  }

  // ── Baca konfigurasi endpoint ────────────────────────────────────────────
  const endpoint = process.env.ROBUX_TRANSFER_ENDPOINT;
  if (!endpoint) {
    console.warn('[BloxFi] ROBUX_TRANSFER_ENDPOINT belum diset → PENDING_MANUAL_REVIEW');
    throw new Error('PENDING_MANUAL_REVIEW');
  }

  const method        = process.env.ROBUX_TRANSFER_METHOD ?? 'POST';
  const successStatus = parseInt(process.env.ROBUX_TRANSFER_SUCCESS_STATUS ?? '200');
  const bodyTemplate  = process.env.ROBUX_TRANSFER_BODY_TEMPLATE ?? '';

  // ── Render body template ─────────────────────────────────────────────────
  const renderTemplate = (
    template: string,
    overrides?: Record<string, string | number>
  ): string => {
    let result = template
      .replace(/\{\{targetUserId\}\}/g,   String(order.targetUserId))
      .replace(/\{\{targetUsername\}\}/g, order.targetUsername)
      .replace(/\{\{amountRobux\}\}/g,    String(order.amountRobux))
      .replace(/\{\{invoiceCode\}\}/g,    order.invoiceCode)
      .replace(/\{\{accountType\}\}/g,    order.accountType)
      .replace(/\{\{senderUserId\}\}/g,   String(account.userId ?? ''));

    // Inject field override tambahan (hasil pre-flight atau dynamic fields)
    if (overrides) {
      for (const [key, val] of Object.entries(overrides)) {
        result = result.replace(
          new RegExp(`\\{\\{${key}\\}\\}`, 'g'),
          String(val)
        );
      }
    }
    return result;
  };

  // ── Parse extra headers ──────────────────────────────────────────────────
  let extraHeaders: Record<string, string> = {};
  try {
    const raw = process.env.ROBUX_TRANSFER_EXTRA_HEADERS;
    if (raw) extraHeaders = JSON.parse(raw) as Record<string, string>;
  } catch {
    console.warn('[BloxFi] ROBUX_TRANSFER_EXTRA_HEADERS format tidak valid, diabaikan.');
  }

  const agent = await makeAgent(account.proxyUrl);

  // ── Fungsi kirim dengan auto-retry CSRF ──────────────────────────────────
  const sendRequest = async (currentCsrf: string, retryCount = 0): Promise<Response> => {
    const body = renderTemplate(bodyTemplate);

    const res = await fetch(endpoint, {
      method,
      headers: {
        'Cookie':        `.ROBLOSECURITY=${account.cookie}`,
        'X-CSRF-TOKEN':  currentCsrf,
        'Content-Type':  'application/json',
        'Accept':        'application/json',
        ...extraHeaders,
      },
      body: body || undefined,
      // @ts-expect-error
      agent,
    });

    // Auto-retry CSRF jika 403 Token Validation Failed
    if (res.status === 403 && retryCount === 0) {
      const newCsrf = res.headers.get('x-csrf-token');
      if (newCsrf && newCsrf !== currentCsrf) {
        console.log(`[BloxFi] CSRF expired, retrying dengan token baru...`);
        return sendRequest(newCsrf, 1);
      }
    }

    return res;
  };

  // ── Kirim request ────────────────────────────────────────────────────────
  console.log(
    `[BloxFi LIVE] Mengirim ${order.amountRobux}R$ ` +
    `dari @${account.username} → @${order.targetUsername} ` +
    `| Invoice: ${order.invoiceCode}`
    // Cookie TIDAK di-log
  );

  const res = await sendRequest(csrfToken);

  // ── Circuit breaker responses ────────────────────────────────────────────
  if (res.status === 401) {
    throw new Error('COOKIE_INVALID');
  }

  if (res.status === 429) {
    throw new Error('RATE_LIMITED');
  }

  if (res.status === 403) {
    // Cek challenge headers
    const challengeId   = res.headers.get('rblx-challenge-id');
    const challengeType = res.headers.get('rblx-challenge-type');
    if (challengeId || challengeType) {
      console.warn(
        `[BloxFi] CHALLENGE detected — ` +
        `type: ${challengeType}, id: ${challengeId} ` +
        `pada @${account.username}`
      );
      throw new Error('CHALLENGE');
    }

    // 403 bukan challenge — cek body
    let errBody: { errors?: Array<{ code: number; message?: string }> } = {};
    try { errBody = await res.json() as typeof errBody; } catch { /* ignore */ }
    if (errBody.errors?.[0]?.code === 2) throw new Error('CHALLENGE');

    console.error(
      `[BloxFi] 403 Forbidden pada @${account.username}: ` +
      sanitizeForLog(JSON.stringify(errBody))
    );
    throw new Error('RATE_LIMITED');
  }

  // ── Sukses ───────────────────────────────────────────────────────────────
  if (res.status === successStatus || res.ok) {
    let rawResponse: unknown = null;
    try { rawResponse = await res.json(); } catch { /* ignore */ }

    console.log(
      `[BloxFi LIVE] ✅ SUKSES — ${order.amountRobux}R$ → @${order.targetUsername} ` +
      `| Invoice: ${order.invoiceCode} | Akun: @${account.username}`
    );
    return { success: true, rawResponse };
  }

  // ── Gagal non-critical ───────────────────────────────────────────────────
  let errText = '';
  try { errText = await res.text(); } catch { /* ignore */ }
  const sanitizedErr = sanitizeForLog(errText.slice(0, 200));

  console.error(
    `[BloxFi] Transfer gagal HTTP ${res.status} — ` +
    `@${account.username} → @${order.targetUsername}: ${sanitizedErr}`
  );

  return {
    success: false,
    reason: `HTTP ${res.status}: ${sanitizedErr}`,
  };
}
