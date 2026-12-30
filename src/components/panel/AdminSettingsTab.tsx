'use client';

import {
  ChangeEvent,
  FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  BellRing,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Plus,
  Send,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { OfficialAvatar } from '@/components/OfficialAvatar';
import { ModernSelect } from '@/components/ModernSelect';
import {
  fetchTelegramConfig,
  fetchUsersInternal,
  manageInternalUser,
  manageOfficial,
  removeTelegramWebhook,
  saveTelegramConfig,
  setupTelegramWebhook,
  testTelegramNotification,
} from '@/lib/gas-api';
import { ROLE_LABELS } from '@/lib/formatters';
import { scrollToElement } from '@/lib/scroll-focus';
import type {
  InternalRole,
  InternalUser,
  OfficialRecord,
  TelegramConfigStatus,
} from '@/types/sigap';

interface AdminSettingsTabProps {
  token: string;
  currentRole: InternalRole;
  officials: OfficialRecord[];
  onRefresh: () => void;
}

async function compressOfficialPortrait(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca berkas gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak dapat dibaca.'));
      img.onload = () => {
        const maxDim = 800;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Gagal memproses gambar.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export function AdminSettingsTab({
  token,
  currentRole,
  officials,
  onRefresh,
}: AdminSettingsTabProps) {
  const [editId, setEditId] = useState('');
  const [namaPejabat, setNamaPejabat] = useState('');
  const [nipPejabat, setNipPejabat] = useState('');
  const [noWaPejabat, setNoWaPejabat] = useState('');
  const [jabatan, setJabatan] = useState('');
  const [fungsiTupoksi, setFungsiTupoksi] = useState('');
  const [urlFotoPejabat, setUrlFotoPejabat] = useState('');
  const [existingDriveId, setExistingDriveId] = useState('');
  const [fotoBase64, setFotoBase64] = useState('');
  const [hapusFoto, setHapusFoto] = useState(false);
  const [tampilDashboard, setTampilDashboard] = useState(true);

  const [savingOfficial, setSavingOfficial] = useState(false);
  const [officialMsg, setOfficialMsg] = useState<string | null>(null);
  const [officialErr, setOfficialErr] = useState<string | null>(null);

  const [users, setUsers] = useState<InternalUser[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [editUserId, setEditUserId] = useState('');
  const [namaPetugas, setNamaPetugas] = useState('');
  const [rolePetugas, setRolePetugas] = useState<InternalRole>('PIMPINAN');
  const [tautanPejabatId, setTautanPejabatId] = useState('');
  const [pinPetugas, setPinPetugas] = useState('');
  const [telegramChatId, setTelegramChatId] = useState('');
  const [statusAktifUser, setStatusAktifUser] = useState(true);
  const [savingUser, setSavingUser] = useState(false);
  const [userMsg, setUserMsg] = useState<string | null>(null);
  const [userErr, setUserErr] = useState<string | null>(null);

  const [tgConfig, setTgConfig] = useState<TelegramConfigStatus | null>(null);
  const [tgTokenInput, setTgTokenInput] = useState('');
  const [tgDefaultChatInput, setTgDefaultChatInput] = useState('');
  const [tgAppUrlInput, setTgAppUrlInput] = useState('https://sigap-tamu.vercel.app');
  const [tgAiKeyInput, setTgAiKeyInput] = useState('');
  const [tgTestChatInput, setTgTestChatInput] = useState('');
  const [savingTg, setSavingTg] = useState(false);
  const [testingTg, setTestingTg] = useState(false);
  const [togglingWebhook, setTogglingWebhook] = useState(false);
  const [tgMsg, setTgMsg] = useState<string | null>(null);
  const [tgErr, setTgErr] = useState<string | null>(null);

  const officialFormRef = useRef<HTMLFormElement | null>(null);
  const userFormRef = useRef<HTMLFormElement | null>(null);
  const pendingOfficialScrollIdRef = useRef<string | null>(null);
  const pendingUserScrollIdRef = useRef<string | null>(null);

  useEffect(() => {
    const targetId = pendingOfficialScrollIdRef.current;
    if (!targetId) return;
    if (officials.some((o) => o.id_pejabat === targetId)) {
      pendingOfficialScrollIdRef.current = null;
      scrollToElement(`official-row-${targetId}`, {
        block: 'center',
        flash: true,
        delayMs: 80,
      });
    }
  }, [officials]);

  useEffect(() => {
    const targetUid = pendingUserScrollIdRef.current;
    if (!targetUid) return;
    if (users.some((u) => u.user_id === targetUid)) {
      pendingUserScrollIdRef.current = null;
      scrollToElement(`user-row-${targetUid}`, {
        block: 'center',
        flash: true,
        delayMs: 80,
      });
    }
  }, [users]);

  const loadUsers = useCallback(async () => {
    if (currentRole !== 'SUPER_ADMIN') return;
    setLoadingUsers(true);
    try {
      const res = await fetchUsersInternal(token);
      setUsers(res.data);
    } catch {
      // Abaikan jika bukan super admin
    } finally {
      setLoadingUsers(false);
    }
  }, [currentRole, token]);

  const loadTelegramConfig = useCallback(async () => {
    if (currentRole !== 'SUPER_ADMIN') return;
    try {
      const res = await fetchTelegramConfig(token);
      setTgConfig(res.data);
      setTgDefaultChatInput(res.data.default_chat_id || '');
      if (res.data.app_url) {
        setTgAppUrlInput(res.data.app_url);
      }
    } catch {
      // Abaikan bila backend GAS belum diperbarui ke versi terbaru
    }
  }, [currentRole, token]);

  useEffect(() => {
    void loadUsers();
    void loadTelegramConfig();
  }, [loadTelegramConfig, loadUsers]);

  const resetOfficialForm = () => {
    setEditId('');
    setNamaPejabat('');
    setNipPejabat('');
    setNoWaPejabat('');
    setJabatan('');
    setFungsiTupoksi('');
    setUrlFotoPejabat('');
    setExistingDriveId('');
    setFotoBase64('');
    setHapusFoto(false);
    setTampilDashboard(true);
  };

  const handleSelectEdit = (off: OfficialRecord) => {
    setOfficialMsg(null);
    setOfficialErr(null);
    setEditId(off.id_pejabat);
    setNamaPejabat(off.nama_pejabat || '');
    setNipPejabat(off.nip_pejabat || '');
    setNoWaPejabat(off.no_whatsapp_pejabat || '');
    setJabatan(off.jabatan || '');
    setFungsiTupoksi(off.fungsi_tupoksi || '');
    setUrlFotoPejabat(off.url_foto_pejabat || '');
    setExistingDriveId(off.drive_foto_pejabat_id || '');
    setFotoBase64('');
    setHapusFoto(false);
    setTampilDashboard(off.tampil_dashboard !== false);
    scrollToElement(officialFormRef.current, {
      block: 'start',
      focusInput: true,
      flash: true,
    });
  };

  const handlePortraitPick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setOfficialErr(null);

    if (!file.type.startsWith('image/')) {
      setOfficialErr('Mohon pilih berkas foto berformat JPG, PNG, atau WEBP.');
      return;
    }

    try {
      const compressed = await compressOfficialPortrait(file);
      setFotoBase64(compressed);
      setHapusFoto(false);
    } catch (err) {
      setOfficialErr(
        err instanceof Error ? err.message : 'Gagal memproses berkas foto.'
      );
    }
  };

  const handleSaveOfficial = async (e: FormEvent) => {
    e.preventDefault();
    setSavingOfficial(true);
    setOfficialMsg(null);
    setOfficialErr(null);
    try {
      const res = await manageOfficial({
        token,
        mode: 'upsert',
        id_pejabat: editId || undefined,
        nama_pejabat: namaPejabat.trim(),
        nip_pejabat: nipPejabat.trim(),
        no_whatsapp_pejabat: noWaPejabat.trim(),
        jabatan: jabatan.trim(),
        fungsi_tupoksi: fungsiTupoksi.trim(),
        foto_base64: fotoBase64 || undefined,
        hapus_foto: hapusFoto,
        tampil_dashboard: tampilDashboard,
      });
      const savedOfficialId =
        res.data && 'id_pejabat' in res.data
          ? res.data.id_pejabat
          : editId || '';
      resetOfficialForm();
      setOfficialMsg(
        'Identitas, Tupoksi, dan foto pejabat berhasil disimpan ke database.'
      );
      if (savedOfficialId) {
        pendingOfficialScrollIdRef.current = savedOfficialId;
        scrollToElement(`official-row-${savedOfficialId}`, {
          block: 'center',
          flash: true,
          delayMs: 220,
        });
      }
      onRefresh();
    } catch (err) {
      setOfficialErr(
        err instanceof Error ? err.message : 'Gagal menyimpan data pejabat.'
      );
    } finally {
      setSavingOfficial(false);
    }
  };

  const handleDeleteOfficial = async (idPejabat: string) => {
    setOfficialMsg(null);
    setOfficialErr(null);
    try {
      await manageOfficial({
        token,
        mode: 'delete',
        id_pejabat: idPejabat,
      });
      if (editId === idPejabat) resetOfficialForm();
      setOfficialMsg(`Data pejabat ${idPejabat} berhasil dihapus.`);
      onRefresh();
    } catch (err) {
      setOfficialErr(
        err instanceof Error ? err.message : 'Gagal menghapus data pejabat.'
      );
    }
  };

  const resetUserForm = () => {
    setEditUserId('');
    setNamaPetugas('');
    setRolePetugas('PIMPINAN');
    setTautanPejabatId('');
    setPinPetugas('');
    setTelegramChatId('');
    setStatusAktifUser(true);
  };

  const handleEditUser = (u: InternalUser) => {
    setUserMsg(null);
    setUserErr(null);
    setEditUserId(u.user_id);
    setNamaPetugas(u.nama_petugas);
    setRolePetugas(u.role);
    setTautanPejabatId(u.id_pejabat || '');
    setPinPetugas('');
    setTelegramChatId(u.telegram_chat_id || '');
    setStatusAktifUser(u.status_aktif !== false);
    scrollToElement(userFormRef.current, {
      block: 'start',
      focusInput: true,
      flash: true,
    });
  };

  const handleSaveUser = async (e: FormEvent) => {
    e.preventDefault();
    setSavingUser(true);
    setUserMsg(null);
    setUserErr(null);
    try {
      const res = await manageInternalUser({
        token,
        user_id: editUserId || undefined,
        nama_petugas: namaPetugas.trim(),
        role: rolePetugas,
        pin_akses: pinPetugas.trim() || undefined,
        status_aktif: statusAktifUser,
        id_pejabat:
          rolePetugas === 'PIMPINAN' || rolePetugas === 'PEJABAT'
            ? tautanPejabatId
            : '',
        telegram_chat_id: telegramChatId.trim(),
      });
      const savedUserId = res.data?.user_id || editUserId || '';
      setUserMsg(
        editUserId
          ? `Akun ${editUserId} berhasil diperbarui.`
          : 'Akun petugas/pejabat baru berhasil ditambahkan.'
      );
      resetUserForm();
      if (savedUserId) {
        pendingUserScrollIdRef.current = savedUserId;
      }
      await loadUsers();
      void loadTelegramConfig();
      if (savedUserId) {
        scrollToElement(`user-row-${savedUserId}`, {
          block: 'center',
          flash: true,
          delayMs: 120,
        });
      }
    } catch (err) {
      setUserErr(
        err instanceof Error ? err.message : 'Gagal menyimpan akun internal.'
      );
    } finally {
      setSavingUser(false);
    }
  };

  const handleSaveTelegram = async (e: FormEvent) => {
    e.preventDefault();
    setSavingTg(true);
    setTgMsg(null);
    setTgErr(null);
    try {
      const res = await saveTelegramConfig({
        token,
        bot_token: tgTokenInput.trim() || undefined,
        default_chat_id: tgDefaultChatInput.trim(),
        app_url: tgAppUrlInput.trim(),
        gemini_api_key: tgAiKeyInput.trim() || undefined,
      });
      setTgConfig(res.data);
      setTgTokenInput('');
      setTgAiKeyInput('');
      setTgMsg(
        res.data.configured
          ? `Pengaturan Bot Telegram${res.data.bot_username ? ` (@${res.data.bot_username})` : ''} tersimpan.${res.data.ai_configured ? ' Asisten AI aktif.' : ''}`
          : 'Pengaturan Telegram tersimpan. Isi Token Bot dari @BotFather untuk mengaktifkan pengiriman.'
      );
    } catch (err) {
      setTgErr(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan pengaturan Bot Telegram.'
      );
    } finally {
      setSavingTg(false);
    }
  };

  const handleDisconnectTelegram = async () => {
    setSavingTg(true);
    setTgMsg(null);
    setTgErr(null);
    try {
      const res = await saveTelegramConfig({
        token,
        clear_token: true,
      });
      setTgConfig(res.data);
      setTgTokenInput('');
      setTgMsg('Token Bot Telegram telah dilepas.');
    } catch (err) {
      setTgErr(
        err instanceof Error ? err.message : 'Gagal melepas Token Bot Telegram.'
      );
    } finally {
      setSavingTg(false);
    }
  };

  const handleTestTelegram = async () => {
    setTestingTg(true);
    setTgMsg(null);
    setTgErr(null);
    try {
      const res = await testTelegramNotification({
        token,
        chat_id: tgTestChatInput.trim() || undefined,
      });
      setTgMsg(
        `Pesan uji coba berhasil terkirim ke Chat ID ${res.data.chat_id}. Silakan periksa aplikasi Telegram.`
      );
    } catch (err) {
      setTgErr(
        err instanceof Error ? err.message : 'Gagal mengirim pesan uji coba Telegram.'
      );
    } finally {
      setTestingTg(false);
    }
  };

  const handleToggleWebhook = async (enable: boolean) => {
    setTogglingWebhook(true);
    setTgMsg(null);
    setTgErr(null);
    try {
      const res = enable
        ? await setupTelegramWebhook({
            token,
            app_url: tgAppUrlInput.trim() || undefined,
          })
        : await removeTelegramWebhook(token);
      setTgConfig(res.data);
      setTgMsg(
        enable
          ? `Balasan otomatis /start aktif di ${res.data.webhook_url || `${tgAppUrlInput.trim()}/api/telegram-webhook`}. Pimpinan cukup menekan Start pada bot SIGAP TAMU untuk langsung menerima Chat ID mereka.`
          : 'Balasan otomatis /start telah dinonaktifkan.'
      );
    } catch (err) {
      setTgErr(
        err instanceof Error
          ? err.message
          : 'Gagal mengatur balasan otomatis /start Bot Telegram.'
      );
    } finally {
      setTogglingWebhook(false);
    }
  };

  const getOfficialNameById = (id?: string) => {
    if (!id) return '';
    const match = officials.find(
      (o) => o.id_pejabat.toUpperCase() === id.toUpperCase()
    );
    return match ? `${match.nama_pejabat} (${match.id_pejabat})` : id;
  };

  const getUserScopeBadge = (u: InternalUser) => {
    if (u.role === 'SUPER_ADMIN') return 'Semua Tamu + Kelola Sistem';
    if (u.role === 'RESEPSIONIS') return 'Semua Tamu + Arahkan Tujuan';
    if (u.role === 'SEKRETARIS') return 'Hanya Semua Tamu Pimpinan';
    if (u.id_pejabat) return `Khusus Tamu: ${getOfficialNameById(u.id_pejabat)}`;
    if (u.role === 'PIMPINAN') return `Khusus Tamu: ${getOfficialNameById('PIM-01')}`;
    return 'Belum Ditautkan ke Pejabat';
  };

  return (
    <div className="space-y-6">
      {/* Kelola Identitas, NIP, Jabatan/Bagian, Tupoksi & Foto Pejabat */}
      <section className="sigap-card p-5 space-y-5">
        <div>
          <h2 className="font-heading text-base font-bold text-[#1C1917]">
            Kelola Identitas, Tugas &amp; Fungsi, serta Foto Pejabat / Bagian
          </h2>
          <p className="text-xs text-[#57534E] mt-0.5">
            Data yang disimpan di sini tampil di papan <strong>Kehadiran Pimpinan</strong>{' '}
            pada Dashboard, dropdown <strong>Tujuan Kunjungan</strong>, serta panduan{' '}
            <strong>Tugas &amp; Fungsi (Tupoksi)</strong>. Foto pejabat diunggah otomatis
            ke folder Google Drive <code>SIGAP_TAMU_FOTO_PEJABAT</code>.
          </p>
        </div>

        {/* Daftar Pejabat Terdaftar */}
        <div className="divide-y divide-[#E7E5E4] border border-[#E7E5E4] rounded-lg overflow-hidden">
          {officials.map((off) => (
            <div
              key={off.id_pejabat}
              id={`official-row-${off.id_pejabat}`}
              className="p-4 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 scroll-mt-24 transition-colors"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <OfficialAvatar
                  name={off.nama_pejabat}
                  photoUrl={off.url_foto_pejabat}
                  driveFileId={off.drive_foto_pejabat_id}
                  size="md"
                />
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#FAF9F6] border border-[#E7E5E4] text-[#7F1D1D]">
                      {off.id_pejabat}
                    </span>
                    <span className="text-sm font-bold text-[#1C1917]">
                      {off.nama_pejabat}
                    </span>
                    {off.nip_pejabat && (
                      <span className="text-[11px] text-[#78716C]">
                        NIP. {off.nip_pejabat}
                      </span>
                    )}
                    {off.no_whatsapp_pejabat && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0]">
                        WA: {off.no_whatsapp_pejabat}
                      </span>
                    )}
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                        off.tampil_dashboard !== false
                          ? 'bg-[#FDF2F2] text-[#7F1D1D] border-[#F8D7DA]'
                          : 'bg-[#F5F5F4] text-[#78716C] border-[#E7E5E4]'
                      }`}
                    >
                      {off.tampil_dashboard !== false
                        ? 'Daftar Utama & Slide'
                        : 'Hanya di Slide Foto'}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-[#7F1D1D]">
                    {off.jabatan}
                  </p>
                  {off.fungsi_tupoksi && (
                    <p className="text-xs text-[#57534E] leading-relaxed">
                      {off.fungsi_tupoksi}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                <button
                  type="button"
                  onClick={() => handleSelectEdit(off)}
                  className="sigap-btn-secondary text-xs py-1.5 px-3"
                >
                  Ubah Profil &amp; Foto
                </button>
                {off.id_pejabat.toUpperCase() !== 'PIM-01' && (
                  <button
                    type="button"
                    onClick={() => void handleDeleteOfficial(off.id_pejabat)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Hapus</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Formulir Tambah / Ubah Pejabat */}
        <form
          ref={officialFormRef}
          onSubmit={handleSaveOfficial}
          className="rounded-lg bg-[#FAF9F6] border border-[#E7E5E4] p-4 sm:p-5 space-y-4 scroll-mt-24"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-bold text-[#1C1917]">
              {editId
                ? `Ubah Identitas & Foto Pejabat (${editId})`
                : 'Tambah Pejabat / Bagian Tujuan Kunjungan Baru'}
            </p>
            {editId && (
              <button
                type="button"
                onClick={resetOfficialForm}
                className="text-xs font-semibold text-[#7F1D1D] hover:underline cursor-pointer"
              >
                + Tambah Baru Saja
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[160px_1fr] gap-5 items-start">
            {/* Unggah Foto Pejabat */}
            <div className="flex flex-col items-center gap-2.5 p-3 rounded-lg bg-white border border-[#E7E5E4]">
              {fotoBase64 ? (
                <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-[#7F1D1D]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={fotoBase64}
                    alt="Pratinjau foto pejabat"
                    className="w-full h-full object-cover object-top"
                  />
                </div>
              ) : !hapusFoto && (existingDriveId || urlFotoPejabat) ? (
                <OfficialAvatar
                  name={namaPejabat || 'Pejabat'}
                  photoUrl={urlFotoPejabat}
                  driveFileId={existingDriveId}
                  size="lg"
                />
              ) : (
                <OfficialAvatar name={namaPejabat || 'Pejabat'} size="lg" />
              )}

              <label className="sigap-btn-secondary text-[11px] py-1.5 px-2.5 w-full text-center cursor-pointer">
                <ImagePlus className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Pilih Foto</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handlePortraitPick(e)}
                  className="hidden"
                />
              </label>

              {(fotoBase64 || (!hapusFoto && (existingDriveId || urlFotoPejabat))) && (
                <button
                  type="button"
                  onClick={() => {
                    setFotoBase64('');
                    setUrlFotoPejabat('');
                    setExistingDriveId('');
                    setHapusFoto(true);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] text-[#B91C1C] hover:underline cursor-pointer"
                >
                  <X className="w-3 h-3" />
                  <span>Hapus Foto</span>
                </button>
              )}
              <p className="text-[10px] text-center text-[#78716C] leading-tight">
                JPG/PNG (otomatis dikompres)
              </p>
            </div>

            {/* Field Identitas & Tupoksi */}
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#292524]">
                    Nama Lengkap &amp; Gelar <span className="text-[#B91C1C]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={namaPejabat}
                    onChange={(e) => setNamaPejabat(e.target.value)}
                    placeholder="Contoh: Roy Hamrain, S.Pd."
                    className="sigap-input text-xs"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#292524]">
                    NIP <span className="text-[#78716C] font-normal">(Opsional)</span>
                  </label>
                  <input
                    type="text"
                    value={nipPejabat}
                    onChange={(e) => setNipPejabat(e.target.value)}
                    placeholder="Contoh: 19800101 200501 1 001"
                    className="sigap-input text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#292524]">
                  Jabatan / Divisi / Bagian (Tujuan Kunjungan){' '}
                  <span className="text-[#B91C1C]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={jabatan}
                  onChange={(e) => setJabatan(e.target.value)}
                  placeholder="Contoh: Ketua KPU / Divisi Perencanaan, Data dan Informasi / Kasubbag Umum & Logistik"
                  className="sigap-input text-xs"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#292524]">
                  No. WhatsApp Pejabat / Bagian{' '}
                  <span className="text-[#78716C] font-normal">
                    (Khusus Internal — Tidak Tampil di Publik)
                  </span>
                </label>
                <input
                  type="text"
                  value={noWaPejabat}
                  onChange={(e) => setNoWaPejabat(e.target.value)}
                  placeholder="Contoh: 081244556677 atau 6281244556677"
                  className="sigap-input text-xs"
                />
                <p className="text-[11px] text-[#78716C]">
                  Digunakan oleh tombol <strong>Kabari WA Pimpinan / Sekr.</strong> di
                  akun Front Office &amp; Super Admin untuk menyampaikan ada tamu.
                </p>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#292524]">
                  Tugas &amp; Fungsi (Tupoksi) Pejabat / Bagian
                </label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={fungsiTupoksi}
                  onChange={(e) => setFungsiTupoksi(e.target.value)}
                  placeholder="Tuliskan uraian singkat tugas dan layanan yang ditangani (akan tampil pada panduan 'Bingung memilih tujuan?' di formulir tamu)..."
                  className="sigap-input text-xs resize-y"
                />
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-lg bg-white border border-[#E7E5E4] text-xs text-[#292524] cursor-pointer">
                <input
                  type="checkbox"
                  checked={tampilDashboard}
                  onChange={(e) => setTampilDashboard(e.target.checked)}
                  className="mt-0.5 accent-[#7F1D1D]"
                />
                <span>
                  <strong>
                    Tampilkan di Daftar Pimpinan Utama (Panel Kanan Dashboard)
                  </strong>
                  <span className="block text-[11px] text-[#78716C] mt-0.5">
                    Jika dicentang, pejabat ini tampil pada daftar pimpinan utama
                    sebelah kanan sekaligus pada Slide Foto. Jika tidak dicentang
                    (misal pejabat Eselon IV / Kasubbag / pegawai sekretariat),
                    yang bersangkutan tetap tampil bergantian di Slide Foto sebelah
                    kiri dan daftar Tujuan Kunjungan, tanpa muncul di daftar 6
                    pimpinan utama sebelah kanan.
                  </span>
                </span>
              </label>
            </div>
          </div>

          {officialMsg && (
            <p className="text-xs text-[#15803D] inline-flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>{officialMsg}</span>
            </p>
          )}
          {officialErr && <p className="text-xs text-[#B91C1C]">{officialErr}</p>}

          <div className="flex justify-end gap-2 pt-2 border-t border-[#E7E5E4]">
            {editId && (
              <button
                type="button"
                onClick={resetOfficialForm}
                className="sigap-btn-secondary text-xs py-1.5 px-3"
              >
                Batal Ubah
              </button>
            )}
            <button
              type="submit"
              disabled={savingOfficial}
              className="sigap-btn-primary text-xs py-2 px-4"
            >
              {savingOfficial ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
              )}
              <span>
                {savingOfficial
                  ? 'Menyimpan Data & Foto...'
                  : editId
                    ? 'Simpan Perubahan Pejabat'
                    : 'Simpan Pejabat Baru'}
              </span>
            </button>
          </div>
        </form>
      </section>

      {/* Kelola Akun Internal & Tautan Pejabat (Khusus Super Admin) */}
      {currentRole === 'SUPER_ADMIN' && (
        <section className="sigap-card p-5 space-y-4">
          <div>
            <h2 className="font-heading text-base font-bold text-[#1C1917]">
              Kelola Akun, PIN &amp; Hak Akses Masing-Masing Pejabat
            </h2>
            <p className="text-xs text-[#57534E] mt-0.5">
              Buat PIN tersendiri untuk setiap Pimpinan/Pejabat lalu tautkan ke nama
              pejabatnya agar yang bersangkutan <strong>hanya melihat tamu yang berkunjung kepadanya</strong>.
              PIN disimpan dalam bentuk hash SHA-256 pada sheet <code>USERS_INTERNAL</code>.
            </p>
          </div>

          {loadingUsers ? (
            <p className="text-xs text-[#78716C]">Memuat daftar akun internal...</p>
          ) : (
            <div className="divide-y divide-[#E7E5E4] border border-[#E7E5E4] rounded-lg overflow-hidden">
              {users.map((u) => (
                <div
                  key={u.user_id}
                  id={`user-row-${u.user_id}`}
                  className="p-3.5 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs scroll-mt-24 transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-[#7F1D1D]">
                        {u.user_id}
                      </span>
                      <span className="font-bold text-[#1C1917]">
                        {u.nama_petugas}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-[#FAF9F6] border border-[#E7E5E4] text-[#44403C] font-semibold">
                        {ROLE_LABELS[u.role] || u.role}
                      </span>
                      <span
                        className={`font-semibold ${
                          u.status_aktif ? 'text-[#15803D]' : 'text-[#78716C]'
                        }`}
                      >
                        • {u.status_aktif ? 'Aktif' : 'Nonaktif'}
                      </span>
                      {u.telegram_chat_id && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0] text-[10px] font-bold">
                          <BellRing className="w-2.5 h-2.5" strokeWidth={2} />
                          <span>TG: {u.telegram_chat_id}</span>
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#57534E]">
                      Cakupan Akses:{' '}
                      <strong className="text-[#292524]">
                        {getUserScopeBadge(u)}
                      </strong>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleEditUser(u)}
                    className="sigap-btn-secondary text-xs py-1.5 px-3 self-start sm:self-center shrink-0"
                  >
                    Ubah Akun / PIN
                  </button>
                </div>
              ))}
            </div>
          )}

          <form
            ref={userFormRef}
            onSubmit={handleSaveUser}
            className="rounded-lg bg-[#FAF9F6] border border-[#E7E5E4] p-4 space-y-3.5 scroll-mt-24"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#1C1917]">
                {editUserId
                  ? `Ubah Akun Internal (${editUserId})`
                  : 'Tambah Akun & PIN Pejabat / Petugas Baru'}
              </p>
              {editUserId && (
                <button
                  type="button"
                  onClick={resetUserForm}
                  className="text-xs font-semibold text-[#7F1D1D] hover:underline cursor-pointer"
                >
                  + Buat Akun Baru Saja
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-[#292524]">
                  Peran / Hak Akses <span className="text-[#B91C1C]">*</span>
                </label>
                <ModernSelect
                  size="sm"
                  searchable={false}
                  allowEmptySelection={false}
                  value={rolePetugas}
                  onChange={(val) => {
                    const nextRole = val as InternalRole;
                    setRolePetugas(nextRole);
                    if (
                      nextRole !== 'PIMPINAN' &&
                      nextRole !== 'PEJABAT'
                    ) {
                      setTautanPejabatId('');
                    }
                  }}
                  options={[
                    {
                      value: 'PIMPINAN',
                      label: 'Pimpinan / Komisioner',
                      description: 'Hanya melihat tamu sendiri',
                    },
                    {
                      value: 'PEJABAT',
                      label: 'Pejabat / Kasubbag / Bendahara',
                      description: 'Hanya melihat tamu sendiri',
                    },
                    {
                      value: 'SEKRETARIS',
                      label: 'Sekretaris',
                      description: 'Hanya semua tamu jajaran Pimpinan',
                    },
                    {
                      value: 'RESEPSIONIS',
                      label: 'Front Office / Resepsionis',
                      description: 'Semua tamu & arahkan tujuan',
                    },
                    {
                      value: 'SUPER_ADMIN',
                      label: 'Super Admin',
                      description: 'Akses penuh sistem',
                    },
                  ]}
                />
              </div>

              {(rolePetugas === 'PIMPINAN' || rolePetugas === 'PEJABAT') && (
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#7F1D1D]">
                    Tautkan ke Pejabat Tujuan{' '}
                    <span className="text-[#B91C1C]">*</span>
                  </label>
                  <ModernSelect
                    size="sm"
                    required
                    searchable
                    searchPlaceholder="Cari ID atau nama pejabat..."
                    placeholder="-- Pilih Pejabat yang Ditautkan --"
                    value={tautanPejabatId}
                    onChange={(pickedId) => {
                      setTautanPejabatId(pickedId);
                      const foundOff = officials.find(
                        (o) => o.id_pejabat === pickedId
                      );
                      if (foundOff && !editUserId) {
                        setNamaPetugas(foundOff.nama_pejabat);
                      }
                    }}
                    options={officials.map((o) => ({
                      value: o.id_pejabat,
                      label: o.nama_pejabat,
                      description: o.jabatan,
                      badge: o.id_pejabat,
                      keywords: `${o.id_pejabat} ${o.nama_pejabat} ${o.jabatan}`,
                    }))}
                  />
                </div>
              )}

              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-[#292524]">
                  Nama Akun / Petugas <span className="text-[#B91C1C]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={namaPetugas}
                  onChange={(e) => setNamaPetugas(e.target.value)}
                  placeholder="Contoh: WINDARTO M. BAHUA / Front Office 1"
                  className="sigap-input text-xs"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-[#292524]">
                  PIN Akses (Min. 6 Digit){' '}
                  {editUserId ? (
                    <span className="text-[#78716C] font-normal">
                      (Kosongkan jika tidak ganti PIN)
                    </span>
                  ) : (
                    <span className="text-[#B91C1C]">*</span>
                  )}
                </label>
                <input
                  type="password"
                  required={!editUserId}
                  minLength={editUserId && !pinPetugas ? undefined : 6}
                  maxLength={12}
                  value={pinPetugas}
                  onChange={(e) => setPinPetugas(e.target.value)}
                  placeholder={
                    editUserId
                      ? 'Biarkan kosong untuk PIN lama'
                      : 'Contoh: 556677'
                  }
                  className="sigap-input text-xs"
                />
              </div>

              <div className="sm:col-span-2 space-y-1">
                <label className="block text-[11px] font-semibold text-[#292524]">
                  Telegram Chat ID{' '}
                  <span className="text-[#78716C] font-normal">
                    (Opsional — agar notifikasi tamu langsung berbunyi di HP akun ini)
                  </span>
                </label>
                <input
                  type="text"
                  value={telegramChatId}
                  onChange={(e) => setTelegramChatId(e.target.value)}
                  placeholder="Contoh: 123456789 (atau -1001234567890 untuk grup)"
                  className="sigap-input text-xs bg-white"
                />
                <p className="text-[11px] text-[#78716C]">
                  Pimpinan cukup menekan <strong>Start</strong> pada bot SIGAP TAMU
                  (jika fitur <em>Balasan /start</em> sudah aktif di bawah), bot akan
                  otomatis membalas angka <strong>Chat ID</strong> mereka untuk dikirim
                  ke Super Admin.
                </p>
              </div>
            </div>

            {editUserId && (
              <label className="inline-flex items-center gap-2 text-xs text-[#292524] cursor-pointer">
                <input
                  type="checkbox"
                  checked={statusAktifUser}
                  onChange={(e) => setStatusAktifUser(e.target.checked)}
                  className="accent-[#7F1D1D]"
                />
                <span>Akun Aktif (dapat digunakan untuk masuk ke Panel Internal)</span>
              </label>
            )}

            {userMsg && (
              <p className="text-xs text-[#15803D] inline-flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{userMsg}</span>
              </p>
            )}
            {userErr && <p className="text-xs text-[#B91C1C]">{userErr}</p>}

            <div className="flex justify-end gap-2">
              {editUserId && (
                <button
                  type="button"
                  onClick={resetUserForm}
                  className="sigap-btn-secondary text-xs py-1.5 px-3"
                >
                  Batal
                </button>
              )}
              <button
                type="submit"
                disabled={savingUser}
                className="sigap-btn-primary text-xs py-1.5 px-3.5"
              >
                {savingUser ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <UserPlus className="w-3.5 h-3.5" strokeWidth={1.75} />
                )}
                <span>
                  {editUserId ? 'Simpan Perubahan Akun' : 'Simpan Akun Baru'}
                </span>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Pengaturan Notifikasi Bot Telegram 24/7 (Khusus Super Admin) */}
      {currentRole === 'SUPER_ADMIN' && (
        <section className="sigap-card p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="font-heading text-base font-bold text-[#1C1917] inline-flex items-center gap-2">
                <BellRing className="w-4 h-4 text-[#7F1D1D]" strokeWidth={1.75} />
                <span>Notifikasi Bot Telegram (Aktif 24/7)</span>
              </h2>
              <p className="text-xs text-[#57534E] mt-0.5">
                Server Google Apps Script mengirim pemberitahuan langsung ke Telegram
                pejabat tujuan, Sekretaris, dan Front Office setiap kali ada{' '}
                <strong>Rencana Kunjungan</strong> maupun <strong>Daftar Hadir</strong> baru —
                meskipun kantor tutup atau aplikasi sedang tidak dibuka.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${
                  tgConfig?.configured
                    ? 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]'
                    : 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    tgConfig?.configured ? 'bg-[#15803D]' : 'bg-[#B45309]'
                  }`}
                />
                <span>
                  {tgConfig?.configured
                    ? `Bot Aktif${tgConfig.bot_username ? ` (@${tgConfig.bot_username})` : ''}`
                    : 'Belum Diatur'}
                </span>
              </span>
              {tgConfig?.configured && (
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                    tgConfig.webhook_active
                      ? 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]'
                      : 'bg-[#FAF9F6] text-[#78716C] border-[#E7E5E4]'
                  }`}
                >
                  <span>
                    {tgConfig.webhook_active
                      ? 'Interaktif & /start: Aktif'
                      : 'Interaktif & /start: Belum Aktif'}
                  </span>
                </span>
              )}
              {tgConfig?.configured && (
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                    tgConfig.ai_configured
                      ? 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]'
                      : 'bg-[#FAF9F6] text-[#78716C] border-[#E7E5E4]'
                  }`}
                >
                  <span>
                    {tgConfig.ai_configured
                      ? `Asisten AI: Aktif`
                      : 'Asisten AI: Belum Diatur'}
                  </span>
                </span>
              )}
            </div>
          </div>

          <div className="rounded-lg border border-[#E7E5E4] bg-[#FAF9F6] p-3.5 text-[11.5px] text-[#44403C] space-y-1">
            <p className="font-bold text-[#7F1D1D]">
              Cara Cepat Mengaktifkan (Gratis 100%):
            </p>
            <ol className="list-decimal pl-4 space-y-0.5">
              <li>
                Buka Telegram, cari <strong>@BotFather</strong>, kirim perintah{' '}
                <code>/newbot</code>, lalu salin <strong>Token Bot</strong>.
              </li>
              <li>
                Tempel Token Bot &amp; pastikan <strong>URL Aplikasi Publik</strong> sesuai
                alamat Vercel Anda, lalu klik <strong>Simpan Pengaturan Telegram</strong>.
              </li>
              <li>
                Klik <strong>Aktifkan Balasan /start</strong> agar pimpinan dapat memakai{' '}
                <strong>menu interaktif <code>/menu</code></strong>, tombol{' '}
                <strong>Setujui / Jadwalkan Ulang / Ubah Status</strong> langsung dari
                Telegram, serta balasan Chat ID otomatis.
              </li>
              <li>
                <em>(Opsional)</em> Isi <strong>Gemini API Key</strong> gratis dari{' '}
                <code>aistudio.google.com/apikey</code> agar bot juga bisa diajak
                tanya-jawab bahasa alami (bersifat baca-saja &amp; sesuai hak akses akun).
              </li>
            </ol>
          </div>

          <form onSubmit={handleSaveTelegram} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2 space-y-1">
                <label className="block text-[11px] font-semibold text-[#292524]">
                  Token Bot Telegram (dari @BotFather)
                </label>
                <input
                  type="password"
                  value={tgTokenInput}
                  onChange={(e) => setTgTokenInput(e.target.value)}
                  placeholder={
                    tgConfig?.configured
                      ? 'Token sudah tersimpan — biarkan kosong jika tidak diganti'
                      : 'Contoh: 7123456789:AAHxxxxxxxxxxxxxxxxxxxxxxxxxxxxx'
                  }
                  className="sigap-input text-xs"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-[#292524]">
                  Chat ID Grup Internal Cadangan{' '}
                  <span className="text-[#78716C] font-normal">(Opsional)</span>
                </label>
                <input
                  type="text"
                  value={tgDefaultChatInput}
                  onChange={(e) => setTgDefaultChatInput(e.target.value)}
                  placeholder="Contoh: -1001234567890"
                  className="sigap-input text-xs"
                />
                <p className="text-[11px] text-[#78716C]">
                  Akun tertaut Telegram saat ini:{' '}
                  <strong>{tgConfig?.linked_users_count ?? 0} akun</strong>.
                </p>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-[#292524]">
                  URL Aplikasi Publik (untuk tombol di pesan Telegram)
                </label>
                <input
                  type="url"
                  value={tgAppUrlInput}
                  onChange={(e) => setTgAppUrlInput(e.target.value)}
                  placeholder="https://sigap-tamu.vercel.app"
                  className="sigap-input text-xs"
                />
              </div>

              <div className="sm:col-span-2 space-y-1 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-[11px] font-semibold text-[#292524]">
                    Gemini API Key — Asisten Tanya-Jawab AI{' '}
                    <span className="text-[#78716C] font-normal">(Opsional, gratis dari Google AI Studio)</span>
                  </label>
                  {tgConfig?.ai_configured && (
                    <button
                      type="button"
                      disabled={savingTg}
                      onClick={() => {
                        setSavingTg(true);
                        setTgMsg(null);
                        setTgErr(null);
                        void saveTelegramConfig({ token, clear_ai_key: true })
                          .then((res) => {
                            setTgConfig(res.data);
                            setTgAiKeyInput('');
                            setTgMsg('Gemini API Key telah dilepas.');
                          })
                          .catch((err) => {
                            setTgErr(err instanceof Error ? err.message : 'Gagal melepas key AI.');
                          })
                          .finally(() => setSavingTg(false));
                      }}
                      className="text-[11px] font-semibold text-[#B91C1C] hover:underline cursor-pointer"
                    >
                      Lepas Key AI
                    </button>
                  )}
                </div>
                <input
                  type="password"
                  value={tgAiKeyInput}
                  onChange={(e) => setTgAiKeyInput(e.target.value)}
                  placeholder={
                    tgConfig?.ai_configured
                      ? `Key AI tersimpan (${tgConfig.ai_model && tgConfig.ai_model !== 'auto-flash' ? tgConfig.ai_model : 'otomatis model Flash terbaru'}) — biarkan kosong jika tidak diganti`
                      : 'Tempel Gemini API Key di sini (disimpan aman di Script Properties GAS)'
                  }
                  className="sigap-input text-xs"
                />
              </div>
            </div>

            {tgMsg && (
              <p className="text-xs text-[#15803D] inline-flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                <span>{tgMsg}</span>
              </p>
            )}
            {tgErr && <p className="text-xs text-[#B91C1C]">{tgErr}</p>}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E7E5E4]">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={tgTestChatInput}
                  onChange={(e) => setTgTestChatInput(e.target.value)}
                  placeholder="Chat ID uji coba (opsional)"
                  className="sigap-input text-xs w-48"
                />
                <button
                  type="button"
                  disabled={testingTg || !tgConfig?.configured}
                  onClick={() => void handleTestTelegram()}
                  className="sigap-btn-secondary text-xs py-1.5 px-3"
                >
                  {testingTg ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5 text-[#15803D]" strokeWidth={1.75} />
                  )}
                  <span>Kirim Uji Coba</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {tgConfig?.configured && (
                  <button
                    type="button"
                    disabled={togglingWebhook || savingTg}
                    onClick={() => void handleToggleWebhook(!tgConfig.webhook_active)}
                    className={`sigap-btn-secondary text-xs py-1.5 px-3 ${
                      tgConfig.webhook_active
                        ? 'text-[#B45309] border-[#FDE68A] hover:bg-[#FFFBEB]'
                        : 'text-[#15803D] border-[#BBF7D0] hover:bg-[#F0FDF4]'
                    }`}
                  >
                    {togglingWebhook && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    )}
                    <span>
                      {tgConfig.webhook_active
                        ? 'Matikan Balasan /start'
                        : 'Aktifkan Balasan /start'}
                    </span>
                  </button>
                )}
                {tgConfig?.configured && (
                  <button
                    type="button"
                    disabled={savingTg || togglingWebhook}
                    onClick={() => void handleDisconnectTelegram()}
                    className="sigap-btn-secondary text-xs py-1.5 px-3 text-[#B91C1C] border-[#FECACA] hover:bg-[#FEF2F2]"
                  >
                    Putuskan Bot
                  </button>
                )}
                <button
                  type="submit"
                  disabled={savingTg || togglingWebhook}
                  className="sigap-btn-primary text-xs py-1.5 px-3.5"
                >
                  {savingTg ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <BellRing className="w-3.5 h-3.5" strokeWidth={1.75} />
                  )}
                  <span>Simpan Pengaturan Telegram</span>
                </button>
              </div>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
