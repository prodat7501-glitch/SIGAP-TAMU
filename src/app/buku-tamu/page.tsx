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
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  MessageSquare,
  Phone,
  Search,
  Send,
  User,
  Users,
} from 'lucide-react';
import { SplitLayoutShell, type SidebarStep } from '@/components/SplitLayoutShell';
import { ModernSelect } from '@/components/ModernSelect';
import { SelectedOfficialCard } from '@/components/SelectedOfficialCard';
import { TupoksiHelper } from '@/components/TupoksiHelper';
import {
  FaceCaptureCamera,
  type CapturedSelfie,
} from '@/components/FaceCaptureCamera';
import { DigitalVisitorPass } from '@/components/DigitalVisitorPass';
import {
  fetchPublicStatus,
  lookupPlannedVisit,
  submitGuestCheckIn,
} from '@/lib/gas-api';
import {
  formatIndonesianDateTime,
  GENERASI_USIA_OPTIONS,
  JENIS_KELAMIN_OPTIONS,
  MAKSUD_KUNJUNGAN_OPTIONS,
  normalizeWhatsAppInput,
} from '@/lib/formatters';
import type {
  GuestType,
  LeaderPresenceStatus,
  OfficialRecord,
  PublicTicketRecord,
  VisitCategory,
} from '@/types/sigap';

const LAST_TICKET_STORAGE_KEY = 'sigap_tamu_last_ticket';

const WIZARD_STEPS: SidebarStep[] = [
  {
    number: 1,
    title: 'Data Kontak',
    subtitle: 'Kategori tamu, identitas, dan nomor WhatsApp aktif',
  },
  {
    number: 2,
    title: 'Informasi Kunjungan',
    subtitle: 'Pejabat tujuan, keperluan, dan persetujuan privasi',
  },
  {
    number: 3,
    title: 'Verifikasi Swafoto',
    subtitle: 'Pengambilan foto langsung dengan deteksi wajah',
  },
];

