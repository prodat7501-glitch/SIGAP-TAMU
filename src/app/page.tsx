'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Calendar,
  Clock,
  Filter,
  RefreshCw,
  UserCheck,
  Users,
} from 'lucide-react';
import { SplitLayoutShell } from '@/components/SplitLayoutShell';
import { OfficialAvatar } from '@/components/OfficialAvatar';
import { PublicDashboardCharts } from '@/components/PublicDashboardCharts';
import { fetchPublicStatus } from '@/lib/gas-api';
import {
  formatIndonesianDateTime,
  LEADER_STATUS_META,
} from '@/lib/formatters';
import type { PublicDashboardStats, PublicStatusResponse } from '@/types/sigap';

function getDefaultDateRange(): { from: string; to: string } {
  const now = new Date();
  const past = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
  return { from: fmt(past), to: fmt(now) };
}

function formatTodayLabel(): string {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date());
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
  per_kategori: {
    AUDIENSI_PIMPINAN: 0,
    KOORDINASI_DINAS: 0,
    LAYANAN_ADMINISTRASI: 0,
    LAINNYA: 0,
  },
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

export default function DashboardHomePage() {
  const defaultRange = getDefaultDateRange();
  const [dateFrom, setDateFrom] = useState(defaultRange.from);
  const [dateTo, setDateTo] = useState(defaultRange.to);

  const [data, setData] = useState<PublicStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

  const stats: PublicDashboardStats = data?.statistik_publik || {
    ...FALLBACK_STATS,
    rentang_dari: dateFrom,
    rentang_sampai: dateTo,
    total_kunjungan: data?.ringkasan_hari_ini?.total_tamu || 0,
    pejabat_hadir: (data?.daftar_pejabat || []).filter(
      (o) => o.status_kehadiran === 'ADA_DI_KANTOR'
    ).length,
    total_pejabat: (data?.daftar_pejabat || []).length,
  };

  const pimpinan = data?.pimpinan;
  const pimpinanStatusMeta =
    LEADER_STATUS_META[pimpinan?.status_kehadiran || 'ADA_DI_KANTOR'] ||
    LEADER_STATUS_META.ADA_DI_KANTOR;

  return (
    <SplitLayoutShell
      eyebrow="KPU KABUPATEN GORONTALO"
      title="SIGAP TAMU"
      description="Selamat datang di Layanan Buku Tamu Digital. Silakan periksa ketersediaan pimpinan dan pilih layanan di bawah ini agar kunjungan Anda tercatat dengan tertib."
      showServiceCards
    >
      <div className="space-y-6">
        {/* Header Dashboard & Filter Rentang Tanggal */}
        <section className="flex flex-col xl:flex-row xl:items-end justify-between gap-4 border-b border-[#E7E5E4] pb-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#7F1D1D]">
              RINGKASAN
            </p>
            <h2 className="font-heading text-2xl font-bold text-[#1C1917] mt-0.5">
              Statistik Kunjungan
            </h2>
            <p className="text-xs sm:text-sm text-[#57534E] mt-1">
              Data ringkasan kunjungan publik dan ketersediaan pimpinan instansi secara
              langsung.
            </p>
          </div>

          <form
            onSubmit={handleApplyFilter}
            className="flex flex-wrap sm:flex-nowrap items-end gap-2 bg-white border border-[#E7E5E4] rounded-lg p-2.5 shadow-[0_1px_2px_rgba(28,25,23,0.05)] shrink-0"
          >
            <div className="space-y-1">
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
                className="text-xs border border-[#D6D3D1] rounded-lg px-2.5 py-1.5 bg-[#FAF9F6] text-[#1C1917] focus:outline-none focus:border-[#7F1D1D]"
              />
            </div>

            <div className="space-y-1">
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
                className="text-xs border border-[#D6D3D1] rounded-lg px-2.5 py-1.5 bg-[#FAF9F6] text-[#1C1917] focus:outline-none focus:border-[#7F1D1D]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="sigap-btn-primary text-xs py-1.5 px-3.5"
            >
              <Filter className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Terapkan</span>
            </button>

            <button
              type="button"
              onClick={() => void loadDashboard(dateFrom, dateTo)}
              disabled={loading}
              className="sigap-btn-secondary text-xs py-1.5 px-2.5"
              title="Muat ulang data terbaru"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
                strokeWidth={1.75}
              />
            </button>
          </form>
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

        {/* Row 1: 4 Kartu KPI */}
        <section
          aria-label="Indikator utama kunjungan"
          className="grid grid-cols-2 lg:grid-cols-4 gap-3.5"
        >
          <div className="sigap-card p-4 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-lg bg-[#FDF2F2] border border-[#F8D7DA] flex items-center justify-center shrink-0">
              <Users className="w-5 h-5 text-[#7F1D1D]" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <p className="font-heading text-xl sm:text-2xl font-bold text-[#1C1917]">
                {loading ? '...' : stats.total_kunjungan}
              </p>
              <p className="text-xs text-[#78716C] truncate">Total Kunjungan</p>
            </div>
          </div>

          <div className="sigap-card p-4 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5 text-[#B45309]" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <p className="font-heading text-xl sm:text-2xl font-bold text-[#1C1917]">
                {loading ? '...' : stats.jam_tersibuk}
              </p>
              <p className="text-xs text-[#78716C] truncate">Jam Tersibuk</p>
            </div>
          </div>

          <div className="sigap-card p-4 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-lg bg-[#FDF2F2] border border-[#F8D7DA] flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5 text-[#7F1D1D]" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <p className="font-heading text-xl sm:text-2xl font-bold text-[#1C1917]">
                {loading ? '...' : stats.hari_tersibuk}
              </p>
              <p className="text-xs text-[#78716C] truncate">Hari Tersibuk</p>
            </div>
          </div>

          <div className="sigap-card p-4 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] flex items-center justify-center shrink-0">
              <UserCheck className="w-5 h-5 text-[#15803D]" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <p className="font-heading text-xl sm:text-2xl font-bold text-[#1C1917]">
                {loading
                  ? '...'
                  : `${stats.pejabat_hadir}/${stats.total_pejabat || 0}`}
              </p>
              <p className="text-xs text-[#78716C] truncate">
                Pejabat di Kantor Hari Ini
              </p>
            </div>
          </div>
        </section>

        {/* Row 2: Papan Kehadiran Pimpinan & Pejabat Hari Ini */}
        <section className="sigap-card overflow-hidden">
          <div className="px-5 py-4 bg-white border-b border-[#E7E5E4] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Building2 className="w-4 h-4 text-[#7F1D1D]" strokeWidth={1.75} />
              <h3 className="text-sm sm:text-base font-bold text-[#1C1917]">
                Kehadiran Pimpinan &amp; Pejabat Hari Ini
              </h3>
            </div>
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#FDF2F2] text-[#7F1D1D] border border-[#F8D7DA]">
              {formatTodayLabel()}
            </span>
          </div>

          <div className="p-5 space-y-4">
            {/* Sorotan Pimpinan Utama */}
            {pimpinan && !loading && (
              <div
                className={`rounded-lg border ${pimpinanStatusMeta.bannerBorder} border-l-4 ${pimpinanStatusMeta.bannerAccent} ${pimpinanStatusMeta.bannerBg} p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <OfficialAvatar
                    name={pimpinan.nama_pejabat}
                    photoUrl={pimpinan.url_foto_pejabat}
                    driveFileId={pimpinan.drive_foto_pejabat_id}
                    size="md"
                  />
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-heading text-base font-bold text-[#1C1917]">
                        {pimpinan.nama_pejabat}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${pimpinanStatusMeta.badgeBg} ${pimpinanStatusMeta.badgeText} ${pimpinanStatusMeta.badgeBorder}`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${pimpinanStatusMeta.dotColor}`}
                        />
                        {pimpinanStatusMeta.label}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-[#44403C]">
                      {pimpinan.keterangan_publik ||
                        pimpinanStatusMeta.defaultDescription}
                    </p>
                  </div>
                </div>
                {pimpinan.terakhir_diperbarui && (
                  <span className="text-[11px] text-[#78716C] shrink-0">
                    Diperbarui{' '}
                    {formatIndonesianDateTime(pimpinan.terakhir_diperbarui)}
                  </span>
                )}
              </div>
            )}

            {/* Grid Kartu Seluruh Pejabat */}
            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="h-20 rounded-lg bg-[#F5F5F4] animate-pulse"
                  />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                {(data?.daftar_pejabat || []).map((off) => {
                  const meta =
                    LEADER_STATUS_META[off.status_kehadiran] ||
                    LEADER_STATUS_META.ADA_DI_KANTOR;
                  return (
                    <div
                      key={off.id_pejabat}
                      className="rounded-lg border border-[#E7E5E4] bg-[#FAF9F6] p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2.5">
                        <div className="flex items-center gap-3 min-w-0">
                          <OfficialAvatar
                            name={off.nama_pejabat}
                            photoUrl={off.url_foto_pejabat}
                            driveFileId={off.drive_foto_pejabat_id}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-bold text-[#1C1917] truncate">
                              {off.nama_pejabat}
                            </p>
                            <p className="text-[11px] text-[#78716C] truncate">
                              {off.jabatan}
                            </p>
                            {off.nip_pejabat && (
                              <p className="text-[10px] text-[#A8A29E] truncate">
                                NIP. {off.nip_pejabat}
                              </p>
                            )}
                          </div>
                        </div>

                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full border shrink-0 ${meta.badgeBg} ${meta.badgeText} ${meta.badgeBorder}`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${meta.dotColor}`}
                          />
                          {meta.shortLabel}
                        </span>
                      </div>

                      {off.keterangan_publik &&
                        off.status_kehadiran !== 'ADA_DI_KANTOR' && (
                          <p className="text-[11px] text-[#57534E] bg-white border border-[#E7E5E4] rounded px-2.5 py-1.5 leading-snug line-clamp-2">
                            {off.keterangan_publik}
                          </p>
                        )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Ringkasan Lobi Hari Ini */}
            {data?.ringkasan_hari_ini && !loading && (
              <div className="pt-3 border-t border-[#E7E5E4] flex flex-wrap items-center gap-x-6 gap-y-1.5 text-xs text-[#57534E]">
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
                    Rencana kunjungan hari ini:{' '}
                    <strong className="text-[#7F1D1D]">
                      {data.ringkasan_hari_ini.rencana_hari_ini}
                    </strong>
                  </span>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Row 3, 4, 5: 5 Grafik Statistik Kunjungan Publik */}
        <PublicDashboardCharts stats={stats} />
      </div>
    </SplitLayoutShell>
  );
}
