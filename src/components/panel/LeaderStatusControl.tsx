'use client';

import { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Loader2,
  MessageSquareText,
  Save,
  X,
} from 'lucide-react';
import { OfficialAvatar } from '@/components/OfficialAvatar';
import { updateLeaderStatus } from '@/lib/gas-api';
import {
  formatIndonesianDateTime,
  LEADER_STATUS_META,
} from '@/lib/formatters';
import { scrollToElement } from '@/lib/scroll-focus';
import type { LeaderPresenceStatus, OfficialRecord } from '@/types/sigap';

interface LeaderStatusControlProps {
  token: string;
  pimpinan: OfficialRecord | null;
  officials?: OfficialRecord[];
  canToggleDashboard?: boolean;
  onUpdated: (updated: OfficialRecord) => void;
}

const STATUS_BUTTONS: Array<{
  status: LeaderPresenceStatus;
  label: string;
  activeClass: string;
}> = [
  {
    status: 'ADA_DI_KANTOR',
    label: 'Ada',
    activeClass: 'bg-[#15803D] text-white border-[#15803D]',
  },
  {
    status: 'SEDANG_RAPAT',
    label: 'Rapat',
    activeClass: 'bg-[#B45309] text-white border-[#B45309]',
  },
  {
    status: 'DINAS_LUAR',
    label: 'Dinas Luar',
    activeClass: 'bg-[#B91C1C] text-white border-[#B91C1C]',
  },
  {
    status: 'TIDAK_DI_TEMPAT',
    label: 'Tidak di Tempat',
    activeClass: 'bg-[#44403C] text-white border-[#44403C]',
  },
];

function getDefaultNoteForOfficial(
  officialName: string,
  status: LeaderPresenceStatus
): string {
  switch (status) {
    case 'ADA_DI_KANTOR':
      return `${officialName} saat ini berada di kantor dan dapat menerima tamu.`;
    case 'SEDANG_RAPAT':
      return `${officialName} sedang mengikuti rapat. Permohonan Anda tetap dicatat dan akan diteruskan setelah rapat selesai.`;
    case 'DINAS_LUAR':
      return `${officialName} sedang melaksanakan dinas luar. Kunjungan dapat diarahkan ke sekretariat atau pejabat yang mewakili.`;
    case 'TIDAK_DI_TEMPAT':
      return `${officialName} sedang tidak berada di tempat. Kunjungan dapat diarahkan ke pejabat yang mewakili.`;
    default:
      return '';
  }
}

