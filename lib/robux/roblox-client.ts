/**
 * BloxFi — Roblox API client helper.
 * Semua request ke Roblox dilakukan lewat sini (dengan support proxy per akun).
 */
import { HttpsProxyAgent } from 'https-proxy-agent';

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

/**
 * Buat fetch agent berdasarkan proxy URL (opsional).
 * Support HTTP, HTTPS, dan SOCKS5 proxy.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function makeAgent(proxyUrl?: string | null): Promise<any> {
  if (!proxyUrl) return undefined;
  if (proxyUrl.startsWith('socks')) {
    // require runtime-only — tidak di-bundle webpack
    // eslint-disable-next-line @typescript-eslint/no-var-requires, @typescript-eslint/no-require-imports
    const { SocksProxyAgent } = require('socks-proxy-agent') as { SocksProxyAgent: new (url: string) => unknown };
    return new SocksProxyAgent(proxyUrl);
  }
  return new HttpsProxyAgent(proxyUrl);
}

/**
 * Ambil X-CSRF-TOKEN dari Roblox.
 */
export async function fetchCsrfToken(
  cookie: string,
  proxyUrl?: string | null
): Promise<string> {
  const agent = await makeAgent(proxyUrl);
  const res = await fetch('https://auth.roblox.com/v2/logout', {
    method: 'POST',
    headers: {
      Cookie: `.ROBLOSECURITY=${cookie}`,
      'Content-Type': 'application/json',
    },
    // @ts-expect-error — node-fetch agent type
    agent,
  });
  const csrf = res.headers.get('x-csrf-token');
  if (!csrf) {
    throw new Error('[BloxFi] Gagal mendapatkan X-CSRF-TOKEN dari Roblox.');
  }
  return csrf;
}

/**
 * Validasi username Roblox dan ambil info akun tujuan.
 */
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
    const avatarRes = await fetch(
      `https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${user.id}&size=150x150&format=Png`
    );
    if (avatarRes.ok) {
      const avatarData = (await avatarRes.json()) as {
        data: Array<{ imageUrl: string }>;
      };
      avatarUrl = avatarData.data[0]?.imageUrl ?? null;
    }
  } catch {
    // avatar gagal tidak critical
  }
  return {
    userId: user.id,
    username: user.name,
    displayName: user.displayName,
    avatarUrl,
    isActive: true,
  };
}

/**
 * Validasi cookie akun pengirim dan ambil info akun.
 */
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
  if (!userRes.ok) throw new Error(`Roblox API error: ${userRes.status}`);
  const user = (await userRes.json()) as { id: number; name: string };
  // @ts-expect-error
  const balanceRes = await fetch(`https://economy.roblox.com/v1/users/${user.id}/currency`, { headers, agent });
  const balance = balanceRes.ok ? ((await balanceRes.json()) as { robux: number }).robux : 0;
  // @ts-expect-error
  const premiumRes = await fetch(`https://premiumfeatures.roblox.com/v1/users/${user.id}/validate-membership`, { headers, agent });
  const isPremium = premiumRes.ok ? ((await premiumRes.json()) as boolean) : false;
  return {
    userId: user.id,
    username: user.name,
    robuxBalance: balance,
    isPremium: isPremium === true,
  };
}

// ─── Konfigurasi adapter dari environment variables ──────────────────────────
//
// Variabel environment yang mengontrol adapter ini:
//
//   ROBUX_TRANSFER_MODE
//     "dry_run"    → Simulasi saja, tidak ada request ke Roblox (default jika tidak diset)
//     "live"       → Jalankan pengiriman sungguhan via endpoint yang dikonfigurasi
//
//   ROBUX_TRANSFER_ENDPOINT
//     URL endpoint Roblox untuk pengiriman (isi setelah mode = "live")
//     Contoh: "https://economy.roblox.com/v1/groups/12345678/payouts"
//
//   ROBUX_TRANSFER_METHOD  (default: POST)
//     HTTP method yang dipakai endpoint
//
//   ROBUX_TRANSFER_BODY_TEMPLATE
//     Template JSON body sebagai string, dengan placeholder:
//     - {{targetUserId}}   → diganti userId penerima
//     - {{amountRobux}}    → diganti jumlah Robux
//     - {{targetUsername}} → diganti username penerima
//     Contoh: '{"recipients":[{"recipientType":"User","recipientId":{{targetUserId}},"amount":{{amountRobux}}}]}'
//
//   ROBUX_TRANSFER_SUCCESS_STATUS  (default: 200)
//     HTTP status code yang dianggap sukses
//
// Contoh .env untuk testing dry-run (tidak ada request sungguhan):
//   ROBUX_TRANSFER_MODE=dry_run
//
// Contoh .env untuk live dengan Group Payout:
//   ROBUX_TRANSFER_MODE=live
//   ROBUX_TRANSFER_ENDPOINT=https://economy.roblox.com/v1/groups/12345678/payouts
//   ROBUX_TRANSFER_BODY_TEMPLATE={"recipients":[{"recipientType":"User","recipientId":{{targetUserId}},"amount":{{amountRobux}}}]}
//   ROBUX_TRANSFER_SUCCESS_STATUS=200
//
// ─────────────────────────────────────────────────────────────────────────────

