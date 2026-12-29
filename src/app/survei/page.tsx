'use client';

import { FormEvent, Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  Armchair,
  ArrowLeft,
  Award,
  BarChart2,
  Calendar,
  ClipboardCheck,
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
  X,
  Zap,
} from 'lucide-react';
import { SplitLayoutShell } from '@/components/SplitLayoutShell';
import { ModernSelect } from '@/components/ModernSelect';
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

const ACTIVE_SURVEY_TICKET_KEY = 'sigap_tamu_active_survey_ticket';

const SURVEY_ASPECTS = [
  { key: 'keramahan', label: 'Keramahan Pelayanan', icon: Smile },
  { key: 'kecepatan', label: 'Kecepatan Pelayanan', icon: Zap },
  { key: 'kenyamanan', label: 'Kenyamanan Ruangan', icon: Armchair },
  { key: 'informasi', label: 'Kejelasan Informasi', icon: Info },
] as const;

type AspectKey = (typeof SURVEY_ASPECTS)[number]['key'];

const GENERATION_PALETTE = [
  '#7F1D1D', // Deep Maroon
  '#B45309', // Muted Brass
  '#15803D', // Emerald Forest
  '#44403C', // Warm Charcoal
  '#A8A29E', // Stone
];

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
  per_jenis_kelamin: {
    laki_laki: 0,
    laki_laki_persen: 0,
    perempuan: 0,
    perempuan_persen: 0,
  },
  per_generasi: [],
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
  const m = String(dateStr).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) {
    return `${m[3]}-${m[2]}-${m[1]}`;
  }
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

