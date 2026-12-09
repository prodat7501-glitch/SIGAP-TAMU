'use client';

import { useState } from 'react';
import { Check, ChevronDown, ChevronUp, HelpCircle } from 'lucide-react';
import { OfficialAvatar } from '@/components/OfficialAvatar';
import { LEADER_STATUS_META } from '@/lib/formatters';
import type { OfficialRecord } from '@/types/sigap';

interface TupoksiHelperProps {
  officials: OfficialRecord[];
  selectedValue: string;
  onSelect: (value: string) => void;
}

function getOfficialOptionValue(off: OfficialRecord): string {
  return off.id_pejabat.toUpperCase() === 'PIM-01'
    ? 'Pimpinan Instansi'
    : `${off.nama_pejabat} (${off.jabatan})`;
}

export function TupoksiHelper({
  officials,
  selectedValue,
  onSelect,
}: TupoksiHelperProps) {
  const [open, setOpen] = useState(false);

  if (officials.length === 0) return null;

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7F1D1D] hover:text-[#881337] cursor-pointer"
      >
        <HelpCircle className="w-3.5 h-3.5" strokeWidth={1.75} />
        <span>
          Bingung memilih tujuan? Lihat tugas &amp; fungsi setiap pejabat/bidang
        </span>
        {open ? (
          <ChevronUp className="w-3.5 h-3.5" strokeWidth={1.75} />
        ) : (
          <ChevronDown className="w-3.5 h-3.5" strokeWidth={1.75} />
        )}
      </button>

      {open && (
        <div className="rounded-lg border border-[#E7E5E4] bg-[#FAF9F6] p-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {officials.map((off) => {
            const val = getOfficialOptionValue(off);
            const isSelected = selectedValue === val;
            const statusMeta =
              LEADER_STATUS_META[off.status_kehadiran] ||
              LEADER_STATUS_META.ADA_DI_KANTOR;

            return (
              <div
                key={off.id_pejabat}
                className={`rounded-lg border p-3.5 bg-white flex flex-col justify-between gap-3 ${
                  isSelected
                    ? 'border-[#7F1D1D] ring-1 ring-[#7F1D1D]/20'
                    : 'border-[#E7E5E4]'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <OfficialAvatar
                        name={off.nama_pejabat}
                        photoUrl={off.url_foto_pejabat}
                        driveFileId={off.drive_foto_pejabat_id}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#1C1917] truncate">
                          {off.nama_pejabat}
                        </p>
                        <p className="text-[11px] font-semibold text-[#7F1D1D] truncate">
                          {off.jabatan}
                        </p>
                        {off.nip_pejabat && (
                          <p className="text-[10px] text-[#78716C]">
                            NIP. {off.nip_pejabat}
                          </p>
                        )}
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border shrink-0 ${statusMeta.badgeBg} ${statusMeta.badgeText} ${statusMeta.badgeBorder}`}
                    >
                      {statusMeta.shortLabel}
                    </span>
                  </div>

                  <p className="text-[11.5px] text-[#44403C] leading-relaxed">
                    {off.fungsi_tupoksi ||
                      off.keterangan_publik ||
                      statusMeta.defaultDescription}
                  </p>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(val);
                      setOpen(false);
                    }}
                    className={`inline-flex items-center gap-1 text-[11px] font-semibold px-3 py-1 rounded border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#15803D] text-white border-[#15803D]'
                        : 'bg-[#FDF2F2] hover:bg-[#7F1D1D] text-[#7F1D1D] hover:text-white border-[#F8D7DA]'
                    }`}
                  >
                    {isSelected && <Check className="w-3 h-3" strokeWidth={2} />}
                    <span>{isSelected ? 'Terpilih' : 'Pilih Tujuan'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
