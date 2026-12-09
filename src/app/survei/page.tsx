'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Armchair,
  ArrowLeft,
  CheckCircle2,
  Info,
  Loader2,
  MessageSquare,
  Phone,
  Search,
  Send,
  Smile,
  Star,
  User,
  Zap,
} from 'lucide-react';
import { SplitLayoutShell } from '@/components/SplitLayoutShell';
import { findVisitsForSurvey, submitSurvey } from '@/lib/gas-api';
import {
  formatIndonesianDateTime,
  formatVisitCategory,
  normalizeWhatsAppInput,
} from '@/lib/formatters';
import type { PublicTicketRecord } from '@/types/sigap';

const SURVEY_ASPECTS = [
  { key: 'keramahan', label: 'Keramahan Pelayanan', icon: Smile },
  { key: 'kecepatan', label: 'Kecepatan Pelayanan', icon: Zap },
  { key: 'kenyamanan', label: 'Kenyamanan Ruangan', icon: Armchair },
  { key: 'informasi', label: 'Kejelasan Informasi', icon: Info },
] as const;

type AspectKey = (typeof SURVEY_ASPECTS)[number]['key'];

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

export default function SurveiPage() {
  const [phoneInput, setPhoneInput] = useState('');
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [visits, setVisits] = useState<PublicTicketRecord[]>([]);
  const [selectedVisit, setSelectedVisit] = useState<PublicTicketRecord | null>(
    null
  );

  // Skor 4 aspek (mulai dari 0 agar tamu memilih sendiri seperti lampiran)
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
        // Langsung arahkan ke form survei menggunakan kunjungan terbaru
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

  return (
    <SplitLayoutShell
      eyebrow="PENILAIAN PELAYANAN PUBLIK"
      title="Survei Kepuasan Layanan"
      description="Bantu kami meningkatkan kualitas pelayanan tamu dengan mengisi survei singkat setelah kunjungan Anda selesai."
      sidebarNote="Masukkan Nomor WhatsApp yang Anda daftarkan saat mengisi Daftar Hadir Tamu. Pengisian survei sekaligus mencatat Check-Out kunjungan Anda."
    >
      <div className="max-w-xl mx-auto py-2 sm:py-4 space-y-5">
        {/* Tahap 1: Pencarian Nomor WA (hanya tampil sebelum kunjungan ditemukan) */}
        {!selectedVisit && !completedId && (
          <section className="sigap-card p-6 sm:p-7 space-y-5">
            <div className="space-y-1.5">
              <h2 className="font-heading text-lg font-bold text-[#1C1917] flex items-center gap-2">
                <Search className="w-5 h-5 text-[#7F1D1D]" strokeWidth={1.75} />
                <span>Cari Kunjungan Anda</span>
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
                    <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} />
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
          </section>
        )}

        {/* Tahap 2: Form Survei 4 Aspek Bintang (Persis seperti lampiran) */}
        {selectedVisit && !completedId && (
          <form
            onSubmit={handleSubmitSurvey}
            className="sigap-card p-6 sm:p-7 space-y-6"
          >
            {/* Kartu Identitas Kunjungan (Disamarkan) */}
            <div className="rounded-lg border border-[#E7E5E4] bg-white p-4 flex items-center justify-between gap-3">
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

            {/* Pilihan jika nomor WA punya lebih dari 1 kunjungan */}
            {visits.length > 1 && (
              <div className="space-y-1.5">
                <label
                  htmlFor="pilih_riwayat_kunjungan"
                  className="block text-xs font-semibold text-[#57534E]"
                >
                  Ditemukan {visits.length} kunjungan dengan nomor ini — pilih yang
                  ingin dinilai:
                </label>
                <select
                  id="pilih_riwayat_kunjungan"
                  value={selectedVisit.kode_tiket}
                  onChange={(e) => {
                    const next = visits.find((v) => v.kode_tiket === e.target.value);
                    if (next) setSelectedVisit(next);
                  }}
                  className="sigap-input text-xs bg-white"
                >
                  {visits.map((v) => (
                    <option key={v.kode_tiket} value={v.kode_tiket}>
                      {formatIndonesianDateTime(v.waktu_masuk)} —{' '}
                      {formatVisitCategory(v.kategori_keperluan)} ({v.tujuan_pejabat})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <p className="text-sm text-[#44403C] leading-relaxed">
              Bantu kami meningkatkan layanan dengan mengisi survei singkat berikut:
            </p>

            {/* 4 Aspek Penilaian Bintang */}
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

            {/* Saran / Masukan */}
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

            {/* Tombol Penuh Merah Marun: Kirim Survei */}
            <button
              type="submit"
              disabled={submitting}
              className="sigap-btn-primary w-full py-3 rounded-full text-sm font-bold"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} />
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

        {/* Konfirmasi Sukses */}
        {completedId && selectedVisit && (
          <section className="sigap-card p-7 bg-[#F0FDF4]/60 border-[#BBF7D0] space-y-4 text-center">
            <CheckCircle2
              className="w-12 h-12 text-[#15803D] mx-auto"
              strokeWidth={1.75}
            />
            <div className="space-y-1.5">
              <h3 className="font-heading text-lg font-bold text-[#1C1917]">
                Terima Kasih Atas Penilaian Anda
              </h3>
              <p className="text-sm text-[#44403C]">
                Survei kepuasan layanan (<strong>{completedId}</strong>) telah
                tersimpan dan kunjungan Anda telah tercatat selesai.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2.5 pt-2">
              <Link href="/" className="sigap-btn-primary text-xs">
                Kembali ke Dashboard
              </Link>
              <button
                type="button"
                onClick={handleResetLookup}
                className="sigap-btn-secondary text-xs"
              >
                Isi Survei Lainnya
              </button>
            </div>
          </section>
        )}
      </div>
    </SplitLayoutShell>
  );
}
