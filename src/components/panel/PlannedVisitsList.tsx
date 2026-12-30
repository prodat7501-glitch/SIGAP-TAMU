'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  Building,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock,
  Forward,
  Loader2,
  Lock,
  MessageCircle,
  Send,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  deletePlannedVisit,
  updatePlannedVisitStatus,
} from '@/lib/gas-api';
import { ModernSelect } from '@/components/ModernSelect';
import { ConfirmDeleteModal } from '@/components/panel/ConfirmDeleteModal';
import { NotifyLeaderWaButton } from '@/components/panel/NotifyLeaderWaButton';
import { GuestHistoryBadge } from '@/components/panel/GuestHistoryBadge';
import { getGuestHistorySummary } from '@/lib/guest-history';
import {
  buildPlannedVisitWhatsAppUrl,
  formatPlanDateIndo,
  formatPlanTimeWita,
  formatVisitCategory,
  PLAN_STATUS_META,
} from '@/lib/formatters';
import { scrollToElement } from '@/lib/scroll-focus';
import type {
  FullGuestRecord,
  FullPlannedVisitRecord,
  OfficialRecord,
  PlannedVisitStatus,
} from '@/types/sigap';

interface PlannedVisitsListProps {
  token: string;
  plans: FullPlannedVisitRecord[];
  allGuests?: FullGuestRecord[];
  officials?: OfficialRecord[];
  canRouteAll?: boolean;
  canApprovePlan?: boolean;
  isSuperAdmin?: boolean;
  onRefresh: () => void;
}

const CUSTOM_ROUTE_VALUE = 'LAINNYA';

const TIME_SLOTS = [
  '08:00',
  '08:30',
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '13:00',
  '13:30',
  '14:00',
  '14:30',
  '15:00',
  '15:30',
];

