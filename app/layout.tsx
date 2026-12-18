import type { Metadata, Viewport } from 'next';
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

export const metadata: Metadata = {
  title: 'BloxFi (bloxfi.id) | Top Up Robux & Item Roblox Otomatis',
  description:
    'Platform pembelian Robux Via Username, Robux 5 Hari Gamepass, Robux Instan Login, dan Item Dalam Game dengan pembayaran Midtrans & Tripay otomatis.',
  openGraph: {
    title: 'BloxFi (bloxfi.id) | Top Up Robux & Item Roblox Otomatis',
    description:
      'Beli Robux Via Username, 5 Hari Gamepass, Instan Login, dan Item Game Roblox cepat, aman, dan transparan.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'BloxFi (bloxfi.id) | Top Up Robux & Item Roblox Otomatis',
    description:
      'Beli Robux Via Username, 5 Hari Gamepass, Instan Login, dan Item Game Roblox cepat, aman, dan transparan.',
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
    <html lang="id">
      <body
        suppressHydrationWarning
        className="font-sans antialiased bg-[#F4F7FB] text-[#0F172A] selection:bg-[#0047FF]/12 selection:text-[#0036CC] overflow-x-hidden"
      >
        <IOSExperienceProvider />
        <AnnouncementPopup />
        {children}
      </body>
    </html>
  );
}
