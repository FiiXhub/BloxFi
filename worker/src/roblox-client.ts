/**
 * BloxFi Worker — Roblox transfer adapter.
 * Konfigurasi via environment variables — lihat penjelasan lengkap di lib/robux/roblox-client.ts
 */

function makeAgent(proxyUrl?: string | null) {
  if (!proxyUrl) return undefined;
  if (proxyUrl.startsWith('socks')) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { SocksProxyAgent } = require('socks-proxy-agent') as { SocksProxyAgent: new (u: string) => unknown };
    return new SocksProxyAgent(proxyUrl);
  }
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { HttpsProxyAgent } = require('https-proxy-agent') as { HttpsProxyAgent: new (u: string) => unknown };
  return new HttpsProxyAgent(proxyUrl);
}

export async function fetchCsrfToken(cookie: string, proxyUrl?: string | null): Promise<string> {
  const agent = makeAgent(proxyUrl);
  const res = await fetch('https://auth.roblox.com/v2/logout', {
    method: 'POST',
    headers: {
      Cookie: `.ROBLOSECURITY=${cookie}`,
      'Content-Type': 'application/json',
    },
    // @ts-expect-error
    agent,
  });
  const csrf = res.headers.get('x-csrf-token');
  if (!csrf) throw new Error('[Worker] Gagal mendapatkan X-CSRF-TOKEN.');
  return csrf;
}

export async function executeRobuxTransfer(
  account: {
    id: number;
    cookie: string;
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
): Promise<{ success: boolean; reason?: string }> {

  const mode = process.env.ROBUX_TRANSFER_MODE ?? 'dry_run';
  const autoSendEnabled = process.env.AUTO_SEND_ENABLED === 'true';

  // ── Guard: mode belum aktif ──────────────────────────────────────────────
  if (!autoSendEnabled) {
    console.log(`[Worker] PENDING_MANUAL_REVIEW — AUTO_SEND_ENABLED=false. Invoice: ${order.invoiceCode}`);
    throw new Error('PENDING_MANUAL_REVIEW');
  }

  // ── Guard: cek limit harian dan bulanan ──────────────────────────────────
  if (account.dailySent + order.amountRobux > 5000) {
    console.warn(`[Worker] LIMIT_DAILY — @${account.username} daily: ${account.dailySent}R$`);
    throw new Error('LIMIT_DAILY');
  }
  if (account.monthlySent + order.amountRobux > 10000) {
    console.warn(`[Worker] LIMIT_MONTHLY — @${account.username} monthly: ${account.monthlySent}R$`);
    throw new Error('LIMIT_MONTHLY');
  }

  // ── DRY-RUN MODE ────────────────────────────────────────────────────────────
  if (mode === 'dry_run') {
    console.log(
      `[Worker DRY-RUN] SIMULASI ${order.amountRobux}R$ ` +
      `dari @${account.username} → @${order.targetUsername} ` +
      `(invoice: ${order.invoiceCode})`
    );
    await new Promise((r) => setTimeout(r, 800));
    return { success: true };
  }

  // ── LIVE MODE ────────────────────────────────────────────────────────────────
  const endpoint = process.env.ROBUX_TRANSFER_ENDPOINT;
  if (!endpoint) {
    throw new Error('[Worker] ROBUX_TRANSFER_ENDPOINT belum diset. Gunakan ROBUX_TRANSFER_MODE=dry_run untuk testing.');
  }

  const method  = process.env.ROBUX_TRANSFER_METHOD ?? 'POST';
  const successStatus = parseInt(process.env.ROBUX_TRANSFER_SUCCESS_STATUS ?? '200');
  const bodyTemplate  = process.env.ROBUX_TRANSFER_BODY_TEMPLATE;

  let body: string | undefined;
  if (bodyTemplate) {
    body = bodyTemplate
      .replace(/\{\{targetUserId\}\}/g,   String(order.targetUserId))
      .replace(/\{\{amountRobux\}\}/g,    String(order.amountRobux))
      .replace(/\{\{targetUsername\}\}/g, order.targetUsername)
      .replace(/\{\{invoiceCode\}\}/g,    order.invoiceCode)
      .replace(/\{\{accountType\}\}/g,    order.accountType);
  }

  const agent = makeAgent(account.proxyUrl);

  console.log(`[Worker LIVE] ${order.amountRobux}R$ @${account.username} → @${order.targetUsername} via ${method} ${endpoint}`);

  const res = await fetch(endpoint, {
    method,
    headers: {
      'Cookie':        `.ROBLOSECURITY=${account.cookie}`,
      'X-CSRF-TOKEN':  csrfToken,
      'Content-Type':  'application/json',
      'Accept':        'application/json',
    },
    body,
    // @ts-expect-error
    agent,
  });

  if (res.status === 401) throw new Error('COOKIE_INVALID');
  if (res.status === 429) throw new Error('RATE_LIMITED');
  if (res.status === 403) {
    let errBody: { errors?: Array<{ code: number }> } = {};
    try { errBody = await res.json() as typeof errBody; } catch { /**/ }
    if (errBody.errors?.[0]?.code === 2) throw new Error('CHALLENGE');
  }

  if (res.status === successStatus || res.ok) {
    console.log(`[Worker LIVE] ✅ Sukses ${order.amountRobux}R$ → @${order.targetUsername}`);
    return { success: true };
  }

  let errText = '';
  try { errText = await res.text(); } catch { /**/ }
  return { success: false, reason: `HTTP ${res.status}: ${errText.slice(0, 100)}` };
}
