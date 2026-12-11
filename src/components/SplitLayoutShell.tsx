'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ArrowLeft,
  BarChart3,
  BookOpenCheck,
  CalendarCheck,
  Check,
  Info,
  Menu,
  ShieldCheck,
  Star,
  Ticket,
  X,
} from 'lucide-react';
import { fetchPublicStatus } from '@/lib/gas-api';
import { scrollToTop } from '@/lib/scroll-focus';

let cachedPendingPlansCount: number | null = null;
let cachedPendingPlansAt = 0;
const PENDING_CACHE_TTL_MS = 60_000;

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
  hidePageBanner?: boolean;
  pendingPlansCount?: number;
  children: ReactNode;
}

const PRIMARY_NAV = [
  { href: '/', label: 'Dashboard', mobileLabel: 'Beranda', icon: BarChart3 },
  {
    href: '/rencana-kunjungan',
    label: 'Rencana Kunjungan',
    mobileLabel: 'Rencana',
    icon: CalendarCheck,
  },
  {
    href: '/buku-tamu',
    label: 'Daftar Hadir',
    mobileLabel: 'Hadir',
    icon: BookOpenCheck,
  },
  { href: '/survei', label: 'Survei', mobileLabel: 'Survei', icon: Star },
];

const SECONDARY_NAV = [
  { href: '/tiket', label: 'Cek Tiket', icon: Ticket },
  { href: '/panel', label: 'Panel Internal', icon: ShieldCheck },
];

