import type { Metadata, Viewport } from 'next';
import { Sora } from 'next/font/google';
import '@fontsource/outfit/500.css';
import '@fontsource/outfit/600.css';
import '@fontsource/outfit/700.css';
import '@fontsource/outfit/800.css';
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/600.css';
import './globals.css';
import IOSExperienceProvider from '@/components/IOSExperienceProvider';
import AnnouncementPopup from '@/components/AnnouncementPopup';

const sora = Sora({
  subsets: ['latin'],
  weight: ['600', '700', '800'],
  variable: '--font-sora',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL('https://bloxfi.id'),
  title: {
    default: 'BloxFi | Top Up Robux & Item Roblox Terpercaya di Indonesia',
    template: '%s | BloxFi',
  },
  description: 'BloxFi adalah platform top-up Robux terpercaya di Indonesia. Beli Robux Via Username, Pending 5 Hari Gamepass, Via Login Instan, dan Item Dalam Game dengan pembayaran QRIS, DANA, OVO, ShopeePay, dan Virtual Account via Tripay.',
  keywords: ['beli robux', 'top up robux', 'robux murah', 'robux indonesia', 'robux via username', 'robux gamepass', 'robux instan', 'bloxfi', 'bloxfi.id', 'item roblox', 'jual robux'],
  authors: [{ name: 'BloxFi', url: 'https://bloxfi.id' }],
  creator: 'BloxFi',
  publisher: 'BloxFi',
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 },
  },
  openGraph: {
    type: 'website',
    locale: 'id_ID',
    url: 'https://bloxfi.id',
    siteName: 'BloxFi',
    title: 'BloxFi | Top Up Robux & Item Roblox Terpercaya di Indonesia',
    description: 'Platform top-up Robux terpercaya. Via Username, Gamepass 5 Hari, Via Login, dan Item Game Roblox. Pembayaran QRIS, DANA, OVO, VA via Tripay.',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'BloxFi - Top Up Robux Terpercaya' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'BloxFi | Top Up Robux & Item Roblox Terpercaya',
    description: 'Platform top-up Robux terpercaya di Indonesia. QRIS, DANA, OVO, VA via Tripay.',
    images: ['/og-image.png'],
    creator: '@bloxfiid',
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/icon.png', type: 'image/png', sizes: '32x32' },
    ],
    apple: [{ url: '/apple-icon.png', sizes: '180x180' }],
    shortcut: '/favicon.ico',
  },
  manifest: '/manifest.json',
  alternates: { canonical: 'https://bloxfi.id' },
  verification: {
    google: 'bloxfi-google-verification',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#F4F7FB',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" className={sora.variable}>
      <body
        suppressHydrationWarning
        className="font-sans antialiased text-[#0F172A] selection:bg-[#0047FF]/12 selection:text-[#0036CC] overflow-x-hidden"
      >
        <div className="blx-mesh-bg" aria-hidden="true" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@graph': [
                {
                  '@type': 'Organization',
                  '@id': 'https://bloxfi.id/#organization',
                  name: 'BloxFi',
                  url: 'https://bloxfi.id',
                  logo: {
                    '@type': 'ImageObject',
                    url: 'https://bloxfi.id/assets/aistudio/bf_opsi2_woven_light_8a45ab8f.png',
                    width: 512,
                    height: 512,
                  },
                  sameAs: ['https://www.instagram.com/bloxfi.id'],
                  contactPoint: {
                    '@type': 'ContactPoint',
                    contactType: 'customer support',
                    availableLanguage: 'Indonesian',
                  },
                },
                {
                  '@type': 'WebSite',
                  '@id': 'https://bloxfi.id/#website',
                  url: 'https://bloxfi.id',
                  name: 'BloxFi',
                  description: 'Platform top-up Robux terpercaya di Indonesia',
                  publisher: { '@id': 'https://bloxfi.id/#organization' },
                  potentialAction: {
                    '@type': 'SearchAction',
                    target: { '@type': 'EntryPoint', urlTemplate: 'https://bloxfi.id/?q={search_term_string}' },
                    'query-input': 'required name=search_term_string',
                  },
                },
              ],
            }),
          }}
        />
        <IOSExperienceProvider />
        <AnnouncementPopup />
        {children}
      </body>
    </html>
  );
}
