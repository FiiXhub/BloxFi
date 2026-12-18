import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Panel Kontrol | BloxFi',
  robots: {
    index: false,
    follow: false,
  },
};

export default function HiddenAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
