'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  BookOpenCheck,
  Building,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock,
  Forward,
  Loader2,
  Lock,
  LogOut,
  MessageCircle,
  Search,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  deleteGuestVisit,
  deletePlannedVisit,
  updateGuestDisposition,
} from '@/lib/gas-api';
import { ModernSelect } from '@/components/ModernSelect';
import { ConfirmDeleteModal } from '@/components/panel/ConfirmDeleteModal';
import { NotifyLeaderWaButton } from '@/components/panel/NotifyLeaderWaButton';
import { GuestHistoryBadge } from '@/components/panel/GuestHistoryBadge';
import { getGuestHistorySummary } from '@/lib/guest-history';
import {
  buildPlannedVisitWhatsAppUrl,
  formatDurationBetween,
  formatIndonesianDateTime,
  formatPlanDateIndo,
  formatPlanTimeWita,
  formatVisitCategory,
  formatWhatsAppLink,
  getDriveImageUrl,
  VISIT_STATUS_META,
} from '@/lib/formatters';
import { scrollToElement } from '@/lib/scroll-focus';
import type {
  FullGuestRecord,
  FullPlannedVisitRecord,
  OfficialRecord,
  VisitStatus,
} from '@/types/sigap';

interface GuestDispositionListProps {
  token: string;
  guests: FullGuestRecord[];
  approvedPlans?: FullPlannedVisitRecord[];
  allPlans?: FullPlannedVisitRecord[];
  officials: OfficialRecord[];
  canRouteAll?: boolean;
  isSuperAdmin?: boolean;
  onRefresh: () => void;
}

const CUSTOM_REDIRECT_VALUE = 'LAINNYA';

type StatusFilter = 'ALL' | VisitStatus;

