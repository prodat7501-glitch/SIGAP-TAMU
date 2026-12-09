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
  officials?: OfficialRecord[];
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
    'Saat ini berada di kantor dan dapat menerima tamu.',
    'Dapat ditemui di ruang kerja hingga pukul 15.00 WITA.',
  ],
  SEDANG_RAPAT: [
    'Sedang mengikuti rapat. Permohonan Anda tetap dicatat dan akan diteruskan setelah rapat selesai.',
    'Sedang memimpin rapat internal. Tamu yang sudah terjadwal mohon menunggu di ruang lobi.',
  ],
  DINAS_LUAR: [
    'Sedang melaksanakan dinas luar. Kunjungan dapat diarahkan ke sekretariat.',
    'Sedang dinas luar daerah. Urusan mendesak diwakili oleh Sekretaris.',
  ],
  TIDAK_DI_TEMPAT: [
    'Sedang tidak berada di tempat. Kunjungan dapat diarahkan ke pejabat yang mewakili.',
    'Sedang melaksanakan tugas luar kantor. Silakan titipkan pesan melalui buku tamu.',
  ],
};

export function LeaderStatusControl({
  token,
  pimpinan,
  officials = [],
  onUpdated,
}: LeaderStatusControlProps) {
  const list = officials.length > 0 ? officials : pimpinan ? [pimpinan] : [];
  const [selectedOfficialId, setSelectedOfficialId] = useState<string>(
    pimpinan?.id_pejabat || list[0]?.id_pejabat || 'PIM-01'
  );

  const activeOfficial =
    list.find((o) => o.id_pejabat === selectedOfficialId) || pimpinan;

  const [selectedStatus, setSelectedStatus] = useState<LeaderPresenceStatus>(
    activeOfficial?.status_kehadiran || 'ADA_DI_KANTOR'
  );
  const [note, setNote] = useState<string>(
    activeOfficial?.keterangan_publik ||
      LEADER_STATUS_META.ADA_DI_KANTOR.defaultDescription
  );
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (activeOfficial) {
      setSelectedStatus(activeOfficial.status_kehadiran);
      setNote(activeOfficial.keterangan_publik);
    }
  }, [activeOfficial]);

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
        id_pejabat: activeOfficial?.id_pejabat || 'PIM-01',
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
            : 'Gagal memperbarui status kehadiran pejabat.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="sigap-card overflow-hidden">
      <div className="px-5 py-4 bg-[#FAF9F6] border-b border-[#E7E5E4] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-base font-bold text-[#1C1917]">
            Pengaturan Status Kehadiran Pimpinan &amp; Pejabat
          </h2>
          <p className="text-xs text-[#57534E] mt-0.5">
            Pilih pejabat lalu ubah status kehadirannya untuk langsung tampil pada
            Dashboard publik.
          </p>
        </div>

        {activeOfficial?.terakhir_diperbarui && (
          <div className="inline-flex items-center gap-1.5 text-xs text-[#78716C]">
            <Clock className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>
              Diperbarui {formatIndonesianDateTime(activeOfficial.terakhir_diperbarui)}{' '}
              oleh <strong className="text-[#292524]">{activeOfficial.diperbarui_oleh}</strong>
            </span>
          </div>
        )}
      </div>

      <div className="p-5 space-y-4">
        {/* Pilihan Pejabat yang Ingin Diubah Statusnya */}
        {list.length > 1 && (
          <div className="space-y-1.5">
            <label
              htmlFor="select_pejabat_status"
              className="block text-xs font-semibold text-[#292524]"
            >
              Pejabat yang Diperbarui Statusnya
            </label>
            <select
              id="select_pejabat_status"
              value={selectedOfficialId}
              onChange={(e) => {
                setSelectedOfficialId(e.target.value);
                setFeedback(null);
              }}
              className="sigap-input bg-white text-sm font-medium"
            >
              {list.map((o) => (
                <option key={o.id_pejabat} value={o.id_pejabat}>
                  [{o.id_pejabat}] {o.nama_pejabat} — {o.jabatan}
                </option>
              ))}
            </select>
          </div>
        )}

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