export async function executeRobuxTransfer(
  account: {
    id: number;
    cookie: string;
    proxyUrl: string | null;
    userId: number | null;
    username: string;
  },
  order: {
    id: number;
    invoiceCode: string;
    targetUserId: number;
    targetUsername: string;
    amountRobux: number;
    accountType: '18_PLUS' | 'KIDS_SELECT';
  },
  csrfToken: string
): Promise<{ success: boolean; reason?: string }> {

  const mode = process.env.ROBUX_TRANSFER_MODE ?? 'dry_run';

  // ── DRY-RUN MODE ────────────────────────────────────────────────────────────
  if (mode === 'dry_run') {
    console.log(
      `[BloxFi DRY-RUN] SIMULASI kirim ${order.amountRobux}R$ ` +
      `dari @${account.username} → @${order.targetUsername} ` +
      `(invoice: ${order.invoiceCode}) — tidak ada request ke Roblox.`
    );
    // Simulasi delay realistis
    await new Promise((r) => setTimeout(r, 800));
    return { success: true };
  }

  // ── LIVE MODE ────────────────────────────────────────────────────────────────
  const endpoint = process.env.ROBUX_TRANSFER_ENDPOINT;
  if (!endpoint) {
    throw new Error(
      '[BloxFi] ROBUX_TRANSFER_ENDPOINT belum diset di environment variables. ' +
      'Set ROBUX_TRANSFER_MODE=dry_run untuk testing.'
    );
  }

  const method = process.env.ROBUX_TRANSFER_METHOD ?? 'POST';
  const successStatus = parseInt(process.env.ROBUX_TRANSFER_SUCCESS_STATUS ?? '200');

  // Build request body dari template
  const bodyTemplate = process.env.ROBUX_TRANSFER_BODY_TEMPLATE;
  let body: string | undefined;
  if (bodyTemplate) {
    body = bodyTemplate
      .replace(/\{\{targetUserId\}\}/g, String(order.targetUserId))
      .replace(/\{\{amountRobux\}\}/g, String(order.amountRobux))
      .replace(/\{\{targetUsername\}\}/g, order.targetUsername)
      .replace(/\{\{invoiceCode\}\}/g, order.invoiceCode)
      .replace(/\{\{accountType\}\}/g, order.accountType);
  }

  const agent = await makeAgent(account.proxyUrl);

  console.log(
    `[BloxFi LIVE] Mengirim ${order.amountRobux}R$ ` +
    `dari @${account.username} → @${order.targetUsername} ` +
    `via ${method} ${endpoint}`
  );

  const res = await fetch(endpoint, {
    method,
    headers: {
      'Cookie': `.ROBLOSECURITY=${account.cookie}`,
      'X-CSRF-TOKEN': csrfToken,
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    body,
    // @ts-expect-error
    agent,
  });

  // Circuit breaker
  if (res.status === 401) {
    throw new Error('COOKIE_INVALID');
  }
  if (res.status === 429) {
    throw new Error('RATE_LIMITED');
  }
  if (res.status === 403) {
    let errBody: { errors?: Array<{ code: number }> } = {};
    try { errBody = await res.json() as typeof errBody; } catch { /* ignore */ }
    if (errBody.errors?.[0]?.code === 2) {
      throw new Error('CHALLENGE');
    }
  }

  if (res.status === successStatus || res.ok) {
    console.log(`[BloxFi LIVE] ✅ Sukses: ${order.amountRobux}R$ → @${order.targetUsername}`);
    return { success: true };
  }

  // Error lain yang tidak critical
  let errText = '';
  try { errText = await res.text(); } catch { /* ignore */ }
  console.error(`[BloxFi LIVE] ❌ Gagal: HTTP ${res.status} — ${errText.slice(0, 200)}`);
  return {
    success: false,
    reason: `HTTP ${res.status}: ${errText.slice(0, 100)}`,
  };
}
