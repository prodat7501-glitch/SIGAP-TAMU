'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Clock,
  Info,
  Loader2,
  MessageSquare,
  Send,
} from 'lucide-react';
import {
  FaceCaptureCamera,
  type CapturedSelfie,
} from '@/components/FaceCaptureCamera';
import { ModernSelect } from '@/components/ModernSelect';
import { SelectedOfficialCard } from '@/components/SelectedOfficialCard';
import { submitGuestCheckIn } from '@/lib/gas-api';
import {
  formatIndonesianDateTime,
  GENERASI_USIA_OPTIONS,
  JENIS_KELAMIN_OPTIONS,
  MAKSUD_KUNJUNGAN_OPTIONS,
  normalizeWhatsAppInput,
} from '@/lib/formatters';
import type {
  LeaderPresenceStatus,
  OfficialRecord,
  PublicTicketRecord,
  VisitCategory,
} from '@/types/sigap';

interface GuestbookFormProps {
  pimpinan: OfficialRecord | null;
  officials: OfficialRecord[];
  onSubmitted: (ticket: PublicTicketRecord, localPhoto: string) => void;
  compactTitle?: string;
}

const LAST_TICKET_STORAGE_KEY = 'sigap_tamu_last_ticket';

export function GuestbookForm({
  pimpinan,
  officials,
  onSubmitted,
  compactTitle,
}: GuestbookFormProps) {
  const leaderStatus: LeaderPresenceStatus =
    pimpinan?.status_kehadiran || 'ADA_DI_KANTOR';

  const targetOptions = useMemo(() => {
    const list =
      officials.length > 0
        ? officials.map((o) => ({
            id: o.id_pejabat,
            value: `${o.nama_pejabat} (${o.jabatan})`,
            label: o.nama_pejabat,
            description: o.jabatan,
            keywords: `${o.id_pejabat} ${o.nama_pejabat} ${o.jabatan}`,
            isPrimary: o.id_pejabat.toUpperCase() === 'PIM-01',
          }))
        : [
            {
              id: 'PIM-01',
              value: pimpinan
                ? `${pimpinan.nama_pejabat} (${pimpinan.jabatan})`
                : 'Pimpinan Instansi (Kepala Kantor)',
              label: pimpinan ? pimpinan.nama_pejabat : 'Pimpinan Instansi',
              description: pimpinan ? pimpinan.jabatan : 'Kepala Kantor',
              keywords: 'PIM-01 Pimpinan',
              isPrimary: true,
            },
            {
              id: 'SEK-01',
              value: 'Sekretaris Instansi (Sekretariat & Protokol)',
              label: 'Sekretaris Instansi',
              description: 'Sekretariat & Protokol',
              keywords: 'SEK-01 Sekretaris',
              isPrimary: false,
            },
            {
              id: 'BID-01',
              value: 'Kepala Bagian Umum (Bagian Umum & Tata Usaha)',
              label: 'Kepala Bagian Umum',
              description: 'Bagian Umum & Tata Usaha',
              keywords: 'BID-01 Umum',
              isPrimary: false,
            },
          ];

    // Sesuai 06-BUSINESS-RULES.md: saat ADA_DI_KANTOR, Pimpinan Instansi selalu di urutan pertama
    return [...list].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary));
  }, [officials, pimpinan]);

  const [namaTamu, setNamaTamu] = useState('');
  const [nikIdentitas, setNikIdentitas] = useState('');
  const [jenisKelamin, setJenisKelamin] = useState('');
  const [generasiUsia, setGenerasiUsia] = useState('');
  const [asalInstansi, setAsalInstansi] = useState('');
  const [noWhatsapp, setNoWhatsapp] = useState('');
  const [tujuanPejabat, setTujuanPejabat] = useState('');
  const [tujuanLainnya, setTujuanLainnya] = useState('');
  const [kategoriKeperluan, setKategoriKeperluan] = useState<VisitCategory>('');
  const [maksudLainnya, setMaksudLainnya] = useState('');
  const [jumlahRombongan, setJumlahRombongan] = useState(1);
  const [maksudTujuan, setMaksudTujuan] = useState('');
  const [selfie, setSelfie] = useState<CapturedSelfie | null>(null);
  const [liveTime, setLiveTime] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const updateClock = () => setLiveTime(formatIndonesianDateTime(new Date().toISOString()));
    updateClock();
    const timer = setInterval(updateClock, 30000);
    return () => clearInterval(timer);
  }, []);

  const primaryOfficial =
    officials.find((o) => o.id_pejabat.toUpperCase() === 'PIM-01') || pimpinan;

  const isTargetingLeader =
    tujuanPejabat === 'Pimpinan Instansi' ||
    (primaryOfficial !== null &&
      tujuanPejabat ===
        `${primaryOfficial.nama_pejabat} (${primaryOfficial.jabatan})`);

  const finalTujuan =
    tujuanPejabat === 'LAINNYA' ? tujuanLainnya.trim() : tujuanPejabat;
  const finalKategori =
    kategoriKeperluan === 'Lainnya' ? maksudLainnya.trim() : kategoriKeperluan;

  const canSubmit =
    !submitting &&
    namaTamu.trim().length >= 2 &&
    jenisKelamin.length > 0 &&
    generasiUsia.length > 0 &&
    asalInstansi.trim().length >= 2 &&
    noWhatsapp.replace(/[^0-9]/g, '').length >= 10 &&
    finalTujuan.length >= 2 &&
    finalKategori.length >= 2 &&
    maksudTujuan.trim().length >= 3 &&
    Boolean(selfie) &&
    (selfie?.skorDeteksiWajah ?? 0) >= 0.8;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!selfie || selfie.skorDeteksiWajah < 0.8) {
      setFormError(
        'Swafoto verifikasi wajib diambil terlebih dahulu dengan deteksi wajah yang jelas.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const response = await submitGuestCheckIn({
        nama_tamu: namaTamu.trim(),
        nik_atau_identitas: nikIdentitas.trim(),
        asal_instansi: asalInstansi.trim(),
        no_whatsapp: noWhatsapp.trim(),
        tujuan_pejabat: finalTujuan,
        kategori_keperluan: finalKategori,
        maksud_tujuan: maksudTujuan.trim(),
        jumlah_rombongan: jumlahRombongan,
        foto_base64: selfie.fotoBase64,
        skor_deteksi_wajah: selfie.skorDeteksiWajah,
        jenis_kelamin: jenisKelamin,
        generasi_usia: generasiUsia,
      });

      if (typeof window !== 'undefined') {
        try {
          window.sessionStorage.setItem(
            LAST_TICKET_STORAGE_KEY,
            response.data.kode_tiket
          );
        } catch {
          // Abaikan jika penyimpanan lokal dibatasi
        }
      }

      window.dispatchEvent(new CustomEvent('sigap:planned-visit-changed'));
      onSubmitted(response.data, selfie.fotoBase64);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Data kunjungan belum dapat dikirim. Mohon coba kembali.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="sigap-card overflow-hidden">
      <div className="px-5 sm:px-6 py-4 bg-[#FAF9F6] border-b border-[#E7E5E4] flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-heading text-base sm:text-lg font-bold text-[#1C1917]">
            {compactTitle || 'Formulir Pendaftaran Buku Tamu'}
          </h2>
          <p className="text-xs text-[#57534E] mt-0.5">
            Kolom bertanda bintang (<span className="text-[#B91C1C]">*</span>) wajib
            diisi dengan data yang benar.
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] bg-white px-3 py-1.5 rounded-lg border border-[#E7E5E4]">
          <Clock className="w-3.5 h-3.5 text-[#7F1D1D]" strokeWidth={1.75} />
          <span>Waktu Kedatangan: {liveTime || 'Memuat...'}</span>
        </div>
      </div>

      <div className="p-5 sm:p-6 space-y-6">
        {/* Bagian 1: Identitas Tamu */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 pb-1 border-b border-[#F5F5F4]">
            <span className="w-6 h-6 rounded bg-[#7F1D1D] text-white text-xs font-bold flex items-center justify-center">
              1
            </span>
            <h3 className="text-sm font-semibold text-[#1C1917]">
              Identitas Pengunjung
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="nama_tamu"
                className="block text-xs font-semibold text-[#292524]"
              >
                Nama Lengkap <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                id="nama_tamu"
                type="text"
                required
                maxLength={120}
                value={namaTamu}
                onChange={(e) => setNamaTamu(e.target.value)}
                placeholder="Contoh: Budi Santoso"
                className="sigap-input"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="nik_identitas"
                className="block text-xs font-semibold text-[#292524]"
              >
                NIK / NIP / Nomor Identitas{' '}
                <span className="text-[#78716C] font-normal">(Opsional)</span>
              </label>
              <input
                id="nik_identitas"
                type="text"
                maxLength={40}
                value={nikIdentitas}
                onChange={(e) => setNikIdentitas(e.target.value)}
                placeholder="Tidak ditampilkan secara utuh di layar umum"
                className="sigap-input"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="asal_instansi"
                className="block text-xs font-semibold text-[#292524]"
              >
                Asal Instansi / Perusahaan / Masyarakat Umum{' '}
                <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                id="asal_instansi"
                type="text"
                required
                maxLength={160}
                value={asalInstansi}
                onChange={(e) => setAsalInstansi(e.target.value)}
                placeholder="Contoh: Dinas Pendidikan / PT Nusantara / Masyarakat Umum"
                className="sigap-input"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="no_whatsapp"
                className="block text-xs font-semibold text-[#292524]"
              >
                Nomor WhatsApp Aktif <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                id="no_whatsapp"
                type="tel"
                required
                maxLength={20}
                value={noWhatsapp}
                onChange={(e) => setNoWhatsapp(normalizeWhatsAppInput(e.target.value))}
                placeholder="Contoh: 081234567890"
                className="sigap-input"
              />
              <p className="text-[11px] text-[#78716C]">
                Digunakan petugas apabila diperlukan konfirmasi jadwal kunjungan.
              </p>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-[#292524]">
                Jenis Kelamin <span className="text-[#B91C1C]">*</span>
              </span>
              <div className="grid grid-cols-2 gap-2">
                {JENIS_KELAMIN_OPTIONS.map((jk) => (
                  <button
                    key={jk}
                    type="button"
                    onClick={() => setJenisKelamin(jk)}
                    className={`py-2.5 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      jenisKelamin === jk
                        ? 'bg-[#7F1D1D] text-white border-[#7F1D1D]'
                        : 'bg-white text-[#44403C] border-[#D6D3D1] hover:bg-[#FAF9F6]'
                    }`}
                  >
                    {jk}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="gb_generasi"
                className="block text-xs font-semibold text-[#292524]"
              >
                Generasi Usia <span className="text-[#B91C1C]">*</span>
              </label>
              <ModernSelect
                id="gb_generasi"
                required
                searchable={false}
                value={generasiUsia}
                onChange={setGenerasiUsia}
                placeholder="-- Pilih Generasi Usia --"
                options={GENERASI_USIA_OPTIONS.map((g) => ({
                  value: g.value,
                  label: g.label,
                }))}
              />
            </div>
          </div>
        </div>

        {/* Bagian 2: Tujuan & Keperluan */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 pb-1 border-b border-[#F5F5F4]">
            <span className="w-6 h-6 rounded bg-[#7F1D1D] text-white text-xs font-bold flex items-center justify-center">
              2
            </span>
            <h3 className="text-sm font-semibold text-[#1C1917]">
              Tujuan &amp; Keperluan Kunjungan
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2 space-y-1.5">
              <label
                htmlFor="tujuan_pejabat"
                className="block text-xs font-semibold text-[#292524]"
              >
                Pejabat / Bidang yang Dituju{' '}
                <span className="text-[#B91C1C]">*</span>
              </label>
              <ModernSelect
                id="tujuan_pejabat"
                required
                searchable
                searchPlaceholder="Cari nama pejabat atau jabatan..."
                value={tujuanPejabat}
                onChange={setTujuanPejabat}
                placeholder="-- Pilih --"
                options={[
                  ...targetOptions.map((opt) => ({
                    value: opt.value,
                    label: opt.label,
                    description: opt.description,
                    keywords: opt.keywords,
                  })),
                  {
                    value: 'LAINNYA',
                    label: 'Lainnya',
                    description: 'Sebutkan pejabat atau bagian secara manual',
                    keywords: 'lainnya manual bagian lain',
                  },
                ]}
              />
              <SelectedOfficialCard
                officials={officials}
                selectedValue={tujuanPejabat}
              />
              {tujuanPejabat === 'LAINNYA' && (
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={tujuanLainnya}
                  onChange={(e) => setTujuanLainnya(e.target.value)}
                  placeholder="Tuliskan tujuan kunjungan lainnya..."
                  className="sigap-input mt-2"
                />
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="jumlah_rombongan"
                className="block text-xs font-semibold text-[#292524]"
              >
                Jumlah Tamu Hadir
              </label>
              <input
                id="jumlah_rombongan"
                type="number"
                min={1}
                max={50}
                value={jumlahRombongan}
                onChange={(e) =>
                  setJumlahRombongan(Math.max(1, parseInt(e.target.value || '1', 10)))
                }
                className="sigap-input"
              />
            </div>
          </div>

          {/* Pengarahan Dinamis sesuai 06-BUSINESS-RULES.md */}
          {isTargetingLeader && leaderStatus === 'SEDANG_RAPAT' && (
            <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3.5 flex items-start gap-2.5 text-xs text-[#92400E]">
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#B45309]" strokeWidth={1.75} />
              <p className="leading-relaxed">
                Pimpinan sedang mengikuti rapat. Permohonan Anda tetap dicatat dan
                akan diteruskan setelah rapat selesai.
              </p>
            </div>
          )}

          {isTargetingLeader &&
            (leaderStatus === 'DINAS_LUAR' || leaderStatus === 'TIDAK_DI_TEMPAT') && (
              <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3.5 flex items-start gap-2.5 text-xs text-[#991B1B]">
                <AlertCircle
                  className="w-4 h-4 shrink-0 mt-0.5 text-[#B91C1C]"
                  strokeWidth={1.75}
                />
                <p className="leading-relaxed">
                  {leaderStatus === 'DINAS_LUAR'
                    ? 'Pimpinan sedang melaksanakan dinas luar. Anda tetap dapat mencatat permohonan pesan atau penjadwalan ulang untuk Pimpinan Instansi, atau memilih sekretariat/bidang terkait di atas.'
                    : 'Pimpinan sedang tidak berada di tempat. Permohonan Anda akan dicatat sebagai titip pesan atau jadwal ulang, atau Anda dapat memilih pejabat yang mewakili.'}
                </p>
              </div>
            )}

          <div className="space-y-2">
            <label
              htmlFor="kategori_keperluan"
              className="block text-xs font-semibold text-[#292524]"
            >
              Maksud Kunjungan <span className="text-[#B91C1C]">*</span>
            </label>
            <ModernSelect
              id="kategori_keperluan"
              required
              searchable
              searchPlaceholder="Cari maksud kunjungan..."
              value={kategoriKeperluan}
              onChange={(val) => setKategoriKeperluan(val)}
              placeholder="-- Pilih --"
              leftIcon={<MessageSquare className="w-4 h-4 text-[#7F1D1D]" strokeWidth={1.75} />}
              options={MAKSUD_KUNJUNGAN_OPTIONS.map((opt) => ({
                value: opt,
                label: opt,
              }))}
            />
            {kategoriKeperluan === 'Lainnya' && (
              <input
                type="text"
                required
                maxLength={120}
                value={maksudLainnya}
                onChange={(e) => setMaksudLainnya(e.target.value)}
                placeholder="Tuliskan maksud kunjungan lainnya..."
                className="sigap-input"
              />
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="maksud_tujuan"
              className="block text-xs font-semibold text-[#292524]"
            >
              Topik Kunjungan <span className="text-[#B91C1C]">*</span>
            </label>
            <textarea
              id="maksud_tujuan"
              required
              rows={3}
              maxLength={600}
              value={maksudTujuan}
              onChange={(e) => setMaksudTujuan(e.target.value)}
              placeholder="Tuliskan secara singkat keperluan kunjungan atau berkas yang ingin disampaikan..."
              className="sigap-input resize-y"
            />
          </div>
        </div>

        {/* Bagian 3: Verifikasi Swafoto Langsung */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 pb-1 border-b border-[#F5F5F4]">
            <span className="w-6 h-6 rounded bg-[#7F1D1D] text-white text-xs font-bold flex items-center justify-center">
              3
            </span>
            <h3 className="text-sm font-semibold text-[#1C1917]">
              Verifikasi Swafoto Pengunjung
            </h3>
          </div>

          <FaceCaptureCamera value={selfie} onChange={setSelfie} />
        </div>

        {/* Pesan Error Form */}
        {formError && (
          <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3.5 flex items-start gap-2.5 text-xs text-[#991B1B]">
            <AlertCircle
              className="w-4 h-4 shrink-0 mt-0.5 text-[#B91C1C]"
              strokeWidth={1.75}
            />
            <span>{formError}</span>
          </div>
        )}

        {/* Tombol Kirim */}
        <div className="pt-2 border-t border-[#E7E5E4] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-[#78716C]">
            {selfie
              ? 'Seluruh syarat pendaftaran telah siap. Tekan tombol untuk menyimpan kunjungan.'
              : 'Lengkapi data kunjungan dan ambil swafoto wajah terlebih dahulu untuk mengaktifkan tombol kirim.'}
          </p>

          <button
            type="submit"
            disabled={!canSubmit}
            className="sigap-btn-primary w-full sm:w-auto min-w-[230px]"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} />
                <span>Menyimpan Data Kunjungan...</span>
              </>
            ) : (
              <>
                <Send className="w-4 h-4" strokeWidth={1.75} />
                <span>Kirim &amp; Dapatkan Kode Tiket</span>
              </>
            )}
          </button>
        </div>
      </div>
    </form>
  );
}
