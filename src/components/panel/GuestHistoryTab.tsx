'use client';

import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  History,
  MessageCircle,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { deleteGuestVisit, deletePlannedVisit } from '@/lib/gas-api';
import { ConfirmDeleteModal } from '@/components/panel/ConfirmDeleteModal';
import {
  formatVisitCategory,
  formatWhatsAppLink,
  getDriveImageUrl,
} from '@/lib/formatters';
import { buildVisitorHistoryDirectory } from '@/lib/guest-history';
import type { FullGuestRecord, FullPlannedVisitRecord } from '@/types/sigap';

interface GuestHistoryTabProps {
  token?: string;
  guests: FullGuestRecord[];
  plans: FullPlannedVisitRecord[];
  isSuperAdmin?: boolean;
  onRefresh?: () => void;
}

type HistoryFilter = 'ALL' | 'RESCHEDULED' | 'ACCEPTED' | 'RETURNING';

export function GuestHistoryTab({
  token = '',
  guests,
  plans,
  isSuperAdmin = false,
  onRefresh,
}: GuestHistoryTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<HistoryFilter>('ALL');
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    kind: 'GUEST' | 'PLAN';
    code: string;
    name: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !token) return;
    setDeleting(true);
    setSuccessMsg(null);
    setErrorMsg(null);
    try {
      if (deleteTarget.kind === 'GUEST') {
        const res = await deleteGuestVisit({
          token,
          kode_tiket: deleteTarget.code,
          hapus_survei: true,
        });
        const photoNote = res.data.photo_deleted
          ? ' Foto swafoto di Google Drive telah dipindahkan ke Sampah.'
          : '';
        const surveyNote =
          res.data.surveys_deleted > 0
            ? ` ${res.data.surveys_deleted} data survei terkait ikut dihapus.`
            : '';
        setSuccessMsg(
          `Riwayat kunjungan ${deleteTarget.code} (${deleteTarget.name}) berhasil dihapus.${photoNote}${surveyNote}`
        );
      } else {
        await deletePlannedVisit({
          token,
          kode_rencana: deleteTarget.code,
        });
        setSuccessMsg(
          `Rencana kunjungan ${deleteTarget.code} (${deleteTarget.name}) berhasil dihapus.`
        );
      }
      setDeleteTarget(null);
      onRefresh?.();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menghapus riwayat kunjungan.'
      );
    } finally {
      setDeleting(false);
    }
  };

  const directory = useMemo(
    () => buildVisitorHistoryDirectory(guests, plans),
    [guests, plans]
  );

  const stats = useMemo(() => {
    const rescheduledVisitors = directory.filter(
      (v) => v.rescheduleCount > 0
    ).length;
    const acceptedVisitors = directory.filter((v) => v.acceptedCount > 0).length;
    const returningVisitors = directory.filter((v) => v.totalEvents >= 2).length;
    return {
      total: directory.length,
      rescheduledVisitors,
      acceptedVisitors,
      returningVisitors,
    };
  }, [directory]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return directory.filter((v) => {
      if (filterMode === 'RESCHEDULED' && v.rescheduleCount === 0) return false;
      if (filterMode === 'ACCEPTED' && v.acceptedCount === 0) return false;
      if (filterMode === 'RETURNING' && v.totalEvents < 2) return false;
      if (q) {
        const hay = [
          v.nama_tamu,
          v.asal_instansi,
          v.no_whatsapp,
          v.nik_atau_identitas,
          v.tujuanTerakhir,
          v.lastRescheduleNote,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [directory, filterMode, searchQuery]);

  return (
    <div className="space-y-4">
      {/* Strip Ringkasan Riwayat Tamu */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="sigap-card p-3.5 sm:p-4 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#FDF2F2] border border-[#F8D7DA] flex items-center justify-center shrink-0">
            <Users className="w-4 h-4 text-[#7F1D1D]" strokeWidth={1.75} />
          </div>
          <div>
            <p className="font-heading text-lg font-bold text-[#1C1917] leading-tight">
              {stats.total}
            </p>
            <p className="text-[11px] text-[#78716C]">Total Pengunjung</p>
          </div>
        </div>

        <div className="sigap-card p-3.5 sm:p-4 flex items-center gap-3 border-l-4 border-l-[#B45309]">
          <div className="w-9 h-9 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] flex items-center justify-center shrink-0">
            <AlertTriangle className="w-4 h-4 text-[#B45309]" strokeWidth={1.75} />
          </div>
          <div>
            <p className="font-heading text-lg font-bold text-[#B45309] leading-tight">
              {stats.rescheduledVisitors}
            </p>
            <p className="text-[11px] text-[#78716C]">Pernah Dijadwal Ulang</p>
          </div>
        </div>

        <div className="sigap-card p-3.5 sm:p-4 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4 text-[#15803D]" strokeWidth={1.75} />
          </div>
          <div>
            <p className="font-heading text-lg font-bold text-[#15803D] leading-tight">
              {stats.acceptedVisitors}
            </p>
            <p className="text-[11px] text-[#78716C]">Pernah Diterima</p>
          </div>
        </div>

        <div className="sigap-card p-3.5 sm:p-4 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#FAF9F6] border border-[#E7E5E4] flex items-center justify-center shrink-0">
            <History className="w-4 h-4 text-[#44403C]" strokeWidth={1.75} />
          </div>
          <div>
            <p className="font-heading text-lg font-bold text-[#1C1917] leading-tight">
              {stats.returningVisitors}
            </p>
            <p className="text-[11px] text-[#78716C]">Tamu Berulang (&ge;2×)</p>
          </div>
        </div>
      </div>

      {/* Bar Pencarian & Filter */}
      <div className="sigap-card p-4 space-y-3">
        <div className="relative">
          <Search
            className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2"
            strokeWidth={1.75}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama tamu, instansi, nomor WhatsApp, NIK, atau catatan jadwal ulang..."
            className="sigap-input pl-10 text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { key: 'ALL', label: `Semua (${stats.total})` },
              {
                key: 'RESCHEDULED',
                label: `Pernah Dijadwalkan Ulang (${stats.rescheduledVisitors})`,
              },
              {
                key: 'ACCEPTED',
                label: `Pernah Diterima (${stats.acceptedVisitors})`,
              },
              {
                key: 'RETURNING',
                label: `Tamu Berulang (${stats.returningVisitors})`,
              },
            ] as Array<{ key: HistoryFilter; label: string }>
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setFilterMode(item.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                filterMode === item.key
                  ? item.key === 'RESCHEDULED'
                    ? 'bg-[#B45309] text-white border-[#B45309]'
                    : 'bg-[#1C1917] text-white border-[#1C1917]'
                  : 'bg-white text-[#57534E] border-[#E7E5E4] hover:bg-[#FAF9F6]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Pesan Status Hapus (Super Admin) */}
      {successMsg && (
        <div className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] p-3 flex items-center justify-between gap-2 text-xs text-[#166534]">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-[#15803D]" strokeWidth={1.75} />
            <span>{successMsg}</span>
          </span>
          <button
            type="button"
            onClick={() => setSuccessMsg(null)}
            className="text-[#166534]/70 hover:text-[#166534] cursor-pointer"
            aria-label="Tutup pesan berhasil"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#991B1B]">
          {errorMsg}
        </div>
      )}

      {/* Daftar Profil Riwayat Tamu */}
      {filtered.length === 0 ? (
        <div className="sigap-card p-10 text-center space-y-1.5">
          <p className="text-sm font-semibold text-[#292524]">
            Belum ada riwayat tamu yang sesuai dengan pencarian.
          </p>
          <p className="text-xs text-[#78716C]">
            Riwayat kunjungan dan catatan penjadwalan ulang dari tamu yang pernah
            berkunjung akan tersimpan otomatis di sini.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((v) => {
            const isExpanded = expandedKey === v.key;
            const thumb = v.photoUrl
              ? getDriveImageUrl(v.photoUrl, v.driveFileId)
              : '';
            const hasReschedule = v.rescheduleCount > 0;

            return (
              <article
                key={v.key}
                className={`sigap-card p-4 sm:p-5 space-y-3 ${
                  hasReschedule ? 'border-l-4 border-l-[#B45309]' : ''
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-12 h-12 rounded-lg overflow-hidden bg-[#F5F5F4] border border-[#E7E5E4] flex items-center justify-center shrink-0">
                      {thumb ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={thumb}
                          alt={v.nama_tamu}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="font-heading text-sm font-bold text-[#7F1D1D]">
                          {v.nama_tamu
                            .split(/\s+/)
                            .slice(0, 2)
                            .map((w) => w[0] || '')
                            .join('')
                            .toUpperCase()}
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-heading text-base font-bold text-[#1C1917]">
                          {v.nama_tamu}
                        </h3>
                        {hasReschedule && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#FFFBEB] text-[#B45309] border border-[#FCD34D]">
                            <AlertTriangle className="w-3 h-3" strokeWidth={2} />
                            <span>Dijadwalkan Ulang {v.rescheduleCount}×</span>
                          </span>
                        )}
                        {v.acceptedCount > 0 && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0]">
                            <CheckCircle2 className="w-3 h-3" strokeWidth={2} />
                            <span>Diterima {v.acceptedCount}×</span>
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#57534E]">
                        <span className="inline-flex items-center gap-1">
                          <Building className="w-3.5 h-3.5" strokeWidth={1.75} />
                          <strong className="text-[#292524]">
                            {v.asal_instansi}
                          </strong>
                        </span>
                        {v.no_whatsapp && (
                          <a
                            href={formatWhatsAppLink(v.no_whatsapp)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[#15803D] font-medium hover:underline"
                          >
                            <MessageCircle
                              className="w-3.5 h-3.5"
                              strokeWidth={1.75}
                            />
                            <span>{v.no_whatsapp}</span>
                          </a>
                        )}
                        <span>
                          Total interaksi:{' '}
                          <strong className="text-[#1C1917]">
                            {v.totalEvents}×
                          </strong>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col sm:items-end gap-1.5 shrink-0">
                    <span className="inline-flex items-center gap-1 text-[11px] text-[#78716C]">
                      <CalendarClock className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Terakhir: {v.latestDateLabel}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setExpandedKey(isExpanded ? null : v.key)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#7F1D1D] hover:underline cursor-pointer"
                    >
                      <span>
                        {isExpanded
                          ? 'Tutup Rincian'
                          : `Lihat Rincian (${v.totalEvents})`}
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" strokeWidth={2} />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" strokeWidth={2} />
                      )}
                    </button>
                  </div>
                </div>

                {hasReschedule && v.lastRescheduleNote && (
                  <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-xs text-[#92400E]">
                    <strong>Catatan Jadwal Ulang Terakhir</strong> (
                    {v.lastRescheduleDateLabel}): {v.lastRescheduleNote}
                  </div>
                )}

                {isExpanded && (
                  <div className="rounded-lg border border-[#E7E5E4] bg-[#FAF9F6] divide-y divide-[#E7E5E4] overflow-hidden">
                    {v.timeline.map((ev) => (
                      <div
                        key={ev.id}
                        className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-start justify-between gap-2 text-xs bg-white"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-[#7F1D1D]">
                              {ev.code}
                            </span>
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#FAF9F6] border border-[#E7E5E4] text-[#57534E]">
                              {ev.type === 'KUNJUNGAN'
                                ? 'Daftar Hadir'
                                : 'Rencana'}
                            </span>
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${ev.badgeBg} ${ev.badgeText} ${ev.badgeBorder}`}
                            >
                              {ev.statusLabel}
                            </span>
                          </div>
                          <p className="text-[#44403C]">
                            Tujuan: <strong>{ev.tujuan}</strong>
                            {ev.kategori
                              ? ` • ${formatVisitCategory(ev.kategori)}`
                              : ''}
                          </p>
                          {ev.maksud && (
                            <p className="text-[#57534E] text-[11.5px]">
                              Keperluan: {ev.maksud}
                            </p>
                          )}
                          {ev.note && (
                            <p className="text-[#78716C] italic text-[11.5px]">
                              Catatan: {ev.note}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-col sm:items-end gap-1.5 shrink-0">
                          <span className="text-[11px] text-[#78716C]">
                            {ev.dateLabel}
                          </span>
                          {isSuperAdmin && token && (
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({
                                  kind: ev.type === 'KUNJUNGAN' ? 'GUEST' : 'PLAN',
                                  code: ev.code,
                                  name: v.nama_tamu,
                                })
                              }
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold text-[#B91C1C] bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] cursor-pointer"
                              title="Hapus data kunjungan (Khusus Super Admin)"
                            >
                              <Trash2 className="w-3 h-3" strokeWidth={1.75} />
                              <span>Hapus</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        title={
          deleteTarget?.kind === 'GUEST'
            ? 'Hapus Riwayat Kunjungan Tamu?'
            : 'Hapus Riwayat Rencana Kunjungan?'
        }
        codeLabel={deleteTarget?.code || ''}
        itemName={deleteTarget?.name || ''}
        description={
          deleteTarget?.kind === 'GUEST'
            ? 'Baris kunjungan pada Google Sheets (DATA_TAMU), foto swafoto tamu di Google Drive (dipindahkan ke Sampah), serta data survei kepuasan yang terhubung dengan kode tiket ini akan dihapus.'
            : 'Baris permohonan rencana kunjungan pada Google Sheets (RENCANA_KUNJUNGAN) akan dihapus dari sistem.'
        }
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
