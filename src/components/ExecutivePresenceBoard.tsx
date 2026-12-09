'use client';

import {
  AlertCircle,
  Clock,
  RefreshCw,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  formatIndonesianDateTime,
  LEADER_STATUS_META,
} from '@/lib/formatters';
import type { LeaderPresenceStatus, PublicStatusResponse } from '@/types/sigap';

interface ExecutivePresenceBoardProps {
  data: PublicStatusResponse | null;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
}

export function ExecutivePresenceBoard({
  data,
  loading,
  error,
  onRefresh,
}: ExecutivePresenceBoardProps) {
  const pimpinan = data?.pimpinan;
  const statusKey: LeaderPresenceStatus =
    pimpinan?.status_kehadiran || 'ADA_DI_KANTOR';
  const meta = LEADER_STATUS_META[statusKey] || LEADER_STATUS_META.ADA_DI_KANTOR;

  return (
    <section
      aria-label="Status kehadiran pimpinan instansi"
      className={`rounded-lg border ${meta.bannerBorder} border-l-4 ${meta.bannerAccent} ${meta.bannerBg} shadow-[0_1px_3px_rgba(28,25,23,0.08)] overflow-hidden`}
    >
      <div className="p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-2.5 flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#78716C]">
                Status Kehadiran Pimpinan Saat Ini
              </span>
              {!loading && !error && (
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded border ${meta.badgeBg} ${meta.badgeText} ${meta.badgeBorder}`}
                >
                  <span className={`w-2 h-2 rounded-full ${meta.dotColor}`} />
                  <span>{meta.label}</span>
                </span>
              )}
            </div>

            {loading ? (
              <div className="space-y-2 py-1">
                <div className="h-6 w-64 bg-[#E7E5E4] rounded animate-pulse" />
                <div className="h-4 w-full max-w-lg bg-[#F5F5F4] rounded animate-pulse" />
              </div>
            ) : error ? (
              <div className="flex items-start gap-2.5 text-sm text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg p-3">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
                <div>
                  <p className="font-medium">Status kehadiran pimpinan belum dapat dimuat.</p>
                  <p className="text-xs text-[#991B1B] mt-0.5">{error}</p>
                </div>
              </div>
            ) : (
              <>
                <div>
                  <h2 className="font-heading text-lg sm:text-xl font-bold text-[#1C1917]">
                    {pimpinan?.nama_pejabat || 'Pimpinan Instansi'}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#57534E]">
                    {pimpinan?.jabatan || 'Kepala Kantor / Pimpinan Instansi'}
                  </p>
                </div>
                <p className="text-sm sm:text-[15px] text-[#292524] leading-relaxed">
                  {pimpinan?.keterangan_publik || meta.defaultDescription}
                </p>
              </>
            )}
          </div>

          <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="sigap-btn-secondary text-xs py-1.5 px-3"
              aria-label="Perbarui status kehadiran pimpinan"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
                strokeWidth={1.75}
              />
              <span>Perbarui</span>
            </button>

            {pimpinan?.terakhir_diperbarui && !loading && (
              <div className="inline-flex items-center gap-1.5 text-[11px] text-[#78716C]">
                <Clock className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>
                  Diperbarui {formatIndonesianDateTime(pimpinan.terakhir_diperbarui)}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Ringkasan Lobi Hari Ini (Tanpa Data Pribadi Tamu) */}
        {data?.ringkasan_hari_ini && !loading && (
          <div className="mt-4 pt-4 border-t border-[#E7E5E4]/80 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#57534E]">
            <div className="inline-flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-[#7F1D1D]" strokeWidth={1.75} />
              <span>
                Tamu hari ini:{' '}
                <strong className="text-[#1C1917]">
                  {data.ringkasan_hari_ini.total_tamu}
                </strong>
              </span>
            </div>
            <div className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#B45309]" strokeWidth={1.75} />
              <span>
                Menunggu konfirmasi:{' '}
                <strong className="text-[#1C1917]">
                  {data.ringkasan_hari_ini.menunggu_konfirmasi}
                </strong>
              </span>
            </div>
            <div className="inline-flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-[#15803D]" strokeWidth={1.75} />
              <span>
                Sedang bertamu:{' '}
                <strong className="text-[#1C1917]">
                  {data.ringkasan_hari_ini.sedang_bertamu}
                </strong>
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