export function GuestDispositionList({
  token,
  guests,
  approvedPlans = [],
  allPlans,
  officials,
  canRouteAll = false,
  isSuperAdmin = false,
  onRefresh,
}: GuestDispositionListProps) {
  const historyPlans = allPlans || approvedPlans;
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [onlyToday, setOnlyToday] = useState<boolean>(true);
  const [onlyLeader, setOnlyLeader] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [activeActionTicket, setActiveActionTicket] = useState<string | null>(null);
  const [actionMode, setActionMode] = useState<VisitStatus>('DISETUJUI_MASUK');
  const [actionNote, setActionNote] = useState<string>('');
  const [redirectTarget, setRedirectTarget] = useState<string>('');
  const [customRedirectTarget, setCustomRedirectTarget] = useState<string>('');
  const [savingTicket, setSavingTicket] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    kind: 'GUEST' | 'PLAN';
    code: string;
    name: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [zoomPhoto, setZoomPhoto] = useState<{
    src: string;
    fallback: string;
    name: string;
    ticket: string;
  } | null>(null);

  const todayPrefix = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, []);

  const filteredGuests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return guests.filter((g) => {
      // Tamu yang sudah selesai kunjungan (Check-Out) atau dijadwalkan ulang otomatis pindah ke tab Riwayat Tamu
      if (
        g.status_kunjungan === 'SELESAI' ||
        g.status_kunjungan === 'DITOLAK_JADWAL_ULANG'
      ) {
        return false;
      }
      if (onlyToday && g.waktu_masuk) {
        const d = new Date(g.waktu_masuk);
        if (!Number.isNaN(d.getTime())) {
          const localKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
            2,
            '0'
          )}-${String(d.getDate()).padStart(2, '0')}`;
          if (localKey !== todayPrefix) return false;
        }
      }
      if (statusFilter !== 'ALL' && g.status_kunjungan !== statusFilter) {
        return false;
      }
      if (onlyLeader) {
        const targetLower = String(g.tujuan_pejabat || '').toLowerCase();
        const matchesExecutive =
          targetLower.includes('pimpinan') ||
          officials.some(
            (o) =>
              o.tampil_dashboard !== false &&
              targetLower.includes(String(o.nama_pejabat || '').toLowerCase())
          );
        if (!matchesExecutive) return false;
      }
      if (q) {
        const haystack = [
          g.kode_tiket,
          g.nama_tamu,
          g.asal_instansi,
          g.tujuan_pejabat,
          g.maksud_tujuan,
          g.no_whatsapp,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [guests, officials, onlyLeader, onlyToday, searchQuery, statusFilter, todayPrefix]);

  const filteredApprovedPlans = useMemo(() => {
    if (statusFilter !== 'ALL' && statusFilter !== 'DISETUJUI_MASUK') {
      return [];
    }
    const q = searchQuery.trim().toLowerCase();
    return approvedPlans.filter((p) => {
      if (onlyLeader) {
        const targetLower = String(p.tujuan_pejabat || '').toLowerCase();
        const matchesExecutive =
          targetLower.includes('pimpinan') ||
          officials.some(
            (o) =>
              o.tampil_dashboard !== false &&
              targetLower.includes(String(o.nama_pejabat || '').toLowerCase())
          );
        if (!matchesExecutive) return false;
      }
      if (q) {
        const haystack = [
          p.kode_rencana,
          p.nama_tamu,
          p.asal_instansi,
          p.tujuan_pejabat,
          p.maksud_tujuan,
          p.no_whatsapp,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [approvedPlans, officials, onlyLeader, searchQuery, statusFilter]);

  const openDispositionForm = (guest: FullGuestRecord, mode: VisitStatus) => {
    setErrorMsg(null);
    setActiveActionTicket(guest.kode_tiket);
    setActionMode(mode);
    setActionNote(guest.catatan_pimpinan || '');
    const guestTarget = String(guest.tujuan_pejabat || '').trim();
    const matchedOfficial = officials.find((o) =>
      guestTarget.toLowerCase().includes(String(o.nama_pejabat || '').toLowerCase())
    );
    const candidate =
      officials.find(
        (o) =>
          !guestTarget.toLowerCase().includes(String(o.nama_pejabat || '').toLowerCase())
      ) || officials[0];

    if (mode === 'DIALIHKAN' && guestTarget && !matchedOfficial) {
      setRedirectTarget(CUSTOM_REDIRECT_VALUE);
    } else if (candidate) {
      setRedirectTarget(`${candidate.nama_pejabat} (${candidate.jabatan})`);
    } else {
      setRedirectTarget(CUSTOM_REDIRECT_VALUE);
    }
    setCustomRedirectTarget(guestTarget);
    scrollToElement(`disposition-form-${guest.kode_tiket}`, {
      block: 'center',
      focusInput: true,
      flash: true,
      delayMs: 60,
    });
  };

  const executeDisposition = async (
    kodeTiket: string,
    status: VisitStatus,
    note?: string,
    newTarget?: string
  ) => {
    setSavingTicket(kodeTiket);
    setErrorMsg(null);
    try {
      await updateGuestDisposition({
        token,
        kode_tiket: kodeTiket,
        status_kunjungan: status,
        catatan_pimpinan: note,
        tujuan_pejabat: newTarget,
      });
      setActiveActionTicket(null);
      onRefresh();
      scrollToElement(`guest-card-${kodeTiket}`, {
        block: 'center',
        flash: true,
        delayMs: 260,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan disposisi kunjungan tamu.'
      );
    } finally {
      setSavingTicket(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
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
          `Kunjungan ${deleteTarget.code} (${deleteTarget.name}) berhasil dihapus.${photoNote}${surveyNote}`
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
      onRefresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menghapus data kunjungan.'
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Bar Filter & Pencarian */}
      <div className="sigap-card p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2"
              strokeWidth={1.75}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama tamu, instansi, kode tiket, atau keperluan..."
              className="sigap-input pl-10 text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[#D6D3D1] bg-[#FAF9F6] text-xs font-medium text-[#292524] cursor-pointer">
              <input
                type="checkbox"
                checked={onlyToday}
                onChange={(e) => setOnlyToday(e.target.checked)}
                className="accent-[#7F1D1D]"
              />
              <span>Hanya Hari Ini</span>
            </label>

            {canRouteAll && (
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[#D6D3D1] bg-[#FAF9F6] text-xs font-medium text-[#292524] cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyLeader}
                  onChange={(e) => setOnlyLeader(e.target.checked)}
                  className="accent-[#7F1D1D]"
                />
                <span>Tujuan Pimpinan</span>
              </label>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { key: 'ALL', label: 'Semua Aktif' },
              { key: 'MENUNGGU_KONFIRMASI', label: 'Menunggu Konfirmasi' },
              { key: 'DISETUJUI_MASUK', label: 'Disetujui / Bertamu' },
              { key: 'DIALIHKAN', label: 'Dialihkan' },
            ] as Array<{ key: StatusFilter; label: string }>
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                statusFilter === tab.key
                  ? 'bg-[#1C1917] text-white border-[#1C1917]'
                  : 'bg-white text-[#57534E] border-[#E7E5E4] hover:bg-[#FAF9F6]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {successMsg && (
        <div className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] p-3.5 flex items-center justify-between gap-2 text-xs text-[#166534]">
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
        <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-xs text-[#991B1B]">
          {errorMsg}
        </div>
      )}

      {/* Bagian 1: Rencana Kunjungan yang Sudah Disetujui (Menunggu Kedatangan / Check-In) */}
      {filteredApprovedPlans.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-[#F0FDF4] border border-[#BBF7D0] text-[#15803D]">
                <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={2} />
              </span>
              <h3 className="font-heading text-sm font-bold text-[#1C1917]">
                Rencana Kunjungan Disetujui ({filteredApprovedPlans.length})
              </h3>
            </div>
            <span className="text-[11px] text-[#57534E]">
              Tamu terjadwal yang sudah disetujui dan menunggu daftar hadir di lobi
            </span>
          </div>

          <div className="space-y-3">
            {filteredApprovedPlans.map((plan) => {
              const planHistory = getGuestHistorySummary(
                plan,
                guests,
                historyPlans,
                plan.kode_rencana
              );
              return (
                <article
                  key={plan.kode_rencana}
                  className="sigap-card p-4 sm:p-5 border-l-4 border-l-[#15803D] space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold tracking-wide px-2 py-0.5 rounded bg-[#FDF2F2] text-[#7F1D1D] border border-[#F8D7DA]">
                          {plan.kode_rencana}
                        </span>
                        <span className="text-xs font-semibold px-2.5 py-0.5 rounded border bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]">
                          Jadwal Disetujui
                        </span>
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded border bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]">
                          Menunggu Daftar Hadir
                        </span>
                      </div>
                      <h4 className="font-heading text-base font-bold text-[#1C1917]">
                        {plan.nama_tamu}
                      </h4>
                    </div>

                    <div className="text-right text-xs text-[#292524] space-y-0.5">
                      <p className="inline-flex items-center gap-1 font-bold text-[#7F1D1D]">
                        <Calendar className="w-3.5 h-3.5" strokeWidth={1.75} />
                        <span>{formatPlanDateIndo(plan.tanggal_rencana)}</span>
                      </p>
                      <p className="flex items-center justify-end gap-1 text-[#57534E]">
                        <Clock className="w-3.5 h-3.5" strokeWidth={1.75} />
                        <span>
                          Pukul {formatPlanTimeWita(plan.jam_rencana)} WITA
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#57534E]">
                    <span className="inline-flex items-center gap-1">
                      <Building className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <strong className="text-[#292524]">
                        {plan.asal_instansi}
                      </strong>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>{plan.jumlah_rombongan || 1} orang</span>
                    </span>
                    <span>
                      Tujuan:{' '}
                      <strong className="text-[#7F1D1D]">
                        {plan.tujuan_pejabat}
                      </strong>
                    </span>
                    <span>
                      Maksud: {formatVisitCategory(plan.kategori_keperluan)}
                    </span>
                  </div>

                  <div className="rounded-lg bg-[#FAF9F6] border border-[#E7E5E4] p-3 text-xs sm:text-sm text-[#292524]">
                    {plan.maksud_tujuan}
                  </div>

                  <GuestHistoryBadge history={planHistory} />

                  <div className="pt-2.5 border-t border-[#E7E5E4] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      {plan.no_whatsapp && (
                        <a
                          href={buildPlannedVisitWhatsAppUrl(
                            plan,
                            typeof window !== 'undefined'
                              ? window.location.origin
                              : ''
                          )}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-semibold text-[#15803D] bg-[#F0FDF4] hover:bg-[#DCFCE7] border border-[#BBF7D0]"
                        >
                          <MessageCircle
                            className="w-3.5 h-3.5"
                            strokeWidth={1.75}
                          />
                          <span>Kirim Kabar WA ({plan.no_whatsapp})</span>
                        </a>
                      )}
                      {canRouteAll && (
                        <NotifyLeaderWaButton
                          kind="PLAN"
                          code={plan.kode_rencana}
                          guestName={plan.nama_tamu}
                          instansi={plan.asal_instansi}
                          rombongan={plan.jumlah_rombongan || 1}
                          tujuan={plan.tujuan_pejabat}
                          kategori={plan.kategori_keperluan}
                          maksud={plan.maksud_tujuan}
                          tanggalRencana={plan.tanggal_rencana}
                          jamRencana={plan.jam_rencana}
                          officials={officials}
                        />
                      )}
                      {plan.catatan_petugas && (
                        <span className="text-[#78716C]">
                          Catatan: {plan.catatan_petugas}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-[#F5F5F4] text-[#57534E] border border-[#E7E5E4]"
                        title="Jadwal telah disetujui dan terkunci agar tidak terjadi perubahan ganda."
                      >
                        <Lock className="w-3 h-3 text-[#78716C]" strokeWidth={1.75} />
                        <span>Persetujuan terkunci</span>
                      </span>
                      <Link
                        href={`/buku-tamu?rencana=${encodeURIComponent(
                          plan.kode_rencana
                        )}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#7F1D1D] hover:bg-[#881337] text-white transition-colors"
                      >
                        <BookOpenCheck
                          className="w-3.5 h-3.5"
                          strokeWidth={1.75}
                        />
                        <span>Proses Daftar Hadir</span>
                      </Link>
                      {isSuperAdmin && (
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({
                              kind: 'PLAN',
                              code: plan.kode_rencana,
                              name: plan.nama_tamu,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] cursor-pointer"
                          title="Hapus rencana kunjungan (Khusus Super Admin)"
                        >
                          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                          <span>Hapus</span>
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Bagian 2: Daftar Kartu Tamu Sudah Check-In di Lobi */}
      {filteredGuests.length === 0 ? (
        filteredApprovedPlans.length === 0 ? (
          <div className="sigap-card p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-[#292524]">
              Tidak ada tamu aktif di antrean maupun rencana yang menunggu datang.
            </p>
            <p className="text-xs text-[#78716C]">
              Tamu yang sudah selesai kunjungan (Check-Out) atau dijadwalkan ulang
              otomatis berpindah ke tab <strong>Riwayat Tamu</strong>.
            </p>
          </div>
        ) : (
          <div className="rounded-lg border border-[#E7E5E4] bg-[#FAF9F6] px-4 py-3 text-xs text-[#57534E] text-center">
            Belum ada tamu yang tercatat Daftar Hadir (Check-In) di lobi pada
            rentang penyaringan ini.
          </div>
        )
      ) : (
        <div className="space-y-3">
          {filteredApprovedPlans.length > 0 && (
            <div className="flex items-center justify-between px-1 pt-2">
              <h3 className="font-heading text-sm font-bold text-[#1C1917]">
                Tamu Hadir di Lobi ({filteredGuests.length})
              </h3>
            </div>
          )}
          {filteredGuests.map((guest) => {
            const statusMeta =
              VISIT_STATUS_META[guest.status_kunjungan] ||
              VISIT_STATUS_META.MENUNGGU_KONFIRMASI;
            const thumbSrc = getDriveImageUrl(
              guest.url_foto_swafoto,
              guest.drive_file_id
            );
            const isSaving = savingTicket === guest.kode_tiket;
            const isEditing = activeActionTicket === guest.kode_tiket;
            const guestHistory = getGuestHistorySummary(
              guest,
              guests,
              historyPlans,
              guest.kode_tiket
            );

            return (
              <article
                key={guest.kode_tiket}
                id={`guest-card-${guest.kode_tiket}`}
                className="sigap-card p-4 sm:p-5 space-y-4 scroll-mt-24"
              >
                <div className="flex flex-col sm:flex-row gap-4">
                  {/* Foto Swafoto Tamu */}
                  <button
                    type="button"
                    onClick={() =>
                      setZoomPhoto({
                        src: thumbSrc,
                        fallback: guest.url_foto_swafoto,
                        name: guest.nama_tamu,
                        ticket: guest.kode_tiket,
                      })
                    }
                    className="w-full sm:w-28 aspect-[4/3] sm:aspect-square rounded-lg overflow-hidden border border-[#E7E5E4] bg-[#F5F5F4] shrink-0 cursor-pointer group relative"
                    title="Klik untuk memperbesar swafoto tamu"
                  >
                    {thumbSrc ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={thumbSrc}
                        alt={`Swafoto ${guest.nama_tamu}`}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        onError={(e) => {
                          const img = e.currentTarget;
                          if (
                            guest.url_foto_swafoto &&
                            img.src !== guest.url_foto_swafoto
                          ) {
                            img.src = guest.url_foto_swafoto;
                          }
                        }}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-[#78716C]">
                        Tanpa Foto
                      </div>
                    )}
                    <span className="absolute bottom-1 right-1 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#1C1917]/80 text-white">
                      {Math.round(Number(guest.skor_deteksi_wajah || 0) * 100)}%
                    </span>
                  </button>

                  {/* Informasi Lengkap Tamu */}
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold tracking-wide px-2 py-0.5 rounded bg-[#FDF2F2] text-[#7F1D1D] border border-[#F8D7DA]">
                            {guest.kode_tiket}
                          </span>
                          <span
                            className={`text-xs font-semibold px-2.5 py-0.5 rounded border ${statusMeta.badgeBg} ${statusMeta.badgeText} ${statusMeta.badgeBorder}`}
                          >
                            {statusMeta.label}
                          </span>
                        </div>
                        <h3 className="font-heading text-base font-bold text-[#1C1917] mt-1.5">
                          {guest.nama_tamu}
                        </h3>
                      </div>

                      <div className="text-right text-xs text-[#78716C] space-y-0.5">
                        <p className="inline-flex items-center gap-1">
                          <CalendarClock className="w-3.5 h-3.5" strokeWidth={1.75} />
                          <span>{formatIndonesianDateTime(guest.waktu_masuk)}</span>
                        </p>
                        <p className="text-[11px]">
                          Durasi:{' '}
                          <strong className="text-[#292524]">
                            {formatDurationBetween(
                              guest.waktu_masuk,
                              guest.waktu_keluar || undefined
                            )}
                          </strong>
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#57534E]">
                      <span className="inline-flex items-center gap-1">
                        <Building className="w-3.5 h-3.5" strokeWidth={1.75} />
                        <strong className="text-[#292524]">{guest.asal_instansi}</strong>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3.5 h-3.5" strokeWidth={1.75} />
                        <span>{guest.jumlah_rombongan || 1} orang</span>
                      </span>
                      <span>
                        Tujuan:{' '}
                        <strong className="text-[#7F1D1D]">{guest.tujuan_pejabat}</strong>
                      </span>
                      <span>
                        Maksud: {formatVisitCategory(guest.kategori_keperluan)}
                      </span>
                    </div>

                    <div className="rounded-lg bg-[#FAF9F6] border border-[#E7E5E4] p-3 text-xs sm:text-sm text-[#292524]">
                      {guest.maksud_tujuan}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#57534E]">
                      {guest.no_whatsapp && (
                        <a
                          href={formatWhatsAppLink(guest.no_whatsapp)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-[#15803D] hover:underline"
                        >
                          <MessageCircle className="w-3.5 h-3.5" strokeWidth={1.75} />
                          <span>WhatsApp: {guest.no_whatsapp}</span>
                        </a>
                      )}
                      {guest.nik_atau_identitas && (
                        <span>
                          NIK/Identitas:{' '}
                          <strong className="text-[#292524]">
                            {guest.nik_atau_identitas}
                          </strong>
                        </span>
                      )}
                      {guest.rating_layanan && (
                        <span>
                          Penilaian:{' '}
                          <strong className="text-[#B45309]">
                            {guest.rating_layanan} / 5
                          </strong>
                        </span>
                      )}
                    </div>

                    {guest.catatan_pimpinan && (
                      <div className="text-xs rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-[#92400E]">
                        <strong>Catatan Disposisi:</strong> {guest.catatan_pimpinan}
                      </div>
                    )}

                    <GuestHistoryBadge history={guestHistory} />
                  </div>
                </div>

                {/* Tombol Aksi Disposisi Cepat */}
                <div className="pt-3 border-t border-[#E7E5E4] flex flex-wrap items-center gap-2">
                  {canRouteAll && (
                    <NotifyLeaderWaButton
                      kind="GUEST"
                      code={guest.kode_tiket}
                      guestName={guest.nama_tamu}
                      instansi={guest.asal_instansi}
                      rombongan={guest.jumlah_rombongan || 1}
                      tujuan={guest.tujuan_pejabat}
                      kategori={guest.kategori_keperluan}
                      maksud={guest.maksud_tujuan}
                      waktuLabel={formatIndonesianDateTime(guest.waktu_masuk)}
                      officials={officials}
                    />
                  )}
                  {(guest.status_kunjungan === 'MENUNGGU_KONFIRMASI' ||
                    guest.status_kunjungan === 'DIALIHKAN') && (
                    <>
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() =>
                          void executeDisposition(
                            guest.kode_tiket,
                            'DISETUJUI_MASUK',
                            'Silakan masuk menuju ruang penerimaan tamu.'
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#15803D] hover:bg-[#166534] text-white transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {isSaving ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <UserCheck className="w-3.5 h-3.5" strokeWidth={1.75} />
                        )}
                        <span>Silakan Masuk</span>
                      </button>

                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() =>
                          openDispositionForm(guest, 'MENUNGGU_KONFIRMASI')
                        }
                        className="sigap-btn-secondary text-xs py-1.5 px-3"
                      >
                        <Clock className="w-3.5 h-3.5 text-[#B45309]" strokeWidth={1.75} />
                        <span>Mohon Menunggu</span>
                      </button>

                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => openDispositionForm(guest, 'DIALIHKAN')}
                        className="sigap-btn-secondary text-xs py-1.5 px-3"
                      >
                        <Forward className="w-3.5 h-3.5 text-[#7F1D1D]" strokeWidth={1.75} />
                        <span>
                          {canRouteAll ? 'Arahkan / Alihkan Tujuan' : 'Alihkan Pejabat'}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() =>
                          openDispositionForm(guest, 'DITOLAK_JADWAL_ULANG')
                        }
                        className="sigap-btn-secondary text-xs py-1.5 px-3"
                      >
                        <span>Jadwalkan Ulang</span>
                      </button>
                    </>
                  )}

                  {guest.status_kunjungan === 'DISETUJUI_MASUK' && (
                    <span
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[#F5F5F4] text-[#57534E] border border-[#E7E5E4]"
                      title="Keputusan Silakan Masuk sudah dikunci agar tidak berubah ganda."
                    >
                      <Lock className="w-3.5 h-3.5 text-[#78716C]" strokeWidth={1.75} />
                      <span>
                        Keputusan terkunci:{' '}
                        <strong className="text-[#15803D]">Silakan Masuk</strong>
                      </span>
                    </span>
                  )}

                  {guest.status_kunjungan === 'DITOLAK_JADWAL_ULANG' && (
                    <span
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[#F5F5F4] text-[#57534E] border border-[#E7E5E4]"
                      title="Keputusan Dijadwalkan Ulang sudah dikunci agar tidak berubah ganda."
                    >
                      <Lock className="w-3.5 h-3.5 text-[#78716C]" strokeWidth={1.75} />
                      <span>
                        Keputusan terkunci:{' '}
                        <strong className="text-[#B91C1C]">Dijadwalkan Ulang</strong>
                      </span>
                    </span>
                  )}

                  {guest.status_kunjungan !== 'SELESAI' &&
                    guest.status_kunjungan !== 'DITOLAK_JADWAL_ULANG' && (
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() =>
                          void executeDisposition(
                            guest.kode_tiket,
                            'SELESAI',
                            guest.catatan_pimpinan || 'Kunjungan selesai dicatat petugas.'
                          )
                        }
                        className="sigap-btn-secondary text-xs py-1.5 px-3 ml-auto"
                      >
                        <LogOut className="w-3.5 h-3.5" strokeWidth={1.75} />
                        <span>Tandai Selesai (Check-Out)</span>
                      </button>
                    )}

                  {guest.status_kunjungan === 'SELESAI' && (
                    <span className="inline-flex items-center gap-1 text-xs text-[#57534E]">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#15803D]" strokeWidth={1.75} />
                      <span>
                        Check-Out tercatat pada{' '}
                        {formatIndonesianDateTime(guest.waktu_keluar)}
                      </span>
                    </span>
                  )}

                  {isSuperAdmin && (
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() =>
                        setDeleteTarget({
                          kind: 'GUEST',
                          code: guest.kode_tiket,
                          name: guest.nama_tamu,
                        })
                      }
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] cursor-pointer disabled:opacity-50 ${
                        guest.status_kunjungan === 'SELESAI' ||
                        guest.status_kunjungan === 'DITOLAK_JADWAL_ULANG'
                          ? 'ml-auto'
                          : ''
                      }`}
                      title="Hapus data kunjungan, foto swafoto Drive, dan survei terkait (Khusus Super Admin)"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Hapus</span>
                    </button>
                  )}
                </div>

                {/* Form Catatan Disposisi Inline */}
                {isEditing && (
                  <div
                    id={`disposition-form-${guest.kode_tiket}`}
                    className="rounded-lg border border-[#D6D3D1] bg-[#FAF9F6] p-4 space-y-3 scroll-mt-24"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-[#1C1917]">
                        {actionMode === 'DIALIHKAN'
                          ? 'Alihkan Kunjungan ke Pejabat / Bidang Terkait'
                          : actionMode === 'DITOLAK_JADWAL_ULANG'
                            ? 'Beri Catatan Penjadwalan Ulang'
                            : 'Beri Catatan Antrean untuk Tamu'}
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveActionTicket(null)}
                        className="text-[#78716C] hover:text-[#1C1917] cursor-pointer"
                      >
                        <X className="w-4 h-4" strokeWidth={1.75} />
                      </button>
                    </div>

                    {actionMode === 'DIALIHKAN' && (
                      <div className="space-y-2.5">
                        <div className="space-y-1">
                          <label className="text-xs font-semibold text-[#292524] block">
                            Pejabat / Bidang Tujuan
                          </label>
                          <ModernSelect
                            size="sm"
                            searchable
                            allowEmptySelection={false}
                            searchPlaceholder="Cari nama pejabat tujuan..."
                            value={redirectTarget}
                            onChange={setRedirectTarget}
                            options={[
                              ...officials.map((o) => ({
                                value: `${o.nama_pejabat} (${o.jabatan})`,
                                label: o.nama_pejabat,
                                description: o.jabatan,
                                keywords: `${o.id_pejabat} ${o.nama_pejabat} ${o.jabatan}`,
                              })),
                              {
                                value: CUSTOM_REDIRECT_VALUE,
                                label: 'Lainnya',
                                description: 'Sebutkan nama / tujuan secara manual',
                                keywords: 'lainnya manual',
                              },
                            ]}
                          />
                        </div>

                        {redirectTarget === CUSTOM_REDIRECT_VALUE && (
                          <div className="space-y-1">
                            <label className="text-xs font-semibold text-[#292524] block">
                              Nama Pejabat / Tujuan yang Dituju{' '}
                              <span className="text-[#B91C1C]">*</span>
                            </label>
                            <input
                              type="text"
                              value={customRedirectTarget}
                              onChange={(e) =>
                                setCustomRedirectTarget(e.target.value)
                              }
                              placeholder="Tuliskan nama pegawai, pejabat, atau bagian yang dituju tamu"
                              className="sigap-input text-xs bg-white"
                            />
                            <p className="text-[11px] text-[#78716C]">
                              Terisi otomatis sesuai tujuan kunjungan tamu ({guest.tujuan_pejabat || '—'}) dan dapat Anda sesuaikan.
                            </p>
                          </div>
                        )}
                      </div>
                    )}

                    {actionMode === 'DITOLAK_JADWAL_ULANG' &&
                      guestHistory.rescheduleCount > 0 && (
                        <div className="rounded-lg border border-[#FCD34D] bg-[#FFFBEB] p-2.5 flex items-start gap-2 text-xs text-[#92400E]">
                          <AlertTriangle
                            className="w-4 h-4 shrink-0 mt-0.5 text-[#B45309]"
                            strokeWidth={2}
                          />
                          <span>
                            <strong>Pengingat Sebelum Menjadwalkan Ulang:</strong>{' '}
                            Tamu ini sudah pernah diminta menjadwalkan ulang{' '}
                            <strong>{guestHistory.rescheduleCount}×</strong>{' '}
                            sebelumnya
                            {guestHistory.lastRescheduleDateLabel
                              ? ` (terakhir ${guestHistory.lastRescheduleDateLabel})`
                              : ''}
                            . Pertimbangkan memprioritaskan penerimaan hari ini.
                          </span>
                        </div>
                      )}

                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-[#292524] block">
                        Catatan / Pesan untuk Tamu &amp; Resepsionis
                      </label>
                      <textarea
                        rows={2}
                        value={actionNote}
                        onChange={(e) => setActionNote(e.target.value)}
                        placeholder={
                          actionMode === 'DIALIHKAN'
                            ? 'Contoh: Mohon diarahkan ke ruang Sekretaris untuk tindak lanjut berkas.'
                            : actionMode === 'DITOLAK_JADWAL_ULANG'
                              ? 'Contoh: Pimpinan sedang dinas luar. Mohon hubungi sekretariat untuk jadwal besok pukul 10.00.'
                              : 'Contoh: Mohon menunggu sekitar 15 menit di ruang tamu lobi.'
                        }
                        className="sigap-input text-xs"
                      />
                    </div>

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveActionTicket(null)}
                        className="sigap-btn-secondary text-xs py-1.5 px-3"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={
                          isSaving ||
                          (actionMode === 'DIALIHKAN' &&
                            redirectTarget === CUSTOM_REDIRECT_VALUE &&
                            customRedirectTarget.trim().length < 2)
                        }
                        onClick={() => {
                          const finalRedirect =
                            actionMode === 'DIALIHKAN'
                              ? redirectTarget === CUSTOM_REDIRECT_VALUE
                                ? customRedirectTarget.trim()
                                : redirectTarget
                              : undefined;
                          if (actionMode === 'DIALIHKAN' && !finalRedirect) {
                            setErrorMsg(
                              'Mohon pilih pejabat tujuan atau tuliskan nama tujuan lainnya.'
                            );
                            return;
                          }
                          void executeDisposition(
                            guest.kode_tiket,
                            actionMode,
                            actionNote.trim(),
                            finalRedirect
                          );
                        }}
                        className="sigap-btn-primary text-xs py-1.5 px-3.5"
                      >
                        {isSaving ? 'Menyimpan...' : 'Simpan Disposisi'}
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Modal Perbesar Foto */}
      {zoomPhoto && (
        <div
          className="fixed inset-0 z-50 bg-[#1C1917]/80 flex items-center justify-center p-4"
          onClick={() => setZoomPhoto(null)}
        >
          <div
            className="bg-white rounded-lg max-w-lg w-full overflow-hidden border border-[#E7E5E4]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 bg-[#1C1917] text-white flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold">{zoomPhoto.name}</p>
                <p className="text-[11px] text-[#D6D3D1]">{zoomPhoto.ticket}</p>
              </div>
              <button
                type="button"
                onClick={() => setZoomPhoto(null)}
                className="p-1 text-[#D6D3D1] hover:text-white cursor-pointer"
                aria-label="Tutup pratinjau foto"
              >
                <X className="w-5 h-5" strokeWidth={1.75} />
              </button>
            </div>
            <div className="p-4 bg-[#FAF9F6]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={zoomPhoto.src}
                alt={`Swafoto ${zoomPhoto.name}`}
                className="w-full max-h-[70vh] object-contain rounded-lg border border-[#E7E5E4] bg-[#1C1917]"
                onError={(e) => {
                  const img = e.currentTarget;
                  if (zoomPhoto.fallback && img.src !== zoomPhoto.fallback) {
                    img.src = zoomPhoto.fallback;
                  }
                }}
              />
            </div>
          </div>
        </div>
      )}
      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        title={
          deleteTarget?.kind === 'GUEST'
            ? 'Hapus Data Kunjungan Tamu?'
            : 'Hapus Data Rencana Kunjungan?'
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
