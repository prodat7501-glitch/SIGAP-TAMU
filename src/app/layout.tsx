import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'SIGAP TAMU — Komisi Pemilihan Umum Kabupaten Gorontalo',
  description:
    'Sistem Informasi Gerbang Administrasi Pelayanan Tamu Komisi Pemilihan Umum Kabupaten Gorontalo: dasbor statistik kunjungan, rencana kunjungan, daftar hadir tamu berverifikasi wajah, dan survei kepuasan layanan.',
  icons: {
    icon: '/logo-kpu.png',
    shortcut: '/logo-kpu.png',
    apple: '/logo-kpu.png',
  },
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
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Merriweather:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-[#FAF9F6] text-[#1C1917] antialiased">
        {children}
      </body>
    </html>
  );
}
