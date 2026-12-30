import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';

const plusJakarta = localFont({
  src: './fonts/plus-jakarta-sans-latin.woff2',
  weight: '400 800',
  variable: '--font-sans',
  display: 'swap',
});

const notoDevanagari = localFont({
  src: './fonts/noto-sans-devanagari.woff2',
  weight: '400 700',
  variable: '--font-devanagari',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'StudySphere — Class 9–12, UP Board, CBSE, JEE & NEET',
  description:
    'Focused study app for Class 9–12, UP Board, CBSE, JEE & NEET with notes, NCERT PDFs, videos, audio revision, flashcards, and MCQs.',
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon.svg', type: 'image/svg+xml' },
    ],
    apple: [{ url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'StudySphere',
  },
};

export const viewport: Viewport = {
  themeColor: '#0284c7',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-theme="light"
      className={`${plusJakarta.variable} ${notoDevanagari.variable}`}
      suppressHydrationWarning
    >
      <body>{children}</body>
    </html>
  );
}
