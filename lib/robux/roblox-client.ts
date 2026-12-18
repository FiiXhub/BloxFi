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
 * Caranya: POST ke endpoint logout (teknik umum), ambil header csrf dari response 403.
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
 * Menggunakan API publik (tidak butuh cookie).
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

  // Ambil avatar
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

  // Ambil info akun
  const userRes = await fetch(
    'https://users.roblox.com/v1/users/authenticated',
    // @ts-expect-error
    { headers, agent }
  );

  if (userRes.status === 401) {
    throw new Error('COOKIE_INVALID');
  }
  if (!userRes.ok) {
    throw new Error(`Roblox API error: ${userRes.status}`);
  }

  const user = (await userRes.json()) as { id: number; name: string };

  // Ambil saldo Robux
  const balanceRes = await fetch(
    `https://economy.roblox.com/v1/users/${user.id}/currency`,
    // @ts-expect-error
    { headers, agent }
  );
  const balance = balanceRes.ok
    ? ((await balanceRes.json()) as { robux: number }).robux
    : 0;

  // Cek premium
  const premiumRes = await fetch(
    `https://premiumfeatures.roblox.com/v1/users/${user.id}/validate-membership`,
    // @ts-expect-error
    { headers, agent }
  );
  const isPremium = premiumRes.ok
    ? ((await premiumRes.json()) as boolean)
    : false;

  return {
    userId: user.id,
    username: user.name,
    robuxBalance: balance,
    isPremium: isPremium === true,
  };
}

/**
 * ============================================================
 * executeRobuxTransfer — STUB / PLACEHOLDER
 * ============================================================
 * Fungsi ini adalah adapter pengiriman Robux.
 * Isi logika pengiriman di sini setelah Anda siap.
 *
 * Parameter yang tersedia:
 * - account.cookie     : .ROBLOSECURITY akun pengirim (sudah didekripsi)
 * - account.proxyUrl   : proxy URL akun (opsional)
 * - order.targetUserId : Roblox user ID penerima
 * - order.amountRobux  : jumlah Robux yang dikirim
 * - csrfToken          : X-CSRF-TOKEN yang sudah diambil
 *
 * Return value yang diharapkan:
 * { success: true }                    — pengiriman berhasil
 * { success: false, reason: 'string' } — pengiriman gagal (non-critical)
 *
 * Error yang di-throw:
 * throw new Error('COOKIE_INVALID')    — cookie mati → akun jadi NEED_RELOGIN
 * throw new Error('RATE_LIMITED')      — rate limit → akun jadi PAUSED sementara
 * throw new Error('CHALLENGE')         — captcha → akun jadi PAUSED sementara
 * ============================================================
 */
export async function executeRobuxTransfer(
  account: {
    id: number;
    cookie: string;       // sudah didekripsi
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
  // ============================================================
  // TODO: Hubungkan logika pengiriman Robux Anda di sini.
  //
  // Contoh kerangka yang sudah siap:
  //
  // const agent = await makeAgent(account.proxyUrl);
  // const res = await fetch('https://...endpoint-pengiriman-anda...', {
  //   method: 'POST',
  //   headers: {
  //     'Cookie': `.ROBLOSECURITY=${account.cookie}`,
  //     'X-CSRF-TOKEN': csrfToken,
  //     'Content-Type': 'application/json',
  //   },
  //   body: JSON.stringify({
  //     targetUserId: order.targetUserId,
  //     amount: order.amountRobux,
  //     // ... parameter lain sesuai endpoint Anda
  //   }),
  //   agent,
  // });
  //
  // if (res.status === 401) throw new Error('COOKIE_INVALID');
  // if (res.status === 429) throw new Error('RATE_LIMITED');
  // if (res.status === 403) {
  //   const body = await res.json();
  //   if (body.errors?.[0]?.code === 2) throw new Error('CHALLENGE');
  // }
  //
  // const data = await res.json();
  // return { success: true };
  // ============================================================

  console.log(
    `[BloxFi Worker] STUB: Simulasi kirim ${order.amountRobux} Robux` +
    ` dari @${account.username} ke @${order.targetUsername}` +
    ` (invoice: ${order.invoiceCode})`
  );

  // Simulasi delay pengiriman (hapus setelah diisi logika asli)
  await new Promise((r) => setTimeout(r, 1000));

  // Simulasi sukses (hapus setelah diisi logika asli)
  return { success: true };
}
