'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  BookOpenCheck,
  Building2,
  Calendar,
  CalendarCheck,
  Clock,
  Filter,
  RefreshCw,
  Star,
  UserCheck,
  Users,
} from 'lucide-react';
import { SplitLayoutShell } from '@/components/SplitLayoutShell';
import { OfficialAvatar } from '@/components/OfficialAvatar';
import { PublicDashboardCharts } from '@/components/PublicDashboardCharts';
import { fetchPublicStatus } from '@/lib/gas-api';
import { LEADER_STATUS_META } from '@/lib/formatters';
import type {
  LeaderPresenceStatus,
  OfficialRecord,
  PublicDashboardStats,
  PublicStatusResponse,
} from '@/types/sigap';

function getDefaultDateRange(): { from: string; to: string } {
  const now = new Date();
  const past = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
  return { from: fmt(past), to: fmt(now) };
}

function getWitaClockInfo(): {
  dateLabel: string;
  timeLabel: string;
  isServiceOpen: boolean;
} {
  const now = new Date();
  const dateLabel = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Makassar',
  }).format(now);

  const timeParts = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Makassar',
  }).formatToParts(now);

  const hour = Number(timeParts.find((p) => p.type === 'hour')?.value || 0);
  const minute = timeParts.find((p) => p.type === 'minute')?.value || '00';
  const weekdayShort = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    timeZone: 'Asia/Makassar',
  }).format(now);

  const isWeekday = !['Sat', 'Sun'].includes(weekdayShort);
  const isServiceOpen = isWeekday && hour >= 8 && hour < 16;

  return {
    dateLabel,
    timeLabel: `${String(hour).padStart(2, '0')}:${minute} WITA`,
    isServiceOpen,
  };
}

function getOfficialTargetParam(off: OfficialRecord): string {
  return off.id_pejabat.toUpperCase() === 'PIM-01'
    ? 'Pimpinan Instansi'
    : `${off.nama_pejabat} (${off.jabatan})`;
}

const FALLBACK_STATS: PublicDashboardStats = {
  rentang_dari: '',
  rentang_sampai: '',
  total_kunjungan: 0,
  jam_tersibuk: '—',
  hari_tersibuk: '—',
  pejabat_hadir: 0,
  total_pejabat: 0,
  rata_rata_survei: 0,
  jumlah_responden_survei: 0,
  tren_mingguan: [],
  per_kategori: {},
  per_tujuan: [],
  per_jam: [],
  per_hari: [
    { hari: 'Senin', jumlah: 0 },
    { hari: 'Selasa', jumlah: 0 },
    { hari: 'Rabu', jumlah: 0 },
    { hari: 'Kamis', jumlah: 0 },
    { hari: 'Jumat', jumlah: 0 },
  ],
};

type PresenceFilter = 'ALL' | LeaderPresenceStatus;

