'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Armchair,
  ArrowLeft,
  Award,
  BarChart2,
  Calendar,
  Info,
  Loader2,
  MessageSquare,
  Phone,
  Search,
  Send,
  Smile,
  Star,
  Trophy,
  User,
  Users,
  Zap,
} from 'lucide-react';
import { SplitLayoutShell } from '@/components/SplitLayoutShell';
import { ThankYouBannerCard } from '@/components/ThankYouBannerCard';
import {
  fetchPublicStatus,
  fetchPublicSurveySummary,
  findVisitsForSurvey,
  submitSurvey,
} from '@/lib/gas-api';
import {
  formatIndonesianDateTime,
  formatVisitCategory,
  normalizeWhatsAppInput,
} from '@/lib/formatters';
import type { PublicSurveySummary, PublicTicketRecord } from '@/types/sigap';

const SURVEY_ASPECTS = [
  { key: 'keramahan', label: 'Keramahan Pelayanan', icon: Smile },
  { key: 'kecepatan', label: 'Kecepatan Pelayanan', icon: Zap },
  { key: 'kenyamanan', label: 'Kenyamanan Ruangan', icon: Armchair },
  { key: 'informasi', label: 'Kejelasan Informasi', icon: Info },
] as const;

type AspectKey = (typeof SURVEY_ASPECTS)[number]['key'];

const EMPTY_SUMMARY: PublicSurveySummary = {
  total_responden: 0,
  nilai_rata_rata: 0,
  skala_maksimal: 5,
  tingkat_kepuasan: 0,
  mutu_kode: '—',
  mutu_label: 'Belum Ada Data',
  periode_awal: '',
  periode_akhir: '',
  distribusi_bintang: { '5': 0, '4': 0, '3': 0, '2': 0, '1': 0 },
  unsur_pelayanan: [
    { nomor: 1, nama: 'Keramahan Pelayanan', skor: 0, persentase: 0 },
    { nomor: 2, nama: 'Kecepatan Pelayanan', skor: 0, persentase: 0 },
    { nomor: 3, nama: 'Kenyamanan Ruangan', skor: 0, persentase: 0 },
    { nomor: 4, nama: 'Kejelasan Informasi', skor: 0, persentase: 0 },
  ],
  waktu_server: '',
};

function maskVisitorName(name: string): string {
  const words = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'Tamu';
  return words
    .map((w) => {
      if (w.length <= 2) return w[0] + '*';
      return w[0] + '*'.repeat(Math.min(4, w.length - 2)) + w[w.length - 1];
    })
    .join(' ');
}

function formatIsoToShortIndo(dateStr?: string): string {
  if (!dateStr) return '';
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(d);
}

