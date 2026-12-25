import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  images: {
    localPatterns: [
      {
        pathname: '/assets/**',
      },
      {
        pathname: '/api/uploads/items/**',
      },
    ],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.rbxcdn.com',
        port: '',
        pathname: '/**',
      },
    ],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-XSS-Protection', value: '1; mode=block' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000; includeSubDomains; preload',
          },
          {
            // Content-Security-Policy — mencegah XSS dan clickjacking
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://static.cloudflareinsights.com", // unsafe-inline diperlukan Next.js
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' data: https://*.rbxcdn.com https://tripay.co.id",
              "connect-src 'self' https://tripay.co.id https://*.roblox.com https://static.cloudflareinsights.com https://cloudflareinsights.com",
              "frame-src https://tripay.co.id",
              "font-src 'self' data:",
              "object-src 'none'",
              "base-uri 'self'",
              "form-action 'self'",
              "frame-ancestors 'none'",
            ].join('; '),
          },
        ],
      },
    ];
  },
  output: 'standalone',
  transpilePackages: ['motion'],
  webpack: (config, { dev, isServer }) => {
    if (dev && process.env.DISABLE_HMR === 'true') {
      config.watchOptions = {
        ignored: /.*/,
      };
    }
    // Paket Node.js-only yang tidak boleh di-bundle webpack (hanya jalan di server)
    if (isServer) {
      config.externals = [
        ...(Array.isArray(config.externals) ? config.externals : []),
        'bullmq',
        'ioredis',
        'socks-proxy-agent',
        'pg-native',
      ];
    }
    return config;
  },
};

export default nextConfig;
