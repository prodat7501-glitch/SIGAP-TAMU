'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import {
  Building,
  CalendarClock,
  Check,
  Copy,
  FileText,
  MessageSquareText,
  Printer,
  ShieldCheck,
  Ticket,
  User,
  Users,
} from 'lucide-react';
import {
  formatDurationBetween,
  formatIndonesianDateTime,
  formatVisitCategory,
  getDriveImageUrl,
  VISIT_STATUS_META,
} from '@/lib/formatters';
import { ThankYouBannerCard } from '@/components/ThankYouBannerCard';
import type { PublicTicketRecord } from '@/types/sigap';

interface DigitalVisitorPassProps {
  ticket: PublicTicketRecord;
  localPhotoPreview?: string | null;
  showSuccessBanner?: boolean;
  onRegisterAnother?: () => void;
}

export function DigitalVisitorPass({
  ticket,
  localPhotoPreview,
  showSuccessBanner = false,
  onRegisterAnother,
}: DigitalVisitorPassProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);
  const [imgSrc, setImgSrc] = useState<string>(
    localPhotoPreview || getDriveImageUrl(ticket.url_foto_swafoto, ticket.drive_file_id)
  );

  useEffect(() => {
    setImgSrc(
      localPhotoPreview || getDriveImageUrl(ticket.url_foto_swafoto, ticket.drive_file_id)
    );
  }, [localPhotoPreview, ticket.drive_file_id, ticket.url_foto_swafoto]);

  useEffect(() => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : '';
    const qrContent = origin
      ? `${origin}/tiket?kode=${encodeURIComponent(ticket.kode_tiket)}`
      : ticket.kode_tiket;

    QRCode.toDataURL(qrContent, {
      width: 180,
      margin: 1,
      color: {
        dark: '#1C1917',
        light: '#FFFFFF',
      },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [ticket.kode_tiket]);

  const statusMeta =
    VISIT_STATUS_META[ticket.status_kunjungan] ||
    VISIT_STATUS_META.MENUNGGU_KONFIRMASI;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(ticket.kode_tiket);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-5">
      {showSuccessBanner && (
        <ThankYouBannerCard
          title="Terima Kasih!"
          message="Data kunjungan Anda telah tercatat. Silakan tunjukkan kode tiket di bawah ini kepada petugas meja depan."
        />
      )}

      <div className="sigap-card overflow-hidden">
        {/* Header Resmi Kartu Tamu */}
        <div className="bg-[#7F1D1D] text-white px-5 py-4 border-b-2 border-[#B45309] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Ticket className="w-5 h-5 text-[#FEF3C7]" strokeWidth={1.75} />
            <div>
              <p className="text-[11px] uppercase tracking-wider text-[#FDE68A] font-semibold">
                Kartu Tiket Tamu Digital — SIGAP TAMU
              </p>
              <h3 className="font-heading text-lg font-bold tracking-wide">
                {ticket.kode_tiket}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCopyCode}
            className="no-print inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg bg-[#631414] hover:bg-[#881337] text-white border border-[#B45309]/50 transition-colors cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Tersalin</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Salin Kode</span>
              </>
            )}
          </button>
        </div>

        {/* Isi Kartu */}
        <div className="p-5 sm:p-6 space-y-5">
          {/* Status Kunjungan */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E7E5E4]">
            <div className="space-y-1">
              <span className="text-xs font-medium text-[#78716C] block">
                Status Permohonan Kunjungan
              </span>
              <span
                className={`inline-flex items-center text-xs font-semibold px-3 py-1 rounded border ${statusMeta.badgeBg} ${statusMeta.badgeText} ${statusMeta.badgeBorder}`}
              >
                {statusMeta.label}
              </span>
              <p className="text-xs text-[#57534E] pt-1">{statusMeta.description}</p>
            </div>

            {qrDataUrl && (
              <div className="flex flex-col items-center p-2 rounded-lg border border-[#E7E5E4] bg-white shrink-0 self-start sm:self-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrDataUrl}
                  alt={`Kode QR tiket ${ticket.kode_tiket}`}
                  className="w-24 h-24"
                />
                <span className="text-[10px] font-medium text-[#78716C] mt-1">
                  Pindai untuk Cek Status
                </span>
              </div>
            )}
          </div>

          {/* Catatan Disposisi Pimpinan (jika ada) */}
          {ticket.catatan_pimpinan && (
            <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3.5 flex items-start gap-2.5">
              <MessageSquareText
                className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5"
                strokeWidth={1.75}
              />
              <div>
                <p className="text-xs font-semibold text-[#92400E]">
                  Catatan / Disposisi Pimpinan &amp; Sekretariat
                </p>
                <p className="text-sm text-[#1C1917] mt-0.5">
                  {ticket.catatan_pimpinan}
                </p>
              </div>
            </div>
          )}

          {/* Detail Data & Foto */}
          <div className="grid grid-cols-1 md:grid-cols-[1fr_160px] gap-5 items-start">
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="space-y-0.5">
                <dt className="text-xs text-[#78716C] flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Nama Pengunjung</span>
                </dt>
                <dd className="font-semibold text-[#1C1917]">{ticket.nama_tamu}</dd>
              </div>

              <div className="space-y-0.5">
                <dt className="text-xs text-[#78716C] flex items-center gap-1.5">
                  <Building className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Asal Instansi / Alamat</span>
                </dt>
                <dd className="font-medium text-[#1C1917]">{ticket.asal_instansi}</dd>
              </div>

              <div className="space-y-0.5">
                <dt className="text-xs text-[#78716C]">Tujuan Kunjungan</dt>
                <dd className="font-semibold text-[#7F1D1D]">
                  {ticket.tujuan_pejabat}
                </dd>
              </div>

              <div className="space-y-0.5">
                <dt className="text-xs text-[#78716C]">Maksud Kunjungan</dt>
                <dd className="font-medium text-[#1C1917]">
                  {formatVisitCategory(ticket.kategori_keperluan)}
                </dd>
              </div>

              <div className="space-y-0.5">
                <dt className="text-xs text-[#78716C] flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Jumlah Rombongan</span>
                </dt>
                <dd className="font-medium text-[#1C1917]">
                  {ticket.jumlah_rombongan} orang
                </dd>
              </div>

              <div className="space-y-0.5">
                <dt className="text-xs text-[#78716C] flex items-center gap-1.5">
                  <CalendarClock className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Waktu Kedatangan</span>
                </dt>
                <dd className="font-medium text-[#1C1917]">
                  {formatIndonesianDateTime(ticket.waktu_masuk)}
                </dd>
              </div>

              {ticket.waktu_keluar && (
                <div className="space-y-0.5">
                  <dt className="text-xs text-[#78716C]">Waktu Selesai (Check-Out)</dt>
                  <dd className="font-medium text-[#1C1917]">
                    {formatIndonesianDateTime(ticket.waktu_keluar)} (Durasi:{' '}
                    {formatDurationBetween(ticket.waktu_masuk, ticket.waktu_keluar)})
                  </dd>
                </div>
              )}

              {(ticket.whatsapp_tersamarkan || ticket.nik_tersamarkan) && (
                <div className="space-y-0.5">
                  <dt className="text-xs text-[#78716C]">
                    Kontak / Identitas (Disamarkan)
                  </dt>
                  <dd className="text-xs font-medium text-[#57534E]">
                    {ticket.whatsapp_tersamarkan && `WA: ${ticket.whatsapp_tersamarkan}`}
                    {ticket.whatsapp_tersamarkan && ticket.nik_tersamarkan ? ' • ' : ''}
                    {ticket.nik_tersamarkan && `ID: ${ticket.nik_tersamarkan}`}
                  </dd>
                </div>
              )}

              <div className="sm:col-span-2 space-y-1 pt-1">
                <dt className="text-xs text-[#78716C] flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Maksud dan Tujuan</span>
                </dt>
                <dd className="text-sm text-[#292524] bg-[#FAF9F6] border border-[#E7E5E4] rounded-lg p-3">
                  {ticket.maksud_tujuan}
                </dd>
              </div>
            </dl>

            {/* Foto Verifikasi (Tampil penuh saat baru Check-In; di layar Cek Tiket publik diganti segel privasi) */}
            {imgSrc ? (
              <div className="space-y-1.5">
                <div className="w-full aspect-[4/3] md:aspect-[3/4] rounded-lg overflow-hidden border border-[#E7E5E4] bg-[#F5F5F4]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imgSrc}
                    alt={`Swafoto ${ticket.nama_tamu}`}
                    className="w-full h-full object-cover"
                    onError={() => {
                      if (imgSrc !== ticket.url_foto_swafoto && ticket.url_foto_swafoto) {
                        setImgSrc(ticket.url_foto_swafoto);
                      }
                    }}
                  />
                </div>
                <p className="text-[11px] text-center text-[#78716C]">
                  Foto Verifikasi ({Math.round((ticket.skor_deteksi_wajah || 0) * 100)}%)
                </p>
              </div>
            ) : (
              <div className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] p-4 flex flex-col items-center justify-center text-center gap-2 min-h-[140px]">
                <div className="w-11 h-11 rounded-full bg-[#15803D] text-white flex items-center justify-center shadow-xs">
                  <ShieldCheck className="w-6 h-6" strokeWidth={1.75} />
                </div>
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-[#15803D]">
                    Swafoto Terverifikasi
                  </p>
                  <p className="text-[11px] text-[#166534] leading-snug">
                    Skor wajah {Math.round((ticket.skor_deteksi_wajah || 0) * 100)}% •
                    Disimpan aman khusus petugas internal.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Aksi Kartu */}
          <div className="no-print pt-4 border-t border-[#E7E5E4] flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="sigap-btn-secondary text-xs"
              >
                <Printer className="w-4 h-4" strokeWidth={1.75} />
                <span>Cetak / Simpan Kartu</span>
              </button>

              {onRegisterAnother && (
                <button
                  type="button"
                  onClick={onRegisterAnother}
                  className="sigap-btn-secondary text-xs"
                >
                  <span>Isi Buku Tamu Baru</span>
                </button>
              )}
            </div>

            {showSuccessBanner && (
              <Link
                href={`/tiket?kode=${encodeURIComponent(ticket.kode_tiket)}`}
                className="sigap-btn-primary text-xs"
              >
                <span>Pantau Status &amp; Selesai Kunjungan</span>
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
