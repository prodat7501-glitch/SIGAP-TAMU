'use client';

import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  CalendarCheck,
  ClipboardList,
  Eye,
  EyeOff,
  History,
  KeyRound,
  Loader2,
  LogOut,
  RefreshCw,
  Settings,
  ShieldCheck,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { SplitLayoutShell } from '@/components/SplitLayoutShell';
import { fetchDashboardData, loginInternal } from '@/lib/gas-api';
import { ROLE_LABELS } from '@/lib/formatters';
import { scrollToElement, scrollToTop } from '@/lib/scroll-focus';
import { LeaderStatusControl } from '@/components/panel/LeaderStatusControl';
import { GuestDispositionList } from '@/components/panel/GuestDispositionList';
import { PlannedVisitsList } from '@/components/panel/PlannedVisitsList';
import { GuestHistoryTab } from '@/components/panel/GuestHistoryTab';
import { AnalyticsReportTab } from '@/components/panel/AnalyticsReportTab';
import { AdminSettingsTab } from '@/components/panel/AdminSettingsTab';
import { ChangePinModal } from '@/components/panel/ChangePinModal';
import { buildVisitorHistoryDirectory } from '@/lib/guest-history';
import { GuestbookForm } from '@/components/GuestbookForm';
import { DigitalVisitorPass } from '@/components/DigitalVisitorPass';
import type {
  DashboardDataResponse,
  InternalUser,
  PublicTicketRecord,
} from '@/types/sigap';

const SESSION_STORAGE_KEY = 'sigap_tamu_internal_session';

interface StoredSession {
  token: string;
  user: InternalUser;
}

type PanelTab =
  | 'antrean'
  | 'rencana'
  | 'riwayat'
  | 'bantu_input'
  | 'laporan'
  | 'pengaturan';