export default function DashboardHomePage() {
  const defaultRange = getDefaultDateRange();
  const [dateFrom, setDateFrom] = useState(defaultRange.from);
  const [dateTo, setDateTo] = useState(defaultRange.to);
  const [presenceFilter, setPresenceFilter] = useState<PresenceFilter>('ALL');

  const [clock, setClock] = useState<{
    dateLabel: string;
    timeLabel: string;
    isServiceOpen: boolean;
  } | null>(null);

  const [data, setData] = useState<PublicStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const syncClock = () => setClock(getWitaClockInfo());
    syncClock();
    const timer = setInterval(syncClock, 30000);
    return () => clearInterval(timer);
  }, []);

  const loadDashboard = useCallback(async (from: string, to: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchPublicStatus({ start_date: from, end_date: to });
      setData(res.data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal memuat statistik kunjungan dan kehadiran pimpinan.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard(dateFrom, dateTo);
    const interval = setInterval(() => {
      void loadDashboard(dateFrom, dateTo);
    }, 90000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleApplyFilter = (e: FormEvent) => {
    e.preventDefault();
    void loadDashboard(dateFrom, dateTo);
  };

  const dashboardOfficials = (data?.daftar_pejabat || []).filter(
    (o) => o.tampil_dashboard !== false
  );
  const dashboardPresentCount = dashboardOfficials.filter(
    (o) => o.status_kehadiran === 'ADA_DI_KANTOR'
  ).length;

  const filteredOfficials =
    presenceFilter === 'ALL'
      ? dashboardOfficials
      : dashboardOfficials.filter((o) => o.status_kehadiran === presenceFilter);

  const stats: PublicDashboardStats = data?.statistik_publik || {
    ...FALLBACK_STATS,
    rentang_dari: dateFrom,
    rentang_sampai: dateTo,
    total_kunjungan: data?.ringkasan_hari_ini?.total_tamu || 0,
    pejabat_hadir: dashboardPresentCount,
    total_pejabat: dashboardOfficials.length,
  };

  const dateFilterForm = (
    <form
      onSubmit={handleApplyFilter}
      className="grid grid-cols-2 sm:flex sm:flex-nowrap items-end gap-2 w-full lg:w-auto"
    >
      <div className="space-y-0.5">
        <label
          htmlFor="filter_dari"
          className="block text-[10px] font-bold uppercase tracking-wider text-[#78716C]"
        >
          Dari
        </label>
        <input
          id="filter_dari"
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          className="w-full text-xs border border-[#D6D3D1] rounded-lg px-2.5 py-1.5 bg-[#FAF9F6] text-[#1C1917] focus:outline-none focus:border-[#7F1D1D]"
        />
      </div>

      <div className="space-y-0.5">
        <label
          htmlFor="filter_sampai"
          className="block text-[10px] font-bold uppercase tracking-wider text-[#78716C]"
        >
          Sampai
        </label>
        <input
          id="filter_sampai"
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          className="w-full text-xs border border-[#D6D3D1] rounded-lg px-2.5 py-1.5 bg-[#FAF9F6] text-[#1C1917] focus:outline-none focus:border-[#7F1D1D]"
        />
      </div>

      <div className="col-span-2 sm:col-span-1 flex items-center gap-2">
        <button
          type="submit"
          disabled={loading}
          className="sigap-btn-primary text-xs py-1.5 px-3.5 flex-1 sm:flex-none"
        >
          <Filter className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>Terapkan</span>
        </button>

        <button
          type="button"
          onClick={() => void loadDashboard(dateFrom, dateTo)}
          disabled={loading}
          className="sigap-btn-secondary text-xs py-1.5 px-2.5 shrink-0"
          title="Muat ulang data terbaru"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
            strokeWidth={1.75}
          />
        </button>
      </div>
    </form>
  );

  return (
    <SplitLayoutShell
      title="SIGAP TAMU"
      description="Sistem Informasi Gerbang Administrasi Pelayanan Tamu"
      hidePageBanner
    >
      <div className="space-y-6">
        {/* Bagian 1: Command Hero Eksekutif + Jam WITA Live + 3 Kartu Aksi Cepat */}
        <section className="relative rounded-xl overflow-hidden bg-gradient-to-br from-[#7F1D1D] via-[#6B1616] to-[#292524] text-white border border-[#B45309]/50 shadow-[0_6px_24px_rgba(28,25,23,0.14)]">
          {/* Pola Geometris Halus Bertema Kerawang (Subtle Brass Accent) */}
          <div
            aria-hidden="true"
            className="absolute inset-0 opacity-[0.07] pointer-events-none"
            style={{
              backgroundImage:
                'radial-gradient(#FDE68A 1px, transparent 1px), radial-gradient(#FDE68A 1px, transparent 1px)',
              backgroundSize: '24px 24px',
              backgroundPosition: '0 0, 12px 12px',
            }}
          />

          <div className="relative p-5 sm:p-7 lg:p-8 space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
              <div className="space-y-2 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-[0.14em] px-2.5 py-0.5 rounded bg-black/25 text-[#FDE68A] border border-[#D97706]/45">
                    SIGAP TAMU
                  </span>
                  {clock && (
                    <span
                      className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded border ${
                        clock.isServiceOpen
                          ? 'bg-[#15803D]/25 text-[#DCFCE7] border-[#4ADE80]/40'
                          : 'bg-[#B45309]/30 text-[#FEF3C7] border-[#FBBF24]/40'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          clock.isServiceOpen ? 'bg-[#4ADE80]' : 'bg-[#FBBF24]'
                        }`}
                      />
                      <span>
                        {clock.isServiceOpen
                          ? 'Jam Layanan Aktif (08.00–16.00 WITA)'
                          : 'Jam Layanan: Senin–Jumat 08.00–16.00 WITA'}
                      </span>
                    </span>
                  )}
                </div>

                <h1 className="font-heading text-xl sm:text-2xl lg:text-[28px] font-bold text-white leading-snug">
                  Selamat Datang di Sistem Informasi Gerbang Administrasi
                  Pelayanan Tamu
                </h1>
                <p className="text-xs sm:text-sm text-[#FAF9F6]/85 leading-relaxed">
                  Periksa ketersediaan pimpinan di bawah ini, lalu pilih layanan
                  kunjungan yang Anda perlukan agar penerimaan tamu tercatat secara
                  tertib dan transparan.
                </p>
              </div>

              {/* Jam & Tanggal Live WITA */}
              {clock && (
                <div className="rounded-lg bg-black/25 border border-white/15 px-4 py-3 flex sm:flex-col items-center sm:items-end justify-between gap-1 shrink-0">
                  <p className="font-heading text-lg sm:text-xl font-bold text-[#FDE68A] tracking-tight">
                    {clock.timeLabel}
                  </p>
                  <p className="text-[11px] sm:text-xs text-[#E7E5E4]">
                    {clock.dateLabel}
                  </p>
                </div>
              )}
            </div>

            {/* 3 Kartu Aksi Cepat (Mobile 1 Kolom, Tablet/Desktop 3 Kolom) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Link
                href="/buku-tamu"
                className="group rounded-lg bg-white text-[#1C1917] p-4 border border-[#FDE68A] shadow-sm hover:shadow-md transition-all flex items-center gap-3.5"
              >
                <div className="w-11 h-11 rounded-lg bg-[#FDF2F2] border border-[#F8D7DA] text-[#7F1D1D] flex items-center justify-center shrink-0">
                  <BookOpenCheck className="w-5 h-5" strokeWidth={1.75} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-[#7F1D1D] leading-tight">
                    Daftar Hadir Tamu
                  </p>
                  <p className="text-[11.5px] text-[#57534E] mt-0.5 leading-snug">
                    Sudah di kantor? Isi buku tamu &amp; swafoto
                  </p>
                </div>
                <ArrowRight
                  className="w-4 h-4 text-[#7F1D1D] shrink-0 transition-transform group-hover:translate-x-0.5"
                  strokeWidth={2}
                />
              </Link>

              <Link
                href="/rencana-kunjungan"
                className="group rounded-lg bg-white/12 hover:bg-white/18 text-white p-4 border border-white/20 transition-all flex items-center gap-3.5"
              >
                <div className="w-11 h-11 rounded-lg bg-black/25 border border-white/15 text-[#FDE68A] flex items-center justify-center shrink-0">
                  <CalendarCheck className="w-5 h-5" strokeWidth={1.75} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-white leading-tight">
                    Rencana Kunjungan
                  </p>
                  <p className="text-[11.5px] text-[#FAF9F6]/80 mt-0.5 leading-snug">
                    Jadwalkan kunjungan sebelum tiba di kantor
                  </p>
                </div>
                <ArrowRight
                  className="w-4 h-4 text-[#FDE68A] shrink-0 transition-transform group-hover:translate-x-0.5"
                  strokeWidth={2}
                />
              </Link>

              <Link
                href="/survei"
                className="group rounded-lg bg-white/12 hover:bg-white/18 text-white p-4 border border-white/20 transition-all flex items-center gap-3.5"
              >
                <div className="w-11 h-11 rounded-lg bg-black/25 border border-white/15 text-[#FDE68A] flex items-center justify-center shrink-0">
                  <Star className="w-5 h-5" strokeWidth={1.75} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-white leading-tight">
                    Survei Kepuasan
                  </p>
                  <p className="text-[11.5px] text-[#FAF9F6]/80 mt-0.5 leading-snug">
                    Nilai pelayanan &amp; selesai kunjungan
                  </p>
                </div>
                <ArrowRight
                  className="w-4 h-4 text-[#FDE68A] shrink-0 transition-transform group-hover:translate-x-0.5"
                  strokeWidth={2}
                />
              </Link>
            </div>
          </div>
        </section>

        {error && (
          <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-4 flex items-start gap-2.5 text-sm text-[#991B1B]">
            <AlertCircle
              className="w-4 h-4 shrink-0 mt-0.5 text-[#B91C1C]"
              strokeWidth={1.75}
            />
            <span>{error}</span>
          </div>
        )}

        {/* Bagian 2: Strip 4 KPI Ringkas (2x2 di HP, 4 Kolom di Desktop) */}
        <section
          aria-label="Indikator utama layanan"
          className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
        >
          <div className="sigap-card p-4 flex items-center gap-3">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-lg bg-[#FDF2F2] border border-[#F8D7DA] flex items-center justify-center shrink-0">
              <Users className="w-5 h-5 text-[#7F1D1D]" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <p className="font-heading text-lg sm:text-2xl font-bold text-[#1C1917] leading-tight">
                {loading ? '...' : stats.total_kunjungan}
              </p>
              <p className="text-[11px] sm:text-xs text-[#78716C] truncate">
                Total Kunjungan
              </p>
            </div>
          </div>

          <div className="sigap-card p-4 flex items-center gap-3">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] flex items-center justify-center shrink-0">
              <UserCheck className="w-5 h-5 text-[#15803D]" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <p className="font-heading text-lg sm:text-2xl font-bold text-[#1C1917] leading-tight">
                {loading
                  ? '...'
                  : `${dashboardPresentCount}/${dashboardOfficials.length}`}
              </p>
              <p className="text-[11px] sm:text-xs text-[#78716C] truncate">
                Pimpinan Hadir
              </p>
            </div>
          </div>

          <div className="sigap-card p-4 flex items-center gap-3">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5 text-[#B45309]" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <p className="font-heading text-base sm:text-xl font-bold text-[#1C1917] leading-tight truncate">
                {loading
                  ? '...'
                  : `${stats.jam_tersibuk} • ${stats.hari_tersibuk}`}
              </p>
              <p className="text-[11px] sm:text-xs text-[#78716C] truncate">
                Waktu Tersibuk
              </p>
            </div>
          </div>

          <div className="sigap-card p-4 flex items-center gap-3">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] flex items-center justify-center shrink-0">
              <Star
                className="w-5 h-5 text-[#B45309] fill-[#D97706]"
                strokeWidth={1.75}
              />
            </div>
            <div className="min-w-0">
              <p className="font-heading text-lg sm:text-2xl font-bold text-[#1C1917] leading-tight">
                {loading
                  ? '...'
                  : stats.rata_rata_survei > 0
                    ? `${stats.rata_rata_survei.toFixed(1)}/5`
                    : `${data?.ringkasan_hari_ini?.total_tamu || 0}`}
              </p>
              <p className="text-[11px] sm:text-xs text-[#78716C] truncate">
                {stats.rata_rata_survei > 0
                  ? `Kepuasan (${stats.jumlah_responden_survei})`
                  : 'Tamu Hari Ini'}
              </p>
            </div>
          </div>
        </section>

        {/* Bagian 3: Direktori Kehadiran Pimpinan & Pejabat Hari Ini + Aksi 1-Klik */}
        <section className="sigap-card overflow-hidden">
          <div className="p-4 sm:p-5 bg-white border-b border-[#E7E5E4] space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#FDF2F2] border border-[#F8D7DA] flex items-center justify-center shrink-0">
                  <Building2
                    className="w-4 h-4 text-[#7F1D1D]"
                    strokeWidth={1.75}
                  />
                </div>
                <div>
                  <h2 className="font-heading text-base sm:text-lg font-bold text-[#1C1917] leading-tight">
                    Kehadiran Pimpinan &amp; Pejabat Hari Ini
                  </h2>
                  <p className="text-[11.5px] text-[#78716C]">
                    Pilih pejabat langsung untuk mengajukan daftar hadir atau
                    jadwal kunjungan.
                  </p>
                </div>
              </div>

              {clock && (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full bg-[#FAF9F6] text-[#44403C] border border-[#E7E5E4] self-start sm:self-center shrink-0">
                  <Calendar className="w-3.5 h-3.5 text-[#7F1D1D]" />
                  <span>{clock.dateLabel}</span>
                </span>
              )}
            </div>

            {/* Filter Status Cepat (Scroll Horizontal Halus di HP) */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {(
                [
                  { key: 'ALL', label: `Semua (${dashboardOfficials.length})` },
                  { key: 'ADA_DI_KANTOR', label: 'Ada' },
                  { key: 'SEDANG_RAPAT', label: 'Sedang Rapat' },
                  { key: 'DINAS_LUAR', label: 'Dinas Luar' },
                  { key: 'TIDAK_DI_TEMPAT', label: 'Tidak di Tempat' },
                ] as Array<{ key: PresenceFilter; label: string }>
              ).map((pill) => (
                <button
                  key={pill.key}
                  type="button"
                  onClick={() => setPresenceFilter(pill.key)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold border whitespace-nowrap transition-colors cursor-pointer ${
                    presenceFilter === pill.key
                      ? 'bg-[#1C1917] text-white border-[#1C1917]'
                      : 'bg-[#FAF9F6] text-[#57534E] border-[#E7E5E4] hover:bg-[#F5F5F4]'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-4 sm:p-5 space-y-4">
            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <div
                    key={i}
                    className="h-32 rounded-lg bg-[#F5F5F4] animate-pulse"
                  />
                ))}
              </div>
            ) : filteredOfficials.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#78716C]">
                Tidak ada pejabat dengan status kehadiran tersebut saat ini.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {filteredOfficials.map((off) => {
                  const meta =
                    LEADER_STATUS_META[off.status_kehadiran] ||
                    LEADER_STATUS_META.ADA_DI_KANTOR;
                  const isPrimary = off.id_pejabat.toUpperCase() === 'PIM-01';
                  const encodedTarget = encodeURIComponent(
                    getOfficialTargetParam(off)
                  );

                  return (
                    <article
                      key={off.id_pejabat}
                      className={`rounded-lg border p-4 flex flex-col justify-between gap-3.5 transition-shadow hover:shadow-sm ${
                        isPrimary
                          ? 'border-[#B45309]/55 bg-[#FFFDF9]'
                          : 'border-[#E7E5E4] bg-[#FAF9F6]'
                      }`}
                    >
                      <div className="flex items-start gap-3.5 sm:gap-4">
                        <OfficialAvatar
                          name={off.nama_pejabat}
                          photoUrl={off.url_foto_pejabat}
                          driveFileId={off.drive_foto_pejabat_id}
                          size="xl"
                        />

                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-sm font-bold text-[#1C1917] leading-snug">
                              {off.nama_pejabat}
                            </h3>
                            <span
                              className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border shrink-0 ${meta.badgeBg} ${meta.badgeText} ${meta.badgeBorder}`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${meta.dotColor}`}
                              />
                              {meta.shortLabel}
                            </span>
                          </div>

                          <p className="text-xs font-medium text-[#57534E] leading-relaxed">
                            {off.jabatan}
                          </p>

                          {off.nip_pejabat && (
                            <p className="text-[11px] text-[#78716C]">
                              NIP. {off.nip_pejabat}
                            </p>
                          )}
                        </div>
                      </div>

                      {off.keterangan_publik &&
                        off.status_kehadiran !== 'ADA_DI_KANTOR' && (
                          <p className="text-xs text-[#57534E] bg-white border border-[#E7E5E4] rounded-lg px-3 py-2 leading-relaxed">
                            {off.keterangan_publik}
                          </p>
                        )}

                      {/* Tombol Aksi 1-Klik Langsung dari Kartu Pejabat */}
                      <div className="pt-2.5 border-t border-[#E7E5E4]/80 grid grid-cols-2 gap-2">
                        <Link
                          href={`/buku-tamu?tujuan=${encodedTarget}`}
                          className="inline-flex items-center justify-center gap-1.5 text-[11.5px] font-semibold py-1.5 px-2.5 rounded-lg bg-[#FDF2F2] hover:bg-[#7F1D1D] text-[#7F1D1D] hover:text-white border border-[#F8D7DA] transition-colors"
                        >
                          <BookOpenCheck className="w-3.5 h-3.5" strokeWidth={1.75} />
                          <span>Daftar Hadir</span>
                        </Link>
                        <Link
                          href={`/rencana-kunjungan?tujuan=${encodedTarget}`}
                          className="inline-flex items-center justify-center gap-1.5 text-[11.5px] font-semibold py-1.5 px-2.5 rounded-lg bg-white hover:bg-[#F5F5F4] text-[#44403C] border border-[#D6D3D1] transition-colors"
                        >
                          <CalendarCheck className="w-3.5 h-3.5" strokeWidth={1.75} />
                          <span>Jadwalkan</span>
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {/* Strip Ringkasan Lobi Hari Ini */}
            {data?.ringkasan_hari_ini && !loading && (
              <div className="pt-3 border-t border-[#E7E5E4] flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[#57534E]">
                <span>
                  Tamu hari ini:{' '}
                  <strong className="text-[#1C1917]">
                    {data.ringkasan_hari_ini.total_tamu}
                  </strong>
                </span>
                <span>
                  Menunggu konfirmasi:{' '}
                  <strong className="text-[#B45309]">
                    {data.ringkasan_hari_ini.menunggu_konfirmasi}
                  </strong>
                </span>
                <span>
                  Sedang bertamu:{' '}
                  <strong className="text-[#15803D]">
                    {data.ringkasan_hari_ini.sedang_bertamu}
                  </strong>
                </span>
                {typeof data.ringkasan_hari_ini.rencana_hari_ini === 'number' && (
                  <span>
                    Rencana hari ini:{' '}
                    <strong className="text-[#7F1D1D]">
                      {data.ringkasan_hari_ini.rencana_hari_ini}
                    </strong>
                  </span>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Bagian 4: Panel Analitik Kunjungan Ber-Tab (Ringkas & Responsif) */}
        <PublicDashboardCharts stats={stats} filterSlot={dateFilterForm} />
      </div>
    </SplitLayoutShell>
  );
}
