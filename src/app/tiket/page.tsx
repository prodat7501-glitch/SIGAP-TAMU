'use client';

import { FormEvent, Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  LogOut,
  RefreshCw,
  Search,
  Star,
} from 'lucide-react';
import { DigitalVisitorPass } from '@/components/DigitalVisitorPass';
import { fetchTicketStatus, submitGuestCheckout } from '@/lib/gas-api';
import type { PublicTicketRecord } from '@/types/sigap';

const LAST_TICKET_STORAGE_KEY = 'sigap_tamu_last_ticket';

const RATING_DESCRIPTIONS: Record<number, string> = {
  1: 'Kurang Memuaskan',
  2: 'Perlu Perbaikan',
  3: 'Cukup Baik',
  4: 'Baik & Ramah',
  5: 'Sangat Memuaskan',
};

function TicketLookupContent() {
  const searchParams = useSearchParams();
  const initialParam = searchParams.get('kode') || '';

  const [kodeInput, setKodeInput] = useState(initialParam);
  const [ticket, setTicket] = useState<PublicTicketRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [checkingOut, setCheckingOut] = useState(false);
  const [checkoutSuccessMsg, setCheckoutSuccessMsg] = useState<string | null>(null);

  const lookupTicket = useCallback(async (kode: string) => {
    const cleaned = kode.trim().toUpperCase();
    if (!cleaned) {
      setError('Mohon masukkan kode tiket kunjungan Anda (contoh: T-261209-0001).');
      return;
    }

    setLoading(true);
    setError(null);
    setCheckoutSuccessMsg(null);

    try {
      const res = await fetchTicketStatus(cleaned);
      setTicket(res.data);
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(LAST_TICKET_STORAGE_KEY, res.data.kode_tiket);
        } catch {
          // Abaikan error penyimpanan lokal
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

  const handleCheckout = async () => {
    if (!ticket) return;
    setCheckingOut(true);
    setError(null);
    setCheckoutSuccessMsg(null);

    try {
      const res = await submitGuestCheckout(ticket.kode_tiket, rating);
      setTicket(res.data);
      setCheckoutSuccessMsg(res.message);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal mencatat selesai kunjungan. Mohon coba kembali.'
      );
    } finally {
      setCheckingOut(false);
    }
  };

  const activeStars = hoverRating || rating;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-[#E7E5E4] pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#7F1D1D]">
            Pemantauan Kunjungan &amp; Check-Out
          </p>
          <h1 className="font-heading text-2xl font-bold text-[#1C1917] mt-1">
            Cek Status Tiket &amp; Selesai Kunjungan
          </h1>
          <p className="text-sm text-[#57534E] mt-1">
            Masukkan kode tiket untuk melihat persetujuan pimpinan atau mencatat
            waktu selesai kunjungan Anda.
          </p>
        </div>

        <Link href="/" className="sigap-btn-secondary text-xs">
          <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>Kembali ke Buku Tamu</span>
        </Link>
      </div>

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
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#B91C1C]" strokeWidth={1.75} />
          <span>{error}</span>
        </div>
      )}

      {checkoutSuccessMsg && (
        <div className="no-print rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] p-4 flex items-start gap-2.5 text-sm text-[#15803D]">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
          <span>{checkoutSuccessMsg}</span>
        </div>
      )}

      {ticket && (
        <div className="space-y-5">
          <DigitalVisitorPass ticket={ticket} />

          {/* Panel Check-Out & Survei Kepuasan */}
          {ticket.status_kunjungan !== 'SELESAI' ? (
            <section className="no-print sigap-card p-5 sm:p-6 space-y-4">
              <div className="space-y-1">
                <h2 className="font-heading text-base font-bold text-[#1C1917]">
                  Selesai Kunjungan (Check-Out) &amp; Penilaian Pelayanan
                </h2>
                <p className="text-xs sm:text-sm text-[#57534E]">
                  Apabila urusan kunjungan Anda telah selesai, silakan berikan penilaian
                  pelayanan kami lalu tekan tombol Selesai Kunjungan di bawah ini.
                </p>
              </div>

              <div className="rounded-lg border border-[#E7E5E4] bg-[#FAF9F6] p-4 space-y-2.5">
                <span className="text-xs font-semibold text-[#292524] block">
                  Bagaimana penilaian Anda terhadap pelayanan penerimaan tamu hari ini?
                </span>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRating(star)}
                        onMouseEnter={() => setHoverRating(star)}
                        onMouseLeave={() => setHoverRating(0)}
                        className="p-1.5 rounded-lg hover:bg-[#F5F5F4] transition-colors cursor-pointer"
                        aria-label={`Berikan penilaian ${star} bintang`}
                      >
                        <Star
                          className={`w-7 h-7 transition-colors ${
                            star <= activeStars
                              ? 'fill-[#D97706] text-[#B45309]'
                              : 'text-[#D6D3D1]'
                          }`}
                          strokeWidth={1.75}
                        />
                      </button>
                    ))}
                  </div>
                  <span className="text-xs font-semibold text-[#7F1D1D] px-2.5 py-1 rounded bg-[#FDF2F2] border border-[#F8D7DA]">
                    {activeStars} / 5 — {RATING_DESCRIPTIONS[activeStars]}
                  </span>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleCheckout}
                  disabled={checkingOut}
                  className="sigap-btn-primary text-sm"
                >
                  {checkingOut ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} />
                      <span>Mencatat Check-Out...</span>
                    </>
                  ) : (
                    <>
                      <LogOut className="w-4 h-4" strokeWidth={1.75} />
                      <span>Selesai Kunjungan / Check-Out</span>
                    </>
                  )}
                </button>
              </div>
            </section>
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
  );
}

export default function TicketPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 text-center text-sm text-[#78716C]">
          Memuat halaman pemeriksaan tiket...
        </div>
      }
    >
      <TicketLookupContent />
    </Suspense>
  );
}