export default function InternalPanelPage() {
  const [session, setSession] = useState<StoredSession | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [loggingIn, setLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const [dashboard, setDashboard] = useState<DashboardDataResponse | null>(null);
  const [loadingDash, setLoadingDash] = useState(false);
  const [dashError, setDashError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<PanelTab>('antrean');

  const [assistedTicket, setAssistedTicket] = useState<PublicTicketRecord | null>(
    null
  );
  const [showChangePinModal, setShowChangePinModal] = useState(false);
  const [assistedPhoto, setAssistedPhoto] = useState<string | null>(null);

  const panelTabsRef = useRef<HTMLDivElement | null>(null);
  const leaderPresenceRef = useRef<HTMLDivElement | null>(null);

  const handleSelectTab = (tab: PanelTab) => {
    setActiveTab(tab);
    scrollToElement(panelTabsRef.current, {
      block: 'start',
      flash: false,
      delayMs: 30,
    });
  };

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as StoredSession;
        if (parsed?.token && parsed?.user) {
          setSession(parsed);
        }
      }
    } catch {
      // Abaikan
    } finally {
      setHydrated(true);
    }
  }, []);

  const handleLogout = useCallback(() => {
    setSession(null);
    setDashboard(null);
    setPin('');
    try {
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Abaikan
    }
  }, []);

  const loadDashboard = useCallback(
    async (token: string, options?: { silent?: boolean }) => {
      const isSilent = options?.silent === true;
      if (!isSilent) {
        setLoadingDash(true);
        setDashError(null);
      }
      try {
        const res = await fetchDashboardData(token);
        setDashboard(res.data);
        if (isSilent) setDashError(null);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Gagal memuat data panel internal.';
        if (!isSilent) {
          setDashError(msg);
        }
        if (msg.toLowerCase().includes('sesi')) {
          handleLogout();
        }
      } finally {
        if (!isSilent) {
          setLoadingDash(false);
        }
      }
    },
    [handleLogout]
  );

  useEffect(() => {
    if (!session?.token) return;
    void loadDashboard(session.token);
    const interval = setInterval(() => {
      void loadDashboard(session.token, { silent: true });
    }, 60000);
    return () => clearInterval(interval);
  }, [loadDashboard, session?.token]);

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoggingIn(true);

    try {
      const res = await loginInternal(pin);
      const nextSession: StoredSession = {
        token: res.data.token,
        user: res.data.user,
      };
      setSession(nextSession);
      window.sessionStorage.setItem(
        SESSION_STORAGE_KEY,
        JSON.stringify(nextSession)
      );
      setPin('');
      scrollToTop('smooth');
    } catch (err) {
      setLoginError(
        err instanceof Error
          ? err.message
          : 'PIN tidak sesuai. Mohon periksa kembali PIN akses Anda.'
      );
    } finally {
      setLoggingIn(false);
    }
  };

  if (!hydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-[#78716C]">
        Menyiapkan Panel Internal SIGAP TAMU...
      </div>
    );
  }

  if (!session) {
    return (
      <SplitLayoutShell
        eyebrow="AKSES KHUSUS PETUGAS & PIMPINAN"
        title="Panel Internal"
        description="Masuk menggunakan PIN akses internal untuk memperbarui status kehadiran pimpinan, memberikan disposisi tamu, mengelola rencana kunjungan, dan mengunduh laporan."
      >
        <div className="max-w-md mx-auto py-6">
          <div className="sigap-card overflow-hidden">
            <div className="bg-[#1C1917] text-white px-6 py-5 border-b-2 border-[#B45309] flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#7F1D1D] border border-[#B45309]/60 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5 text-[#FEF3C7]" strokeWidth={1.75} />
              </div>
              <div>
                <h2 className="font-heading text-lg font-bold">
                  Masuk Panel Internal
                </h2>
                <p className="text-xs text-[#D6D3D1]">
                  Pimpinan, Sekretaris, Resepsionis &amp; Super Admin
                </p>
              </div>
            </div>

            <form onSubmit={handleLoginSubmit} className="p-6 space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="pin_internal"
                  className="block text-xs font-semibold text-[#292524]"
                >
                  PIN Akses Internal (6 Digit)
                </label>
                <div className="relative">
                  <KeyRound
                    className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2"
                    strokeWidth={1.75}
                  />
                  <input
                    id="pin_internal"
                    type={showPin ? 'text' : 'password'}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="Masukkan PIN Anda"
                    className="sigap-input pl-10 pr-10 tracking-widest font-semibold"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#78716C] hover:text-[#1C1917] cursor-pointer"
                    aria-label={showPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
                  >
                    {showPin ? (
                      <EyeOff className="w-4 h-4" strokeWidth={1.75} />
                    ) : (
                      <Eye className="w-4 h-4" strokeWidth={1.75} />
                    )}
                  </button>
                </div>
              </div>

              {loginError && (
                <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 flex items-start gap-2 text-xs text-[#991B1B]">
                  <AlertCircle
                    className="w-4 h-4 shrink-0 mt-0.5 text-[#B91C1C]"
                    strokeWidth={1.75}
                  />
                  <span>{loginError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loggingIn || pin.trim().length < 4}
                className="sigap-btn-primary w-full text-sm"
              >
                {loggingIn ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} />
                    <span>Memeriksa Akses...</span>
                  </>
                ) : (
                  <span>Masuk ke Panel Internal</span>
                )}
              </button>
            </form>
          </div>
        </div>
      </SplitLayoutShell>
    );
  }

  const role = String(session.user.role || '')
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_') as InternalUser['role'];
  const isFullAccess = role === 'SUPER_ADMIN' || role === 'RESEPSIONIS';
  const canApprovePlan = role !== 'RESEPSIONIS';
  const canAssistInput =
    role === 'SUPER_ADMIN' || role === 'RESEPSIONIS' || role === 'SEKRETARIS';
  const isSuperAdminRole =
    role === 'SUPER_ADMIN' ||
    String(dashboard?.user?.role || '')
      .trim()
      .toUpperCase()
      .replace(/[\s-]+/g, '_') === 'SUPER_ADMIN';
  const surveyFeedbackCount = (dashboard?.daftar_survei || []).filter(
    (s) => String(s.saran_masukan || '').trim().length > 0
  ).length;

  const linkedOfficialLabel =
    dashboard?.user?.nama_pejabat_tertaut ||
    session.user.nama_pejabat_tertaut ||
    session.user.nama_petugas;

  const accessScopeSummary =
    role === 'SUPER_ADMIN'
      ? 'Akses Penuh Super Admin: melihat seluruh tamu, mengarahkan & menyetujui jadwal kunjungan, serta mengelola profil pejabat & PIN akun.'
      : role === 'RESEPSIONIS'
        ? 'Akses Front Office: melihat seluruh tamu (termasuk tujuan Lainnya), membantu pendaftaran, dan mengarahkan tujuan kunjungan ke pejabat terkait. Persetujuan jadwal dilakukan oleh Pejabat Tujuan, Sekretaris Pimpinan, atau Super Admin.'
        : role === 'SEKRETARIS'
          ? 'Akses Sekretaris Pimpinan: hanya menampilkan seluruh tamu dan rencana kunjungan yang ditujukan kepada jajaran Pimpinan.'
          : `Akses Khusus Pejabat (${linkedOfficialLabel}): hanya menampilkan tamu & rencana kunjungan yang ditujukan kepada Anda sendiri.`;

  const pendingPlansCount = (dashboard?.daftar_rencana || []).filter(
    (p) => p.status_rencana === 'TERJADWAL'
  ).length;
  const approvedPlans = (dashboard?.daftar_rencana || []).filter(
    (p) => p.status_rencana === 'DISETUJUI'
  );
  const queueBadgeCount =
    (dashboard?.statistik?.menunggu_hari_ini || 0) + approvedPlans.length;
  const rescheduledVisitorsCount = dashboard
    ? buildVisitorHistoryDirectory(
        dashboard.daftar_tamu || [],
        dashboard.daftar_rencana || []
      ).filter((v) => v.rescheduleCount > 0).length
    : 0;

  const showSelfStatusAtTop = role === 'PIMPINAN' || role === 'PEJABAT';

  const leaderStatusSection = (
    <div ref={leaderPresenceRef} className="no-print scroll-mt-24">
      <LeaderStatusControl
        token={session.token}
        pimpinan={dashboard?.pimpinan || null}
        officials={
          dashboard?.daftar_pejabat_kelola || dashboard?.daftar_pejabat || []
        }
        canToggleDashboard={isFullAccess}
        onUpdated={(updated) => {
          setDashboard((prev) =>
            prev
              ? {
                  ...prev,
                  pimpinan:
                    updated.id_pejabat === 'PIM-01'
                      ? { ...prev.pimpinan, ...updated }
                      : prev.pimpinan,
                  daftar_pejabat: prev.daftar_pejabat.map((o) =>
                    o.id_pejabat === updated.id_pejabat
                      ? { ...o, ...updated }
                      : o
                  ),
                  daftar_pejabat_kelola: (
                    prev.daftar_pejabat_kelola || prev.daftar_pejabat
                  ).map((o) =>
                    o.id_pejabat === updated.id_pejabat
                      ? { ...o, ...updated }
                      : o
                  ),
                }
              : prev
          );
        }}
      />
    </div>
  );

  return (
    <SplitLayoutShell
      eyebrow={ROLE_LABELS[session.user.role] || session.user.role}
      title={session.user.nama_petugas}
      description="Dasbor internal untuk manajemen kehadiran pimpinan, disposisi tamu lobi, konfirmasi rencana kunjungan, serta analitik pelayanan."
      sidebarNote={`Login aktif sebagai ${session.user.user_id}. Data kunjungan memuat informasi lengkap kontak tamu untuk kebutuhan koordinasi internal.`}
      pendingPlansCount={pendingPlansCount}
    >
      <div className="space-y-6">
        {/* Untuk Pimpinan/Pejabat (1 baris status pribadi), tampilkan paling atas sebelum Manajemen Pelayanan Tamu */}
        {showSelfStatusAtTop && leaderStatusSection}

        {/* Bar Kontrol Atas */}
        <section className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-[#E7E5E4] pb-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#7F1D1D]">
              DASBOR OPERASIONAL
            </p>
            <h2 className="font-heading text-xl font-bold text-[#1C1917]">
              Manajemen Pelayanan Tamu
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadDashboard(session.token)}
              disabled={loadingDash}
              className="sigap-btn-secondary text-xs"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loadingDash ? 'animate-spin' : ''}`}
                strokeWidth={1.75}
              />
              <span>Muat Ulang</span>
            </button>

            <button
              type="button"
              onClick={() =>
                scrollToElement(leaderPresenceRef.current, {
                  block: 'start',
                  flash: true,
                })
              }
              className="sigap-btn-secondary text-xs"
            >
              <UserCheck className="w-3.5 h-3.5 text-[#15803D]" strokeWidth={1.75} />
              <span>Status Kehadiran</span>
            </button>

            <button
              type="button"
              onClick={() => setShowChangePinModal(true)}
              className="sigap-btn-secondary text-xs"
            >
              <KeyRound className="w-3.5 h-3.5 text-[#7F1D1D]" strokeWidth={1.75} />
              <span>Ubah PIN</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Keluar</span>
            </button>
          </div>
        </section>

        {dashError && (
          <div className="no-print rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-4 flex items-start gap-2.5 text-sm text-[#991B1B]">
            <AlertCircle
              className="w-4 h-4 shrink-0 mt-0.5 text-[#B91C1C]"
              strokeWidth={1.75}
            />
            <span>{dashError}</span>
          </div>
        )}

        {/* Informasi Cakupan Akses Akun */}
        <div className="no-print rounded-lg border border-[#F8D7DA] bg-[#FDF2F2]/70 px-4 py-3 flex items-start gap-2.5 text-xs text-[#7F1D1D]">
          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
          <span className="leading-relaxed font-medium">{accessScopeSummary}</span>
        </div>

        {/* Tab Navigasi Panel (Diletakkan di Atas agar Langsung Fokus ke Operasional Tamu) */}
        <div
          ref={panelTabsRef}
          className="no-print flex flex-wrap items-center gap-2 border-b border-[#E7E5E4] pb-3 scroll-mt-24"
        >
          <button
            type="button"
            onClick={() => handleSelectTab('antrean')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
              activeTab === 'antrean'
                ? 'bg-[#7F1D1D] text-white border-[#7F1D1D]'
                : 'bg-white text-[#44403C] border-[#E7E5E4] hover:bg-[#FAF9F6]'
            }`}
          >
            <ClipboardList className="w-4 h-4" strokeWidth={1.75} />
            <span>Antrean &amp; Disposisi</span>
            {dashboard && queueBadgeCount > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-[#B45309] text-white text-[10px] font-bold">
                {queueBadgeCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => handleSelectTab('rencana')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
              activeTab === 'rencana'
                ? 'bg-[#7F1D1D] text-white border-[#7F1D1D]'
                : 'bg-white text-[#44403C] border-[#E7E5E4] hover:bg-[#FAF9F6]'
            }`}
          >
            <CalendarCheck className="w-4 h-4" strokeWidth={1.75} />
            <span>Rencana Kunjungan</span>
            {pendingPlansCount > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-[#B45309] text-white text-[10px] font-bold">
                {pendingPlansCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => handleSelectTab('riwayat')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
              activeTab === 'riwayat'
                ? 'bg-[#7F1D1D] text-white border-[#7F1D1D]'
                : 'bg-white text-[#44403C] border-[#E7E5E4] hover:bg-[#FAF9F6]'
            }`}
          >
            <History className="w-4 h-4" strokeWidth={1.75} />
            <span>Riwayat Tamu</span>
            {rescheduledVisitorsCount > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                  activeTab === 'riwayat'
                    ? 'bg-white/20 text-white'
                    : 'bg-[#E7E5E4] text-[#57534E]'
                }`}
                title="Jumlah tamu yang pernah diminta menjadwalkan ulang"
              >
                {rescheduledVisitorsCount}
              </span>
            )}
          </button>

          {canAssistInput && (
            <button
              type="button"
              onClick={() => handleSelectTab('bantu_input')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                activeTab === 'bantu_input'
                  ? 'bg-[#7F1D1D] text-white border-[#7F1D1D]'
                  : 'bg-white text-[#44403C] border-[#E7E5E4] hover:bg-[#FAF9F6]'
              }`}
            >
              <UserPlus className="w-4 h-4" strokeWidth={1.75} />
              <span>Bantu Input Tamu</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleSelectTab('laporan')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
              activeTab === 'laporan'
                ? 'bg-[#7F1D1D] text-white border-[#7F1D1D]'
                : 'bg-white text-[#44403C] border-[#E7E5E4] hover:bg-[#FAF9F6]'
            }`}
          >
            <BarChart3 className="w-4 h-4" strokeWidth={1.75} />
            <span>Laporan &amp; Survei</span>
            {dashboard && surveyFeedbackCount > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                  activeTab === 'laporan'
                    ? 'bg-white/20 text-white'
                    : 'bg-[#E7E5E4] text-[#57534E]'
                }`}
                title="Jumlah survei yang memuat saran dan masukan"
              >
                {surveyFeedbackCount}
              </span>
            )}
          </button>

          {isSuperAdminRole && (
            <button
              type="button"
              onClick={() => handleSelectTab('pengaturan')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                activeTab === 'pengaturan'
                  ? 'bg-[#7F1D1D] text-white border-[#7F1D1D]'
                  : 'bg-white text-[#44403C] border-[#E7E5E4] hover:bg-[#FAF9F6]'
              }`}
            >
              <Settings className="w-4 h-4" strokeWidth={1.75} />
              <span>Pejabat &amp; Akun</span>
            </button>
          )}
        </div>

        {/* Konten Tab */}
        {loadingDash && !dashboard ? (
          <div className="sigap-card p-12 text-center space-y-2">
            <Loader2
              className="w-6 h-6 mx-auto animate-spin text-[#7F1D1D]"
              strokeWidth={1.75}
            />
            <p className="text-sm text-[#57534E]">
              Memuat data kunjungan dan laporan dari server...
            </p>
          </div>
        ) : dashboard ? (
          <>
            {activeTab === 'antrean' && (
              <GuestDispositionList
                token={session.token}
                guests={dashboard.daftar_tamu}
                approvedPlans={approvedPlans}
                allPlans={dashboard.daftar_rencana || []}
                officials={dashboard.daftar_pejabat}
                canRouteAll={isFullAccess}
                isSuperAdmin={isSuperAdminRole}
                onRefresh={() => void loadDashboard(session.token)}
              />
            )}

            {activeTab === 'rencana' && (
              <PlannedVisitsList
                token={session.token}
                plans={dashboard.daftar_rencana || []}
                allGuests={dashboard.daftar_tamu}
                officials={dashboard.daftar_pejabat}
                canRouteAll={isFullAccess}
                canApprovePlan={canApprovePlan}
                isSuperAdmin={isSuperAdminRole}
                onRefresh={() => void loadDashboard(session.token)}
              />
            )}

            {activeTab === 'riwayat' && (
              <GuestHistoryTab
                token={session.token}
                guests={dashboard.daftar_tamu}
                plans={dashboard.daftar_rencana || []}
                isSuperAdmin={isSuperAdminRole}
                onRefresh={() => void loadDashboard(session.token)}
              />
            )}

            {activeTab === 'bantu_input' && (
              <div>
                {assistedTicket ? (
                  <DigitalVisitorPass
                    ticket={assistedTicket}
                    localPhotoPreview={assistedPhoto}
                    showSuccessBanner
                    onRegisterAnother={() => {
                      setAssistedTicket(null);
                      setAssistedPhoto(null);
                      void loadDashboard(session.token);
                    }}
                  />
                ) : (
                  <GuestbookForm
                    compactTitle="Input Pendaftaran Tamu (Bantuan Petugas Meja Depan)"
                    pimpinan={dashboard.pimpinan}
                    officials={dashboard.daftar_pejabat}
                    onSubmitted={(ticket, photo) => {
                      setAssistedTicket(ticket);
                      setAssistedPhoto(photo);
                      void loadDashboard(session.token);
                    }}
                  />
                )}
              </div>
            )}

            {activeTab === 'laporan' && (
              <AnalyticsReportTab
                stats={dashboard.statistik}
                guests={dashboard.daftar_tamu}
                surveys={dashboard.daftar_survei || []}
                canViewRespondentName={isSuperAdminRole}
              />
            )}

            {activeTab === 'pengaturan' && isSuperAdminRole && (
              <AdminSettingsTab
                token={session.token}
                currentRole={session.user.role}
                officials={dashboard.daftar_pejabat}
                onRefresh={() => void loadDashboard(session.token)}
              />
            )}
          </>
        ) : null}

        {/* Untuk Super Admin/FO/Sekretaris (banyak pejabat), tetap tampilkan di bagian bawah agar tab operasional di atas */}
        {!showSelfStatusAtTop && (
          <div className="pt-2">{leaderStatusSection}</div>
        )}
      </div>

      {showChangePinModal && (
        <ChangePinModal
          token={session.token}
          userName={session.user.nama_petugas}
          userId={session.user.user_id}
          onTokenRefreshed={(newToken) => {
            const nextSession: StoredSession = {
              ...session,
              token: newToken,
            };
            setSession(nextSession);
            try {
              window.sessionStorage.setItem(
                SESSION_STORAGE_KEY,
                JSON.stringify(nextSession)
              );
            } catch {
              // Abaikan
            }
          }}
          onClose={() => setShowChangePinModal(false)}
        />
      )}
    </SplitLayoutShell>
  );
}
