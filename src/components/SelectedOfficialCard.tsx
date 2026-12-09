'use client';

import { Signpost } from 'lucide-react';
import { OfficialAvatar } from '@/components/OfficialAvatar';
import { LEADER_STATUS_META } from '@/lib/formatters';
import type { OfficialRecord } from '@/types/sigap';

interface SelectedOfficialCardProps {
  officials: OfficialRecord[];
  selectedValue: string;
}

function findSelectedOfficial(
  officials: OfficialRecord[],
  selectedValue: string
): OfficialRecord | null {
  if (!selectedValue || selectedValue === 'LAINNYA') return null;

  if (selectedValue === 'Pimpinan Instansi') {
    return (
      officials.find((o) => o.id_pejabat.toUpperCase() === 'PIM-01') ||
      officials[0] ||
      null
    );
  }

  return (
    officials.find(
      (o) =>
        `${o.nama_pejabat} (${o.jabatan})` === selectedValue ||
        o.nama_pejabat === selectedValue
    ) || null
  );
}

export function SelectedOfficialCard({
  officials,
  selectedValue,
}: SelectedOfficialCardProps) {
  if (selectedValue === 'LAINNYA') {
    return (
      <div className="rounded-lg border border-[#F8D7DA] bg-[#FDF2F2] p-4 flex items-start gap-3.5">
        <div className="w-12 h-12 rounded-lg bg-white border border-[#F8D7DA] shadow-xs flex items-center justify-center shrink-0">
          <Signpost className="w-6 h-6 text-[#7F1D1D]" strokeWidth={1.75} />
        </div>
        <div className="space-y-1 min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#7F1D1D]">
            PETUNJUK
          </p>
          <p className="text-sm font-bold text-[#1C1917] leading-snug">
            Tujuan lainnya
          </p>
          <p className="text-xs text-[#44403C] leading-relaxed">
            Tuliskan bagian atau pejabat yang ingin Anda temui. Bila ragu, pilih
            Sekretaris atau tanyakan kepada petugas resepsionis.
          </p>
        </div>
      </div>
    );
  }

  const official = findSelectedOfficial(officials, selectedValue);
  if (!official) return null;

  const meta =
    LEADER_STATUS_META[official.status_kehadiran] ||
    LEADER_STATUS_META.ADA_DI_KANTOR;

  return (
    <div className="rounded-lg border border-[#E7E5E4] border-l-4 border-l-[#7F1D1D] bg-[#FAF9F6] p-3.5 sm:p-4 flex items-start gap-3.5">
      <OfficialAvatar
        name={official.nama_pejabat}
        photoUrl={official.url_foto_pejabat}
        driveFileId={official.drive_foto_pejabat_id}
        size="lg"
      />

      <div className="flex-1 min-w-0 space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-bold text-[#1C1917] leading-snug">
            {official.nama_pejabat}
          </p>
          <span
            className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border shrink-0 ${meta.badgeBg} ${meta.badgeText} ${meta.badgeBorder}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${meta.dotColor}`} />
            <span>{meta.shortLabel}</span>
          </span>
        </div>

        <p className="text-xs font-semibold text-[#7F1D1D] leading-snug">
          {official.jabatan}
        </p>

        {official.nip_pejabat && (
          <p className="text-[11px] text-[#78716C]">NIP. {official.nip_pejabat}</p>
        )}

        {official.fungsi_tupoksi && (
          <p className="text-[11.5px] text-[#57534E] leading-relaxed pt-0.5">
            {official.fungsi_tupoksi}
          </p>
        )}
      </div>
    </div>
  );
}
