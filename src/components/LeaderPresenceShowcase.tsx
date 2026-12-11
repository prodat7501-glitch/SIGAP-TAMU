'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  BookOpenCheck,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { OfficialAvatar } from '@/components/OfficialAvatar';
import { LEADER_STATUS_META } from '@/lib/formatters';
import { scrollToElement } from '@/lib/scroll-focus';
import type { OfficialRecord } from '@/types/sigap';

interface LeaderPresenceShowcaseProps {
  /** Seluruh pimpinan & pegawai sekretariat yang tampil bergantian di slide foto kiri */
  slideOfficials: OfficialRecord[];
  /** Daftar pimpinan utama yang tampil pada kartu grid sebelah kanan */
  featuredOfficials: OfficialRecord[];
  getOfficialTargetParam: (off: OfficialRecord) => string;
}

function extractDriveFileId(url?: string, explicitId?: string): string {
  if (explicitId && explicitId.trim()) return explicitId.trim();
  const raw = String(url || '').trim();
  if (!raw) return '';
  const idParam = raw.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (idParam?.[1]) return idParam[1];
  const dPath = raw.match(/\/d\/([a-zA-Z0-9_-]+)/);
  if (dPath?.[1]) return dPath[1];
  return '';
}

function getInitials(name: string): string {
  const words = String(name || '')
    .replace(/^(Dr\.|Drs\.|Ir\.|H\.|Hj\.|Prof\.)\s+/i, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'PI';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

function SpotlightPortrait({
  name,
  photoUrl,
  driveFileId,
}: {
  name: string;
  photoUrl?: string;
  driveFileId?: string;
}) {
  const resolvedId = extractDriveFileId(photoUrl, driveFileId);
  const primarySrc = resolvedId
    ? `https://drive.google.com/thumbnail?id=${resolvedId}&sz=w1200`
    : photoUrl || '';

  const [src, setSrc] = useState(primarySrc);
  const [failed, setFailed] = useState(!primarySrc);

  useEffect(() => {
    const nextId = extractDriveFileId(photoUrl, driveFileId);
    const next = nextId
      ? `https://drive.google.com/thumbnail?id=${nextId}&sz=w1200`
      : photoUrl || '';
    setSrc(next);
    setFailed(!next);
  }, [driveFileId, photoUrl]);

  if (!failed && src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={`Foto ${name}`}
        className="w-full h-full object-cover object-top"
        onError={() => {
          if (photoUrl && src !== photoUrl) {
            setSrc(photoUrl);
          } else {
            setFailed(true);
          }
        }}
      />
    );
  }

  return (
    <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#292524] via-[#1C1917] to-[#631414] text-[#FEF3C7]">
      <div className="w-24 h-24 rounded-full bg-[#7F1D1D]/80 border-2 border-[#D97706]/70 flex items-center justify-center font-heading text-3xl font-bold shadow-md">
        {getInitials(name)}
      </div>
      <span className="mt-3 text-[11px] text-[#E7E5E4]/80 tracking-wide">
        Foto belum diunggah
      </span>
    </div>
  );
}

export function LeaderPresenceShowcase({
  slideOfficials,
  featuredOfficials,
  getOfficialTargetParam,
}: LeaderPresenceShowcaseProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const spotlightCardRef = useRef<HTMLDivElement | null>(null);

  const slides = slideOfficials.length > 0 ? slideOfficials : featuredOfficials;
  const rightCards = featuredOfficials.length > 0 ? featuredOfficials : slides;

  const handleSelectOfficial = (officialId: string) => {
    const matchedIdx = slides.findIndex(
      (s) => s.id_pejabat.toUpperCase() === officialId.toUpperCase()
    );
    if (matchedIdx >= 0) {
      setActiveIndex(matchedIdx);
    }
    if (typeof window !== 'undefined' && spotlightCardRef.current) {
      const rect = spotlightCardRef.current.getBoundingClientRect();
      const isOutOfView = rect.top < 80 || rect.bottom > window.innerHeight;
      if (window.innerWidth < 1024 || isOutOfView) {
        scrollToElement(spotlightCardRef.current, {
          block: 'start',
          flash: true,
          delayMs: 30,
        });
      }
    }
  };

  const count = slides.length;
  const safeIndex = count > 0 ? activeIndex % count : 0;

  useEffect(() => {
    if (count <= 1 || paused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [count, paused]);

  if (count === 0) {
    return (
      <div className="py-8 text-center text-xs text-[#78716C]">
        Belum ada pejabat atau pegawai yang terdaftar pada papan kehadiran Dashboard.
      </div>
    );
  }

  const activeOfficial = slides[safeIndex];
  const activeMeta =
    LEADER_STATUS_META[activeOfficial.status_kehadiran] ||
    LEADER_STATUS_META.ADA_DI_KANTOR;
  const activeIsLive =
    activeOfficial.status_kehadiran === 'ADA_DI_KANTOR' ||
    activeOfficial.status_kehadiran === 'SEDANG_RAPAT';
  const activeEncodedTarget = encodeURIComponent(
    getOfficialTargetParam(activeOfficial)
  );

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + count) % count);
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % count);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch">
      {/* Panel Kiri: Sorotan Besar Foto Pimpinan Bergantian Otomatis */}
      <div
        ref={spotlightCardRef}
        className="lg:col-span-4 flex flex-col rounded-xl overflow-hidden border-2 border-[#B45309]/55 bg-[#FFFDF9] shadow-[0_6px_22px_rgba(127,29,29,0.10)] scroll-mt-24"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        {/* Area Potret Besar — Memenuhi Tinggi Panel Kiri Secara Proporsional */}
        <div className="relative flex-1 min-h-[400px] sm:min-h-[460px] lg:min-h-[510px] bg-gradient-to-b from-[#292524] via-[#1C1917] to-[#1C1917] overflow-hidden">
          <div
            key={activeOfficial.id_pejabat}
            className="absolute inset-0 sigap-spotlight-fade"
          >
            <SpotlightPortrait
              name={activeOfficial.nama_pejabat}
              photoUrl={activeOfficial.url_foto_pejabat}
              driveFileId={activeOfficial.drive_foto_pejabat_id}
            />
          </div>

          {/* Gradasi Halus Bawah & Atas agar Badge Mudah Dibaca */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-[#1C1917]/65 to-transparent pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#1C1917]/70 to-transparent pointer-events-none"
          />

          {/* Badge Status Kehadiran Live */}
          <div className="absolute top-3 inset-x-3 flex items-center justify-end gap-2">
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full border shadow-sm ${activeMeta.badgeBg} ${activeMeta.badgeText} ${activeMeta.badgeBorder}`}
            >
              <span className="relative flex h-2 w-2 shrink-0">
                {activeIsLive && (
                  <span
                    className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-80 ${activeMeta.dotColor}`}
                  />
                )}
                <span
                  className={`relative inline-flex rounded-full h-2 w-2 ${activeMeta.dotColor}`}
                />
              </span>
              {activeMeta.shortLabel}
            </span>
          </div>

          {/* Tombol Navigasi Geser Kiri / Kanan */}
          {count > 1 && (
            <>
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Profil sebelumnya"
                className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#1C1917]/70 hover:bg-[#7F1D1D] text-white border border-white/25 flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" strokeWidth={2.25} />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Profil berikutnya"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#1C1917]/70 hover:bg-[#7F1D1D] text-white border border-white/25 flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" strokeWidth={2.25} />
              </button>
            </>
          )}

          {/* Indikator Slide di Bawah Foto */}
          {count > 1 && count <= 14 && (
            <div className="absolute bottom-2.5 inset-x-3 flex flex-wrap items-center justify-center gap-1.5">
              {slides.map((off, idx) => {
                const isCurrent = idx === safeIndex;
                return (
                  <button
                    key={off.id_pejabat}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    aria-label={`Tampilkan ${off.nama_pejabat}`}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      isCurrent
                        ? 'w-6 bg-[#FDE68A] border border-[#B45309]'
                        : 'w-2 bg-white/55 hover:bg-white/90'
                    }`}
                  />
                );
              })}
            </div>
          )}
          {count > 14 && (
            <div className="absolute bottom-3 inset-x-8 flex items-center justify-center">
              <div className="w-full max-w-[200px] h-1.5 rounded-full bg-white/30 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#FDE68A] transition-all duration-300"
                  style={{ width: `${((safeIndex + 1) / count) * 100}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Detail Nama, Jabatan, Status & Aksi Cepat (Rapat Tanpa Ruang Kosong Berlebih) */}
        <div
          key={`meta-${activeOfficial.id_pejabat}`}
          className="shrink-0 p-4 sm:p-5 flex flex-col gap-3.5 sigap-spotlight-fade"
        >
          <div className="space-y-1.5 text-center sm:text-left">
            <h3 className="font-heading text-base sm:text-lg font-bold text-[#1C1917] leading-snug">
              {activeOfficial.nama_pejabat}
            </h3>
            <p className="text-xs sm:text-sm font-medium text-[#57534E] leading-relaxed">
              {activeOfficial.jabatan}
            </p>
            {activeOfficial.nip_pejabat && (
              <p className="text-[11px] text-[#78716C]">
                NIP. {activeOfficial.nip_pejabat}
              </p>
            )}

            {activeOfficial.keterangan_publik &&
              activeOfficial.status_kehadiran !== 'ADA_DI_KANTOR' && (
                <p className="mt-2 text-xs text-[#57534E] bg-white border border-[#E7E5E4] rounded-lg px-3 py-2 leading-relaxed text-left">
                  {activeOfficial.keterangan_publik}
                </p>
              )}
          </div>

          <div className="pt-3 border-t border-[#E7E5E4] grid grid-cols-2 gap-2">
            <Link
              href={`/buku-tamu?tujuan=${activeEncodedTarget}`}
              className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold py-2 px-3 rounded-lg bg-[#7F1D1D] hover:bg-[#881337] text-white border border-[#631414] transition-colors"
            >
              <BookOpenCheck className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Bertamu</span>
            </Link>
            <Link
              href={`/rencana-kunjungan?tujuan=${activeEncodedTarget}`}
              className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold py-2 px-3 rounded-lg bg-white hover:bg-[#F5F5F4] text-[#292524] border border-[#D6D3D1] transition-colors"
            >
              <CalendarCheck className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Jadwalkan</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Panel Kanan: Daftar Pimpinan Utama */}
      <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-3.5 content-start">
        {rightCards.map((off) => {
          const meta =
            LEADER_STATUS_META[off.status_kehadiran] ||
            LEADER_STATUS_META.ADA_DI_KANTOR;
          const isHighlighted =
            activeOfficial.id_pejabat.toUpperCase() ===
            off.id_pejabat.toUpperCase();
          const isLivePulse =
            off.status_kehadiran === 'ADA_DI_KANTOR' ||
            off.status_kehadiran === 'SEDANG_RAPAT';
          const encodedTarget = encodeURIComponent(
            getOfficialTargetParam(off)
          );

          return (
            <article
              key={off.id_pejabat}
              className={`rounded-lg border p-3.5 sm:p-4 flex flex-col justify-between gap-3 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
                isHighlighted
                  ? 'border-[#7F1D1D]/70 ring-1 ring-[#B45309]/35 bg-[#FFFDF9] shadow-[0_3px_12px_rgba(127,29,29,0.09)]'
                  : 'border-[#E7E5E4] bg-[#FAF9F6] hover:border-[#B45309]/60'
              }`}
            >
              <button
                type="button"
                onClick={() => handleSelectOfficial(off.id_pejabat)}
                className="flex items-start gap-3 text-left w-full cursor-pointer"
                title="Klik untuk menampilkan profil besar di panel kiri"
              >
                <OfficialAvatar
                  name={off.nama_pejabat}
                  photoUrl={off.url_foto_pejabat}
                  driveFileId={off.drive_foto_pejabat_id}
                  size="lg"
                />

                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#1C1917] leading-snug">
                      {off.nama_pejabat}
                    </h3>
                    <span
                      className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full border shrink-0 shadow-2xs ${meta.badgeBg} ${meta.badgeText} ${meta.badgeBorder}`}
                    >
                      <span className="relative flex h-2 w-2 shrink-0">
                        {isLivePulse && (
                          <span
                            className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${meta.dotColor}`}
                          />
                        )}
                        <span
                          className={`relative inline-flex rounded-full h-2 w-2 ${meta.dotColor}`}
                        />
                      </span>
                      {meta.shortLabel}
                    </span>
                  </div>

                  <p className="text-xs font-medium text-[#57534E] leading-relaxed">
                    {off.jabatan}
                  </p>

                  {off.nip_pejabat && (
                    <p className="text-[11px] text-[#78716C]">
                      NIP. {off.nip_pejabat}
                    </p>
                  )}
                </div>
              </button>

              {off.keterangan_publik &&
                off.status_kehadiran !== 'ADA_DI_KANTOR' && (
                  <p className="text-xs text-[#57534E] bg-white border border-[#E7E5E4] rounded-lg px-3 py-2 leading-relaxed">
                    {off.keterangan_publik}
                  </p>
                )}

              <div className="pt-2.5 border-t border-[#E7E5E4]/80 grid grid-cols-2 gap-2">
                <Link
                  href={`/buku-tamu?tujuan=${encodedTarget}`}
                  className="inline-flex items-center justify-center gap-1.5 text-[11.5px] font-semibold py-1.5 px-2.5 rounded-lg bg-[#FDF2F2] hover:bg-[#7F1D1D] text-[#7F1D1D] hover:text-white border border-[#F8D7DA] transition-colors"
                >
                  <BookOpenCheck className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Bertamu</span>
                </Link>
                <Link
                  href={`/rencana-kunjungan?tujuan=${encodedTarget}`}
                  className="inline-flex items-center justify-center gap-1.5 text-[11.5px] font-semibold py-1.5 px-2.5 rounded-lg bg-white hover:bg-[#F5F5F4] text-[#44403C] border border-[#D6D3D1] transition-colors"
                >
                  <CalendarCheck className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Jadwalkan</span>
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
