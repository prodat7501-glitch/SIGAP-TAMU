'use client';

import {
  BarChart3,
  Clock,
  Download,
  Printer,
  Star,
  Users,
} from 'lucide-react';
import {
  formatIndonesianDateTime,
  formatVisitCategory,
  VISIT_STATUS_META,
} from '@/lib/formatters';
import type { DashboardStats, FullGuestRecord } from '@/types/sigap';

interface AnalyticsReportTabProps {
  stats: DashboardStats;
  guests: FullGuestRecord[];
}

export function AnalyticsReportTab({
  stats,
  guests,
}: AnalyticsReportTabProps) {
  const maxDaily = Math.max(1, ...stats.tren_7_hari.map((d) => d.jumlah));
  const normalizedCategoryMap = Object.entries(stats.per_kategori || {}).reduce<
    Record<string, number>
  >((acc, [k, v]) => {
    const label = formatVisitCategory(k);
    const val = Number(v) || 0;
    if (val > 0) acc[label] = (acc[label] || 0) + val;
    return acc;
  }, {});
  const categoryEntries = Object.entries(normalizedCategoryMap).sort(
    (a, b) => b[1] - a[1]
  );
  const totalCategory = Math.max(
    1,
    categoryEntries.reduce((acc, [, n]) => acc + n, 0)
  );

  const handleExportCsv = () => {
    const headers = [
      'Kode Tiket',
      'Waktu Masuk',
      'Waktu Keluar',
      'Nama Tamu',
      'NIK/Identitas',
      'Asal Instansi',
      'No WhatsApp',
      'Tujuan Pejabat',
      'Kategori Keperluan',
      'Maksud & Tujuan',
      'Jumlah Rombongan',
      'Skor Wajah',
      'Status Kunjungan',
      'Catatan Pimpinan',
      'Rating Layanan',
      'Link Foto Drive',
    ];

    const escapeCsv = (val: unknown) => {
      const str = String(val ?? '').replace(/"/g, '""');
      return `"${str}"`;
    };

    const rows = guests.map((g) =>
      [
        g.kode_tiket,
        g.waktu_masuk,
        g.waktu_keluar,
        g.nama_tamu,
        g.nik_atau_identitas,
        g.asal_instansi,
        g.no_whatsapp,
        g.tujuan_pejabat,
        formatVisitCategory(g.kategori_keperluan),
        g.maksud_tujuan,
        g.jumlah_rombongan,
        g.skor_deteksi_wajah,
        VISIT_STATUS_META[g.status_kunjungan]?.label || g.status_kunjungan,
        g.catatan_pimpinan,
        g.rating_layanan,
        g.url_foto_swafoto,
      ]
        .map(escapeCsv)
        .join(',')
    );

    const csvContent = '\uFEFF' + [headers.map(escapeCsv).join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `Rekap_Kunjungan_SIGAP_TAMU_${dateStamp}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Header Aksi Ekspor */}
      <div className="no-print sigap-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-base font-bold text-[#1C1917]">
            Ringkasan Analitik &amp; Laporan Kunjungan
          </h2>
          <p className="text-xs text-[#57534E]">
            Rekapitulasi statistik harian, bulanan, durasi layanan, serta ekspor buku
            tamu resmi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="sigap-btn-primary text-xs"
          >
            <Download className="w-4 h-4" strokeWidth={1.75} />
            <span>Unduh Rekap CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="sigap-btn-secondary text-xs"
          >
            <Printer className="w-4 h-4" strokeWidth={1.75} />
            <span>Cetak Laporan (PDF)</span>
          </button>
        </div>
      </div>

      {/* Kartu Metrik Utama */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="sigap-card p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#78716C]">
            <span>Tamu Hari Ini</span>
            <Users className="w-4 h-4 text-[#7F1D1D]" strokeWidth={1.75} />
          </div>
          <p className="font-heading text-2xl font-bold text-[#1C1917]">
            {stats.total_hari_ini}
          </p>
          <p className="text-[11px] text-[#57534E]">
            Menunggu: {stats.menunggu_hari_ini} • Bertamu:{' '}
            {stats.sedang_bertamu_hari_ini}
          </p>
        </div>

        <div className="sigap-card p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#78716C]">
            <span>Kunjungan Bulan Ini</span>
            <BarChart3 className="w-4 h-4 text-[#B45309]" strokeWidth={1.75} />
          </div>
          <p className="font-heading text-2xl font-bold text-[#1C1917]">
            {stats.total_bulan_ini}
          </p>
          <p className="text-[11px] text-[#57534E]">
            Total tercatat: {stats.total_semua} kunjungan
          </p>
        </div>

        <div className="sigap-card p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#78716C]">
            <span>Rata-Rata Durasi</span>
            <Clock className="w-4 h-4 text-[#1C1917]" strokeWidth={1.75} />
          </div>
          <p className="font-heading text-2xl font-bold text-[#1C1917]">
            {stats.rata_rata_durasi_menit}{' '}
            <span className="text-sm font-normal text-[#57534E]">menit</span>
          </p>
          <p className="text-[11px] text-[#57534E]">
            Dihitung dari Check-In hingga Check-Out
          </p>
        </div>

        <div className="sigap-card p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#78716C]">
            <span>Indeks Kepuasan</span>
            <Star className="w-4 h-4 text-[#D97706] fill-[#D97706]" strokeWidth={1.75} />
          </div>
          <p className="font-heading text-2xl font-bold text-[#1C1917]">
            {stats.rata_rata_rating > 0 ? stats.rata_rata_rating.toFixed(1) : '—'}
            <span className="text-sm font-normal text-[#57534E]"> / 5</span>
          </p>
          <p className="text-[11px] text-[#57534E]">
            Dari {stats.jumlah_penilaian} penilaian tamu
          </p>
        </div>
      </div>

      {/* Grafik Tren 7 Hari & Proporsi Kategori */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="sigap-card p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-[#1C1917]">
              Tren Kunjungan 7 Hari Terakhir
            </h3>
            <p className="text-xs text-[#78716C]">
              Jumlah tamu yang mendaftar per tanggal.
            </p>
          </div>
          <div className="grid grid-cols-7 gap-2 items-end h-40 pt-4">
            {stats.tren_7_hari.map((day) => {
              const heightPct = Math.max(8, Math.round((day.jumlah / maxDaily) * 100));
              return (
                <div
                  key={day.tanggal}
                  className="flex flex-col items-center gap-1.5 h-full justify-end"
                >
                  <span className="text-[11px] font-semibold text-[#292524]">
                    {day.jumlah}
                  </span>
                  <div className="w-full max-w-[36px] bg-[#F5F5F4] rounded-t flex items-end h-28 overflow-hidden border border-[#E7E5E4]">
                    <div
                      className="w-full bg-[#7F1D1D] rounded-t transition-all"
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className="text-[10px] text-[#78716C]">{day.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="sigap-card p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-[#1C1917]">
              Distribusi Kategori Keperluan
            </h3>
            <p className="text-xs text-[#78716C]">
              Sebaran jenis kunjungan berdasarkan seluruh data tercatat.
            </p>
          </div>
          <div className="space-y-3">
            {categoryEntries.length === 0 ? (
              <p className="text-xs text-[#78716C]">
                Belum ada data maksud kunjungan yang tercatat.
              </p>
            ) : (
              categoryEntries.map(([label, count]) => {
                const pct = Math.round((count / totalCategory) * 100);
                return (
                  <div key={label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#292524]">{label}</span>
                      <span className="text-[#57534E]">
                        <strong>{count}</strong> ({pct}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded bg-[#F5F5F4] overflow-hidden border border-[#E7E5E4]">
                      <div
                        className="h-full bg-[#B45309] rounded"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Tabel Rekap Ringkas untuk Cetak */}
      <div className="sigap-card overflow-hidden">
        <div className="px-5 py-3.5 bg-[#FAF9F6] border-b border-[#E7E5E4]">
          <h3 className="text-sm font-bold text-[#1C1917]">
            Log Audit Kunjungan Terbaru ({guests.length} data)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E7E5E4] bg-[#F5F5F4] text-[#44403C]">
                <th className="py-2.5 px-3 font-semibold">Kode Tiket</th>
                <th className="py-2.5 px-3 font-semibold">Waktu Masuk</th>
                <th className="py-2.5 px-3 font-semibold">Nama &amp; Instansi</th>
                <th className="py-2.5 px-3 font-semibold">Tujuan</th>
                <th className="py-2.5 px-3 font-semibold">Status</th>
                <th className="py-2.5 px-3 font-semibold">Rating</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E5E4]">
              {guests.slice(0, 50).map((g) => (
                <tr key={g.kode_tiket} className="hover:bg-[#FAF9F6]">
                  <td className="py-2.5 px-3 font-semibold text-[#7F1D1D] whitespace-nowrap">
                    {g.kode_tiket}
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap text-[#57534E]">
                    {formatIndonesianDateTime(g.waktu_masuk)}
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="font-semibold text-[#1C1917]">{g.nama_tamu}</div>
                    <div className="text-[11px] text-[#78716C]">{g.asal_instansi}</div>
                  </td>
                  <td className="py-2.5 px-3 text-[#292524]">{g.tujuan_pejabat}</td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    {VISIT_STATUS_META[g.status_kunjungan]?.label || g.status_kunjungan}
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap text-[#B45309] font-semibold">
                    {g.rating_layanan ? `${g.rating_layanan}/5` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
