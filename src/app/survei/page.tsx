'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Phone,
  Search,
  Send,
  Star,
  Ticket,
} from 'lucide-react';
import { SplitLayoutShell } from '@/components/SplitLayoutShell';
import { findVisitsForSurvey, submitSurvey } from '@/lib/gas-api';
import {
  formatIndonesianDateTime,
  VISIT_STATUS_META,
} from '@/lib/formatters';
import type { PublicTicketRecord } from '@/types/sigap';

const LAST_TICKET_STORAGE_KEY = 'sigap_tamu_last_ticket';

const RATING_LABELS: Record<number, string> = {
  1: 'Kurang Memuaskan',
  2: 'Perlu Perbaikan',
  3: 'Cukup Baik',
  4: 'Baik & Ramah',
  5: 'Sangat Memuaskan',
};

const DIMENSIONS = [
  { key: 'keramahan', label: 'Keramahan & Sikap Petugas' },
  { key: 'kecepatan', label: 'Kecepatan & Ketepatan Layanan' },
  { key: 'kenyamanan', label: 'Kenyamanan Ruang Penerimaan Tamu' },
  { key: 'informasi', label: 'Kejelasan Informasi & Prosedur' },
] as const;

export default function SurveiPage() {
  const [query, setQuery] = useState('');
  const [lastSavedTicket, setLastSavedTicket] = useState('');
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [visits, setVisits] = useState<PublicTicketRecord[]>([]);
  const [selectedVisit, setSelectedVisit] = useState<PublicTicketRecord | null>(
    null
  );

  // Form Survei
  const [ratingUtama, setRatingUtama] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [dimScores, setDimScores] = useState<Record<string, number>>({
    keramahan: 5,
    kecepatan: 5,
    kenyamanan: 5,
    informasi: 5,
  });
  const [saran, setSaran] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [completedId, setCompletedId] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem(LAST_TICKET_STORAGE_KEY);
      if (saved) setLastSavedTicket(saved);
    }
  }, []);

  const performLookup = async (searchText: string) => {
    const cleaned = searchText.trim();
    if (!cleaned) {
      setError('Mohon masukkan nomor WhatsApp atau kode tiket kunjungan Anda.');
      return;
    }

    setSearching(true);
    setError(null);
    setCompletedId(null);
    setVisits([]);
    setSelectedVisit(null);

    try {
      const res = await findVisitsForSurvey(cleaned);
      const list = res.data.kunjungan || [];
      setVisits(list);
      if (list.length === 1) {
        setSelectedVisit(list[0]);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Data kunjungan tidak ditemukan. Periksa kembali nomor HP atau kode tiket Anda.'
      );
    } finally {
      setSearching(false);
    }
  };

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    void performLookup(query);
  };

  const handleSubmitSurvey = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedVisit) return;
    setSubmitting(true);
    setError(null);

    try {
      const res = await submitSurvey({
        kode_tiket: selectedVisit.kode_tiket,
        rating_utama: ratingUtama,
        skor_keramahan: dimScores.keramahan,
        skor_kecepatan: dimScores.kecepatan,
        skor_kenyamanan: dimScores.kenyamanan,
        skor_informasi: dimScores.informasi,
        saran_masukan: saran.trim(),
      });
      setCompletedId(res.data.id_survei);
      setSelectedVisit(res.data.tiket);
      setSaran('');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Survei belum dapat dikirim. Mohon coba kembali.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const activeStars = hoverRating || ratingUtama;

  return (
    <SplitLayoutShell
      eyebrow="PENILAIAN PELAYANAN PUBLIK"
      title="Survei Kepuasan Layanan"
      description="Masukan Anda membantu kami menjaga mutu pelayanan tamu. Masukkan nomor WhatsApp atau kode tiket kunjungan yang terdaftar untuk mulai mengisi survei."
      sidebarNote="Pengisian survei secara otomatis juga mencatat waktu selesai kunjungan (Check-Out) apabila kunjungan Anda masih berstatus aktif."
    >
      <div className="max-w-3xl mx-auto space-y-5">
        {/* Gerbang Pencarian Kunjungan (Seperti survey.php) */}
        <section className="sigap-card p-5 sm:p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="font-heading text-lg font-bold text-[#1C1917] flex items-center gap-2">
              <Search className="w-5 h-5 text-[#7F1D1D]" strokeWidth={1.75} />
              <span>Cari Kunjungan Anda</span>
            </h2>
            <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
              Untuk mengisi survei, silakan masukkan <strong>Nomor Handphone (WA)</strong>{' '}
              atau <strong>Kode Tiket</strong> yang Anda gunakan saat mendaftar di meja
              depan.
            </p>
          </div>

          <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Phone
                className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2"
                strokeWidth={1.75}
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Contoh: 081234567890 atau T-261209-0001"
                className="sigap-input pl-10"
              />
            </div>

            <button
              type="submit"
              disabled={searching}
              className="sigap-btn-primary text-sm shrink-0 min-w-[120px]"
            >
              {searching ? (
                <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} />
              ) : (
                <Search className="w-4 h-4" strokeWidth={1.75} />
              )}
              <span>Cari</span>
            </button>
          </form>

          {lastSavedTicket && !selectedVisit && (
            <div className="flex items-center gap-2 text-xs text-[#57534E]">
              <span>Tiket terakhir di perangkat ini:</span>
              <button
                type="button"
                onClick={() => {
                  setQuery(lastSavedTicket);
                  void performLookup(lastSavedTicket);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#FDF2F2] hover:bg-[#7F1D1D] text-[#7F1D1D] hover:text-white border border-[#F8D7DA] font-semibold transition-colors cursor-pointer"
              >
                <Ticket className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{lastSavedTicket}</span>
              </button>
            </div>
          )}
        </section>

        {error && (
          <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-4 flex items-start gap-2.5 text-sm text-[#991B1B]">
            <AlertCircle
              className="w-4 h-4 shrink-0 mt-0.5 text-[#B91C1C]"
              strokeWidth={1.75}
            />
            <span>{error}</span>
          </div>
        )}

        {/* Daftar Kunjungan Ditemukan (jika lebih dari 1) */}
        {visits.length > 1 && !completedId && (
          <section className="sigap-card p-5 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-[#78716C]">
              Pilih Kunjungan yang Ingin Dinilai ({visits.length} ditemukan)
            </p>
            <div className="space-y-2">
              {visits.map((v) => {
                const isSelected = selectedVisit?.kode_tiket === v.kode_tiket;
                return (
                  <button
                    key={v.kode_tiket}
                    type="button"
                    onClick={() => setSelectedVisit(v)}
                    className={`w-full p-3.5 rounded-lg border text-left flex flex-wrap items-center justify-between gap-2 transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#7F1D1D] bg-[#FDF2F2]/60'
                        : 'border-[#E7E5E4] bg-white hover:bg-[#FAF9F6]'
                    }`}
                  >
                    <div>
                      <p className="text-xs font-bold text-[#7F1D1D]">
                        {v.kode_tiket} • {formatIndonesianDateTime(v.waktu_masuk)}
                      </p>
                      <p className="text-sm font-semibold text-[#1C1917]">
                        {v.nama_tamu} — {v.tujuan_pejabat}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-[#57534E]">
                      {VISIT_STATUS_META[v.status_kunjungan]?.label ||
                        v.status_kunjungan}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Konfirmasi Sukses Survei */}
        {completedId && selectedVisit && (
          <section className="sigap-card p-6 bg-[#F0FDF4]/60 border-[#BBF7D0] space-y-4 text-center">
            <CheckCircle2
              className="w-12 h-12 text-[#15803D] mx-auto"
              strokeWidth={1.75}
            />
            <div className="space-y-1">
              <h3 className="font-heading text-lg font-bold text-[#1C1917]">
                Terima Kasih Atas Penilaian Anda
              </h3>
              <p className="text-sm text-[#44403C]">
                Survei kepuasan layanan (<strong>{completedId}</strong>) untuk tiket{' '}
                <strong>{selectedVisit.kode_tiket}</strong> telah tersimpan dan
                kunjungan Anda tercatat selesai.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2.5 pt-2">
              <Link href="/" className="sigap-btn-primary text-xs">
                Kembali ke Dashboard
              </Link>
              <Link
                href={`/tiket?kode=${encodeURIComponent(selectedVisit.kode_tiket)}`}
                className="sigap-btn-secondary text-xs"
              >
                Lihat Kartu Tiket
              </Link>
            </div>
          </section>
        )}

        {/* Formulir Survei Kepuasan */}
        {selectedVisit && !completedId && (
          <form onSubmit={handleSubmitSurvey} className="sigap-card p-5 sm:p-6 space-y-6">
            <div className="rounded-lg border border-[#E7E5E4] bg-[#FAF9F6] p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <p className="font-bold text-[#7F1D1D]">{selectedVisit.kode_tiket}</p>
                <p className="text-sm font-semibold text-[#1C1917]">
                  {selectedVisit.nama_tamu} ({selectedVisit.asal_instansi})
                </p>
                <p className="text-[#57534E]">
                  Tujuan: {selectedVisit.tujuan_pejabat} •{' '}
                  {formatIndonesianDateTime(selectedVisit.waktu_masuk)}
                </p>
              </div>
              <Link
                href={`/tiket?kode=${encodeURIComponent(selectedVisit.kode_tiket)}`}
                className="text-[#7F1D1D] font-semibold underline"
              >
                Detail Tiket
              </Link>
            </div>

            {/* Penilaian Bintang Utama */}
            <div className="space-y-2.5">
              <label className="block text-sm font-bold text-[#1C1917]">
                Penilaian Keseluruhan Pelayanan Tamu
              </label>
              <div className="flex flex-wrap items-center gap-3 p-4 rounded-lg bg-[#FAF9F6] border border-[#E7E5E4]">
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRatingUtama(star)}
                      onMouseEnter={() => setHoverRating(star)}
                      onMouseLeave={() => setHoverRating(0)}
                      className="p-1 rounded-lg hover:bg-white transition-colors cursor-pointer"
                      aria-label={`Nilai ${star} bintang`}
                    >
                      <Star
                        className={`w-8 h-8 transition-colors ${
                          star <= activeStars
                            ? 'fill-[#D97706] text-[#B45309]'
                            : 'text-[#D6D3D1]'
                        }`}
                        strokeWidth={1.75}
                      />
                    </button>
                  ))}
                </div>
                <span className="text-xs font-bold px-3 py-1 rounded bg-[#FDF2F2] text-[#7F1D1D] border border-[#F8D7DA]">
                  {activeStars} / 5 — {RATING_LABELS[activeStars]}
                </span>
              </div>
            </div>

            {/* 4 Dimensi Pelayanan */}
            <div className="space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-[#78716C]">
                Penilaian Aspek Pelayanan (Skala 1 – 5)
              </p>
              <div className="space-y-2.5">
                {DIMENSIONS.map((dim) => (
                  <div
                    key={dim.key}
                    className="p-3 rounded-lg border border-[#E7E5E4] bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <span className="text-xs font-semibold text-[#292524]">
                      {dim.label}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() =>
                            setDimScores((prev) => ({ ...prev, [dim.key]: n }))
                          }
                          className={`w-8 h-8 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                            dimScores[dim.key] === n
                              ? 'bg-[#7F1D1D] text-white border-[#7F1D1D]'
                              : 'bg-[#FAF9F6] text-[#57534E] border-[#E7E5E4] hover:border-[#7F1D1D]/50'
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Saran & Masukan */}
            <div className="space-y-1.5">
              <label
                htmlFor="saran_survei"
                className="block text-xs font-semibold text-[#292524]"
              >
                Saran atau Masukan untuk Perbaikan Layanan{' '}
                <span className="text-[#78716C] font-normal">(Opsional)</span>
              </label>
              <textarea
                id="saran_survei"
                rows={3}
                maxLength={500}
                value={saran}
                onChange={(e) => setSaran(e.target.value)}
                placeholder="Tuliskan kesan atau saran Anda mengenai penerimaan tamu hari ini..."
                className="sigap-input resize-y"
              />
            </div>

            <div className="pt-2 border-t border-[#E7E5E4] flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold bg-[#15803D] hover:bg-[#166534] text-white border border-[#166534] transition-colors cursor-pointer disabled:opacity-50"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} />
                    <span>Mengirim Survei...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" strokeWidth={1.75} />
                    <span>Kirim Survei &amp; Selesai Kunjungan</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </SplitLayoutShell>
  );
}
