'use client';

import { FormEvent, Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  BookOpenCheck,
  Building,
  Calendar,
  CalendarCheck,
  CalendarClock,
  Clock,
  Loader2,
  LogOut,
  MessageSquareText,
  RefreshCw,
  Search,
  Star,
  User,
  Users,
} from 'lucide-react';
import { SplitLayoutShell } from '@/components/SplitLayoutShell';
import { DigitalVisitorPass } from '@/components/DigitalVisitorPass';
import { fetchTicketStatus, lookupPlannedVisit } from '@/lib/gas-api';
import {
  formatPlanDateIndo,
  formatPlanTimeWita,
  formatVisitCategory,
  maskPhoneDisplay,
  PLAN_STATUS_META,
} from '@/lib/formatters';
import { scrollToElement } from '@/lib/scroll-focus';
import type {
  PlannedVisitPublicRecord,
  PublicTicketRecord,
} from '@/types/sigap';

const LAST_TICKET_STORAGE_KEY = 'sigap_tamu_last_ticket';
const ACTIVE_SURVEY_TICKET_KEY = 'sigap_tamu_active_survey_ticket';

function TicketLookupContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialParam = searchParams.get('kode') || '';

  const [kodeInput, setKodeInput] = useState(initialParam);
  const [ticket, setTicket] = useState<PublicTicketRecord | null>(null);
  const [plannedVisit, setPlannedVisit] =
    useState<PlannedVisitPublicRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lookupCode = useCallback(async (kode: string) => {
    const cleaned = kode.trim().toUpperCase();
    if (!cleaned) {
      setError(
        'Mohon masukkan kode tiket (contoh: T-261209-0001) atau kode rencana kunjungan (contoh: R-261209-0001).'
      );
      return;
    }

    setLoading(true);
    setError(null);

    try {
      if (cleaned.startsWith('R-')) {
        const res = await lookupPlannedVisit(cleaned);
        setTicket(null);
        setPlannedVisit(res.data);
        scrollToElement('plan-result-card', {
          block: 'start',
          flash: true,
          delayMs: 80,
        });
        if (typeof window !== 'undefined') {
          try {
            window.sessionStorage.setItem(
              LAST_TICKET_STORAGE_KEY,
              res.data.kode_rencana
            );
          } catch {
            // Abaikan
          }
        }
      } else {
        const res = await fetchTicketStatus(cleaned);
        setPlannedVisit(null);
        setTicket(res.data);
        scrollToElement('ticket-result-card', {
          block: 'start',
          flash: true,
          delayMs: 80,
        });
        if (typeof window !== 'undefined') {
          try {
            window.sessionStorage.setItem(
              LAST_TICKET_STORAGE_KEY,
              res.data.kode_tiket
            );
          } catch {
            // Abaikan
          }
        }
      }
    } catch (err) {
      setTicket(null);
      setPlannedVisit(null);
      setError(
        err instanceof Error
          ? err.message
          : 'Data tiket atau rencana kunjungan tidak ditemukan. Mohon periksa kembali kode Anda.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialParam) {
      setKodeInput(initialParam.toUpperCase());
      void lookupCode(initialParam);
      return;
    }

    if (typeof window !== 'undefined') {
      try {
        // Hapus sisa penyimpanan lama di localStorage demi keamanan perangkat lobi bersama
        window.localStorage.removeItem(LAST_TICKET_STORAGE_KEY);
      } catch {
        // Abaikan
      }
      const saved = window.sessionStorage.getItem(LAST_TICKET_STORAGE_KEY);
      if (saved) {
        setKodeInput(saved);
        void lookupCode(saved);
      }
    }
  }, [initialParam, lookupCode]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    void lookupCode(kodeInput);
  };

  const handleClearScreen = () => {
    setTicket(null);
    setPlannedVisit(null);
    setKodeInput('');
    setError(null);
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.removeItem(LAST_TICKET_STORAGE_KEY);
        window.localStorage.removeItem(LAST_TICKET_STORAGE_KEY);
      } catch {
        // Abaikan
      }
    }
  };

  const handleGoToSurvey = () => {
    if (!ticket) return;
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem(
          ACTIVE_SURVEY_TICKET_KEY,
          JSON.stringify(ticket)
        );
      } catch {
        // Abaikan jika sessionStorage tidak tersedia
      }
    }
    router.push(`/survei?isi=1&kode=${encodeURIComponent(ticket.kode_tiket)}`);
  };

  const activeCode = ticket?.kode_tiket || plannedVisit?.kode_rencana || '';
  const planMeta = plannedVisit
    ? PLAN_STATUS_META[plannedVisit.status_rencana] ||
      PLAN_STATUS_META.TERJADWAL
    : null;
  const maskedPlanWa = plannedVisit
    ? maskPhoneDisplay(
        plannedVisit.whatsapp_tersamarkan || plannedVisit.no_whatsapp
      )
    : '';

  return (
    <SplitLayoutShell
      eyebrow="PEMANTAUAN KUNJUNGAN & RENCANA JADWAL"
      title="Cek Status Tiket & Rencana"
      description="Pantau persetujuan, catatan penjadwalan ulang, atau disposisi pimpinan menggunakan Kode Tiket (T-...) maupun Kode Rencana Kunjungan (R-...)."
      sidebarNote="Masukkan kode T-... untuk tiket Daftar Hadir, atau kode R-... untuk memantau apakah Rencana Kunjungan Anda sudah disetujui atau dijadwalkan ulang."
    >
      <div className="space-y-5">
        {/* Form Pencarian Kode Tiket / Kode Rencana */}
        <form
          onSubmit={handleSearchSubmit}
          className="no-print sigap-card p-4 sm:p-5 flex flex-col sm:flex-row gap-3 items-stretch sm:items-end"
        >
          <div className="flex-1 space-y-1.5">
            <label
              htmlFor="kode_tiket_input"
              className="block text-xs font-semibold text-[#292524]"
            >
              Kode Tiket (T-...) atau Kode Rencana Kunjungan (R-...)
            </label>
            <input
              id="kode_tiket_input"
              type="text"
              value={kodeInput}
              onChange={(e) => setKodeInput(e.target.value.toUpperCase())}
              placeholder="Contoh: T-261209-0001 atau R-261209-0001"
              className="sigap-input uppercase font-semibold tracking-wide"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={loading}
              className="sigap-btn-primary text-sm flex-1 sm:flex-none"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} />
              ) : (
                <Search className="w-4 h-4" strokeWidth={1.75} />
              )}
              <span>Cek Status</span>
            </button>

            {activeCode && (
              <>
                <button
                  type="button"
                  onClick={() => void lookupCode(activeCode)}
                  disabled={loading}
                  className="sigap-btn-secondary text-sm"
                  title="Muat ulang status terbaru"
                >
                  <RefreshCw
                    className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`}
                    strokeWidth={1.75}
                  />
                  <span className="hidden sm:inline">Muat Ulang</span>
                </button>
                <button
                  type="button"
                  onClick={handleClearScreen}
                  className="sigap-btn-secondary text-xs"
                  title="Bersihkan tampilan tiket dari perangkat ini"
                >
                  <span>Bersihkan</span>
                </button>
              </>
            )}
          </div>
        </form>

        {error && (
          <div className="no-print rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-4 flex items-start gap-2.5 text-sm text-[#991B1B]">
            <AlertCircle
              className="w-4 h-4 shrink-0 mt-0.5 text-[#B91C1C]"
              strokeWidth={1.75}
            />
            <span>{error}</span>
          </div>
        )}

        {/* Hasil 1: Kartu Status Rencana Kunjungan (Kode R-...) */}
        {plannedVisit && planMeta && (
          <div id="plan-result-card" className="space-y-4 scroll-mt-24">
            <article className="sigap-card overflow-hidden">
              <div className="bg-[#7F1D1D] text-white px-5 py-4 border-b-2 border-[#B45309] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <CalendarCheck
                    className="w-5 h-5 text-[#FEF3C7]"
                    strokeWidth={1.75}
                  />
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-[#FDE68A] font-semibold">
                      Status Rencana Kunjungan — SIGAP TAMU
                    </p>
                    <h2 className="font-heading text-lg font-bold tracking-wide">
                      {plannedVisit.kode_rencana}
                    </h2>
                  </div>
                </div>

                <span
                  className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold border ${planMeta.badgeBg} ${planMeta.badgeText} ${planMeta.badgeBorder}`}
                >
                  {planMeta.label}
                </span>
              </div>

              <div className="p-5 sm:p-6 space-y-5">
                {/* Banner Status & Catatan Pimpinan/Petugas */}
                <div
                  className={`rounded-lg border p-4 space-y-2 ${
                    plannedVisit.status_rencana === 'JADWAL_ULANG'
                      ? 'bg-[#FEF2F2] border-[#FECACA]'
                      : plannedVisit.status_rencana === 'DISETUJUI'
                        ? 'bg-[#F0FDF4] border-[#BBF7D0]'
                        : 'bg-[#FFFBEB] border-[#FDE68A]'
                  }`}
                >
                  <p className="text-xs sm:text-sm font-semibold text-[#1C1917]">
                    {planMeta.description}
                  </p>

                  {plannedVisit.catatan_petugas && (
                    <div className="pt-2 border-t border-black/10 flex items-start gap-2 text-xs sm:text-sm text-[#1C1917]">
                      <MessageSquareText
                        className="w-4 h-4 shrink-0 mt-0.5 text-[#7F1D1D]"
                        strokeWidth={1.75}
                      />
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#7F1D1D] block">
                          Catatan Pimpinan / Sekretariat
                        </span>
                        <p className="mt-0.5 leading-relaxed">
                          {plannedVisit.catatan_petugas}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Detail Jadwal & Identitas Tersamarkan */}
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div className="space-y-0.5">
                    <dt className="text-xs text-[#78716C] flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Tanggal Rencana</span>
                    </dt>
                    <dd className="font-bold text-[#7F1D1D]">
                      {formatPlanDateIndo(plannedVisit.tanggal_rencana)}
                    </dd>
                  </div>

                  <div className="space-y-0.5">
                    <dt className="text-xs text-[#78716C] flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Perkiraan Jam Kedatangan</span>
                    </dt>
                    <dd className="font-semibold text-[#1C1917]">
                      Pukul {formatPlanTimeWita(plannedVisit.jam_rencana)} WITA
                    </dd>
                  </div>

                  <div className="space-y-0.5">
                    <dt className="text-xs text-[#78716C] flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Nama Pengunjung</span>
                    </dt>
                    <dd className="font-semibold text-[#1C1917]">
                      {plannedVisit.nama_tamu}
                    </dd>
                  </div>

                  <div className="space-y-0.5">
                    <dt className="text-xs text-[#78716C] flex items-center gap-1.5">
                      <Building className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Asal Instansi / Lembaga</span>
                    </dt>
                    <dd className="font-medium text-[#1C1917]">
                      {plannedVisit.asal_instansi}
                    </dd>
                  </div>

                  <div className="space-y-0.5">
                    <dt className="text-xs text-[#78716C]">Tujuan Kunjungan</dt>
                    <dd className="font-semibold text-[#7F1D1D]">
                      {plannedVisit.tujuan_pejabat}
                    </dd>
                  </div>

                  <div className="space-y-0.5">
                    <dt className="text-xs text-[#78716C]">Maksud Kunjungan</dt>
                    <dd className="font-medium text-[#1C1917]">
                      {formatVisitCategory(plannedVisit.kategori_keperluan)}
                    </dd>
                  </div>

                  <div className="space-y-0.5">
                    <dt className="text-xs text-[#78716C] flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Jumlah Rombongan</span>
                    </dt>
                    <dd className="font-medium text-[#1C1917]">
                      {plannedVisit.jumlah_rombongan || 1} orang
                    </dd>
                  </div>

                  {maskedPlanWa && (
                    <div className="space-y-0.5">
                      <dt className="text-xs text-[#78716C]">
                        Kontak (Disamarkan)
                      </dt>
                      <dd className="text-xs font-medium text-[#57534E]">
                        WA: {maskedPlanWa}
                      </dd>
                    </div>
                  )}

                  <div className="sm:col-span-2 space-y-1">
                    <dt className="text-xs text-[#78716C]">
                      Topik / Maksud Kunjungan
                    </dt>
                    <dd className="rounded-lg bg-[#FAF9F6] border border-[#E7E5E4] p-3 text-sm text-[#292524]">
                      {plannedVisit.maksud_tujuan}
                    </dd>
                  </div>
                </dl>

                {/* Tombol Tindak Lanjut Kontekstual */}
                <div className="no-print pt-4 border-t border-[#E7E5E4] flex flex-wrap items-center justify-end gap-2.5">
                  {plannedVisit.status_rencana === 'JADWAL_ULANG' ||
                  plannedVisit.status_rencana === 'DIBATALKAN' ? (
                    <Link
                      href={`/rencana-kunjungan?tujuan=${encodeURIComponent(
                        plannedVisit.tujuan_pejabat
                      )}`}
                      className="sigap-btn-primary text-xs sm:text-sm"
                    >
                      <CalendarClock className="w-4 h-4" strokeWidth={1.75} />
                      <span>Ajukan Jadwal Kunjungan Baru</span>
                    </Link>
                  ) : plannedVisit.status_rencana !== 'HADIR' ? (
                    <Link
                      href={`/buku-tamu?rencana=${encodeURIComponent(
                        plannedVisit.kode_rencana
                      )}`}
                      className="sigap-btn-primary text-xs sm:text-sm"
                    >
                      <BookOpenCheck className="w-4 h-4" strokeWidth={1.75} />
                      <span>Isi Daftar Hadir (Saat Tiba di Kantor)</span>
                    </Link>
                  ) : null}
                </div>
              </div>
            </article>
          </div>
        )}

        {/* Hasil 2: Kartu Tiket Daftar Hadir (Kode T-...) */}
        {ticket && (
          <div id="ticket-result-card" className="space-y-4 scroll-mt-24">
            <DigitalVisitorPass ticket={ticket} />

            {/* Tombol Selesai Kunjungan -> Langsung ke Form Survei tanpa isi WA lagi */}
            {ticket.status_kunjungan !== 'SELESAI' ? (
              <div className="no-print flex justify-end">
                <button
                  type="button"
                  onClick={handleGoToSurvey}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold bg-[#15803D] hover:bg-[#166534] text-white border border-[#166534] shadow-xs transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" strokeWidth={1.75} />
                  <span>Selesai Kunjungan / Check-Out</span>
                </button>
              </div>
            ) : (
              <section className="no-print sigap-card p-5 bg-[#FAF9F6] flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-[#1C1917]">
                    Kunjungan Telah Selesai Dicatat
                  </p>
                  <p className="text-xs text-[#57534E]">
                    Terima kasih telah menggunakan layanan buku tamu digital SIGAP TAMU.
                  </p>
                </div>
                {ticket.rating_layanan && (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#E7E5E4] text-xs font-semibold text-[#292524]">
                    <Star
                      className="w-4 h-4 fill-[#D97706] text-[#B45309]"
                      strokeWidth={1.75}
                    />
                    <span>Penilaian Anda: {ticket.rating_layanan} / 5</span>
                  </div>
                )}
              </section>
            )}
          </div>
        )}
      </div>
    </SplitLayoutShell>
  );
}

export default function TicketPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm text-[#78716C]">
          Memuat halaman pemeriksaan status kunjungan...
        </div>
      }
    >
      <TicketLookupContent />
    </Suspense>
  );
}
