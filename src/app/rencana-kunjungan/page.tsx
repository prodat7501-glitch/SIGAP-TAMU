'use client';

import { FormEvent, Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building,
  Building2,
  CalendarCheck,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Info,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Printer,
  Send,
  User,
  Users,
} from 'lucide-react';
import { SplitLayoutShell, type SidebarStep } from '@/components/SplitLayoutShell';
import { ModernSelect } from '@/components/ModernSelect';
import { SelectedOfficialCard } from '@/components/SelectedOfficialCard';
import { ThankYouBannerCard } from '@/components/ThankYouBannerCard';
import { TupoksiHelper } from '@/components/TupoksiHelper';
import { fetchPublicStatus, submitPlannedVisit } from '@/lib/gas-api';
import {
  formatPlanDateIndo,
  formatVisitCategory,
  GENERASI_USIA_OPTIONS,
  JENIS_KELAMIN_OPTIONS,
  MAKSUD_KUNJUNGAN_OPTIONS,
  normalizeWhatsAppInput,
} from '@/lib/formatters';
import type {
  GuestType,
  LeaderPresenceStatus,
  OfficialRecord,
  PlannedVisitPublicRecord,
  VisitCategory,
} from '@/types/sigap';

const WIZARD_STEPS: SidebarStep[] = [
  {
    number: 1,
    title: 'Data Kontak',
    subtitle: 'Kategori tamu, identitas, dan nomor WhatsApp aktif',
  },
  {
    number: 2,
    title: 'Rencana & Tujuan',
    subtitle: 'Jadwal kedatangan, pejabat tujuan, dan topik pembahasan',
  },
];

const WORKING_HOURS = [
  '08:00',
  '08:30',
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '13:00',
  '13:30',
  '14:00',
  '14:30',
  '15:00',
  '15:30',
  '16:00',
];

