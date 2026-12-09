'use client';

import { useState } from 'react';
import {
  Building,
  Calendar,
  CheckCircle2,
  Clock,
  Forward,
  Loader2,
  MessageCircle,
  Users,
  X,
} from 'lucide-react';
import { updatePlannedVisitStatus } from '@/lib/gas-api';
import {
  formatVisitCategory,
  formatWhatsAppLink,
} from '@/lib/formatters';
import type {
  FullPlannedVisitRecord,
  OfficialRecord,
  PlannedVisitStatus,
} from '@/types/sigap';

interface PlannedVisitsListProps {
  token: string;
  plans: FullPlannedVisitRecord[];
  officials?: OfficialRecord[];
  canRouteAll?: boolean;
  onRefresh: () => void;
}

const PLAN_STATUS_META: Record<
  PlannedVisitStatus,
  { label: string; bg: string; text: string; border: string }
> = {
  TERJADWAL: {
    label: 'Terjadwal',
    bg: 'bg-[#FFFBEB]',
    text: 'text-[#B45309]',
    border: 'border-[#FDE68A]',
  },
  DISETUJUI: {
    label: 'Jadwal Disetujui',
    bg: 'bg-[#F0FDF4]',
    text: 'text-[#15803D]',
    border: 'border-[#BBF7D0]',
  },
  JADWAL_ULANG: {
    label: 'Dijadwalkan Ulang',
    bg: 'bg-[#FEF2F2]',
    text: 'text-[#B91C1C]',
    border: 'border-[#FECACA]',
  },
  HADIR: {
    label: 'Sudah Hadir',
    bg: 'bg-[#F5F5F4]',
    text: 'text-[#44403C]',
    border: 'border-[#D6D3D1]',
  },
  DIBATALKAN: {
    label: 'Dibatalkan',
    bg: 'bg-[#F5F5F4]',
    text: 'text-[#78716C]',
    border: 'border-[#E7E5E4]',
  },
};

export function PlannedVisitsList({
  token,
  plans,
  officials = [],
  canRouteAll = false,
  onRefresh,
}: PlannedVisitsListProps) {
  const [savingCode, setSavingCode] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [routingCode, setRoutingCode] = useState<string | null>(null);
  const [routeTarget, setRouteTarget] = useState<string>('');
  const [routeNote, setRouteNote] = useState<string>('');

  const openRouteForm = (plan: FullPlannedVisitRecord) => {
    setErrorMsg(null);
    setRoutingCode(plan.kode_rencana);
    const first = officials[0];
    setRouteTarget(
      first ? `${first.nama_pejabat} (${first.jabatan})` : plan.tujuan_pejabat
    );
    setRouteNote(plan.catatan_petugas || '');
  };

  const handleUpdate = async (
    kodeRencana: string,
    statusRencana: PlannedVisitStatus,
    catatan: string,
    tujuanPejabat?: string
  ) => {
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
      onRefresh();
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

  if (plans.length === 0) {
    return (
      <div className="sigap-card p-10 text-center space-y-1.5">
        <p className="text-sm font-semibold text-[#292524]">
          Belum ada data rencana kunjungan yang masuk.
        </p>
        <p className="text-xs text-[#78716C]">
          Permohonan jadwal dari halaman Rencana Kunjungan akan tampil di sini.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {errorMsg && (
        <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#991B1B]">
          {errorMsg}
        </div>
      )}

      {plans.map((p) => {
        const meta = PLAN_STATUS_META[p.status_rencana] || PLAN_STATUS_META.TERJADWAL;
        const isSaving = savingCode === p.kode_rencana;

        return (
          <article key={p.kode_rencana} className="sigap-card p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold px-2 py-0.5 rounded bg-[#FDF2F2] text-[#7F1D1D] border border-[#F8D7DA]">
                    {p.kode_rencana}
                  </span>
                  <span
                    className={`text-xs font-semibold px-2.5 py-0.5 rounded border ${meta.bg} ${meta.text} ${meta.border}`}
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
                  <span>{p.tanggal_rencana}</span>
                </p>
                <p className="flex items-center justify-end gap-1 text-[#57534E]">
                  <Clock className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Pukul {p.jam_rencana}</span>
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

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E7E5E4]">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                {p.no_whatsapp && (
                  <a
                    href={formatWhatsAppLink(p.no_whatsapp)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[#15803D] hover:underline"
                  >
                    <MessageCircle className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>WhatsApp: {p.no_whatsapp}</span>
                  </a>
                )}
                {p.catatan_petugas && (
                  <span className="text-[#78716C]">
                    Catatan: {p.catatan_petugas}
                  </span>
                )}
              </div>

              {p.status_rencana !== 'HADIR' && (
                <div className="flex flex-wrap items-center gap-2">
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

                  {canRouteAll && officials.length > 0 && (
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => openRouteForm(p)}
                      className="sigap-btn-secondary text-xs py-1.5 px-3"
                    >
                      <Forward className="w-3.5 h-3.5 text-[#7F1D1D]" strokeWidth={1.75} />
                      <span>Arahkan Tujuan</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() =>
                      void handleUpdate(
                        p.kode_rencana,
                        'JADWAL_ULANG',
                        'Mohon koordinasi ulang jadwal melalui sekretariat.'
                      )
                    }
                    className="sigap-btn-secondary text-xs py-1.5 px-3"
                  >
                    <span>Jadwalkan Ulang</span>
                  </button>
                </div>
              )}
            </div>

            {routingCode === p.kode_rencana && canRouteAll && officials.length > 0 && (
              <div className="rounded-lg border border-[#D6D3D1] bg-[#FAF9F6] p-3.5 space-y-2.5">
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
                  <select
                    value={routeTarget}
                    onChange={(e) => setRouteTarget(e.target.value)}
                    className="sigap-input text-xs bg-white"
                  >
                    {officials.map((o) => (
                      <option
                        key={o.id_pejabat}
                        value={`${o.nama_pejabat} (${o.jabatan})`}
                      >
                        {o.nama_pejabat} — {o.jabatan}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#292524] block">
                    Catatan Pengarahan (Opsional)
                  </label>
                  <input
                    type="text"
                    value={routeNote}
                    onChange={(e) => setRouteNote(e.target.value)}
                    placeholder="Contoh: Diarahkan oleh Front Office ke pejabat terkait."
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
                    disabled={isSaving}
                    onClick={() =>
                      void handleUpdate(
                        p.kode_rencana,
                        p.status_rencana,
                        routeNote.trim() ||
                          `Tujuan kunjungan diarahkan ke ${routeTarget}.`,
                        routeTarget
                      )
                    }
                    className="sigap-btn-primary text-xs py-1.5 px-3.5"
                  >
                    {isSaving ? 'Menyimpan...' : 'Simpan Pengarahan'}
                  </button>
                </div>
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