export default function SurveiPage() {
  // State Hasil Survei Publik (IKM)
  const [summary, setSummary] = useState<PublicSurveySummary>(EMPTY_SUMMARY);
  const [loadingSummary, setLoadingSummary] = useState(true);

  // State Pencarian & Form Survei
  const [phoneInput, setPhoneInput] = useState('');
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [visits, setVisits] = useState<PublicTicketRecord[]>([]);
  const [selectedVisit, setSelectedVisit] = useState<PublicTicketRecord | null>(
    null
  );

  const [scores, setScores] = useState<Record<AspectKey, number>>({
    keramahan: 0,
    kecepatan: 0,
    kenyamanan: 0,
    informasi: 0,
  });
  const [hoverScores, setHoverScores] = useState<Record<AspectKey, number>>({
    keramahan: 0,
    kecepatan: 0,
    kenyamanan: 0,
    informasi: 0,
  });
  const [saran, setSaran] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [completedId, setCompletedId] = useState<string | null>(null);

  const loadSurveySummary = useCallback(async () => {
    setLoadingSummary(true);
    try {
      const res = await fetchPublicSurveySummary();
      setSummary(res.data);
    } catch {
      // Fallback ringan jika Code.gs versi terbaru belum di-deploy
      try {
        const pub = await fetchPublicStatus();
        const st = pub.data.statistik_publik;
        if (st && st.jumlah_responden_survei > 0) {
          const pct = Number(((st.rata_rata_survei / 5) * 100).toFixed(1));
          const mutuKode =
            pct >= 88.31 ? 'A' : pct >= 76.61 ? 'B' : pct >= 65 ? 'C' : 'D';
          const mutuLabel =
            pct >= 88.31
              ? 'Sangat Baik'
              : pct >= 76.61
                ? 'Baik'
                : pct >= 65
                  ? 'Kurang Baik'
                  : 'Tidak Baik';
          setSummary({
            ...EMPTY_SUMMARY,
            total_responden: st.jumlah_responden_survei,
            nilai_rata_rata: st.rata_rata_survei,
            tingkat_kepuasan: pct,
            mutu_kode: mutuKode,
            mutu_label: mutuLabel,
          });
        }
      } catch {
        // Biarkan EMPTY_SUMMARY
      }
    } finally {
      setLoadingSummary(false);
    }
  }, []);

  useEffect(() => {
    void loadSurveySummary();
  }, [loadSurveySummary]);

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = phoneInput.trim();
    if (!cleaned || cleaned.replace(/[^0-9]/g, '').length < 9) {
      setError(
        'Mohon masukkan Nomor WhatsApp yang Anda gunakan saat mengisi daftar hadir tamu.'
      );
      return;
    }

    setSearching(true);
    setError(null);
    setCompletedId(null);
    setVisits([]);
    setSelectedVisit(null);
    setScores({ keramahan: 0, kecepatan: 0, kenyamanan: 0, informasi: 0 });
    setSaran('');

    try {
      const res = await findVisitsForSurvey(cleaned);
      const list = res.data.kunjungan || [];
      setVisits(list);
      if (list.length > 0) {
        setSelectedVisit(list[0]);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Data kunjungan dengan nomor WhatsApp tersebut belum ditemukan.'
      );
    } finally {
      setSearching(false);
    }
  };

  const allRated =
    scores.keramahan > 0 &&
    scores.kecepatan > 0 &&
    scores.kenyamanan > 0 &&
    scores.informasi > 0;

  const handleSubmitSurvey = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedVisit) return;

    if (!allRated) {
      setError(
        'Mohon berikan penilaian bintang pada keempat aspek pelayanan terlebih dahulu.'
      );
      return;
    }

    setSubmitting(true);
    setError(null);

    const avgRating = Math.max(
      1,
      Math.min(
        5,
        Math.round(
          (scores.keramahan +
            scores.kecepatan +
            scores.kenyamanan +
            scores.informasi) /
            4
        )
      )
    );

    try {
      const res = await submitSurvey({
        kode_tiket: selectedVisit.kode_tiket,
        rating_utama: avgRating,
        skor_keramahan: scores.keramahan,
        skor_kecepatan: scores.kecepatan,
        skor_kenyamanan: scores.kenyamanan,
        skor_informasi: scores.informasi,
        saran_masukan: saran.trim(),
      });
      setCompletedId(res.data.id_survei);
      setSelectedVisit(res.data.tiket);
      setSaran('');
      // Segera perbarui statistik IKM di bagian atas
      void loadSurveySummary();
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

  const handleResetLookup = () => {
    setSelectedVisit(null);
    setVisits([]);
    setCompletedId(null);
    setError(null);
    setScores({ keramahan: 0, kecepatan: 0, kenyamanan: 0, informasi: 0 });
    setSaran('');
  };

  const periodLabel =
    summary.periode_awal && summary.periode_akhir
      ? summary.periode_awal === summary.periode_akhir
        ? `Data per ${formatIsoToShortIndo(summary.periode_akhir)}`
        : `Periode ${formatIsoToShortIndo(summary.periode_awal)} – ${formatIsoToShortIndo(
            summary.periode_akhir
          )}`
      : `Tahun ${new Date().getFullYear()} — Data Langsung SIGAP TAMU`;

  return (
    <SplitLayoutShell
      eyebrow="TRANSPARANSI & PENILAIAN LAYANAN"
      title="Survei Kepuasan Pelayanan Tamu"
      description="Pantau transparansi Indeks Kepuasan Pelayanan Tamu KPU Kabupaten Gorontalo dan berikan penilaian atas kunjungan Anda."
      hidePageBanner
    >
      <div className="space-y-7">
        {/* Bagian Atas: Header Transparansi Indeks Kepuasan Masyarakat */}
        <section className="text-center space-y-3 pt-1">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-3 py-1 rounded-full bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]">
            <BarChart2 className="w-3.5 h-3.5" strokeWidth={2} />
            <span>Transparansi Layanan</span>
          </span>

          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[#1C1917] leading-snug">
            Indeks Kepuasan{' '}
            <span className="text-[#7F1D1D]">Pelayanan Tamu</span>
          </h1>

          <p className="text-xs sm:text-sm text-[#57534E] max-w-2xl mx-auto leading-relaxed">
            Transparansi hasil Survei Kepuasan Pelayanan Tamu pada Komisi Pemilihan
            Umum Kabupaten Gorontalo untuk evaluasi dan peningkatan mutu pelayanan
            publik secara berkelanjutan.
          </p>

          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-3.5 py-1.5 rounded-full bg-white text-[#57534E] border border-[#E7E5E4] shadow-xs">
            <Calendar className="w-3.5 h-3.5 text-[#7F1D1D]" strokeWidth={1.75} />
            <span>{periodLabel}</span>
          </div>
        </section>

        {/* 4 Kartu KPI Utama (Persis struktur lampiran, dengan palet resmi SIGAP TAMU) */}
        <section
          aria-label="Ringkasan hasil survei kepuasan"
          className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4"
        >
          {/* Kartu 1: Total Responden */}
          <div className="sigap-card p-5 text-center space-y-2.5">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#292524] to-[#7F1D1D] text-white mx-auto flex items-center justify-center shadow-xs">
              <Users className="w-6 h-6" strokeWidth={1.75} />
            </div>
            <div>
              <p className="font-heading text-2xl sm:text-3xl font-bold text-[#1C1917]">
                {loadingSummary ? '...' : summary.total_responden}
              </p>
              <p className="text-xs text-[#78716C] mt-0.5">Total Responden</p>
            </div>
          </div>

          {/* Kartu 2: Nilai Kepuasan */}
          <div className="sigap-card p-5 text-center space-y-2.5">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#D97706] to-[#B45309] text-white mx-auto flex items-center justify-center shadow-xs">
              <Star className="w-6 h-6 fill-white" strokeWidth={1.75} />
            </div>
            <div>
              <p className="font-heading text-2xl sm:text-3xl font-bold text-[#1C1917]">
                {loadingSummary ? (
                  '...'
                ) : (
                  <>
                    {summary.nilai_rata_rata.toFixed(2)}
                    <span className="text-sm font-normal text-[#78716C]">
                      {' '}
                      / {summary.skala_maksimal.toFixed(2)}
                    </span>
                  </>
                )}
              </p>
              <p className="text-xs text-[#78716C] mt-0.5">Nilai Kepuasan</p>
            </div>
          </div>

          {/* Kartu 3: Tingkat Kepuasan */}
          <div className="sigap-card p-5 text-center space-y-2.5">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#15803D] to-[#166534] text-white mx-auto flex items-center justify-center shadow-xs">
              <Trophy className="w-6 h-6" strokeWidth={1.75} />
            </div>
            <div>
              <p className="font-heading text-2xl sm:text-3xl font-bold text-[#15803D]">
                {loadingSummary ? '...' : `${summary.tingkat_kepuasan.toFixed(1)}%`}
              </p>
              <p className="text-xs text-[#78716C] mt-0.5">Tingkat Kepuasan</p>
            </div>
          </div>

          {/* Kartu 4: Mutu Pelayanan */}
          <div className="sigap-card p-5 text-center space-y-2.5">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#881337] to-[#7F1D1D] text-white mx-auto flex items-center justify-center shadow-xs">
              <Award className="w-6 h-6" strokeWidth={1.75} />
            </div>
            <div>
              <p className="font-heading text-xl sm:text-2xl font-bold text-[#7F1D1D] leading-tight">
                {loadingSummary
                  ? '...'
                  : summary.total_responden > 0
                    ? `${summary.mutu_kode} (${summary.mutu_label})`
                    : 'Belum Ada Data'}
              </p>
              <p className="text-xs text-[#78716C] mt-1">Mutu Pelayanan</p>
            </div>
          </div>
        </section>

        {/* Baris 2: Kolom Kiri (Formulir Isi Survei) + Kolom Kanan (Unsur Pelayanan SIGAP TAMU) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Kolom Kiri: Formulir Survei (Cari Nomor WA -> Form 4 Aspek -> Terima Kasih) */}
          <div className="lg:col-span-7 space-y-4">
            {!selectedVisit && !completedId && (
              <div className="sigap-card p-5 sm:p-6 space-y-5">
                <div className="space-y-1.5">
                  <h2 className="font-heading text-base sm:text-lg font-bold text-[#1C1917] flex items-center gap-2">
                    <Search className="w-5 h-5 text-[#7F1D1D]" strokeWidth={1.75} />
                    <span>Isi Survei Kepuasan Kunjungan Anda</span>
                  </h2>
                  <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
                    Untuk mengisi survei, silakan masukkan{' '}
                    <strong>Nomor Handphone (WA)</strong> yang Anda gunakan saat
                    mengisi daftar hadir tamu.
                  </p>
                </div>

                <form onSubmit={handleSearch} className="space-y-3">
                  <div className="relative">
                    <Phone
                      className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      strokeWidth={1.75}
                    />
                    <input
                      type="tel"
                      required
                      value={phoneInput}
                      onChange={(e) =>
                        setPhoneInput(normalizeWhatsAppInput(e.target.value))
                      }
                      placeholder="Contoh: 081234567890"
                      className="sigap-input pl-10"
                    />
                  </div>

                  {error && (
                    <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3.5 flex items-start gap-2 text-xs text-[#991B1B]">
                      <AlertCircle
                        className="w-4 h-4 shrink-0 mt-0.5 text-[#B91C1C]"
                        strokeWidth={1.75}
                      />
                      <span>{error}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={searching}
                    className="sigap-btn-primary w-full text-sm py-3 rounded-full"
                  >
                    {searching ? (
                      <>
                        <Loader2
                          className="w-4 h-4 animate-spin"
                          strokeWidth={1.75}
                        />
                        <span>Mencari Data Kunjungan...</span>
                      </>
                    ) : (
                      <>
                        <Search className="w-4 h-4" strokeWidth={1.75} />
                        <span>Cari Kunjungan</span>
                      </>
                    )}
                  </button>
                </form>
              </div>
            )}

            {selectedVisit && !completedId && (
              <form
                onSubmit={handleSubmitSurvey}
                className="sigap-card p-5 sm:p-6 space-y-6"
              >
                {/* Kartu Identitas Kunjungan (Disamarkan) */}
                <div className="rounded-lg border border-[#E7E5E4] bg-[#FAF9F6] p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-[#7F1D1D] text-white flex items-center justify-center shrink-0">
                      <User className="w-5 h-5" strokeWidth={1.75} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#1C1917] truncate">
                        {maskVisitorName(selectedVisit.nama_tamu)}
                      </p>
                      <p className="text-xs text-[#57534E] truncate">
                        Kunjungan:{' '}
                        {formatVisitCategory(selectedVisit.kategori_keperluan)} —{' '}
                        {formatIndonesianDateTime(selectedVisit.waktu_masuk)}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleResetLookup}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#78716C] hover:text-[#7F1D1D] shrink-0 cursor-pointer"
                    title="Cari nomor WhatsApp lain"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Ganti</span>
                  </button>
                </div>

                {visits.length > 1 && (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="pilih_riwayat_kunjungan"
                      className="block text-xs font-semibold text-[#57534E]"
                    >
                      Ditemukan {visits.length} kunjungan — pilih yang ingin dinilai:
                    </label>
                    <select
                      id="pilih_riwayat_kunjungan"
                      value={selectedVisit.kode_tiket}
                      onChange={(e) => {
                        const next = visits.find(
                          (v) => v.kode_tiket === e.target.value
                        );
                        if (next) setSelectedVisit(next);
                      }}
                      className="sigap-input text-xs bg-white"
                    >
                      {visits.map((v) => (
                        <option key={v.kode_tiket} value={v.kode_tiket}>
                          {formatIndonesianDateTime(v.waktu_masuk)} —{' '}
                          {formatVisitCategory(v.kategori_keperluan)} (
                          {v.tujuan_pejabat})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <p className="text-sm text-[#44403C] leading-relaxed">
                  Bantu kami meningkatkan layanan dengan mengisi survei singkat
                  berikut:
                </p>

                <div className="space-y-5">
                  {SURVEY_ASPECTS.map((aspect) => {
                    const Icon = aspect.icon;
                    const currentVal = scores[aspect.key];
                    const activeVal = hoverScores[aspect.key] || currentVal;

                    return (
                      <div key={aspect.key} className="space-y-2">
                        <div className="flex items-center gap-2">
                          <Icon
                            className="w-4 h-4 text-[#7F1D1D] shrink-0"
                            strokeWidth={2}
                          />
                          <span className="text-sm font-bold text-[#1C1917]">
                            {aspect.label}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              onClick={() => {
                                setError(null);
                                setScores((prev) => ({
                                  ...prev,
                                  [aspect.key]: star,
                                }));
                              }}
                              onMouseEnter={() =>
                                setHoverScores((prev) => ({
                                  ...prev,
                                  [aspect.key]: star,
                                }))
                              }
                              onMouseLeave={() =>
                                setHoverScores((prev) => ({
                                  ...prev,
                                  [aspect.key]: 0,
                                }))
                              }
                              className="p-0.5 rounded transition-transform hover:scale-110 cursor-pointer"
                              aria-label={`Beri ${star} bintang untuk ${aspect.label}`}
                            >
                              <Star
                                className={`w-8 h-8 transition-colors ${
                                  star <= activeVal
                                    ? 'fill-[#D97706] text-[#B45309]'
                                    : 'fill-[#D6D3D1] text-[#D6D3D1]'
                                }`}
                                strokeWidth={1.5}
                              />
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="saran_survei"
                    className="flex items-center gap-2 text-sm font-bold text-[#1C1917]"
                  >
                    <MessageSquare
                      className="w-4 h-4 text-[#7F1D1D]"
                      strokeWidth={2}
                    />
                    <span>Saran / Masukan</span>
                  </label>
                  <textarea
                    id="saran_survei"
                    rows={3}
                    maxLength={500}
                    value={saran}
                    onChange={(e) => setSaran(e.target.value)}
                    placeholder="Tulis saran atau masukan Anda di sini..."
                    className="sigap-input bg-[#F5F5F4]/80 border-[#E7E5E4] resize-y"
                  />
                </div>

                {error && (
                  <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3.5 flex items-start gap-2 text-xs text-[#991B1B]">
                    <AlertCircle
                      className="w-4 h-4 shrink-0 mt-0.5 text-[#B91C1C]"
                      strokeWidth={1.75}
                    />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="sigap-btn-primary w-full py-3 rounded-full text-sm font-bold"
                >
                  {submitting ? (
                    <>
                      <Loader2
                        className="w-4 h-4 animate-spin"
                        strokeWidth={1.75}
                      />
                      <span>Mengirim Survei...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" strokeWidth={1.75} />
                      <span>Kirim Survei</span>
                    </>
                  )}
                </button>
              </form>
            )}

            {completedId && selectedVisit && (
              <ThankYouBannerCard
                title="Terima Kasih!"
                message="Masukan Anda sangat berharga bagi kami untuk terus meningkatkan kualitas pelayanan."
                secondaryAction={{
                  label: 'Isi Survei Lainnya',
                  onClick: handleResetLookup,
                }}
              />
            )}
          </div>

          {/* Kolom Kanan: Kartu Unsur Pelayanan (SIGAP TAMU) — Sesuai Kotak Biru Kanan Lampiran */}
          <aside className="lg:col-span-5 sigap-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E7E5E4]">
              <h2 className="text-sm font-bold text-[#1C1917] flex items-center gap-2">
                <Star
                  className="w-4 h-4 text-[#D97706] fill-[#D97706]"
                  strokeWidth={1.75}
                />
                <span>Unsur Pelayanan (SIGAP TAMU)</span>
              </h2>
              <span className="text-[11px] font-semibold text-[#78716C]">
                {summary.total_responden} responden
              </span>
            </div>

            <div className="space-y-2.5">
              {(summary.unsur_pelayanan || EMPTY_SUMMARY.unsur_pelayanan).map(
                (item) => (
                  <div
                    key={item.nomor}
                    className="rounded-lg border border-[#E7E5E4] bg-[#FAF9F6] px-3.5 py-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-3 text-xs sm:text-[13px]">
                      <span className="font-medium text-[#292524]">
                        {item.nomor}. {item.nama}
                      </span>
                      <span className="font-bold text-[#B45309] shrink-0 tabular-nums">
                        {loadingSummary ? '...' : `${item.persentase.toFixed(2)} %`}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#E7E5E4] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#B45309] transition-all"
                        style={{
                          width: `${Math.min(100, Math.max(0, item.persentase))}%`,
                        }}
                      />
                    </div>
                  </div>
                )
              )}
            </div>

            {/* Keterangan Skala Mutu Pelayanan */}
            <div className="pt-3 border-t border-[#E7E5E4] space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#78716C]">
                Kategori Mutu Pelayanan
              </p>
              <div className="grid grid-cols-2 gap-1.5 text-[11px] text-[#57534E]">
                <span className="px-2 py-1 rounded bg-[#F0FDF4] text-[#15803D] font-semibold">
                  A: 88,31% – 100%
                </span>
                <span className="px-2 py-1 rounded bg-[#FFFBEB] text-[#B45309] font-semibold">
                  B: 76,61% – 88,30%
                </span>
                <span className="px-2 py-1 rounded bg-[#FAF9F6] text-[#57534E] font-medium border border-[#E7E5E4]">
                  C: 65,00% – 76,60%
                </span>
                <span className="px-2 py-1 rounded bg-[#FEF2F2] text-[#B91C1C] font-medium">
                  D: &lt; 65,00%
                </span>
              </div>
            </div>
          </aside>
        </section>
      </div>
    </SplitLayoutShell>
  );
}
