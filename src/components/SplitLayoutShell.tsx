'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpenCheck,
  CalendarCheck,
  Check,
  Info,
  ShieldCheck,
  Star,
  Ticket,
} from 'lucide-react';

export interface SidebarStep {
  number: number;
  title: string;
  subtitle?: string;
}

interface SplitLayoutShellProps {
  eyebrow?: string;
  title: string;
  description: string;
  showServiceCards?: boolean;
  steps?: SidebarStep[];
  currentStep?: number;
  sidebarNote?: string;
  children: ReactNode;
}

const SERVICE_CARDS = [
  {
    href: '/',
    label: 'Dashboard Statistik',
    subtitle: 'Lihat kehadiran pimpinan & ringkasan kunjungan',
    icon: BarChart3,
  },
  {
    href: '/rencana-kunjungan',
    label: 'Rencana Kunjungan',
    subtitle: 'Jadwalkan kunjungan sebelum datang ke kantor',
    icon: CalendarCheck,
  },
  {
    href: '/buku-tamu',
    label: 'Daftar Hadir Tamu',
    subtitle: 'Catat kunjungan jika sudah berada di kantor',
    icon: BookOpenCheck,
  },
  {
    href: '/survei',
    label: 'Survei Kepuasan',
    subtitle: 'Isi penilaian pelayanan & selesai kunjungan',
    icon: Star,
  },
];