export function SplitLayoutShell({
  eyebrow = 'KPU KABUPATEN GORONTALO',
  title,
  description,
  steps,
  currentStep = 1,
  sidebarNote,
  hidePageBanner = false,
  pendingPlansCount,
  children,
}: SplitLayoutShellProps) {
  const pathname = usePathname();
  const isHome = pathname === '/';
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [autoPendingPlans, setAutoPendingPlans] = useState<number>(0);

  useEffect(() => {
    setMobileMenuOpen(false);
    scrollToTop('smooth');
  }, [pathname]);

  const handleNavClick = () => {
    setMobileMenuOpen(false);
    scrollToTop('smooth');
  };

  useEffect(() => {
    if (typeof pendingPlansCount === 'number') {
      cachedPendingPlansCount = pendingPlansCount;
      cachedPendingPlansAt = Date.now();
      return;
    }

    let cancelled = false;

    const loadPendingPlans = async (force = false) => {
      if (
        !force &&
        cachedPendingPlansCount !== null &&
        Date.now() - cachedPendingPlansAt < PENDING_CACHE_TTL_MS
      ) {
        if (!cancelled) setAutoPendingPlans(cachedPendingPlansCount);
        return;
      }
      try {
        const res = await fetchPublicStatus();
        const ringkasan = res.data?.ringkasan_hari_ini;
        const count =
          typeof ringkasan?.rencana_menunggu === 'number'
            ? ringkasan.rencana_menunggu
            : ringkasan?.rencana_hari_ini || 0;
        cachedPendingPlansCount = count;
        cachedPendingPlansAt = Date.now();
        if (!cancelled) setAutoPendingPlans(count);
      } catch {
        // Biarkan senyap apabila jaringan sedang sibuk
      }
    };

    void loadPendingPlans(false);

    const onPlansChanged = () => {
      cachedPendingPlansAt = 0;
      void loadPendingPlans(true);
    };
    window.addEventListener('sigap:planned-visit-changed', onPlansChanged);

    const timer = window.setInterval(() => {
      void loadPendingPlans(true);
    }, 120_000);

    return () => {
      cancelled = true;
      window.removeEventListener('sigap:planned-visit-changed', onPlansChanged);
      window.clearInterval(timer);
    };
  }, [pendingPlansCount]);

  const effectivePendingPlans =
    typeof pendingPlansCount === 'number' ? pendingPlansCount : autoPendingPlans;
  const hasPendingPlans = effectivePendingPlans > 0;

  const isActivePath = (href: string) =>
    href === '/' ? pathname === '/' : pathname.startsWith(href);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#1C1917] pb-18 lg:pb-0">
      {/* Header Institusional Atas (Warm Slate Charcoal + Garis Brass Gold) */}
      <header className="no-print sticky top-0 z-40 bg-[#1C1917] text-[#FAF9F6] border-b-2 border-[#B45309] shadow-[0_2px_10px_rgba(28,25,23,0.18)]">
        {/* Garis Ornamen Tipis Bernuansa Maroon & Emas */}
        <div
          className="h-1 w-full"
          style={{
            background:
              'repeating-linear-gradient(90deg, #7F1D1D 0px, #7F1D1D 36px, #B45309 36px, #B45309 44px, #292524 44px, #292524 52px)',
          }}
        />

        <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="min-h-[68px] py-2 flex items-center justify-between gap-3">
            {/* Kop Instansi Resmi (Logo KPU Tanpa Latar Putih + Kop 3 Baris) */}
            <Link
              href="/"
              className="flex items-center gap-3 min-w-0 group"
              onClick={handleNavClick}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo-kpu.png"
                alt="Logo Komisi Pemilihan Umum Kabupaten Gorontalo"
                className="w-11 h-11 sm:w-12 sm:h-12 object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.35)] shrink-0"
              />
              <div className="min-w-0 leading-tight">
                <span className="uppercase text-[10px] sm:text-[11px] font-medium tracking-[0.06em] text-white/95 block truncate">
                  KOMISI PEMILIHAN UMUM
                </span>
                <span className="uppercase text-xs sm:text-[14px] font-extrabold tracking-[0.04em] text-[#FDE68A] block truncate mt-0.5">
                  KABUPATEN GORONTALO
                </span>
                <span className="text-[9.5px] sm:text-[10.5px] text-[#D6D3D1] block truncate mt-0.5">
                  Jl. Katili Dulanimo Kel. Kayumerah Kec. Limboto
                </span>
              </div>
            </Link>

            {/* Navigasi Horizontal Desktop */}
            <nav
              aria-label="Navigasi utama"
              className="hidden lg:flex items-center gap-1"
            >
              {PRIMARY_NAV.map((item) => {
                const Icon = item.icon;
                const active = isActivePath(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={handleNavClick}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#7F1D1D] text-white border border-[#B45309]/60 shadow-xs'
                        : 'text-[#E7E5E4] hover:bg-[#292524] hover:text-white border border-transparent'
                    }`}
                  >
                    <Icon className="w-4 h-4" strokeWidth={1.75} />
                    <span>{item.label}</span>
                  </Link>
                );
              })}

              <span className="w-px h-6 bg-[#44403C] mx-1.5" aria-hidden="true" />

              {SECONDARY_NAV.map((item) => {
                const Icon = item.icon;
                const active = isActivePath(item.href);
                const isPanelAlert = item.href === '/panel' && hasPendingPlans;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={handleNavClick}
                    title={
                      isPanelAlert
                        ? `Ada ${effectivePendingPlans} rencana kunjungan baru yang menunggu konfirmasi`
                        : undefined
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-all border ${
                      isPanelAlert
                        ? 'sigap-panel-alert'
                        : active
                          ? 'bg-[#B45309] text-white border-[#D97706]'
                          : 'text-[#FDE68A] hover:bg-[#292524] border-[#44403C]'
                    }`}
                  >
                    {isPanelAlert ? (
                      <span className="relative flex h-2.5 w-2.5 shrink-0">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#FDE68A] opacity-85" />
                        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#FBBF24]" />
                      </span>
                    ) : (
                      <Icon className="w-3.5 h-3.5" strokeWidth={1.75} />
                    )}
                    <span className="relative z-10">{item.label}</span>
                    {isPanelAlert && (
                      <span className="relative z-10 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-[#FEF3C7] text-[#7F1D1D] text-[10px] font-extrabold leading-none shadow-xs">
                        {effectivePendingPlans}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>

            {/* Tombol Menu Tambahan Mobile (Cek Tiket, Panel Internal, Privasi) */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className={`lg:hidden relative inline-flex items-center justify-center w-10 h-10 rounded-lg border shrink-0 cursor-pointer transition-all ${
                hasPendingPlans
                  ? 'bg-[#7F1D1D] text-white border-[#F59E0B] shadow-[0_0_12px_rgba(217,119,6,0.45)]'
                  : 'bg-[#292524] hover:bg-[#44403C] text-[#FAF9F6] border-[#44403C]'
              }`}
              aria-label={
                mobileMenuOpen
                  ? 'Tutup menu'
                  : hasPendingPlans
                    ? `Buka menu lainnya — ${effectivePendingPlans} rencana kunjungan baru`
                    : 'Buka menu lainnya'
              }
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" strokeWidth={1.75} />
              ) : (
                <Menu className="w-5 h-5" strokeWidth={1.75} />
              )}
              {hasPendingPlans && !mobileMenuOpen && (
                <span className="absolute -top-1.5 -right-1.5 flex items-center justify-center min-w-[20px] h-5 px-1 rounded-full bg-[#F59E0B] text-[#1C1917] text-[10px] font-extrabold border-2 border-[#1C1917]">
                  <span className="animate-ping absolute inset-0 rounded-full bg-[#FBBF24] opacity-75" />
                  <span className="relative">{effectivePendingPlans}</span>
                </span>
              )}
            </button>
          </div>

          {/* Menu Laci Dropdown Khusus Mobile */}
          {mobileMenuOpen && (
            <div className="lg:hidden pb-4 pt-2 border-t border-[#292524] space-y-2">
              <div className="grid grid-cols-2 gap-2">
                {SECONDARY_NAV.map((item) => {
                  const Icon = item.icon;
                  const active = isActivePath(item.href);
                  const isPanelAlert = item.href === '/panel' && hasPendingPlans;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={handleNavClick}
                      className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-xs font-semibold border ${
                        isPanelAlert
                          ? 'sigap-panel-alert'
                          : active
                            ? 'bg-[#7F1D1D] text-white border-[#B45309]'
                            : 'bg-[#292524] text-[#FAF9F6] border-[#44403C]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 relative z-10">
                        {isPanelAlert ? (
                          <span className="relative flex h-2.5 w-2.5 shrink-0">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#FDE68A] opacity-85" />
                            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#FBBF24]" />
                          </span>
                        ) : (
                          <Icon
                            className="w-4 h-4 text-[#FDE68A]"
                            strokeWidth={1.75}
                          />
                        )}
                        <span>{item.label}</span>
                      </span>
                      {isPanelAlert && (
                        <span className="relative z-10 inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-[#FEF3C7] text-[#7F1D1D] text-[10px] font-extrabold">
                          {effectivePendingPlans}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>

              <div className="flex items-center justify-between pt-1 px-1 text-[11px] text-[#D6D3D1]">
                <span>SIGAP TAMU — KPU Kab. Gorontalo</span>
                <Link
                  href="/privasi"
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-[#FDE68A] underline"
                >
                  Kebijakan Privasi
                </Link>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Banner Sub-Halaman (Untuk halaman selain Dashboard utama) */}
      {!hidePageBanner && !isHome && (
        <section className="no-print bg-white border-b border-[#E7E5E4]">
          <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1 max-w-2xl">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#7F1D1D]">
                  {eyebrow}
                </p>
                <h1 className="font-heading text-xl sm:text-2xl font-bold text-[#1C1917]">
                  {title}
                </h1>
                <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
                  {description}
                </p>
              </div>

              <Link
                href="/"
                className="sigap-btn-secondary text-xs self-start sm:self-center shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Kembali ke Dashboard</span>
              </Link>
            </div>

            {/* Indikator Tahapan Wizard Horizontal (Responsif HP & Desktop) */}
            {steps && steps.length > 0 && (
              <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
                {steps.map((step) => {
                  const completed = currentStep > step.number;
                  const active = currentStep === step.number;
                  return (
                    <li
                      key={step.number}
                      className={`flex items-center gap-3 px-3.5 py-2.5 rounded-lg border transition-colors ${
                        active
                          ? 'bg-[#FDF2F2] border-[#7F1D1D] text-[#1C1917]'
                          : completed
                            ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]'
                            : 'bg-[#FAF9F6] border-[#E7E5E4] text-[#78716C]'
                      }`}
                    >
                      <span
                        className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                          completed
                            ? 'bg-[#15803D] text-white'
                            : active
                              ? 'bg-[#7F1D1D] text-white'
                              : 'bg-[#E7E5E4] text-[#57534E]'
                        }`}
                      >
                        {completed ? (
                          <Check className="w-4 h-4" strokeWidth={2.25} />
                        ) : (
                          step.number
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold leading-tight truncate">
                          {step.title}
                        </p>
                        {step.subtitle && (
                          <p className="text-[11px] opacity-80 truncate mt-0.5">
                            {step.subtitle}
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}

            {sidebarNote && (
              <div className="rounded-lg bg-[#FAF9F6] border border-[#E7E5E4] px-3.5 py-2.5 flex items-start gap-2 text-xs text-[#57534E]">
                <Info
                  className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5"
                  strokeWidth={1.75}
                />
                <p className="leading-relaxed">{sidebarNote}</p>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Kanvas Konten Utama */}
      <main className="flex-1 w-full">
        <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7">
          {children}
        </div>
      </main>

      {/* Footer Resmi Desktop & Mobile */}
      <footer className="no-print border-t border-[#E7E5E4] bg-[#F5F5F4] text-[#57534E] mt-8">
        <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
          <div className="space-y-0.5">
            <p className="font-bold text-[#1C1917]">
              SIGAP TAMU — Komisi Pemilihan Umum Kabupaten Gorontalo
            </p>
            <p className="text-[11px] text-[#78716C]">
              Jl. Katili Dulanimo Kel. Kayumerah Kec. Limboto • Data pengunjung
              dilindungi untuk keperluan administrasi pelayanan kantor.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
            <Link
              href="/tiket"
              onClick={handleNavClick}
              className="hover:text-[#7F1D1D] transition-colors"
            >
              Cek Tiket
            </Link>
            <Link
              href="/privasi"
              onClick={handleNavClick}
              className="hover:text-[#7F1D1D] transition-colors"
            >
              Kebijakan Privasi
            </Link>
            <Link
              href="/panel"
              onClick={handleNavClick}
              className="inline-flex items-center gap-1.5 hover:text-[#7F1D1D] transition-colors"
            >
              <span>Panel Internal</span>
              {hasPendingPlans && (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-[#7F1D1D] text-white text-[10px] font-bold leading-none">
                  {effectivePendingPlans} rencana
                </span>
              )}
            </Link>
          </div>
        </div>
      </footer>

      {/* Navigasi Bawah Khusus Handphone (Thumb-Friendly) */}
      <nav
        aria-label="Navigasi cepat seluler"
        className="no-print lg:hidden fixed bottom-0 inset-x-0 z-50 bg-white/95 backdrop-blur-md border-t border-[#E7E5E4] shadow-[0_-2px_10px_rgba(28,25,23,0.08)]"
      >
        <div className="grid grid-cols-4 h-16">
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            const active = isActivePath(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={handleNavClick}
                className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors relative ${
                  active ? 'text-[#7F1D1D]' : 'text-[#78716C]'
                }`}
              >
                {active && (
                  <span className="absolute top-0 inset-x-4 h-0.5 bg-[#7F1D1D] rounded-b" />
                )}
                <Icon className="w-5 h-5" strokeWidth={active ? 2.1 : 1.75} />
                <span>{item.mobileLabel}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
