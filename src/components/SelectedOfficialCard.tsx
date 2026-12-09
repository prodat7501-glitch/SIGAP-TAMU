'use client';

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
