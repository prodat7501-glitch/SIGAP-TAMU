'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Loader2, Save } from 'lucide-react';
import { updateLeaderStatus } from '@/lib/gas-api';
import {
  formatIndonesianDateTime,
  LEADER_STATUS_META,
} from '@/lib/formatters';
import type { LeaderPresenceStatus, OfficialRecord } from '@/types/sigap';

interface LeaderStatusControlProps {
  token: string;
  pimpinan: OfficialRecord | null;
  onUpdated: (updated: OfficialRecord) => void;
}

const STATUS_OPTIONS: LeaderPresenceStatus[] = [
  'ADA_DI_KANTOR',
  'SEDANG_RAPAT',
  'DINAS_LUAR',
  'TIDAK_DI_TEMPAT',
];

const QUICK_NOTES: Record<LeaderPresenceStatus, string[]> = {
  ADA_DI_KANTOR: [
    'Pimpinan saat ini berada di kantor dan dapat menerima tamu.',
    'Dapat ditemui di ruang pimpinan hingga pukul 15.00.',
  ],
  SEDANG_RAPAT: [
    'Pimpinan sedang mengikuti rapat. Permohonan Anda tetap dicatat dan akan diteruskan setelah rapat selesai.',
    'Sedang memimpin rapat internal. Tamu yang sudah terjadwal mohon menunggu di ruang lobi.',
  ],
  DINAS_LUAR: [
    'Pimpinan sedang melaksanakan dinas luar. Kunjungan dapat diarahkan ke sekretariat.',
    'Pimpinan sedang dinas luar daerah. Urusan mendesak diwakili oleh Sekretaris Instansi.',
  ],
  TIDAK_DI_TEMPAT: [
    'Pimpinan sedang tidak berada di tempat. Kunjungan dapat diarahkan ke pejabat yang mewakili.',
    'Pimpinan sedang melaksanakan tugas luar kantor. Silakan titipkan pesan melalui buku tamu.',
  ],
};

export function LeaderStatusControl({
  token,
  pimpinan,
  onUpdated,
}: LeaderStatusControlProps) {
  const [selectedStatus, setSelectedStatus] = useState<LeaderPresenceStatus>(
    pimpinan?.status_kehadiran || 'ADA_DI_KANTOR'
  );
  const [note, setNote] = useState<string>(
    pimpinan?.keterangan_publik ||
      LEADER_STATUS_META.ADA_DI_KANTOR.defaultDescription
  );
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (pimpinan) {
      setSelectedStatus(pimpinan.status_kehadiran);
      setNote(pimpinan.keterangan_publik);
    }
  }, [pimpinan]);

  const handleSelectStatus = (nextStatus: LeaderPresenceStatus) => {
    setSelectedStatus(nextStatus);
    setNote(LEADER_STATUS_META[nextStatus].defaultDescription);
    setFeedback(null);
  };

  const handleSave = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await updateLeaderStatus({
        token,
        id_pejabat: pimpinan?.id_pejabat || 'PIM-01',
        status_kehadiran: selectedStatus,
        keterangan_publik: note.trim(),
      });
      onUpdated(res.data);
      setFeedback({ type: 'success', text: res.message });
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Gagal memperbarui status kehadiran pimpinan.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="sigap-card overflow-hidden">
      <div className="px-5 py-4 bg-[#FAF9F6] border-b border-[#E7E5E4] flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-heading text-base font-bold text-[#1C1917]">
            Pengaturan Status Kehadiran Pimpinan
          </h2>
          <p className="text-xs text-[#57534E] mt-0.5">
            Perubahan di sini akan langsung tampil pada papan informasi tamu di halaman
            utama tanpa membuka detail agenda internal.
          </p>
        </div>

        {pimpinan?.terakhir_diperbarui && (
          <div className="inline-flex items-center gap-1.5 text-xs text-[#78716C]">
            <Clock className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>
              Terakhir diubah {formatIndonesianDateTime(pimpinan.terakhir_diperbarui)} oleh{' '}
              <strong className="text-[#292524]">{pimpinan.diperbarui_oleh}</strong>
            </span>
          </div>
        )}
      </div>

      <div className="p-5 space-y-4">
        {/* Pilihan Status 1-Klik */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {STATUS_OPTIONS.map((status) => {
            const meta = LEADER_STATUS_META[status];
            const active = selectedStatus === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => handleSelectStatus(status)}
                className={`p-3 rounded-lg border text-left transition-all cursor-pointer ${
                  active
                    ? `${meta.badgeBg} ${meta.badgeBorder} ring-2 ring-[#7F1D1D]/20`
                    : 'bg-white border-[#E7E5E4] hover:bg-[#FAF9F6]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className={`w-2.5 h-2.5 rounded-full ${meta.dotColor}`} />
                  <span
                    className={`text-xs font-bold ${
                      active ? meta.badgeText : 'text-[#292524]'
                    }`}
                  >
                    {meta.shortLabel}
                  </span>
                </div>
                <p className="text-[11px] text-[#78716C] mt-1 line-clamp-2">
                  {meta.label}
                </p>
              </button>
            );
          })}
        </div>

        {/* Catatan Publik */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="keterangan_publik_pimpinan"
              className="text-xs font-semibold text-[#292524]"
            >
              Keterangan Singkat untuk Layar Publik Tamu
            </label>
            <div className="flex flex-wrap items-center gap-1.5">
              {QUICK_NOTES[selectedStatus].map((preset, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setNote(preset)}
                  className="text-[11px] px-2 py-0.5 rounded bg-[#F5F5F4] hover:bg-[#E7E5E4] text-[#44403C] border border-[#E7E5E4] transition-colors cursor-pointer"
                >
                  Template {idx + 1}
                </button>
              ))}
            </div>
          </div>

          <textarea
            id="keterangan_publik_pimpinan"
            rows={2}
            maxLength={300}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Contoh: Dapat ditemui hingga pukul 15.00 WITA atau diarahkan ke Sekretaris."
            className="sigap-input text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="min-h-[20px]">
            {feedback && (
              <p
                className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                  feedback.type === 'success' ? 'text-[#15803D]' : 'text-[#B91C1C]'
                }`}
              >
                {feedback.type === 'success' && (
                  <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                )}
                <span>{feedback.text}</span>
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="sigap-btn-primary text-sm"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} />
                <span>Menyimpan Status...</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" strokeWidth={1.75} />
                <span>Perbarui Status Kehadiran</span>
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
