'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  History,
} from 'lucide-react';
import { formatVisitCategory } from '@/lib/formatters';
import type { GuestHistorySummary } from '@/lib/guest-history';

interface GuestHistoryBadgeProps {
  history: GuestHistorySummary;
}

export function GuestHistoryBadge({ history }: GuestHistoryBadgeProps) {
  const [expanded, setExpanded] = useState(false);

  if (history.totalPastInteractions === 0) {
    return null;
  }

  const hasReschedule = history.rescheduleCount > 0;
  const isHighPriority = history.rescheduleCount >= 2;
  const hasAccepted = history.acceptedCount > 0;

  return (
    <div className="space-y-2">
      {/* Peringatan Prioritas Bila Tamu Pernah Diminta Reschedule */}
      {hasReschedule && (
        <div
          className={`rounded-lg border px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-start justify-between gap-2 text-xs ${
            isHighPriority
              ? 'bg-[#FEF2F2] border-[#FCA5A5] text-[#991B1B]'
              : 'bg-[#FFFBEB] border-[#FCD34D] text-[#92400E]'
          }`}
        >
          <div className="flex items-start gap-2 min-w-0">
            <AlertTriangle
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                isHighPriority ? 'text-[#B91C1C]' : 'text-[#B45309]'
              }`}
              strokeWidth={2}
            />
            <div className="space-y-0.5 leading-relaxed">
              <p className="font-bold">
                {isHighPriority
                  ? `Prioritas Tinggi — Tamu ini pernah dijadwalkan ulang ${history.rescheduleCount}×`
                  : `Perhatian — Tamu ini pernah diminta menjadwalkan ulang (${history.rescheduleCount}×)`}
              </p>
              <p className="text-[11.5px] opacity-95">
                {history.lastRescheduleDateLabel
                  ? `Terakhir pada ${history.lastRescheduleDateLabel}. `
                  : ''}
                Mohon prioritaskan penerimaan hari ini agar tamu tidak kembali
                dijadwalkan ulang.
              </p>
              {history.lastRescheduleNote && (
                <p className="text-[11px] italic opacity-90 pt-0.5">
                  Catatan sebelumnya: &ldquo;{history.lastRescheduleNote}&rdquo;
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-semibold shrink-0 self-start cursor-pointer transition-colors ${
              isHighPriority
                ? 'bg-white border-[#FCA5A5] text-[#991B1B] hover:bg-[#FEE2E2]'
                : 'bg-white border-[#FCD34D] text-[#92400E] hover:bg-[#FEF3C7]'
            }`}
          >
            <History className="w-3 h-3" strokeWidth={1.75} />
            <span>
              {expanded
                ? 'Tutup Riwayat'
                : `Riwayat (${history.totalPastInteractions})`}
            </span>
            {expanded ? (
              <ChevronUp className="w-3 h-3" strokeWidth={2} />
            ) : (
              <ChevronDown className="w-3 h-3" strokeWidth={2} />
            )}
          </button>
        </div>
      )}

      {/* Ringkasan Halus Bila Hanya Pernah Diterima / Kunjungan Sebelumnya Tanpa Reschedule */}
      {!hasReschedule && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E7E5E4] bg-[#FAF9F6] px-3 py-1.5 text-[11.5px]">
          <div className="flex flex-wrap items-center gap-2 text-[#44403C]">
            {hasAccepted ? (
              <span className="inline-flex items-center gap-1 font-semibold text-[#15803D]">
                <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={2} />
                <span>
                  Tamu Kembali &bull; Pernah diterima {history.acceptedCount}×
                </span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-semibold text-[#57534E]">
                <History className="w-3.5 h-3.5 text-[#7F1D1D]" strokeWidth={1.75} />
                <span>
                  Pernah tercatat {history.totalPastInteractions}× sebelumnya
                </span>
              </span>
            )}
            {hasAccepted && history.lastAcceptedDateLabel && (
              <span className="text-[#78716C]">
                (Terakhir: {history.lastAcceptedDateLabel})
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1 font-semibold text-[#7F1D1D] hover:underline cursor-pointer"
          >
            <span>
              {expanded
                ? 'Sembunyikan'
                : `Lihat Riwayat (${history.totalPastInteractions})`}
            </span>
            {expanded ? (
              <ChevronUp className="w-3 h-3" strokeWidth={2} />
            ) : (
              <ChevronDown className="w-3 h-3" strokeWidth={2} />
            )}
          </button>
        </div>
      )}

      {/* Detail Linimasa Riwayat Tamu */}
      {expanded && (
        <div className="rounded-lg border border-[#E7E5E4] bg-white divide-y divide-[#F5F5F4] overflow-hidden">
          {history.timeline.map((ev) => (
            <div
              key={ev.id}
              className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-start justify-between gap-2 text-[11.5px]"
            >
              <div className="space-y-0.5 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-bold text-[#7F1D1D]">{ev.code}</span>
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#FAF9F6] border border-[#E7E5E4] text-[#57534E]">
                    {ev.type === 'KUNJUNGAN' ? 'Daftar Hadir' : 'Rencana'}
                  </span>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${ev.badgeBg} ${ev.badgeText} ${ev.badgeBorder}`}
                  >
                    {ev.statusLabel}
                  </span>
                </div>
                <p className="text-[#44403C]">
                  Tujuan: <strong>{ev.tujuan}</strong>
                  {ev.kategori ? ` • ${formatVisitCategory(ev.kategori)}` : ''}
                </p>
                {ev.note && (
                  <p className="text-[#78716C] italic leading-snug">
                    Catatan: {ev.note}
                  </p>
                )}
              </div>

              <span className="inline-flex items-center gap-1 text-[11px] text-[#78716C] shrink-0">
                <CalendarClock className="w-3 h-3" strokeWidth={1.75} />
                <span>{ev.dateLabel}</span>
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