function DaftarHadirContent() {
  const searchParams = useSearchParams();
  const initialPlanCode = searchParams.get('rencana') || '';
  const initialTargetParam = searchParams.get('tujuan') || '';

  const [step, setStep] = useState<number>(1);
  const [pimpinan, setPimpinan] = useState<OfficialRecord | null>(null);
  const [officials, setOfficials] = useState<OfficialRecord[]>([]);
  const [liveTime, setLiveTime] = useState('');

  // Auto-fill dari Rencana Kunjungan (opsional)
  const [planCodeInput, setPlanCodeInput] = useState(initialPlanCode);
  const [planWaVerify, setPlanWaVerify] = useState('');
  const [loadedPlanCode, setLoadedPlanCode] = useState('');
  const [loadingPlan, setLoadingPlan] = useState(false);
  const [planMessage, setPlanMessage] = useState<string | null>(null);

  // Step 1
  const [jenisTamu, setJenisTamu] = useState<GuestType>('EKSTERNAL');
  const [jumlahRombongan, setJumlahRombongan] = useState<number>(1);
  const [noWhatsapp, setNoWhatsapp] = useState('');
  const [namaTamu, setNamaTamu] = useState('');
  const [nikIdentitas, setNikIdentitas] = useState('');
  const [jenisKelamin, setJenisKelamin] = useState('');
  const [generasiUsia, setGenerasiUsia] = useState('');
  const [asalInstansi, setAsalInstansi] = useState('');

  // Step 2
  const [tujuanPejabat, setTujuanPejabat] = useState(initialTargetParam);
  const [tujuanLainnya, setTujuanLainnya] = useState('');
  const [kategoriKeperluan, setKategoriKeperluan] = useState<VisitCategory>('');
  const [maksudLainnya, setMaksudLainnya] = useState('');
  const [maksudTujuan, setMaksudTujuan] = useState('');
  const [pdpAgreed, setPdpAgreed] = useState(false);

  // Step 3 (Swafoto Wajib Deteksi Wajah)
  const [selfie, setSelfie] = useState<CapturedSelfie | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedTicket, setSubmittedTicket] =
    useState<PublicTicketRecord | null>(null);
  const [submittedPhoto, setSubmittedPhoto] = useState<string | null>(null);

  useEffect(() => {
    const tick = () => setLiveTime(formatIndonesianDateTime(new Date().toISOString()));
    tick();
    const timer = setInterval(tick, 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    fetchPublicStatus()
      .then((res) => {
        setPimpinan(res.data.pimpinan);
        setOfficials(res.data.daftar_pejabat || []);
      })
      .catch(() => {
        // Gunakan default jika gagal memuat
      });
  }, []);

  const handleLoadPlan = async (codeToLookup: string, verifWa?: string) => {
    const cleaned = codeToLookup.trim().toUpperCase();
    if (!cleaned) return;
    setLoadingPlan(true);
    setPlanMessage(null);
    setError(null);
    try {
      const res = await lookupPlannedVisit(cleaned, verifWa);
      const p = res.data;
      setLoadedPlanCode(String(p.kode_rencana || cleaned));
      setJenisTamu(
        String(p.jenis_tamu || 'EKSTERNAL').toUpperCase() === 'INTERNAL'
          ? 'INTERNAL'
          : 'EKSTERNAL'
      );
      setNamaTamu(String(p.nama_tamu ?? '').trim());
      setAsalInstansi(String(p.asal_instansi ?? '').trim());
      if (p.no_whatsapp !== undefined && p.no_whatsapp !== null && String(p.no_whatsapp).trim() !== '') {
        setNoWhatsapp(String(p.no_whatsapp).trim());
      }
      if ('nik_atau_identitas' in p && p.nik_atau_identitas) {
        setNikIdentitas(String(p.nik_atau_identitas).trim());
      }
      if (p.jenis_kelamin) {
        setJenisKelamin(String(p.jenis_kelamin).trim());
      }
      if (p.generasi_usia) {
        setGenerasiUsia(String(p.generasi_usia).trim());
      }
      setJumlahRombongan(Math.max(1, Number(p.jumlah_rombongan) || 1));

      const incomingTujuan = String(p.tujuan_pejabat ?? '').trim();
      if (incomingTujuan) {
        const pim01 = officials.find((o) => o.id_pejabat.toUpperCase() === 'PIM-01');
        if (incomingTujuan === 'Pimpinan Instansi') {
          setTujuanPejabat(
            pim01 ? `${pim01.nama_pejabat} (${pim01.jabatan})` : 'Pimpinan Instansi'
          );
          setTujuanLainnya('');
        } else {
          const knownTargets = officials.map(
            (o) => `${o.nama_pejabat} (${o.jabatan})`
          );
          if (
            knownTargets.length === 0 ||
            knownTargets.includes(incomingTujuan)
          ) {
            setTujuanPejabat(incomingTujuan);
            setTujuanLainnya('');
          } else {
            setTujuanPejabat('LAINNYA');
            setTujuanLainnya(incomingTujuan);
          }
        }
      }

      const incomingCat = String(p.kategori_keperluan ?? '').trim();
      if (
        (MAKSUD_KUNJUNGAN_OPTIONS as readonly string[]).includes(incomingCat)
      ) {
        setKategoriKeperluan(incomingCat);
        setMaksudLainnya('');
      } else if (incomingCat) {
        setKategoriKeperluan('Lainnya');
        setMaksudLainnya(incomingCat);
      }
      setMaksudTujuan(String(p.maksud_tujuan ?? '').trim());
      const waMissing = !p.no_whatsapp || String(p.no_whatsapp).trim() === '';
      setPlanMessage(
        waMissing
          ? `Data dari rencana kunjungan ${String(p.kode_rencana || cleaned)} telah dimuat. Demi privasi, masukkan 4 digit terakhir WA di atas atau ketik Nomor WhatsApp Anda di bawah.`
          : `Data dari rencana kunjungan ${String(p.kode_rencana || cleaned)} telah diisi otomatis. Silakan periksa lalu klik Selanjutnya.`
      );
    } catch (err) {
      setPlanMessage(null);
      setError(
        err instanceof Error
          ? err.message
          : 'Kode rencana kunjungan tidak ditemukan.'
      );
    } finally {
      setLoadingPlan(false);
    }
  };

  useEffect(() => {
    if (initialTargetParam) {
      setTujuanPejabat(initialTargetParam);
    }
  }, [initialTargetParam]);

  useEffect(() => {
    if (initialPlanCode) {
      void handleLoadPlan(initialPlanCode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPlanCode]);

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

  const handleGoStep2 = () => {
    setError(null);
    const waDigits = String(noWhatsapp ?? '').replace(/[^0-9]/g, '');
    if (waDigits.length < 10) {
      setError('Mohon masukkan nomor WhatsApp aktif yang valid.');
      return;
    }
    if (String(namaTamu ?? '').trim().length < 2) {
      setError('Mohon lengkapi nama lengkap Anda.');
      return;
    }
    if (!String(jenisKelamin ?? '').trim()) {
      setError('Mohon pilih jenis kelamin Anda.');
      return;
    }
    if (!String(generasiUsia ?? '').trim()) {
      setError('Mohon pilih kelompok generasi usia Anda.');
      return;
    }
    if (String(asalInstansi ?? '').trim().length < 2) {
      setError('Mohon cantumkan asal instansi, satuan kerja, atau masyarakat umum.');
      return;
    }
    setStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoStep3 = () => {
    setError(null);
    if (!String(tujuanPejabat ?? '').trim()) {
      setError('Mohon pilih pejabat atau bagian tujuan kunjungan terlebih dahulu.');
      return;
    }
    if (tujuanPejabat === 'LAINNYA' && String(tujuanLainnya ?? '').trim().length < 2) {
      setError('Mohon tuliskan tujuan kunjungan lainnya secara jelas.');
      return;
    }
    if (!String(kategoriKeperluan ?? '').trim()) {
      setError('Mohon pilih maksud kunjungan terlebih dahulu.');
      return;
    }
    if (kategoriKeperluan === 'Lainnya' && String(maksudLainnya ?? '').trim().length < 2) {
      setError('Mohon tuliskan maksud kunjungan lainnya secara singkat.');
      return;
    }
    if (String(maksudTujuan ?? '').trim().length < 3) {
      setError('Mohon uraikan topik kedatangan Anda secara singkat.');
      return;
    }
    if (!pdpAgreed) {
      setError(
        'Mohon centang persetujuan pengelolaan data pribadi sebelum melanjutkan.'
      );
      return;
    }
    setStep(3);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const finalTujuanDisplay =
    tujuanPejabat === 'LAINNYA'
      ? String(tujuanLainnya ?? '').trim()
      : String(tujuanPejabat ?? '').trim();
  const finalKategoriValue =
    kategoriKeperluan === 'Lainnya'
      ? String(maksudLainnya ?? '').trim()
      : String(kategoriKeperluan ?? '').trim();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!selfie || selfie.skorDeteksiWajah < 0.8) {
      setError(
        'Swafoto verifikasi wajib diambil terlebih dahulu dengan deteksi wajah yang jelas.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const response = await submitGuestCheckIn({
        nama_tamu: String(namaTamu ?? '').trim(),
        nik_atau_identitas: String(nikIdentitas ?? '').trim(),
        asal_instansi: String(asalInstansi ?? '').trim(),
        no_whatsapp: String(noWhatsapp ?? '').trim(),
        tujuan_pejabat: finalTujuanDisplay,
        kategori_keperluan: finalKategoriValue,
        maksud_tujuan: String(maksudTujuan ?? '').trim(),
        jumlah_rombongan: jumlahRombongan,
        foto_base64: selfie.fotoBase64,
        skor_deteksi_wajah: selfie.skorDeteksiWajah,
        kode_rencana: loadedPlanCode || undefined,
        jenis_kelamin: String(jenisKelamin ?? '').trim(),
        generasi_usia: String(generasiUsia ?? '').trim(),
      });

      if (typeof window !== 'undefined') {
        try {
          window.sessionStorage.setItem(
            LAST_TICKET_STORAGE_KEY,
            response.data.kode_tiket
          );
        } catch {
          // Abaikan
        }
      }

      setSubmittedTicket(response.data);
      setSubmittedPhoto(selfie.fotoBase64);
      window.dispatchEvent(new CustomEvent('sigap:planned-visit-changed'));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Data kunjungan belum dapat disimpan. Mohon coba kembali.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setSubmittedTicket(null);
    setSubmittedPhoto(null);
    setSelfie(null);
    setStep(1);
    setLoadedPlanCode('');
    setPlanCodeInput('');
    setPlanWaVerify('');
    setPlanMessage(null);
    setJenisTamu('EKSTERNAL');
    setJumlahRombongan(1);
    setNoWhatsapp('');
    setNamaTamu('');
    setNikIdentitas('');
    setJenisKelamin('');
    setGenerasiUsia('');
    setAsalInstansi('');
    setTujuanPejabat(initialTargetParam);
    setTujuanLainnya('');
    setKategoriKeperluan('');
    setMaksudLainnya('');
    setMaksudTujuan('');
    setPdpAgreed(false);
    setError(null);
  };

  return (
    <SplitLayoutShell
      eyebrow="BUKU TAMU DIGITAL DI LOKASI"
      title="Daftar Hadir Tamu"
      description="Lengkapi data kedatangan Anda dan lakukan verifikasi swafoto kamera langsung untuk memperoleh Kartu Tiket Tamu Digital."
      steps={submittedTicket ? undefined : WIZARD_STEPS}
      currentStep={step}
      sidebarNote="Verifikasi swafoto hanya menggunakan kamera langsung untuk memastikan ketepatan pencatatan tamu. Data NIK dan nomor WhatsApp Anda disamarkan pada layar umum."
    >
      {submittedTicket ? (
        <DigitalVisitorPass
          ticket={submittedTicket}
          localPhotoPreview={submittedPhoto}
          showSuccessBanner
          onRegisterAnother={resetForm}
        />
      ) : (
        <form onSubmit={handleSubmit} className="sigap-card overflow-hidden">
          <div className="px-5 sm:px-6 py-4 bg-white border-b border-[#E7E5E4] flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#7F1D1D]">
                Langkah {step} dari 3
              </p>
              <h2 className="font-heading text-lg font-bold text-[#1C1917]">
                {step === 1
                  ? 'Data Kontak Pengunjung'
                  : step === 2
                    ? 'Informasi Tujuan & Keperluan'
                    : 'Verifikasi Swafoto Pengunjung'}
              </h2>
            </div>

            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] bg-[#FAF9F6] px-3 py-1.5 rounded-lg border border-[#E7E5E4]">
              <Clock className="w-3.5 h-3.5 text-[#7F1D1D]" strokeWidth={1.75} />
              <span>{liveTime || 'Memuat waktu...'}</span>
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-6">
            {step === 1 && (
              <>
                {/* Bar Opsional Tarik Data dari Rencana Kunjungan */}
                <div className="rounded-lg border border-[#E7E5E4] bg-[#FAF9F6] p-3.5 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#292524]">
                    <CalendarCheck
                      className="w-4 h-4 text-[#7F1D1D]"
                      strokeWidth={1.75}
                    />
                    <span>
                      Sudah mengisi Rencana Kunjungan sebelumnya? (Opsional)
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-[1fr_180px_auto] gap-2">
                    <input
                      type="text"
                      value={planCodeInput}
                      onChange={(e) => setPlanCodeInput(e.target.value.toUpperCase())}
                      placeholder="Kode rencana, contoh: R-261211-0001-K7P4"
                      className="sigap-input text-xs uppercase"
                    />
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={planWaVerify}
                      onChange={(e) =>
                        setPlanWaVerify(e.target.value.replace(/[^0-9]/g, '').slice(0, 4))
                      }
                      placeholder="4 digit akhir WA"
                      title="Masukkan 4 digit terakhir nomor WhatsApp saat pengajuan untuk mengisi WA & NIK otomatis"
                      className="sigap-input text-xs"
                    />
                    <button
                      type="button"
                      disabled={loadingPlan || !planCodeInput.trim()}
                      onClick={() => void handleLoadPlan(planCodeInput, planWaVerify)}
                      className="sigap-btn-secondary text-xs shrink-0"
                    >
                      {loadingPlan ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Search className="w-3.5 h-3.5" strokeWidth={1.75} />
                      )}
                      <span>Isi Otomatis</span>
                    </button>
                  </div>
                  {planMessage && (
                    <p className="text-xs text-[#15803D] font-medium flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{planMessage}</span>
                    </p>
                  )}
                </div>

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
                </div>

                {/* Form Data Kontak */}
                <div className="space-y-4 pt-2 border-t border-[#F5F5F4]">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#78716C]">
                    Identitas &amp; Kontak
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="bt_nama"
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
                          id="bt_nama"
                          type="text"
                          required
                          value={namaTamu}
                          onChange={(e) => setNamaTamu(e.target.value)}
                          placeholder="Contoh: Budi Santoso"
                          className="sigap-input pl-10"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="bt_wa"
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
                          id="bt_wa"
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
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="bt_instansi"
                        className="block text-xs font-semibold text-[#292524]"
                      >
                        {jenisTamu === 'INTERNAL'
                          ? 'Satuan Kerja / Unit Asal'
                          : 'Asal Instansi / Lembaga / Masyarakat'}{' '}
                        <span className="text-[#B91C1C]">*</span>
                      </label>
                      <div className="relative">
                        <Building
                          className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2"
                          strokeWidth={1.75}
                        />
                        <input
                          id="bt_instansi"
                          type="text"
                          required
                          value={asalInstansi}
                          onChange={(e) => setAsalInstansi(e.target.value)}
                          placeholder="Contoh: Dinas Pendidikan / Masyarakat Umum"
                          className="sigap-input pl-10"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="bt_nik"
                          className="block text-xs font-semibold text-[#292524]"
                        >
                          NIK / NIP{' '}
                          <span className="text-[#78716C] font-normal">(Opsional)</span>
                        </label>
                        <input
                          id="bt_nik"
                          type="text"
                          value={nikIdentitas}
                          onChange={(e) => setNikIdentitas(e.target.value)}
                          placeholder="Nomor identitas"
                          className="sigap-input"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="bt_jumlah"
                          className="block text-xs font-semibold text-[#292524]"
                        >
                          Jumlah Tamu
                        </label>
                        <input
                          id="bt_jumlah"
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
                      </div>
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
                        htmlFor="bt_generasi"
                        className="block text-xs font-semibold text-[#292524]"
                      >
                        Generasi Usia <span className="text-[#B91C1C]">*</span>
                      </label>
                      <ModernSelect
                        id="bt_generasi"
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

                {error && (
                  <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3.5 flex items-start gap-2 text-xs text-[#991B1B]">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#B91C1C]" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="pt-2 border-t border-[#E7E5E4] flex justify-end">
                  <button
                    type="button"
                    onClick={handleGoStep2}
                    className="sigap-btn-primary w-full sm:w-auto min-w-[200px]"
                  >
                    <span>Selanjutnya</span>
                    <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
                  </button>
                </div>
              </>
            )}

            {step === 2 && (
              <>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label
                      htmlFor="bt_tujuan"
                      className="block text-xs font-semibold text-[#292524]"
                    >
                      Pejabat / Bidang yang Dituju{' '}
                      <span className="text-[#B91C1C]">*</span>
                    </label>
                    <ModernSelect
                      id="bt_tujuan"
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
                          htmlFor="bt_tujuan_lainnya"
                          className="block text-xs font-semibold text-[#7F1D1D]"
                        >
                          Tuliskan Tujuan Kunjungan Lainnya{' '}
                          <span className="text-[#B91C1C]">*</span>
                        </label>
                        <input
                          id="bt_tujuan_lainnya"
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

                    <TupoksiHelper
                      officials={officials}
                      selectedValue={tujuanPejabat}
                      onSelect={(val) => {
                        setTujuanPejabat(val);
                        setTujuanLainnya('');
                      }}
                    />
                  </div>

                  {/* Pengarahan Dinamis sesuai 06-BUSINESS-RULES.md */}
                  {isTargetingLeader &&
                    leaderStatus === 'SEDANG_RAPAT' && (
                      <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3.5 flex items-start gap-2.5 text-xs text-[#92400E]">
                        <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#B45309]" />
                        <p className="leading-relaxed">
                          Pimpinan sedang mengikuti rapat. Permohonan Anda tetap dicatat
                          dan akan diteruskan setelah rapat selesai.
                        </p>
                      </div>
                    )}

                  {isTargetingLeader &&
                    (leaderStatus === 'DINAS_LUAR' ||
                      leaderStatus === 'TIDAK_DI_TEMPAT') && (
                      <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3.5 flex items-start gap-2.5 text-xs text-[#991B1B]">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#B91C1C]" />
                        <p className="leading-relaxed">
                          {leaderStatus === 'DINAS_LUAR'
                            ? 'Pimpinan sedang melaksanakan dinas luar. Anda tetap dapat menitipkan pesan/permohonan jadwal ulang, atau memilih pejabat perwakilan di atas.'
                            : 'Pimpinan sedang tidak berada di tempat. Kunjungan dapat dicatat sebagai titip pesan atau diarahkan ke pejabat yang mewakili.'}
                        </p>
                      </div>
                    )}

                  <div className="space-y-2">
                    <label
                      htmlFor="bt_maksud_select"
                      className="block text-xs font-semibold text-[#292524]"
                    >
                      Maksud Kunjungan <span className="text-[#B91C1C]">*</span>
                    </label>
                    <ModernSelect
                      id="bt_maksud_select"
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
                          htmlFor="bt_maksud_lainnya"
                          className="block text-xs font-semibold text-[#7F1D1D]"
                        >
                          Tuliskan Maksud Kunjungan Lainnya{' '}
                          <span className="text-[#B91C1C]">*</span>
                        </label>
                        <input
                          id="bt_maksud_lainnya"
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
                      htmlFor="bt_maksud"
                      className="block text-xs font-semibold text-[#292524]"
                    >
                      Topik Kunjungan <span className="text-[#B91C1C]">*</span>
                    </label>
                    <textarea
                      id="bt_maksud"
                      required
                      rows={3}
                      maxLength={600}
                      value={maksudTujuan}
                      onChange={(e) => setMaksudTujuan(e.target.value)}
                      placeholder="Tuliskan secara singkat keperluan kunjungan atau berkas yang ingin disampaikan..."
                      className="sigap-input resize-y"
                    />
                  </div>

                  <label className="flex items-start gap-2.5 p-3.5 rounded-lg border border-[#E7E5E4] bg-[#FAF9F6] text-xs text-[#44403C] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pdpAgreed}
                      onChange={(e) => setPdpAgreed(e.target.checked)}
                      className="mt-0.5 accent-[#7F1D1D]"
                    />
                    <span className="leading-relaxed">
                      Saya menyetujui data kunjungan beserta swafoto verifikasi saya
                      digunakan untuk administrasi pelayanan tamu sesuai{' '}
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
                    type="button"
                    onClick={handleGoStep3}
                    className="sigap-btn-primary text-sm"
                  >
                    <span>Lanjut Verifikasi Swafoto</span>
                    <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
                  </button>
                </div>
              </>
            )}

            {step === 3 && (
              <>
                <div className="rounded-lg border border-[#E7E5E4] bg-[#FAF9F6] p-3.5 text-xs text-[#44403C] flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <strong className="text-[#1C1917]">{namaTamu}</strong> ({asalInstansi}
                    ) — Tujuan:{' '}
                    <strong className="text-[#7F1D1D]">{finalTujuanDisplay}</strong>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="text-[#7F1D1D] font-semibold underline cursor-pointer"
                  >
                    Ubah Data
                  </button>
                </div>

                <FaceCaptureCamera value={selfie} onChange={setSelfie} />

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
                      setStep(2);
                    }}
                    className="sigap-btn-secondary text-sm"
                  >
                    <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
                    <span>Kembali</span>
                  </button>

                  <button
                    type="submit"
                    disabled={
                      submitting ||
                      !selfie ||
                      (selfie?.skorDeteksiWajah ?? 0) < 0.8
                    }
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold bg-[#15803D] hover:bg-[#166534] text-white border border-[#166534] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} />
                        <span>Menyimpan Kunjungan...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" strokeWidth={1.75} />
                        <span>Kirim &amp; Dapatkan Kode Tiket</span>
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

export default function BukuTamuPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm text-[#78716C]">
          Memuat formulir daftar hadir tamu...
        </div>
      }
    >
      <DaftarHadirContent />
    </Suspense>
  );
}
