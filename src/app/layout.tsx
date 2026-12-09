import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AppHeader } from '@/components/AppHeader';
import { AppFooter } from '@/components/AppFooter';

export const metadata: Metadata = {
  title: 'SIGAP TAMU — Layanan Buku Tamu Digital Instansi',
  description:
    'Sistem Informasi Gerbang Administrasi Pelayanan Tamu untuk pencatatan kunjungan, verifikasi swafoto langsung, dan pemantauan ketersediaan pimpinan instansi.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#7F1D1D',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Merriweather:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#1C1917] antialiased">
        <AppHeader />
        <main className="flex-1 w-full">{children}</main>
        <AppFooter />
      </body>
    </html>
  );
}