function RencanaKunjunganContent() {
  const searchParams = useSearchParams();
  const initialTargetParam = searchParams.get('tujuan') || '';

  const [step, setStep] = useState<number>(1);
  const [pimpinan, setPimpinan] = useState<OfficialRecord | null>(null);
  const [officials, setOfficials] = useState<OfficialRecord[]>([]);

  // Step 1
  const [jenisTamu, setJenisTamu] = useState<GuestType>('EKSTERNAL');
  const [jumlahRombongan, setJumlahRombongan] = useState<number>(1);
  const [noWhatsapp, setNoWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [namaTamu, setNamaTamu] = useState('');
  const [nikIdentitas, setNikIdentitas] = useState('');
  const [jenisKelamin, setJenisKelamin] = useState('');
  const [generasiUsia, setGenerasiUsia] = useState('');
  const [asalInstansi, setAsalInstansi] = useState('');
  const [alamat, setAlamat] = useState('');

  // Step 2
  const [tanggalRencana, setTanggalRencana] = useState('');
  const [jamRencana, setJamRencana] = useState('');
  const [tujuanPejabat, setTujuanPejabat] = useState(initialTargetParam);
  const [tujuanLainnya, setTujuanLainnya] = useState('');
  const [kategoriKeperluan, setKategoriKeperluan] = useState<VisitCategory>('');
  const [maksudLainnya, setMaksudLainnya] = useState('');
  const [maksudTujuan, setMaksudTujuan] = useState('');
  const [pdpAgreed, setPdpAgreed] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdPlan, setCreatedPlan] =
    useState<PlannedVisitPublicRecord | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (initialTargetParam) {
      setTujuanPejabat(initialTargetParam);
    }
  }, [initialTargetParam]);

  useEffect(() => {
    fetchPublicStatus()
      .then((res) => {
        setPimpinan(res.data.pimpinan);
        setOfficials(res.data.daftar_pejabat || []);
      })
      .catch(() => {
        // Gunakan pilihan default jika gagal
      });
  }, []);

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
              value: 'Pimpinan Instansi (Ketua / Kepala Kantor)',
              label: 'Pimpinan Instansi',
              description: 'Ketua / Kepala Kantor',
              keywords: 'PIM-01 Pimpinan Ketua',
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
          ];
    return [...list].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary));
  }, [officials]);

  useEffect(() => {
    if (officials.length === 0 || !tujuanPejabat) return;
    if (tujuanPejabat === 'Pimpinan Instansi') {
      const pim01 = officials.find((o) => o.id_pejabat.toUpperCase() === 'PIM-01');
      if (pim01) {
        setTujuanPejabat(`${pim01.nama_pejabat} (${pim01.jabatan})`);
      }
    }
  }, [officials, tujuanPejabat]);

  const primaryOfficial = useMemo(
    () =>
      officials.find((o) => o.id_pejabat.toUpperCase() === 'PIM-01') ||
      pimpinan ||
      null,
    [officials, pimpinan]
  );

  const isTargetingLeader =
    tujuanPejabat === 'Pimpinan Instansi' ||
    (primaryOfficial !== null &&
      tujuanPejabat ===
        `${primaryOfficial.nama_pejabat} (${primaryOfficial.jabatan})`);

  const leaderStatus: LeaderPresenceStatus =
    pimpinan?.status_kehadiran || 'ADA_DI_KANTOR';

  const handleNextStep = () => {
    setError(null);
    if (noWhatsapp.replace(/[^0-9]/g, '').length < 10) {
      setError('Mohon masukkan nomor WhatsApp aktif yang valid.');
      return;
    }
    if (namaTamu.trim().length < 2) {
      setError('Mohon lengkapi nama lengkap Anda.');
      return;
    }
    if (!jenisKelamin) {
      setError('Mohon pilih jenis kelamin Anda.');
      return;
    }
    if (!generasiUsia) {
      setError('Mohon pilih kelompok generasi usia Anda.');
      return;
    }
    if (asalInstansi.trim().length < 2) {
      setError(
        jenisTamu === 'INTERNAL'
          ? 'Mohon cantumkan satuan kerja / unit asal Anda.'
          : 'Mohon cantumkan asal instansi, perusahaan, atau masyarakat umum.'
      );
      return;
    }
    setStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!tanggalRencana || !jamRencana) {
      setError('Mohon pilih tanggal dan jam rencana kunjungan.');
      return;
    }
    if (!tujuanPejabat) {
      setError('Mohon pilih pejabat atau bagian tujuan kunjungan terlebih dahulu.');
      return;
    }
    if (tujuanPejabat === 'LAINNYA' && tujuanLainnya.trim().length < 2) {
      setError('Mohon tuliskan tujuan kunjungan lainnya secara jelas.');
      return;
    }
    if (!kategoriKeperluan) {
      setError('Mohon pilih maksud kunjungan terlebih dahulu.');
      return;
    }
    if (kategoriKeperluan === 'Lainnya' && maksudLainnya.trim().length < 2) {
      setError('Mohon tuliskan maksud kunjungan lainnya secara singkat.');
      return;
    }
    if (maksudTujuan.trim().length < 3) {
      setError('Mohon ringkas topik kunjungan yang akan dibahas.');
      return;
    }
    if (!pdpAgreed) {
      setError(
        'Mohon centang persetujuan pengelolaan data pribadi sebelum mengirim.'
      );
      return;
    }

    const finalTujuan =
      tujuanPejabat === 'LAINNYA' ? tujuanLainnya.trim() : tujuanPejabat;
    const finalKategori =
      kategoriKeperluan === 'Lainnya' ? maksudLainnya.trim() : kategoriKeperluan;

    setSubmitting(true);
    try {
      const res = await submitPlannedVisit({
        tanggal_rencana: tanggalRencana,
        jam_rencana: jamRencana,
        jenis_tamu: jenisTamu,
        nama_tamu: namaTamu.trim(),
        nik_atau_identitas: nikIdentitas.trim(),
        asal_instansi: asalInstansi.trim(),
        alamat: alamat.trim(),
        no_whatsapp: noWhatsapp.trim(),
        email: email.trim(),
        tujuan_pejabat: finalTujuan,
        kategori_keperluan: finalKategori,
        maksud_tujuan: maksudTujuan.trim(),
        jumlah_rombongan: jumlahRombongan,
        jenis_kelamin: jenisKelamin,
        generasi_usia: generasiUsia,
      });
      setCreatedPlan(res.data);
      if (typeof window !== 'undefined' && res.data?.kode_rencana) {
        try {
          window.sessionStorage.setItem(
            'sigap_tamu_last_ticket',
            res.data.kode_rencana
          );
        } catch {
          // Abaikan
        }
      }
      window.dispatchEvent(new CustomEvent('sigap:planned-visit-changed'));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Rencana kunjungan belum dapat disimpan. Mohon coba kembali.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCode = async () => {
    if (!createdPlan) return;
    try {
      await navigator.clipboard.writeText(createdPlan.kode_rencana);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <SplitLayoutShell
      eyebrow="RESERVASI JADWAL KUNJUNGAN"
      title="Rencana Kunjungan"
      description="Jadwalkan kunjungan Anda sebelum hadir di kantor agar sekretariat dan pejabat tujuan dapat menyiapkan penerimaan secara tertib."
      steps={createdPlan ? undefined : WIZARD_STEPS}
      currentStep={step}
      sidebarNote="Pastikan tanggal, jam kerja (Senin–Jumat, 08.00–16.00), dan tujuan kunjungan telah sesuai. Saat tiba di lokasi, Anda tetap perlu melakukan daftar hadir & verifikasi swafoto."
    >
      {createdPlan ? (
        <div className="space-y-5">
          <ThankYouBannerCard
            title="Terima Kasih!"
            message="Rencana kunjungan Anda telah terjadwal. Simpan kode rencana di bawah ini untuk mempercepat pengisian daftar hadir saat Anda tiba di kantor."
          />

          <div className="sigap-card overflow-hidden">
            <div className="bg-[#7F1D1D] text-white px-5 py-4 border-b-2 border-[#B45309] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <CalendarCheck className="w-5 h-5 text-[#FEF3C7]" strokeWidth={1.75} />
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-[#FDE68A] font-semibold">
                    Bukti Rencana Kunjungan — SIGAP TAMU
                  </p>
                  <h2 className="font-heading text-lg font-bold tracking-wide">
                    {createdPlan.kode_rencana}
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCopyCode}
                className="no-print inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg bg-[#631414] hover:bg-[#881337] text-white border border-[#B45309]/50 cursor-pointer"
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

            <div className="p-5 sm:p-6 space-y-5">
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-xs text-[#78716C]">Jadwal Rencana</dt>
                  <dd className="font-bold text-[#7F1D1D]">
                    {formatPlanDateIndo(createdPlan.tanggal_rencana)} • Pukul{' '}
                    {createdPlan.jam_rencana}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#78716C]">Status Jadwal</dt>
                  <dd className="inline-flex items-center px-2.5 py-0.5 rounded bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A] text-xs font-semibold">
                    Terjadwal — Menunggu Konfirmasi
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#78716C]">Nama Pengunjung</dt>
                  <dd className="font-semibold text-[#1C1917]">
                    {createdPlan.nama_tamu} ({createdPlan.jumlah_rombongan} orang)
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#78716C]">Asal Instansi / Unit</dt>
                  <dd className="font-medium text-[#1C1917]">
                    {createdPlan.asal_instansi}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#78716C]">Tujuan Kunjungan</dt>
                  <dd className="font-semibold text-[#1C1917]">
                    {createdPlan.tujuan_pejabat}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#78716C]">Maksud Kunjungan</dt>
                  <dd className="font-medium text-[#1C1917]">
                    {formatVisitCategory(createdPlan.kategori_keperluan)}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-[#78716C] mb-1">
                    Topik / Maksud Kunjungan
                  </dt>
                  <dd className="bg-[#FAF9F6] border border-[#E7E5E4] rounded-lg p-3 text-sm text-[#292524]">
                    {createdPlan.maksud_tujuan}
                  </dd>
                </div>
              </dl>

              <div className="no-print pt-4 border-t border-[#E7E5E4] flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="sigap-btn-secondary text-xs"
                  >
                    <Printer className="w-4 h-4" strokeWidth={1.75} />
                    <span>Cetak Bukti</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCreatedPlan(null);
                      setStep(1);
                      setTanggalRencana('');
                      setJamRencana('');
                      setTujuanPejabat(initialTargetParam);
                      setTujuanLainnya('');
                      setKategoriKeperluan('');
                      setMaksudLainnya('');
                      setMaksudTujuan('');
                      setPdpAgreed(false);
                      setError(null);
                    }}
                    className="sigap-btn-secondary text-xs"
                  >
                    <span>Buat Rencana Baru</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/tiket?kode=${encodeURIComponent(
                      createdPlan.kode_rencana
                    )}`}
                    className="sigap-btn-secondary text-xs"
                  >
                    <span>Pantau Status Rencana</span>
                  </Link>
                  <Link
                    href={`/buku-tamu?rencana=${encodeURIComponent(
                      createdPlan.kode_rencana
                    )}`}
                    className="sigap-btn-primary text-xs"
                  >
                    <span>Lanjut Daftar Hadir (Saat Tiba)</span>
                    <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="sigap-card overflow-hidden">
          <div className="px-5 sm:px-6 py-4 bg-white border-b border-[#E7E5E4] flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#7F1D1D]">
                Langkah {step} dari 2
              </p>
              <h2 className="font-heading text-lg font-bold text-[#1C1917]">
                {step === 1 ? 'Data Kontak & Kategori Tamu' : 'Rencana Jadwal & Tujuan'}
              </h2>
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-6">
            {step === 1 ? (
              <>
                {/* Kategori Tamu: Eksternal vs Internal */}
                <div className="space-y-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#78716C]">
                    Kategori Kunjungan
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setJenisTamu('EKSTERNAL')}
                      className={`p-3.5 rounded-lg border text-left flex items-center gap-3 transition-all cursor-pointer ${
                        jenisTamu === 'EKSTERNAL'
                          ? 'border-[#7F1D1D] bg-[#FDF2F2]/60 ring-1 ring-[#7F1D1D]/20'
                          : 'border-[#E7E5E4] bg-white hover:bg-[#FAF9F6]'
                      }`}
                    >
                      <div className="w-10 h-10 rounded-lg bg-[#FDF2F2] border border-[#F8D7DA] flex items-center justify-center shrink-0">
                        <Users className="w-5 h-5 text-[#7F1D1D]" strokeWidth={1.75} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-[#1C1917]">Eksternal</p>
                        <p className="text-xs text-[#57534E]">
                          Masyarakat / Instansi / Lembaga Lain
                        </p>
                      </div>
                      {jenisTamu === 'EKSTERNAL' && (
                        <CheckCircle2
                          className="w-5 h-5 text-[#7F1D1D] shrink-0"
                          strokeWidth={1.75}
                        />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setJenisTamu('INTERNAL')}
                      className={`p-3.5 rounded-lg border text-left flex items-center gap-3 transition-all cursor-pointer ${
                        jenisTamu === 'INTERNAL'
                          ? 'border-[#B45309] bg-[#FFFBEB] ring-1 ring-[#B45309]/25'
                          : 'border-[#E7E5E4] bg-white hover:bg-[#FAF9F6]'
                      }`}
                    >
                      <div className="w-10 h-10 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] flex items-center justify-center shrink-0">
                        <Building2
                          className="w-5 h-5 text-[#B45309]"
                          strokeWidth={1.75}
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-[#1C1917]">Internal</p>
                        <p className="text-xs text-[#57534E]">
                          Pegawai / Satuan Kerja Internal
                        </p>
                      </div>
                      {jenisTamu === 'INTERNAL' && (
                        <CheckCircle2
                          className="w-5 h-5 text-[#B45309] shrink-0"
                          strokeWidth={1.75}
                        />
                      )}
                    </button>
                  </div>

                  <div className="max-w-xs space-y-1.5 pt-1">
                    <label
                      htmlFor="plan_jumlah"
                      className="block text-xs font-semibold text-[#292524]"
                    >
                      Jumlah Rombongan
                    </label>
                    <input
                      id="plan_jumlah"
                      type="number"
                      min={1}
                      max={50}
                      value={jumlahRombongan}
                      onChange={(e) =>
                        setJumlahRombongan(
                          Math.max(1, parseInt(e.target.value || '1', 10))
                        )
                      }
                      className="sigap-input"
                    />
                    <p className="text-[11px] text-[#78716C]">
                      Termasuk Anda sendiri.
                    </p>
                  </div>
                </div>

                {/* Data Kontak */}
                <div className="space-y-4 pt-2 border-t border-[#F5F5F4]">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#78716C]">
                    Data Kontak
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="plan_wa"
                        className="block text-xs font-semibold text-[#292524]"
                      >
                        No HP (WhatsApp) <span className="text-[#B91C1C]">*</span>
                      </label>
                      <div className="relative">
                        <Phone
                          className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2"
                          strokeWidth={1.75}
                        />
                        <input
                          id="plan_wa"
                          type="tel"
                          required
                          value={noWhatsapp}
                          onChange={(e) =>
                            setNoWhatsapp(normalizeWhatsAppInput(e.target.value))
                          }
                          placeholder="Contoh: 081234567890"
                          className="sigap-input pl-10"
                        />
                      </div>
                      <p className="text-[11px] text-[#78716C]">
                        Gunakan nomor aktif untuk konfirmasi jadwal.
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="plan_email"
                        className="block text-xs font-semibold text-[#292524]"
                      >
                        Email{' '}
                        <span className="text-[#78716C] font-normal">(Opsional)</span>
                      </label>
                      <div className="relative">
                        <Mail
                          className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2"
                          strokeWidth={1.75}
                        />
                        <input
                          id="plan_email"
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="nama@instansi.go.id"
                          className="sigap-input pl-10"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="plan_nama"
                        className="block text-xs font-semibold text-[#292524]"
                      >
                        Nama Lengkap <span className="text-[#B91C1C]">*</span>
                      </label>
                      <div className="relative">
                        <User
                          className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2"
                          strokeWidth={1.75}
                        />
                        <input
                          id="plan_nama"
                          type="text"
                          required
                          value={namaTamu}
                          onChange={(e) => setNamaTamu(e.target.value)}
                          placeholder="Nama lengkap pengunjung"
                          className="sigap-input pl-10"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="plan_nik"
                        className="block text-xs font-semibold text-[#292524]"
                      >
                        NIK / NIP{' '}
                        <span className="text-[#78716C] font-normal">(Opsional)</span>
                      </label>
                      <input
                        id="plan_nik"
                        type="text"
                        value={nikIdentitas}
                        onChange={(e) => setNikIdentitas(e.target.value)}
                        placeholder="Disamarkan pada layar publik"
                        className="sigap-input"
                      />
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
                        htmlFor="plan_generasi"
                        className="block text-xs font-semibold text-[#292524]"
                      >
                        Generasi Usia <span className="text-[#B91C1C]">*</span>
                      </label>
                      <ModernSelect
                        id="plan_generasi"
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

                    <div className="sm:col-span-2 space-y-1.5">
                      <label
                        htmlFor="plan_instansi"
                        className="block text-xs font-semibold text-[#292524]"
                      >
                        {jenisTamu === 'INTERNAL'
                          ? 'Satuan Kerja / Unit Asal'
                          : 'Instansi / Lembaga / Masyarakat'}{' '}
                        <span className="text-[#B91C1C]">*</span>
                      </label>
                      <div className="relative">
                        <Building
                          className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2"
                          strokeWidth={1.75}
                        />
                        <input
                          id="plan_instansi"
                          type="text"
                          required
                          value={asalInstansi}
                          onChange={(e) => setAsalInstansi(e.target.value)}
                          placeholder={
                            jenisTamu === 'INTERNAL'
                              ? 'Contoh: Sekretariat Kabupaten / Bagian Perencanaan'
                              : 'Contoh: Dinas Kominfo / Media / Masyarakat Umum'
                          }
                          className="sigap-input pl-10"
                        />
                      </div>
                    </div>

                    {jenisTamu === 'EKSTERNAL' && (
                      <div className="sm:col-span-2 space-y-1.5">
                        <label
                          htmlFor="plan_alamat"
                          className="block text-xs font-semibold text-[#292524]"
                        >
                          Alamat{' '}
                          <span className="text-[#78716C] font-normal">(Opsional)</span>
                        </label>
                        <div className="relative">
                          <MapPin
                            className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2"
                            strokeWidth={1.75}
                          />
                          <input
                            id="plan_alamat"
                            type="text"
                            value={alamat}
                            onChange={(e) => setAlamat(e.target.value)}
                            placeholder="Alamat domisili atau kantor asal"
                            className="sigap-input pl-10"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {error && (
                  <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3.5 flex items-start gap-2 text-xs text-[#991B1B]">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#B91C1C]" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="pt-2 border-t border-[#E7E5E4] flex justify-end">
                  <button
                    type="button"
                    onClick={handleNextStep}
                    className="sigap-btn-primary w-full sm:w-auto min-w-[200px]"
                  >
                    <span>Selanjutnya</span>
                    <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
                  </button>
                </div>
              </>
            ) : (
              <>
                {/* Step 2: Rencana & Tujuan */}
                <div className="space-y-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#78716C]">
                    Rencana Jadwal &amp; Tujuan Kunjungan
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="plan_tanggal"
                        className="block text-xs font-semibold text-[#292524]"
                      >
                        Tanggal Rencana Kunjungan{' '}
                        <span className="text-[#B91C1C]">*</span>
                      </label>
                      <input
                        id="plan_tanggal"
                        type="date"
                        required
                        value={tanggalRencana}
                        onChange={(e) => setTanggalRencana(e.target.value)}
                        className="sigap-input"
                      />
                      <p className="text-[11px] text-[#78716C]">
                        Hari kerja Senin–Jumat.
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="plan_jam"
                        className="block text-xs font-semibold text-[#292524]"
                      >
                        Perkiraan Jam Kedatangan{' '}
                        <span className="text-[#B91C1C]">*</span>
                      </label>
                      <ModernSelect
                        id="plan_jam"
                        required
                        searchable={false}
                        value={jamRencana}
                        onChange={setJamRencana}
                        placeholder="-- Pilih --"
                        leftIcon={<Clock className="w-4 h-4 text-[#78716C]" strokeWidth={1.75} />}
                        options={WORKING_HOURS.map((h) => ({
                          value: h,
                          label: `Pukul ${h} WITA`,
                        }))}
                      />
                      <p className="text-[11px] text-[#78716C]">
                        Jam pelayanan 08.00 – 16.00.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label
                      htmlFor="plan_tujuan"
                      className="block text-xs font-semibold text-[#292524]"
                    >
                      Tujuan Kunjungan <span className="text-[#B91C1C]">*</span>
                    </label>
                    <ModernSelect
                      id="plan_tujuan"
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
                      <div className="space-y-1 pt-1">
                        <label
                          htmlFor="plan_tujuan_lainnya"
                          className="block text-xs font-semibold text-[#7F1D1D]"
                        >
                          Tuliskan Tujuan Kunjungan Lainnya{' '}
                          <span className="text-[#B91C1C]">*</span>
                        </label>
                        <input
                          id="plan_tujuan_lainnya"
                          type="text"
                          required
                          maxLength={120}
                          value={tujuanLainnya}
                          onChange={(e) => setTujuanLainnya(e.target.value)}
                          placeholder="Contoh: Tim Pokja / Panitia Seleksi / Bagian Lainnya"
                          className="sigap-input"
                        />
                      </div>
                    )}

                    {/* Panduan Tupoksi dengan tombol 1-klik Pilih */}
                    <TupoksiHelper
                      officials={officials}
                      selectedValue={tujuanPejabat}
                      onSelect={(val) => {
                        setTujuanPejabat(val);
                        setTujuanLainnya('');
                      }}
                    />
                  </div>

                  {isTargetingLeader &&
                    leaderStatus !== 'ADA_DI_KANTOR' && (
                      <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3 flex items-start gap-2 text-xs text-[#92400E]">
                        <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#B45309]" />
                        <span>
                          Informasi status hari ini:{' '}
                          {pimpinan?.keterangan_publik ||
                            'Pimpinan sedang memiliki agenda di luar atau rapat.'}{' '}
                          Sekretariat akan mengonfirmasi jadwal yang Anda ajukan melalui
                          WhatsApp.
                        </span>
                      </div>
                    )}

                  <div className="space-y-2">
                    <label
                      htmlFor="plan_maksud_select"
                      className="block text-xs font-semibold text-[#292524]"
                    >
                      Maksud Kunjungan <span className="text-[#B91C1C]">*</span>
                    </label>
                    <ModernSelect
                      id="plan_maksud_select"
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
                      <div className="space-y-1 pt-1">
                        <label
                          htmlFor="plan_maksud_lainnya"
                          className="block text-xs font-semibold text-[#7F1D1D]"
                        >
                          Tuliskan Maksud Kunjungan Lainnya{' '}
                          <span className="text-[#B91C1C]">*</span>
                        </label>
                        <input
                          id="plan_maksud_lainnya"
                          type="text"
                          required
                          maxLength={120}
                          value={maksudLainnya}
                          onChange={(e) => setMaksudLainnya(e.target.value)}
                          placeholder="Tuliskan maksud kunjungan Anda..."
                          className="sigap-input"
                        />
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="plan_topik"
                      className="block text-xs font-semibold text-[#292524]"
                    >
                      Topik Kunjungan <span className="text-[#B91C1C]">*</span>
                    </label>
                    <textarea
                      id="plan_topik"
                      required
                      rows={3}
                      maxLength={600}
                      value={maksudTujuan}
                      onChange={(e) => setMaksudTujuan(e.target.value)}
                      placeholder="Ringkas topik atau keperluan yang ingin dibahas saat kunjungan..."
                      className="sigap-input resize-y"
                    />
                  </div>

                  {/* Persetujuan Privasi (UU PDP) */}
                  <label className="flex items-start gap-2.5 p-3.5 rounded-lg border border-[#E7E5E4] bg-[#FAF9F6] text-xs text-[#44403C] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pdpAgreed}
                      onChange={(e) => setPdpAgreed(e.target.checked)}
                      className="mt-0.5 accent-[#7F1D1D]"
                    />
                    <span className="leading-relaxed">
                      Saya menyetujui data kunjungan saya dicatat dan diproses untuk
                      keperluan administrasi pelayanan tamu sesuai{' '}
                      <Link
                        href="/privasi"
                        className="font-semibold text-[#7F1D1D] underline"
                      >
                        Kebijakan Privasi
                      </Link>
                      .
                    </span>
                  </label>
                </div>

                {error && (
                  <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3.5 flex items-start gap-2 text-xs text-[#991B1B]">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#B91C1C]" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="pt-3 border-t border-[#E7E5E4] flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setStep(1);
                    }}
                    className="sigap-btn-secondary text-sm"
                  >
                    <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
                    <span>Kembali</span>
                  </button>

                  <button
                    type="submit"
                    disabled={submitting || !pdpAgreed}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold bg-[#15803D] hover:bg-[#166534] text-white border border-[#166534] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} />
                        <span>Menyimpan Jadwal...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" strokeWidth={1.75} />
                        <span>Kirim Rencana Kunjungan</span>
                      </>
                    )}
                  </button>
                </div>
              </>
            )}
          </div>
        </form>
      )}
    </SplitLayoutShell>
  );
}

export default function RencanaKunjunganPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm text-[#78716C]">
          Memuat formulir rencana kunjungan...
        </div>
      }
    >
      <RencanaKunjunganContent />
    </Suspense>
  );
}