function SurveiPageContent() {
  const searchParams = useSearchParams();
  const autoOpenParam = searchParams.get('isi') === '1';
  const kodeParam = searchParams.get('kode') || '';

  // State Hasil Survei Publik (IKM)
  const [summary, setSummary] = useState<PublicSurveySummary>(EMPTY_SUMMARY);
  const [loadingSummary, setLoadingSummary] = useState(true);

  // State Modal / Panel Pengisian Survei (Hanya muncul saat tamu selesai bertamu & klik isi survei)
  const [surveyModalOpen, setSurveyModalOpen] = useState(
    autoOpenParam || Boolean(kodeParam)
  );
  const [phoneInput, setPhoneInput] = useState(kodeParam);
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

  const loadSurveySummary = useCallback(async (silent = false) => {
    if (!silent) setLoadingSummary(true);
    try {
      const res = await fetchPublicSurveySummary();
      setSummary(res.data);
    } catch {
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
      if (!silent) setLoadingSummary(false);
    }
  }, []);

  useEffect(() => {
    void loadSurveySummary();
  }, [loadSurveySummary]);

  const performLookup = useCallback(async (queryText: string) => {
    const cleaned = queryText.trim();
    if (!cleaned) {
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
  }, []);

  useEffect(() => {
    if (!kodeParam) return;

    const cleanedKode = kodeParam.trim().toUpperCase();
    setSurveyModalOpen(true);
    setPhoneInput(cleanedKode);

    if (typeof window !== 'undefined') {
      try {
        const cachedRaw = window.sessionStorage.getItem(ACTIVE_SURVEY_TICKET_KEY);
        if (cachedRaw) {
          const parsed = JSON.parse(cachedRaw) as PublicTicketRecord;
          if (
            parsed &&
            String(parsed.kode_tiket || '').trim().toUpperCase() === cleanedKode
          ) {
            window.sessionStorage.removeItem(ACTIVE_SURVEY_TICKET_KEY);
            setVisits([parsed]);
            setSelectedVisit(parsed);
            setError(null);
            setCompletedId(null);
            setScores({ keramahan: 0, kecepatan: 0, kenyamanan: 0, informasi: 0 });
            setSaran('');
            return;
          }
        }
      } catch {
        // Fallback ke pencarian server
      }
    }

    void performLookup(cleanedKode);
  }, [kodeParam, performLookup]);

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = phoneInput.trim();
    const isTicket = cleaned.toUpperCase().startsWith('T-');
    if (!isTicket && cleaned.replace(/[^0-9]/g, '').length < 9) {
      setError(
        'Mohon masukkan Nomor WhatsApp yang Anda gunakan saat mengisi daftar hadir tamu.'
      );
      return;
    }
    await performLookup(cleaned);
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
      // Perbarui statistik IKM, Generasi Usia, & Jenis Kelamin secara diam-diam
      void loadSurveySummary(true);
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

  const handleResetModal = () => {
    setSelectedVisit(null);
    setVisits([]);
    setCompletedId(null);
    setError(null);
    setPhoneInput('');
    setScores({ keramahan: 0, kecepatan: 0, kenyamanan: 0, informasi: 0 });
    setSaran('');
  };

  const closeSurveyModal = () => {
    setSurveyModalOpen(false);
    handleResetModal();
  };

  const periodLabel =
    summary.periode_awal && summary.periode_akhir
      ? summary.periode_awal === summary.periode_akhir
        ? `Data per ${formatIsoToShortIndo(summary.periode_akhir)}`
        : `Periode ${formatIsoToShortIndo(summary.periode_awal)} – ${formatIsoToShortIndo(
            summary.periode_akhir
          )}`
      : `Tahun ${new Date().getFullYear()} — Data Langsung SIGAP TAMU`;

  // Perhitungan Donut Chart Generasi Usia
  const generations = summary.per_generasi || [];
  const totalGen = generations.reduce((acc, g) => acc + g.jumlah, 0);
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  let runningOffset = 0;
  const genSegments = generations.map((g, idx) => {
    const ratio = totalGen > 0 ? g.jumlah / totalGen : 0;
    const dash = ratio * circumference;
    const seg = {
      ...g,
      color: GENERATION_PALETTE[idx % GENERATION_PALETTE.length],
      dash,
      offset: runningOffset,
    };
    runningOffset += dash;
    return seg;
  });

  const jk = summary.per_jenis_kelamin || {
    laki_laki: 0,
    laki_laki_persen: 0,
    perempuan: 0,
    perempuan_persen: 0,
  };

  return (
    <SplitLayoutShell
      eyebrow="TRANSPARANSI & PENILAIAN LAYANAN"
      title="Survei Kepuasan Pelayanan Tamu"
      description="Transparansi hasil Survei Kepuasan Pelayanan Tamu pada Komisi Pemilihan Umum Kabupaten Gorontalo."
      hidePageBanner
    >
      <div className="space-y-7">
        {/* Bagian Atas: Header Transparansi Indeks Kepuasan */}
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

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-3.5 py-1.5 rounded-full bg-white text-[#57534E] border border-[#E7E5E4] shadow-xs">
              <Calendar
                className="w-3.5 h-3.5 text-[#7F1D1D]"
                strokeWidth={1.75}
              />
              <span>{periodLabel}</span>
            </div>

            <button
              type="button"
              onClick={() => setSurveyModalOpen(true)}
              className="sigap-btn-primary text-xs py-2 px-4 rounded-full"
            >
              <ClipboardCheck className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Selesai Bertamu? Isi Survei</span>
            </button>
          </div>
        </section>

        {/* 4 Kartu KPI Utama */}
        <section
          aria-label="Ringkasan hasil survei kepuasan"
          className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4"
        >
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

        {/* Baris 2: Kiri (Data Responden Berdasarkan Generasi Usia & Jenis Kelamin) + Kanan (Unsur Pelayanan) */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
          {/* Kolom Kiri: Data Responden Berdasarkan Generasi Usia & Jenis Kelamin */}
          <div className="sigap-card p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div className="space-y-1 text-center">
              <h2 className="text-sm sm:text-base font-bold text-[#1C1917]">
                Data Responden Berdasarkan Generasi Usia
              </h2>
              <p className="text-xs text-[#78716C]">
                Sebaran kelompok usia &amp; jenis kelamin responden yang mengisi
                survei.
              </p>
            </div>

            {/* Donut Chart Generasi Usia */}
            <div className="flex flex-col items-center gap-5 my-auto">
              <div className="relative w-44 h-44">
                <svg viewBox="0 0 144 144" className="w-full h-full -rotate-90">
                  <circle
                    cx="72"
                    cy="72"
                    r={radius}
                    fill="none"
                    stroke="#F5F5F4"
                    strokeWidth="22"
                  />
                  {totalGen > 0 &&
                    genSegments.map((seg) => (
                      <circle
                        key={seg.generasi}
                        cx="72"
                        cy="72"
                        r={radius}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth="22"
                        strokeDasharray={`${seg.dash} ${circumference - seg.dash}`}
                        strokeDashoffset={-seg.offset}
                      />
                    ))}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="font-heading text-2xl font-bold text-[#1C1917]">
                    {loadingSummary ? '...' : summary.total_responden}
                  </span>
                  <span className="text-[10px] uppercase tracking-wider text-[#78716C]">
                    Responden
                  </span>
                </div>
              </div>

              {/* Legend Generasi Usia */}
              {genSegments.length === 0 ? (
                <p className="text-xs text-[#78716C] text-center">
                  Belum ada data generasi usia responden.
                </p>
              ) : (
                <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs">
                  {genSegments.map((seg) => (
                    <div
                      key={seg.generasi}
                      className="inline-flex items-center gap-1.5"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: seg.color }}
                      />
                      <span className="font-semibold text-[#292524]">
                        {seg.generasi}
                      </span>
                      <span className="text-[#78716C]">
                        ({seg.persentase.toFixed(1)}%)
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Ringkasan Jenis Kelamin (Persis 2 pil bawah di lampiran) */}
            <div className="pt-4 border-t border-[#E7E5E4] grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="rounded-lg bg-[#F5F5F4] border border-[#E7E5E4] px-3.5 py-2.5 flex items-center justify-center gap-2 text-xs">
                <User className="w-4 h-4 text-[#44403C]" strokeWidth={1.75} />
                <span className="font-bold text-[#1C1917]">Laki-laki:</span>
                <span className="font-bold text-[#1C1917]">{jk.laki_laki}</span>
                <span className="text-[#78716C]">
                  ({jk.laki_laki_persen.toFixed(2)}%)
                </span>
              </div>

              <div className="rounded-lg bg-[#FDF2F2] border border-[#F8D7DA] px-3.5 py-2.5 flex items-center justify-center gap-2 text-xs">
                <User className="w-4 h-4 text-[#7F1D1D]" strokeWidth={1.75} />
                <span className="font-bold text-[#7F1D1D]">Perempuan:</span>
                <span className="font-bold text-[#7F1D1D]">{jk.perempuan}</span>
                <span className="text-[#991B1B]/80">
                  ({jk.perempuan_persen.toFixed(2)}%)
                </span>
              </div>
            </div>
          </div>

          {/* Kolom Kanan: Kartu Unsur Pelayanan (SIGAP TAMU) */}
          <div className="sigap-card p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E7E5E4]">
                <h2 className="text-sm sm:text-base font-bold text-[#1C1917] flex items-center gap-2">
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

              <div className="space-y-3">
                {(summary.unsur_pelayanan || EMPTY_SUMMARY.unsur_pelayanan).map(
                  (item) => (
                    <div
                      key={item.nomor}
                      className="rounded-lg border border-[#E7E5E4] bg-[#FAF9F6] px-4 py-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-3 text-xs sm:text-sm">
                        <span className="font-medium text-[#292524]">
                          {item.nomor}. {item.nama}
                        </span>
                        <span className="font-bold text-[#B45309] shrink-0 tabular-nums">
                          {loadingSummary
                            ? '...'
                            : `${item.persentase.toFixed(2)} %`}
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
            </div>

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
          </div>
        </section>

        {/* Bagian Saran & Masukan Pengunjung (Publik 100% Anonim) */}
        <section className="sigap-card overflow-hidden">
          <div className="px-5 py-4 bg-[#FAF9F6] border-b border-[#E7E5E4] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MessageSquare
                className="w-4 h-4 text-[#7F1D1D]"
                strokeWidth={1.75}
              />
              <h2 className="text-sm sm:text-base font-bold text-[#1C1917]">
                Saran &amp; Masukan Pengunjung
              </h2>
            </div>
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-white border border-[#E7E5E4] text-[#57534E]">
              Ditampilkan Secara Anonim ({(summary.saran_publik || []).length})
            </span>
          </div>

          <div className="p-5 sm:p-6">
            {loadingSummary ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {[1, 2].map((i) => (
                  <div
                    key={i}
                    className="h-24 rounded-lg bg-[#F5F5F4] animate-pulse"
                  />
                ))}
              </div>
            ) : (summary.saran_publik || []).length === 0 ? (
              <p className="text-xs sm:text-sm text-[#78716C] text-center py-6">
                Belum ada saran atau masukan tertulis dari pengunjung.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {(summary.saran_publik || []).map((item) => (
                  <article
                    key={item.id}
                    className="rounded-lg border border-[#E7E5E4] bg-[#FAF9F6] p-4 space-y-2.5 flex flex-col justify-between"
                  >
                    <p className="text-xs sm:text-sm text-[#1C1917] leading-relaxed">
                      &ldquo;{item.saran_masukan}&rdquo;
                    </p>

                    <div className="pt-2 border-t border-[#E7E5E4] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#78716C]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-[#44403C]">
                          Pengunjung Anonim
                        </span>
                        {item.generasi_usia && (
                          <span className="px-1.5 py-0.5 rounded bg-white border border-[#E7E5E4] text-[10px]">
                            {item.generasi_usia}
                          </span>
                        )}
                        {item.waktu_survei && (
                          <span>
                            • {formatIndonesianDateTime(item.waktu_survei)}
                          </span>
                        )}
                      </div>

                      <span className="inline-flex items-center gap-1 font-bold text-[#B45309] px-2 py-0.5 rounded-full bg-[#FFFBEB] border border-[#FDE68A]">
                        <Star
                          className="w-3 h-3 fill-[#D97706] text-[#B45309]"
                          strokeWidth={1.75}
                        />
                        <span>{Number(item.rating_utama || 0).toFixed(1)}</span>
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Modal Pengisian Survei (Hanya muncul saat tamu selesai bertamu & klik Isi Survei) */}
      {surveyModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#1C1917]/65 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
          onClick={closeSurveyModal}
        >
          <div
            className="w-full max-w-lg my-auto relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={closeSurveyModal}
              className="absolute -top-3 -right-3 z-10 w-9 h-9 rounded-full bg-[#7F1D1D] hover:bg-[#881337] text-white border-2 border-white shadow-md flex items-center justify-center cursor-pointer"
              aria-label="Tutup jendela survei"
            >
              <X className="w-4 h-4" strokeWidth={2.25} />
            </button>

            {!selectedVisit && !completedId && (
              searching && kodeParam ? (
                <div className="sigap-card p-8 text-center space-y-3">
                  <Loader2
                    className="w-7 h-7 mx-auto animate-spin text-[#7F1D1D]"
                    strokeWidth={1.75}
                  />
                  <div className="space-y-1">
                    <p className="font-heading text-base font-bold text-[#1C1917]">
                      Menyiapkan Formulir Survei
                    </p>
                    <p className="text-xs text-[#57534E]">
                      Memuat data kunjungan untuk tiket{' '}
                      <strong className="text-[#7F1D1D]">
                        {kodeParam.toUpperCase()}
                      </strong>
                      ...
                    </p>
                  </div>
                </div>
              ) : (
                <div className="sigap-card p-6 sm:p-7 space-y-5">
                  <div className="space-y-1.5">
                    <h2 className="font-heading text-lg font-bold text-[#1C1917] flex items-center gap-2">
                      <Search className="w-5 h-5 text-[#7F1D1D]" strokeWidth={1.75} />
                      <span>Cari Kunjungan Anda</span>
                    </h2>
                    <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
                      Untuk mengisi survei setelah selesai bertamu, masukkan{' '}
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
                        type="text"
                        required
                        value={phoneInput}
                        onChange={(e) =>
                          setPhoneInput(
                            e.target.value.toUpperCase().startsWith('T-')
                              ? e.target.value.toUpperCase()
                              : normalizeWhatsAppInput(e.target.value)
                          )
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
              )
            )}

            {selectedVisit && !completedId && (
              <form
                onSubmit={handleSubmitSurvey}
                className="sigap-card p-6 sm:p-7 space-y-5 max-h-[88vh] overflow-y-auto"
              >
                <div className="rounded-lg border border-[#E7E5E4] bg-[#FAF9F6] p-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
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
                    onClick={handleResetModal}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#78716C] hover:text-[#7F1D1D] shrink-0 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Ganti</span>
                  </button>
                </div>

                {visits.length > 1 && (
                  <ModernSelect
                    size="sm"
                    searchable={false}
                    allowEmptySelection={false}
                    value={selectedVisit.kode_tiket}
                    onChange={(val) => {
                      const next = visits.find((v) => v.kode_tiket === val);
                      if (next) setSelectedVisit(next);
                    }}
                    options={visits.map((v) => ({
                      value: v.kode_tiket,
                      label: `${formatIndonesianDateTime(v.waktu_masuk)} — ${formatVisitCategory(v.kategori_keperluan)}`,
                      description: `Tujuan: ${v.tujuan_pejabat}`,
                    }))}
                  />
                )}

                <p className="text-sm text-[#44403C]">
                  Bantu kami meningkatkan layanan dengan mengisi survei singkat
                  berikut:
                </p>

                <div className="space-y-4">
                  {SURVEY_ASPECTS.map((aspect) => {
                    const Icon = aspect.icon;
                    const currentVal = scores[aspect.key];
                    const activeVal = hoverScores[aspect.key] || currentVal;

                    return (
                      <div key={aspect.key} className="space-y-1.5">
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

                <div className="space-y-1.5">
                  <label
                    htmlFor="saran_survei_modal"
                    className="flex items-center gap-2 text-sm font-bold text-[#1C1917]"
                  >
                    <MessageSquare
                      className="w-4 h-4 text-[#7F1D1D]"
                      strokeWidth={2}
                    />
                    <span>Saran / Masukan</span>
                  </label>
                  <textarea
                    id="saran_survei_modal"
                    rows={3}
                    maxLength={500}
                    value={saran}
                    onChange={(e) => setSaran(e.target.value)}
                    placeholder="Tulis saran atau masukan Anda di sini..."
                    className="sigap-input bg-[#F5F5F4]/80 border-[#E7E5E4] resize-y"
                  />
                </div>

                {error && (
                  <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 flex items-start gap-2 text-xs text-[#991B1B]">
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
                  label: 'Lihat Hasil Survei',
                  onClick: closeSurveyModal,
                }}
              />
            )}
          </div>
        </div>
      )}
    </SplitLayoutShell>
  );
}

export default function SurveiPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm text-[#78716C]">
          Memuat hasil survei kepuasan layanan...
        </div>
      }
    >
      <SurveiPageContent />
    </Suspense>
  );
}
