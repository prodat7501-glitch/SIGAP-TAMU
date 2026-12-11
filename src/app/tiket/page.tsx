'use client';

import { FormEvent, Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  Loader2,
  LogOut,
  RefreshCw,
  Search,
  Star,
} from 'lucide-react';
import { SplitLayoutShell } from '@/components/SplitLayoutShell';
import { DigitalVisitorPass } from '@/components/DigitalVisitorPass';
import { fetchTicketStatus } from '@/lib/gas-api';
import { scrollToElement } from '@/lib/scroll-focus';
import type { PublicTicketRecord } from '@/types/sigap';

const LAST_TICKET_STORAGE_KEY = 'sigap_tamu_last_ticket';
const ACTIVE_SURVEY_TICKET_KEY = 'sigap_tamu_active_survey_ticket';

function TicketLookupContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialParam = searchParams.get('kode') || '';

  const [kodeInput, setKodeInput] = useState(initialParam);
  const [ticket, setTicket] = useState<PublicTicketRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lookupTicket = useCallback(async (kode: string) => {
    const cleaned = kode.trim().toUpperCase();
    if (!cleaned) {
      setError('Mohon masukkan kode tiket kunjungan Anda (contoh: T-261209-0001).');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetchTicketStatus(cleaned);
      setTicket(res.data);
      scrollToElement('ticket-result-card', {
        block: 'start',
        flash: true,
        delayMs: 80,
      });
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(LAST_TICKET_STORAGE_KEY, res.data.kode_tiket);
        } catch {
          // Abaikan
        }
      }
    } catch (err) {
      setTicket(null);
      setError(
        err instanceof Error
          ? err.message
          : 'Data tiket tidak ditemukan. Mohon periksa kembali kode tiket Anda.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialParam) {
      setKodeInput(initialParam.toUpperCase());
      void lookupTicket(initialParam);
      return;
    }

    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem(LAST_TICKET_STORAGE_KEY);
      if (saved) {
        setKodeInput(saved);
        void lookupTicket(saved);
      }
    }
  }, [initialParam, lookupTicket]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    void lookupTicket(kodeInput);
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

  return (
    <SplitLayoutShell
      eyebrow="PEMANTAUAN KUNJUNGAN & CHECK-OUT"
      title="Cek Status Tiket"
      description="Pantau persetujuan atau disposisi pimpinan secara langsung menggunakan Kode Tiket Anda, lalu lakukan Check-Out saat kunjungan selesai."
      sidebarNote="Anda juga dapat mengisi penilaian lengkap melalui menu Survei Kepuasan Layanan."
    >
      <div className="space-y-5">
        {/* Form Pencarian Tiket */}
        <form
          onSubmit={handleSearchSubmit}
          className="no-print sigap-card p-4 sm:p-5 flex flex-col sm:flex-row gap-3 items-stretch sm:items-end"
        >
          <div className="flex-1 space-y-1.5">
            <label
              htmlFor="kode_tiket_input"
              className="block text-xs font-semibold text-[#292524]"
            >
              Kode Tiket Kunjungan
            </label>
            <input
              id="kode_tiket_input"
              type="text"
              value={kodeInput}
              onChange={(e) => setKodeInput(e.target.value.toUpperCase())}
              placeholder="Contoh: T-261209-0001"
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
              <span>Cari Tiket</span>
            </button>

            {ticket && (
              <button
                type="button"
                onClick={() => void lookupTicket(ticket.kode_tiket)}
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
          Memuat halaman pemeriksaan tiket...
        </div>
      }
    >
      <TicketLookupContent />
    </Suspense>
  );
}