export function SplitLayoutShell({
  eyebrow = 'LAYANAN RESMI INSTANSI',
  title,
  description,
  showServiceCards = false,
  steps,
  currentStep = 1,
  sidebarNote,
  children,
}: SplitLayoutShellProps) {
  const pathname = usePathname();
  const isHome = pathname === '/';

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#FAF9F6]">
      {/* Panel Samping Kiri (Deep Maroon Institutional Gradient — Tanpa Navy) */}
      <aside className="no-print lg:w-[345px] xl:w-[380px] shrink-0 lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto bg-gradient-to-br from-[#881337] via-[#7F1D1D] to-[#4A0E12] text-[#FAF9F6] border-b-2 lg:border-b-0 lg:border-r-2 border-[#B45309]/70 flex flex-col justify-between">
        <div className="p-5 sm:p-7 flex-1 flex flex-col">
          {/* Header Identitas Instansi (Logo KPU tanpa latar putih + Kop Kapital 2 Baris) */}
          <div className="flex items-center justify-between gap-3">
            <Link href="/" className="flex items-center gap-3.5 min-w-0 group">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo-kpu.png"
                alt="Logo Komisi Pemilihan Umum Kabupaten Gorontalo"
                className="w-14 h-14 sm:w-16 sm:h-16 object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.3)] shrink-0"
              />
              <div className="min-w-0 leading-snug">
                <span className="uppercase text-[11px] sm:text-xs font-medium tracking-[0.06em] text-white/95 block">
                  KOMISI PEMILIHAN UMUM
                </span>
                <span className="uppercase text-xs sm:text-[14px] font-extrabold tracking-[0.04em] text-[#FDE68A] block mt-0.5">
                  KABUPATEN GORONTALO
                </span>
                <span className="text-[10px] sm:text-[10.5px] font-normal text-[#FAF9F6]/80 leading-tight block mt-1">
                  Jl. Katili Dulanimo Kel. Kayumerah Kec. Limboto
                </span>
              </div>
            </Link>

            {!isHome && (
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-white/12 hover:bg-white/20 text-white border border-white/20 transition-colors shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Beranda</span>
              </Link>
            )}
          </div>

          {/* Bagian Tengah: Rata tengah secara vertikal antara Kop dan Footer */}
          <div className="my-auto py-8 sm:py-10 space-y-6">
          {/* Judul & Keterangan Halaman */}
          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#FDE68A]">
              {eyebrow}
            </p>
            <h1 className="font-heading text-2xl sm:text-[26px] font-bold text-white leading-snug">
              {title}
            </h1>
            <p className="text-xs sm:text-[13.5px] text-[#FAF9F6]/85 leading-relaxed">
              {description}
            </p>
          </div>

          {/* Kartu Menu Layanan Utama (Seperti bukutamu.kpusb.web.id) */}
          {showServiceCards && (
            <nav aria-label="Menu utama layanan tamu" className="space-y-2.5 pt-1">
              {SERVICE_CARDS.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === '/'
                    ? pathname === '/'
                    : pathname.startsWith(item.href);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`group flex items-center gap-3.5 p-3.5 rounded-lg border transition-all ${
                      active
                        ? 'bg-white text-[#1C1917] border-[#FDE68A] shadow-sm'
                        : 'bg-white/10 hover:bg-white/16 text-white border-white/18'
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                        active
                          ? 'bg-[#FDF2F2] text-[#7F1D1D] border border-[#F8D7DA]'
                          : 'bg-[#1C1917]/25 text-[#FEF3C7] border border-white/15'
                      }`}
                    >
                      <Icon className="w-5 h-5" strokeWidth={1.75} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p
                        className={`text-sm font-bold leading-tight ${
                          active ? 'text-[#7F1D1D]' : 'text-white'
                        }`}
                      >
                        {item.label}
                      </p>
                      <p
                        className={`text-[11.5px] mt-0.5 leading-snug ${
                          active ? 'text-[#57534E]' : 'text-[#FAF9F6]/80'
                        }`}
                      >
                        {item.subtitle}
                      </p>
                    </div>
                    <ArrowRight
                      className={`w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5 ${
                        active ? 'text-[#7F1D1D]' : 'text-[#FDE68A]'
                      }`}
                      strokeWidth={1.75}
                    />
                  </Link>
                );
              })}
            </nav>
          )}

          {/* Indikator Tahapan Formulir (Halaman Rencana Kunjungan & Buku Tamu) */}
          {steps && steps.length > 0 && (
            <div className="space-y-2.5 pt-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#FDE68A]/90">
                Tahapan Pengisian
              </p>
              <ol className="space-y-2.5">
                {steps.map((step) => {
                  const completed = currentStep > step.number;
                  const active = currentStep === step.number;
                  return (
                    <li
                      key={step.number}
                      className={`flex items-start gap-3 p-3 rounded-lg border transition-colors ${
                        active
                          ? 'bg-white/15 border-[#FDE68A]/70'
                          : completed
                            ? 'bg-white/8 border-white/20'
                            : 'bg-black/10 border-white/10 opacity-75'
                      }`}
                    >
                      <span
                        className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                          completed
                            ? 'bg-[#15803D] text-white'
                            : active
                              ? 'bg-[#FDE68A] text-[#1C1917]'
                              : 'bg-white/15 text-white'
                        }`}
                      >
                        {completed ? (
                          <Check className="w-4 h-4" strokeWidth={2.25} />
                        ) : (
                          step.number
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white leading-tight">
                          {step.title}
                        </p>
                        {step.subtitle && (
                          <p className="text-[11px] text-[#FAF9F6]/75 mt-0.5 leading-snug">
                            {step.subtitle}
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}

          {/* Kotak Informasi Tambahan di Sidebar */}
          {sidebarNote && (
            <div className="rounded-lg bg-black/20 border border-white/15 p-3.5 flex items-start gap-2.5 text-xs text-[#FAF9F6]/90">
              <Info
                className="w-4 h-4 text-[#FDE68A] shrink-0 mt-0.5"
                strokeWidth={1.75}
              />
              <p className="leading-relaxed">{sidebarNote}</p>
            </div>
          )}

          {/* Menu Navigasi Ringkas di Halaman Non-Home */}
          {!showServiceCards && (
            <div className="pt-2 border-t border-white/15 flex flex-wrap gap-1.5">
              {SERVICE_CARDS.map((item) => {
                const active =
                  item.href === '/'
                    ? pathname === '/'
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`text-[11px] font-medium px-2.5 py-1 rounded border transition-colors ${
                      active
                        ? 'bg-white text-[#7F1D1D] border-white font-semibold'
                        : 'bg-white/8 text-[#FAF9F6]/90 border-white/15 hover:bg-white/15'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          )}
          </div>
        </div>

        {/* Footer Sidebar: Tautan Sekunder & Kredit Instansi */}
        <div className="p-5 sm:px-7 pt-4 border-t border-white/15 bg-black/15 space-y-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
            <Link
              href="/tiket"
              className={`inline-flex items-center gap-1.5 transition-colors ${
                pathname.startsWith('/tiket')
                  ? 'text-[#FDE68A] font-semibold'
                  : 'text-[#FAF9F6]/85 hover:text-white'
              }`}
            >
              <Ticket className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Cek Tiket</span>
            </Link>
            <Link
              href="/panel"
              className={`inline-flex items-center gap-1.5 transition-colors ${
                pathname.startsWith('/panel')
                  ? 'text-[#FDE68A] font-semibold'
                  : 'text-[#FAF9F6]/85 hover:text-white'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Panel Internal</span>
            </Link>
            <Link
              href="/privasi"
              className={`transition-colors ${
                pathname.startsWith('/privasi')
                  ? 'text-[#FDE68A] font-semibold'
                  : 'text-[#FAF9F6]/75 hover:text-white'
              }`}
            >
              Kebijakan Privasi
            </Link>
          </div>

          <p className="text-[11px] text-[#FAF9F6]/70 leading-relaxed">
            SIGAP TAMU — Komisi Pemilihan Umum Kabupaten Gorontalo.
          </p>
        </div>
      </aside>

      {/* Kanvas Konten Utama (Kanan — Lebar Penuh Warm Alabaster) */}
      <main className="flex-1 min-w-0 bg-[#FAF9F6]">
        <div className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-6 sm:py-8">
          {children}
        </div>
      </main>
    </div>
  );
}