export function PlannedVisitsList({
  token,
  plans,
  allGuests = [],
  officials = [],
  canRouteAll = false,
  canApprovePlan = true,
  isSuperAdmin = false,
  onRefresh,
}: PlannedVisitsListProps) {
  const [savingCode, setSavingCode] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    code: string;
    name: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Form Arahkan Tujuan
  const [routingCode, setRoutingCode] = useState<string | null>(null);
  const [routeTarget, setRouteTarget] = useState<string>('');
  const [customRouteTarget, setCustomRouteTarget] = useState<string>('');
  const [routeNote, setRouteNote] = useState<string>('');

  // Form Jadwalkan Ulang (Alasan & Usulan Jadwal Pengganti)
  const [rescheduleCode, setRescheduleCode] = useState<string | null>(null);
  const [proposedDate, setProposedDate] = useState<string>('');
  const [proposedTime, setProposedTime] = useState<string>('');
  const [rescheduleReason, setRescheduleReason] = useState<string>('');

  // Banner siap kirim WA tepat setelah status disimpan
  const [readyNotify, setReadyNotify] = useState<{
    kode: string;
    status: PlannedVisitStatus;
    catatan: string;
  } | null>(null);

  const originUrl =
    typeof window !== 'undefined' ? window.location.origin : '';

  const openRouteForm = (plan: FullPlannedVisitRecord) => {
    if (plan.status_rencana !== 'TERJADWAL') return;
    setErrorMsg(null);
    setRescheduleCode(null);
    setRoutingCode(plan.kode_rencana);
    const guestTarget = String(plan.tujuan_pejabat || '').trim();
    const matchedOfficial = officials.find((o) =>
      guestTarget.toLowerCase().includes(String(o.nama_pejabat || '').toLowerCase())
    );
    if (matchedOfficial) {
      setRouteTarget(`${matchedOfficial.nama_pejabat} (${matchedOfficial.jabatan})`);
    } else if (guestTarget) {
      setRouteTarget(CUSTOM_ROUTE_VALUE);
    } else if (officials[0]) {
      setRouteTarget(`${officials[0].nama_pejabat} (${officials[0].jabatan})`);
    } else {
      setRouteTarget(CUSTOM_ROUTE_VALUE);
    }
    setCustomRouteTarget(guestTarget);
    setRouteNote(plan.catatan_petugas || '');
    scrollToElement(`route-form-${plan.kode_rencana}`, {
      block: 'center',
      focusInput: true,
      flash: true,
      delayMs: 60,
    });
  };

  const openRescheduleForm = (plan: FullPlannedVisitRecord) => {
    if (plan.status_rencana !== 'TERJADWAL') return;
    setErrorMsg(null);
    setRoutingCode(null);
    setRescheduleCode(plan.kode_rencana);
    setProposedDate('');
    setProposedTime('');
    setRescheduleReason('');
    scrollToElement(`reschedule-form-${plan.kode_rencana}`, {
      block: 'center',
      focusInput: true,
      flash: true,
      delayMs: 60,
    });
  };

  const handleUpdate = async (
    kodeRencana: string,
    statusRencana: PlannedVisitStatus,
    catatan: string,
    tujuanPejabat?: string
  ) => {
    if (savingCode === kodeRencana) return;
    setSavingCode(kodeRencana);
    setErrorMsg(null);
    try {
      await updatePlannedVisitStatus({
        token,
        kode_rencana: kodeRencana,
        status_rencana: statusRencana,
        catatan_petugas: catatan,
        tujuan_pejabat: tujuanPejabat,
      });
      setRoutingCode(null);
      setRescheduleCode(null);
      if (statusRencana === 'DISETUJUI' || statusRencana === 'JADWAL_ULANG') {
        setReadyNotify({
          kode: kodeRencana,
          status: statusRencana,
          catatan,
        });
      }
      onRefresh();
      scrollToElement(`plan-card-${kodeRencana}`, {
        block: 'center',
        flash: true,
        delayMs: 260,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Gagal memperbarui status rencana kunjungan.'
      );
    } finally {
      setSavingCode(null);
    }
  };

  const handleConfirmReschedule = (plan: FullPlannedVisitRecord) => {
    const parts: string[] = [];
    if (proposedDate) {
      const dateStr = formatPlanDateIndo(proposedDate);
      parts.push(
        proposedTime
          ? `Usulan jadwal pengganti: ${dateStr}, Pukul ${proposedTime} WITA.`
          : `Usulan tanggal pengganti: ${dateStr}.`
      );
    } else if (proposedTime) {
      parts.push(`Usulan jam pengganti: Pukul ${proposedTime} WITA.`);
    }

    const reasonClean = rescheduleReason.trim();
    if (reasonClean) {
      parts.push(reasonClean);
    }

    const finalNote =
      parts.join(' ') ||
      'Mohon maaf, jadwal perlu disesuaikan ulang. Silakan ajukan jadwal pengganti atau hubungi sekretariat.';

    void handleUpdate(plan.kode_rencana, 'JADWAL_ULANG', finalNote);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await deletePlannedVisit({
        token,
        kode_rencana: deleteTarget.code,
      });
      setSuccessMsg(
        `Rencana kunjungan ${deleteTarget.code} (${deleteTarget.name}) berhasil dihapus dari sistem.`
      );
      setDeleteTarget(null);
      onRefresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Gagal menghapus rencana kunjungan.'
      );
    } finally {
      setDeleting(false);
    }
  };

  // Rencana yang sudah HADIR atau DIBATALKAN otomatis berpindah ke tab Riwayat Tamu
  const activePlans = plans.filter(
    (p) => p.status_rencana !== 'HADIR' && p.status_rencana !== 'DIBATALKAN'
  );

  return (
    <div className="space-y-3">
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

      {activePlans.length === 0 ? (
        <div className="sigap-card p-10 text-center space-y-1.5">
          <p className="text-sm font-semibold text-[#292524]">
            Tidak ada rencana kunjungan aktif saat ini.
          </p>
          <p className="text-xs text-[#78716C]">
            Rencana kunjungan yang sudah <strong>Hadir</strong> atau{' '}
            <strong>Dibatalkan</strong> otomatis berpindah ke tab{' '}
            <strong>Riwayat Tamu</strong>.
          </p>
        </div>
      ) : (
        activePlans.map((p) => {
        const meta = PLAN_STATUS_META[p.status_rencana] || PLAN_STATUS_META.TERJADWAL;
        const isSaving = savingCode === p.kode_rencana;
        const history = getGuestHistorySummary(
          p,
          allGuests,
          plans,
          p.kode_rencana
        );
        const showNotifyBanner =
          readyNotify && readyNotify.kode === p.kode_rencana && p.no_whatsapp;

        const waUrl = buildPlannedVisitWhatsAppUrl(
          showNotifyBanner
            ? {
                ...p,
                status_rencana: readyNotify.status,
                catatan_petugas: readyNotify.catatan || p.catatan_petugas,
              }
            : p,
          originUrl
        );

        return (
          <article
            key={p.kode_rencana}
            id={`plan-card-${p.kode_rencana}`}
            className="sigap-card p-4 sm:p-5 space-y-3 scroll-mt-24"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold px-2 py-0.5 rounded bg-[#FDF2F2] text-[#7F1D1D] border border-[#F8D7DA]">
                    {p.kode_rencana}
                  </span>
                  <span
                    className={`text-xs font-semibold px-2.5 py-0.5 rounded border ${meta.badgeBg} ${meta.badgeText} ${meta.badgeBorder}`}
                  >
                    {meta.label}
                  </span>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#FAF9F6] text-[#57534E] border border-[#E7E5E4]">
                    {p.jenis_tamu}
                  </span>
                </div>
                <h3 className="font-heading text-base font-bold text-[#1C1917]">
                  {p.nama_tamu}
                </h3>
              </div>

              <div className="text-right text-xs text-[#292524] space-y-0.5">
                <p className="inline-flex items-center gap-1 font-bold text-[#7F1D1D]">
                  <Calendar className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>{formatPlanDateIndo(p.tanggal_rencana)}</span>
                </p>
                <p className="flex items-center justify-end gap-1 text-[#57534E]">
                  <Clock className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Pukul {formatPlanTimeWita(p.jam_rencana)} WITA</span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#57534E]">
              <span className="inline-flex items-center gap-1">
                <Building className="w-3.5 h-3.5" strokeWidth={1.75} />
                <strong className="text-[#292524]">{p.asal_instansi}</strong>
              </span>
              <span className="inline-flex items-center gap-1">
                <Users className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{p.jumlah_rombongan || 1} orang</span>
              </span>
              <span>
                Tujuan: <strong className="text-[#7F1D1D]">{p.tujuan_pejabat}</strong>
              </span>
              <span>{formatVisitCategory(p.kategori_keperluan)}</span>
            </div>

            <div className="rounded-lg bg-[#FAF9F6] border border-[#E7E5E4] p-3 text-xs sm:text-sm text-[#292524]">
              {p.maksud_tujuan}
            </div>

            <GuestHistoryBadge history={history} />

            {p.catatan_petugas && (
              <div
                className={`rounded-lg border px-3 py-2 text-xs leading-relaxed ${
                  p.status_rencana === 'JADWAL_ULANG'
                    ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                    : 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                }`}
              >
                <strong>Catatan:</strong> {p.catatan_petugas}
              </div>
            )}

            {/* Banner Aksi Cepat Kirim Kabar WA Setelah Disetujui / Dijadwalkan Ulang */}
            {showNotifyBanner && (
              <div className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs text-[#166534]">
                <span className="font-medium">
                  Status berhasil disimpan. Kirim pesan resmi otomatis ke WhatsApp{' '}
                  <strong>{p.nama_tamu}</strong> agar tamu langsung mengetahuinya:
                </span>
                <div className="flex items-center gap-2">
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white font-semibold"
                  >
                    <Send className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Kirim Kabar ke WA Tamu</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setReadyNotify(null)}
                    className="text-[#166534]/70 hover:text-[#166534] cursor-pointer"
                    aria-label="Tutup pengingat kirim WA"
                  >
                    <X className="w-4 h-4" strokeWidth={1.75} />
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E7E5E4]">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {p.no_whatsapp && (
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg font-semibold text-[#15803D] bg-[#F0FDF4] hover:bg-[#DCFCE7] border border-[#BBF7D0] transition-colors"
                    title="Buka WhatsApp dengan draf pesan resmi KPU Kab. Gorontalo"
                  >
                    <MessageCircle className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Kirim Kabar WA ({p.no_whatsapp})</span>
                  </a>
                )}
                {canRouteAll && (
                  <NotifyLeaderWaButton
                    kind="PLAN"
                    code={p.kode_rencana}
                    guestName={p.nama_tamu}
                    instansi={p.asal_instansi}
                    rombongan={p.jumlah_rombongan || 1}
                    tujuan={p.tujuan_pejabat}
                    kategori={p.kategori_keperluan}
                    maksud={p.maksud_tujuan}
                    tanggalRencana={p.tanggal_rencana}
                    jamRencana={p.jam_rencana}
                    officials={officials}
                  />
                )}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2">
                {p.status_rencana === 'TERJADWAL' ? (
                  <div className="flex flex-wrap items-center gap-2">
                    {canApprovePlan && (
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() =>
                          void handleUpdate(
                            p.kode_rencana,
                            'DISETUJUI',
                            'Jadwal kunjungan disetujui. Silakan hadir sesuai waktu yang dijadwalkan.'
                          )
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#15803D] hover:bg-[#166534] text-white cursor-pointer disabled:opacity-50"
                      >
                        {isSaving ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                        )}
                        <span>Setujui Jadwal</span>
                      </button>
                    )}

                    {canRouteAll && officials.length > 0 && (
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => openRouteForm(p)}
                        className={
                          !canApprovePlan
                            ? 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#7F1D1D] hover:bg-[#881337] text-white cursor-pointer disabled:opacity-50'
                            : 'sigap-btn-secondary text-xs py-1.5 px-3'
                        }
                      >
                        <Forward
                          className={`w-3.5 h-3.5 ${!canApprovePlan ? 'text-[#FDE68A]' : 'text-[#7F1D1D]'}`}
                          strokeWidth={1.75}
                        />
                        <span>Arahkan Tujuan</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => openRescheduleForm(p)}
                      className="sigap-btn-secondary text-xs py-1.5 px-3"
                    >
                      <CalendarClock
                        className="w-3.5 h-3.5 text-[#B45309]"
                        strokeWidth={1.75}
                      />
                      <span>Jadwalkan Ulang</span>
                    </button>
                  </div>
                ) : (
                  <div
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[#F5F5F4] text-[#57534E] border border-[#E7E5E4]"
                    title="Keputusan sudah dikunci untuk mencegah perubahan ganda atau klik berulang."
                  >
                    <Lock className="w-3.5 h-3.5 text-[#78716C]" strokeWidth={1.75} />
                    <span>
                      Keputusan terkunci:{' '}
                      <strong className="text-[#292524]">{meta.label}</strong>
                    </span>
                  </div>
                )}

                {isSuperAdmin && (
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() =>
                      setDeleteTarget({
                        code: p.kode_rencana,
                        name: p.nama_tamu,
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] cursor-pointer disabled:opacity-50"
                    title="Hapus rencana kunjungan (Khusus Super Admin)"
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Hapus</span>
                  </button>
                )}
              </div>
            </div>

            {/* Form Inline: Alasan & Usulan Jadwal Pengganti */}
            {rescheduleCode === p.kode_rencana && p.status_rencana === 'TERJADWAL' && (
              <div
                id={`reschedule-form-${p.kode_rencana}`}
                className="rounded-lg border border-[#FECACA] bg-[#FEF2F2]/60 p-4 space-y-3 scroll-mt-24"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#7F1D1D]">
                    Jadwalkan Ulang Kunjungan — {p.nama_tamu}
                  </p>
                  <button
                    type="button"
                    onClick={() => setRescheduleCode(null)}
                    className="text-[#78716C] hover:text-[#1C1917] cursor-pointer"
                    aria-label="Tutup form jadwalkan ulang"
                  >
                    <X className="w-4 h-4" strokeWidth={1.75} />
                  </button>
                </div>

                {history.rescheduleCount > 0 && (
                  <div className="rounded-lg border border-[#FCD34D] bg-[#FFFBEB] p-2.5 flex items-start gap-2 text-xs text-[#92400E]">
                    <AlertTriangle
                      className="w-4 h-4 shrink-0 mt-0.5 text-[#B45309]"
                      strokeWidth={2}
                    />
                    <span>
                      <strong>Pengingat Sebelum Menjadwalkan Ulang:</strong> Tamu ini
                      sudah pernah diminta menjadwalkan ulang{' '}
                      <strong>{history.rescheduleCount}×</strong> sebelumnya
                      {history.lastRescheduleDateLabel
                        ? ` (terakhir ${history.lastRescheduleDateLabel})`
                        : ''}
                      . Pastikan alasan penyesuaian sangat jelas agar tamu tetap merasa
                      dihargai.
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#292524] block">
                      Usulan Tanggal Pengganti{' '}
                      <span className="text-[#78716C] font-normal">(Opsional)</span>
                    </label>
                    <input
                      type="date"
                      value={proposedDate}
                      onChange={(e) => setProposedDate(e.target.value)}
                      className="sigap-input text-xs bg-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#292524] block">
                      Usulan Jam Pengganti{' '}
                      <span className="text-[#78716C] font-normal">(Opsional)</span>
                    </label>
                    <ModernSelect
                      size="sm"
                      searchable={false}
                      value={proposedTime}
                      onChange={setProposedTime}
                      placeholder="-- Pilih Jam (Opsional) --"
                      options={TIME_SLOTS.map((slot) => ({
                        value: slot,
                        label: `Pukul ${slot} WITA`,
                      }))}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#292524] block">
                    Alasan &amp; Pesan untuk Tamu <span className="text-[#B91C1C]">*</span>
                  </label>
                  <textarea
                    rows={2}
                    value={rescheduleReason}
                    onChange={(e) => setRescheduleReason(e.target.value)}
                    placeholder="Contoh: Pimpinan sedang melaksanakan rapat pleno. Mohon hadir pada jadwal pengganti yang diusulkan."
                    className="sigap-input text-xs bg-white"
                  />
                  <p className="text-[11px] text-[#57534E]">
                    Catatan ini langsung terlihat oleh tamu pada menu{' '}
                    <strong>Cek Tiket</strong> (kode {p.kode_rencana}) dan otomatis
                    masuk ke draf pesan WhatsApp.
                  </p>
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setRescheduleCode(null)}
                    className="sigap-btn-secondary text-xs py-1.5 px-3"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={isSaving || rescheduleReason.trim().length < 3}
                    onClick={() => handleConfirmReschedule(p)}
                    className="sigap-btn-primary text-xs py-1.5 px-3.5"
                  >
                    {isSaving ? 'Menyimpan...' : 'Simpan Jadwal Ulang'}
                  </button>
                </div>
              </div>
            )}

            {/* Form Inline: Arahkan Tujuan */}
            {routingCode === p.kode_rencana &&
              p.status_rencana === 'TERJADWAL' &&
              canRouteAll &&
              officials.length > 0 && (
              <div
                id={`route-form-${p.kode_rencana}`}
                className="rounded-lg border border-[#D6D3D1] bg-[#FAF9F6] p-3.5 space-y-2.5 scroll-mt-24"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#1C1917]">
                    Arahkan Rencana Kunjungan ke Pejabat Tujuan
                  </p>
                  <button
                    type="button"
                    onClick={() => setRoutingCode(null)}
                    className="text-[#78716C] hover:text-[#1C1917] cursor-pointer"
                  >
                    <X className="w-4 h-4" strokeWidth={1.75} />
                  </button>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#292524] block">
                    Pejabat / Bidang Tujuan
                  </label>
                  <ModernSelect
                    size="sm"
                    searchable
                    allowEmptySelection={false}
                    searchPlaceholder="Cari nama pejabat tujuan..."
                    value={routeTarget}
                    onChange={setRouteTarget}
                    options={[
                      ...officials.map((o) => ({
                        value: `${o.nama_pejabat} (${o.jabatan})`,
                        label: o.nama_pejabat,
                        description: o.jabatan,
                        keywords: `${o.id_pejabat} ${o.nama_pejabat} ${o.jabatan}`,
                      })),
                      {
                        value: CUSTOM_ROUTE_VALUE,
                        label: 'Lainnya',
                        description: 'Sebutkan nama / tujuan secara manual',
                        keywords: 'lainnya manual',
                      },
                    ]}
                  />
                </div>

                {routeTarget === CUSTOM_ROUTE_VALUE && (
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#292524] block">
                      Nama Pejabat / Tujuan yang Dituju{' '}
                      <span className="text-[#B91C1C]">*</span>
                    </label>
                    <input
                      type="text"
                      value={customRouteTarget}
                      onChange={(e) => setCustomRouteTarget(e.target.value)}
                      placeholder="Tuliskan nama pegawai, pejabat, atau bagian yang dituju tamu"
                      className="sigap-input text-xs bg-white"
                    />
                    <p className="text-[11px] text-[#78716C]">
                      Terisi otomatis sesuai tujuan kunjungan tamu ({p.tujuan_pejabat || '—'}) dan dapat Anda sesuaikan.
                    </p>
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#292524] block">
                    Catatan Pengarahan (Opsional)
                  </label>
                  <input
                    type="text"
                    value={routeNote}
                    onChange={(e) => setRouteNote(e.target.value)}
                    placeholder="Contoh: Diarahkan oleh Front Office ke pejabat / pegawai terkait."
                    className="sigap-input text-xs"
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setRoutingCode(null)}
                    className="sigap-btn-secondary text-xs py-1.5 px-3"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={
                      isSaving ||
                      (routeTarget === CUSTOM_ROUTE_VALUE &&
                        customRouteTarget.trim().length < 2)
                    }
                    onClick={() => {
                      const finalTarget =
                        routeTarget === CUSTOM_ROUTE_VALUE
                          ? customRouteTarget.trim()
                          : routeTarget;
                      if (!finalTarget) {
                        setErrorMsg(
                          'Mohon pilih pejabat tujuan atau isi nama tujuan lainnya.'
                        );
                        return;
                      }
                      void handleUpdate(
                        p.kode_rencana,
                        p.status_rencana,
                        routeNote.trim() ||
                          `Tujuan kunjungan diarahkan ke ${finalTarget}.`,
                        finalTarget
                      );
                    }}
                    className="sigap-btn-primary text-xs py-1.5 px-3.5"
                  >
                    {isSaving ? 'Menyimpan...' : 'Simpan Pengarahan'}
                  </button>
                </div>
              </div>
            )}
          </article>
        );
      })
      )}
      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        title="Hapus Data Rencana Kunjungan?"
        codeLabel={deleteTarget?.code || ''}
        itemName={deleteTarget?.name || ''}
        description="Baris permohonan rencana kunjungan pada Google Sheets (RENCANA_KUNJUNGAN) akan dihapus dari sistem."
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
