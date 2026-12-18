import { HttpsProxyAgent } from 'https-proxy-agent';
import { SocksProxyAgent } from 'socks-proxy-agent';

function makeAgent(proxyUrl?: string | null) {
  if (!proxyUrl) return undefined;
  if (proxyUrl.startsWith('socks')) return new SocksProxyAgent(proxyUrl);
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

/**
 * ============================================================
 * executeRobuxTransfer — STUB / PLACEHOLDER
 * ============================================================
 * Hubungkan logika pengiriman Robux Anda di sini.
 *
 * Error yang dikenali oleh circuit breaker:
 *   throw new Error('COOKIE_INVALID') → akun jadi NEED_RELOGIN
 *   throw new Error('RATE_LIMITED')   → akun jadi PAUSED (cooldown)
 *   throw new Error('CHALLENGE')      → akun jadi PAUSED (cooldown)
 * ============================================================
 */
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
    accountType: string;
  },
  csrfToken: string
): Promise<{ success: boolean; reason?: string }> {
  // ── TODO: Hubungkan endpoint pengiriman Robux Anda di sini ──────────────
  //
  // const agent = makeAgent(account.proxyUrl);
  // const res = await fetch('https://...endpoint...', {
  //   method: 'POST',
  //   headers: {
  //     'Cookie': `.ROBLOSECURITY=${account.cookie}`,
  //     'X-CSRF-TOKEN': csrfToken,
  //     'Content-Type': 'application/json',
  //   },
  //   body: JSON.stringify({ ... }),
  //   agent,
  // });
  //
  // if (res.status === 401) throw new Error('COOKIE_INVALID');
  // if (res.status === 429) throw new Error('RATE_LIMITED');
  // if (res.status === 403) {
  //   const body = await res.json();
  //   if (body.errors?.[0]?.code === 2) throw new Error('CHALLENGE');
  // }
  // return { success: res.ok };
  // ────────────────────────────────────────────────────────────────────────

  console.log(
    `[Worker STUB] Simulasi kirim ${order.amountRobux}R$ ` +
    `dari @${account.username} ke @${order.targetUsername} ` +
    `(invoice: ${order.invoiceCode})`
  );
  await new Promise((r) => setTimeout(r, 1500));
  return { success: true };
}
