'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowDown, ClipboardEdit, Ticket } from 'lucide-react';
import { ExecutivePresenceBoard } from '@/components/ExecutivePresenceBoard';
import { GuestbookForm } from '@/components/GuestbookForm';
import { DigitalVisitorPass } from '@/components/DigitalVisitorPass';
import { fetchPublicStatus } from '@/lib/gas-api';
import type { PublicStatusResponse, PublicTicketRecord } from '@/types/sigap';

export default function HomePage() {
  const [statusData, setStatusData] = useState<PublicStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [statusError, setStatusError] = useState<string | null>(null);

  const [submittedTicket, setSubmittedTicket] = useState<PublicTicketRecord | null>(
    null
  );
  const [submittedPhoto, setSubmittedPhoto] = useState<string | null>(null);
  const formSectionRef = useRef<HTMLDivElement | null>(null);

  const loadStatus = useCallback(async () => {
    setLoadingStatus(true);
    setStatusError(null);
    try {
      const res = await fetchPublicStatus();
      setStatusData(res.data);
    } catch (err) {
      setStatusError(
        err instanceof Error
          ? err.message
          : 'Gagal memuat informasi ketersediaan pimpinan.'
      );
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
    const interval = setInterval(() => {
      void loadStatus();
    }, 60000);
    return () => clearInterval(interval);
  }, [loadStatus]);

  const scrollToForm = () => {
    formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Header Utama Instansi */}
      <section className="no-print space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E7E5E4] pb-5">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#7F1D1D]">
              Gerbang Administrasi Pelayanan Tamu
            </p>
            <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[#1C1917] leading-snug">
              Selamat Datang di Layanan Buku Tamu Digital — SIGAP TAMU
            </h1>
            <p className="text-sm sm:text-[15px] text-[#57534E] leading-relaxed">
              Silakan periksa ketersediaan pimpinan dan lengkapi data kunjungan Anda
              sebelum memasuki ruang pelayanan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {!submittedTicket && (
              <button
                type="button"
                onClick={scrollToForm}
                className="sigap-btn-primary text-sm"
              >
                <ClipboardEdit className="w-4 h-4" strokeWidth={1.75} />
                <span>Isi Buku Tamu</span>
                <ArrowDown className="w-4 h-4" strokeWidth={1.75} />
              </button>
            )}
            <Link href="/tiket" className="sigap-btn-secondary text-sm">
              <Ticket className="w-4 h-4 text-[#7F1D1D]" strokeWidth={1.75} />
              <span>Cek Tiket / Check-Out</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Papan Status Kehadiran Pimpinan Real-Time */}
      <div className="no-print">
        <ExecutivePresenceBoard
          data={statusData}
          loading={loadingStatus}
          error={statusError}
          onRefresh={() => void loadStatus()}
        />
      </div>

      {/* Formulir Buku Tamu atau Kartu Tiket Hasil Pendaftaran */}
      <div ref={formSectionRef} className="scroll-mt-20">
        {submittedTicket ? (
          <DigitalVisitorPass
            ticket={submittedTicket}
            localPhotoPreview={submittedPhoto}
            showSuccessBanner
            onRegisterAnother={() => {
              setSubmittedTicket(null);
              setSubmittedPhoto(null);
              void loadStatus();
            }}
          />
        ) : (
          <GuestbookForm
            pimpinan={statusData?.pimpinan || null}
            officials={statusData?.daftar_pejabat || []}
            onSubmitted={(ticket, photo) => {
              setSubmittedTicket(ticket);
              setSubmittedPhoto(photo);
              void loadStatus();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}
      </div>
    </div>
  );
}