export function LeaderStatusControl({
  token,
  pimpinan,
  officials = [],
  canToggleDashboard = true,
  onUpdated,
}: LeaderStatusControlProps) {
  const list = officials.length > 0 ? officials : pimpinan ? [pimpinan] : [];

  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedNoticeId, setSavedNoticeId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [draftNote, setDraftNote] = useState<string>('');

  const visibleOnDashboardList = list.filter((o) => o.tampil_dashboard !== false);
  const presentCount = visibleOnDashboardList.filter(
    (o) => o.status_kehadiran === 'ADA_DI_KANTOR'
  ).length;

  const handleToggleDashboard = async (off: OfficialRecord) => {
    const nextVisible = off.tampil_dashboard === false;
    setSavingId(off.id_pejabat);
    setErrorMsg(null);
    setSavedNoticeId(null);

    try {
      const res = await updateLeaderStatus({
        token,
        id_pejabat: off.id_pejabat,
        status_kehadiran: off.status_kehadiran,
        keterangan_publik: off.keterangan_publik,
        tampil_dashboard: nextVisible,
      });
      onUpdated({ ...res.data, tampil_dashboard: nextVisible });
      setSavedNoticeId(off.id_pejabat);
      setTimeout(() => {
        setSavedNoticeId((curr) => (curr === off.id_pejabat ? null : curr));
      }, 2500);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : `Gagal mengubah visibilitas Dashboard untuk ${off.nama_pejabat}.`
      );
    } finally {
      setSavingId(null);
    }
  };

  const handleQuickStatusChange = async (
    off: OfficialRecord,
    nextStatus: LeaderPresenceStatus
  ) => {
    setSavingId(off.id_pejabat);
    setErrorMsg(null);
    setSavedNoticeId(null);

    const nextNote = getDefaultNoteForOfficial(off.nama_pejabat, nextStatus);

    try {
      const res = await updateLeaderStatus({
        token,
        id_pejabat: off.id_pejabat,
        status_kehadiran: nextStatus,
        keterangan_publik: nextNote,
      });
      onUpdated(res.data);
      setSavedNoticeId(off.id_pejabat);
      setTimeout(() => {
        setSavedNoticeId((curr) => (curr === off.id_pejabat ? null : curr));
      }, 2500);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : `Gagal memperbarui status kehadiran ${off.nama_pejabat}.`
      );
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveCustomNote = async (off: OfficialRecord) => {
    setSavingId(off.id_pejabat);
    setErrorMsg(null);
    setSavedNoticeId(null);

    try {
      const res = await updateLeaderStatus({
        token,
        id_pejabat: off.id_pejabat,
        status_kehadiran: off.status_kehadiran,
        keterangan_publik: draftNote.trim(),
      });
      onUpdated(res.data);
      setEditingNoteId(null);
      setSavedNoticeId(off.id_pejabat);
      scrollToElement(`presence-row-${off.id_pejabat}`, {
        block: 'center',
        flash: true,
        delayMs: 60,
      });
      setTimeout(() => {
        setSavedNoticeId((curr) => (curr === off.id_pejabat ? null : curr));
      }, 2500);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : `Gagal menyimpan keterangan untuk ${off.nama_pejabat}.`
      );
    } finally {
      setSavingId(null);
    }
  };

  return (
    <section className="sigap-card overflow-hidden">
      <div className="px-5 py-4 bg-[#FAF9F6] border-b border-[#E7E5E4] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-base font-bold text-[#1C1917]">
            {list.length === 1
              ? 'Status Kehadiran Anda Saat Ini'
              : 'Status Kehadiran Masing-Masing Pejabat'}
          </h2>
          <p className="text-xs text-[#57534E] mt-0.5">
            {list.length === 1
              ? 'Klik langsung status kehadiran Anda. Perubahan langsung tampil secara real-time di Dashboard publik.'
              : 'Klik langsung status kehadiran pada baris masing-masing pejabat. Perubahan langsung tampil secara real-time di Dashboard publik.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canToggleDashboard && list.length > 1 && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full bg-white text-[#44403C] border border-[#D6D3D1]">
              <Eye className="w-3.5 h-3.5 text-[#7F1D1D]" strokeWidth={1.75} />
              <span>
                Daftar Utama: {visibleOnDashboardList.length}/{list.length}
              </span>
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0]">
            <span className="w-2 h-2 rounded-full bg-[#15803D]" />
            <span>
              {presentCount}/{visibleOnDashboardList.length || list.length} Ada
            </span>
          </span>
        </div>
      </div>

      {errorMsg && (
        <div className="mx-5 mt-4 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#991B1B]">
          {errorMsg}
        </div>
      )}

      {list.length === 0 ? (
        <div className="p-6 text-center text-xs text-[#78716C]">
          Belum ada data pejabat terdaftar. Silakan tambahkan melalui tab Pejabat &amp;
          Akun.
        </div>
      ) : (
        <div className="divide-y divide-[#E7E5E4]">
          {list.map((off) => {
            const meta =
              LEADER_STATUS_META[off.status_kehadiran] ||
              LEADER_STATUS_META.ADA_DI_KANTOR;
            const isSaving = savingId === off.id_pejabat;
            const isSaved = savedNoticeId === off.id_pejabat;
            const isEditingNote = editingNoteId === off.id_pejabat;

            return (
              <div
                key={off.id_pejabat}
                id={`presence-row-${off.id_pejabat}`}
                className="p-4 sm:px-5 bg-white space-y-3 scroll-mt-24"
              >
                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3.5">
                  {/* Identitas Pejabat */}
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <OfficialAvatar
                      name={off.nama_pejabat}
                      photoUrl={off.url_foto_pejabat}
                      driveFileId={off.drive_foto_pejabat_id}
                      size="sm"
                    />
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#FAF9F6] border border-[#E7E5E4] text-[#7F1D1D]">
                          {off.id_pejabat}
                        </span>
                        <p className="text-sm font-bold text-[#1C1917] truncate">
                          {off.nama_pejabat}
                        </p>
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${meta.badgeBg} ${meta.badgeText} ${meta.badgeBorder}`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${meta.dotColor}`}
                          />
                          {meta.shortLabel}
                        </span>
                        {isSaved && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#15803D]">
                            <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={2} />
                            <span>Tersimpan</span>
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-[#57534E]">{off.jabatan}</p>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#78716C] pt-0.5">
                        <span className="line-clamp-1">
                          {off.keterangan_publik || meta.defaultDescription}
                        </span>
                        {off.terakhir_diperbarui && (
                          <span className="inline-flex items-center gap-1 shrink-0 text-[#A8A29E]">
                            <Clock className="w-3 h-3" strokeWidth={1.75} />
                            {formatIndonesianDateTime(off.terakhir_diperbarui)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 4 Tombol Status 1-Klik + Tombol Ubah Keterangan */}
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {STATUS_BUTTONS.map((btn) => {
                      const active = off.status_kehadiran === btn.status;
                      return (
                        <button
                          key={btn.status}
                          type="button"
                          disabled={isSaving}
                          onClick={() => void handleQuickStatusChange(off, btn.status)}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer disabled:opacity-50 ${
                            active
                              ? btn.activeClass
                              : 'bg-white text-[#44403C] border-[#D6D3D1] hover:bg-[#FAF9F6]'
                          }`}
                        >
                          {isSaving && active ? (
                            <span className="inline-flex items-center gap-1">
                              <Loader2 className="w-3 h-3 animate-spin" />
                              {btn.label}
                            </span>
                          ) : (
                            btn.label
                          )}
                        </button>
                      );
                    })}

                    {canToggleDashboard && (
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => void handleToggleDashboard(off)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer disabled:opacity-50 ${
                          off.tampil_dashboard !== false
                            ? 'bg-[#FDF2F2] text-[#7F1D1D] border-[#F8D7DA] hover:bg-[#FCE7E7]'
                            : 'bg-[#F5F5F4] text-[#78716C] border-[#E7E5E4] hover:bg-[#E7E5E4]'
                        }`}
                        title="Atur apakah pejabat ini ditampilkan di daftar pimpinan utama sebelah kanan Dashboard (jika dinonaktifkan, tetap tampil di Slide Foto kiri)"
                      >
                        {off.tampil_dashboard !== false ? (
                          <>
                            <Eye className="w-3.5 h-3.5" strokeWidth={1.75} />
                            <span>Daftar Utama</span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3.5 h-3.5" strokeWidth={1.75} />
                            <span>Hanya di Slide</span>
                          </>
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => {
                        if (isEditingNote) {
                          setEditingNoteId(null);
                        } else {
                          setEditingNoteId(off.id_pejabat);
                          setDraftNote(off.keterangan_publik || '');
                          scrollToElement(`presence-note-${off.id_pejabat}`, {
                            block: 'center',
                            focusInput: true,
                            flash: true,
                            delayMs: 60,
                          });
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-[#E7E5E4] bg-[#FAF9F6] hover:bg-[#F5F5F4] text-[#57534E] cursor-pointer"
                      title="Ubah catatan publik khusus pejabat ini"
                    >
                      <MessageSquareText className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Catatan</span>
                    </button>
                  </div>
                </div>

                {/* Form Keterangan Publik Khusus Pejabat Ini */}
                {isEditingNote && (
                  <div
                    id={`presence-note-${off.id_pejabat}`}
                    className="rounded-lg border border-[#E7E5E4] bg-[#FAF9F6] p-3 space-y-2.5 scroll-mt-24"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-semibold text-[#292524]">
                        Keterangan Publik untuk {off.nama_pejabat}
                      </label>
                      <button
                        type="button"
                        onClick={() => setEditingNoteId(null)}
                        className="text-[#78716C] hover:text-[#1C1917] cursor-pointer"
                      >
                        <X className="w-4 h-4" strokeWidth={1.75} />
                      </button>
                    </div>
                    <input
                      type="text"
                      maxLength={300}
                      value={draftNote}
                      onChange={(e) => setDraftNote(e.target.value)}
                      placeholder="Contoh: Sedang dinas luar di Jakarta hingga Jumat, urusan mendesak melalui Sekretaris."
                      className="sigap-input text-xs"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingNoteId(null)}
                        className="sigap-btn-secondary text-xs py-1 px-2.5"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => void handleSaveCustomNote(off)}
                        className="sigap-btn-primary text-xs py-1 px-3"
                      >
                        {isSaving ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Save className="w-3.5 h-3.5" strokeWidth={1.75} />
                        )}
                        <span>Simpan Catatan</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
