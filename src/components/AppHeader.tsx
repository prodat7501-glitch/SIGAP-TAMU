'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Building2, ClipboardCheck, ShieldCheck, Ticket } from 'lucide-react';

const NAV_ITEMS = [
  { href: '/', label: 'Buku Tamu', icon: ClipboardCheck },
  { href: '/tiket', label: 'Cek Tiket & Check-Out', icon: Ticket },
  { href: '/panel', label: 'Panel Internal', icon: ShieldCheck },
];

export function AppHeader() {
  const pathname = usePathname();

  return (
    <header className="no-print sticky top-0 z-40 bg-[#1C1917] text-[#FAF9F6] border-b-2 border-[#B45309]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 group min-w-0">
            <div className="w-10 h-10 rounded-lg bg-[#7F1D1D] border border-[#B45309]/60 flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5 text-[#FEF3C7]" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-heading text-base sm:text-lg font-bold tracking-tight text-white">
                  SIGAP TAMU
                </span>
                <span className="hidden sm:inline-block text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-[#292524] text-[#D97706] border border-[#44403C]">
                  Layanan Resmi
                </span>
              </div>
              <p className="text-[11px] text-[#D6D3D1] truncate">
                Sistem Informasi Gerbang Administrasi Pelayanan Tamu
              </p>
            </div>
          </Link>

          <nav aria-label="Navigasi utama" className="hidden md:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === '/'
                  ? pathname === '/'
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[#7F1D1D] text-white border border-[#B45309]/50'
                      : 'text-[#E7E5E4] hover:bg-[#292524] hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" strokeWidth={1.75} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Navigasi Mobile */}
        <nav
          aria-label="Navigasi seluler"
          className="flex md:hidden items-center gap-1 pb-2.5 overflow-x-auto"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/'
                ? pathname === '/'
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#7F1D1D] text-white border border-[#B45309]/50'
                    : 'bg-[#292524] text-[#E7E5E4] hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
