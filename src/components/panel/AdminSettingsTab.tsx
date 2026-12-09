'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  Plus,
  Trash2,
  UserPlus,
} from 'lucide-react';
import {
  fetchUsersInternal,
  manageInternalUser,
  manageOfficial,
} from '@/lib/gas-api';
import { ROLE_LABELS } from '@/lib/formatters';
import type {
  InternalRole,
  InternalUser,
  OfficialRecord,
} from '@/types/sigap';

interface AdminSettingsTabProps {
  token: string;
  currentRole: InternalRole;
  officials: OfficialRecord[];
  onRefresh: () => void;
}

export function AdminSettingsTab({
  token,
  currentRole,
  officials,
  onRefresh,
}: AdminSettingsTabProps) {
  const [editId, setEditId] = useState('');
  const [namaPejabat, setNamaPejabat] = useState('');
  const [jabatan, setJabatan] = useState('');
  const [savingOfficial, setSavingOfficial] = useState(false);
  const [officialMsg, setOfficialMsg] = useState<string | null>(null);
  const [officialErr, setOfficialErr] = useState<string | null>(null);

  const [users, setUsers] = useState<InternalUser[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [namaPetugas, setNamaPetugas] = useState('');
  const [rolePetugas, setRolePetugas] = useState<InternalRole>('RESEPSIONIS');
  const [pinPetugas, setPinPetugas] = useState('');
  const [savingUser, setSavingUser] = useState(false);
  const [userMsg, setUserMsg] = useState<string | null>(null);
  const [userErr, setUserErr] = useState<string | null>(null);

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

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const handleSaveOfficial = async (e: FormEvent) => {
    e.preventDefault();
    setSavingOfficial(true);
    setOfficialMsg(null);
    setOfficialErr(null);
    try {
      await manageOfficial({
        token,
        mode: 'upsert',
        id_pejabat: editId || undefined,
        nama_pejabat: namaPejabat.trim(),
        jabatan: jabatan.trim(),
      });
      setEditId('');
      setNamaPejabat('');
      setJabatan('');
      setOfficialMsg('Daftar pejabat tujuan berhasil diperbarui.');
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
      setOfficialMsg(`Data pejabat ${idPejabat} berhasil dihapus.`);
      onRefresh();
    } catch (err) {
      setOfficialErr(
        err instanceof Error ? err.message : 'Gagal menghapus data pejabat.'
      );
    }
  };

  const handleAddUser = async (e: FormEvent) => {
    e.preventDefault();
    setSavingUser(true);
    setUserMsg(null);
    setUserErr(null);
    try {
      await manageInternalUser({
        token,
        nama_petugas: namaPetugas.trim(),
        role: rolePetugas,
        pin_akses: pinPetugas.trim(),
        status_aktif: true,
      });
      setNamaPetugas('');
      setPinPetugas('');
      setUserMsg('Akun petugas internal berhasil ditambahkan.');
      void loadUsers();
    } catch (err) {
      setUserErr(
        err instanceof Error ? err.message : 'Gagal menyimpan akun internal.'
      );
    } finally {
      setSavingUser(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Kelola Daftar Pejabat / Bidang Tujuan */}
      <section className="sigap-card p-5 space-y-4">
        <div>
          <h2 className="font-heading text-base font-bold text-[#1C1917]">
            Kelola Daftar Pejabat &amp; Bidang Tujuan Kunjungan
          </h2>
          <p className="text-xs text-[#57534E] mt-0.5">
            Daftar di bawah ini muncul pada pilihan &ldquo;Tujuan Kunjungan&rdquo; di
            formulir buku tamu serta menu pengalihan disposisi.
          </p>
        </div>

        <div className="divide-y divide-[#E7E5E4] border border-[#E7E5E4] rounded-lg overflow-hidden">
          {officials.map((off) => (
            <div
              key={off.id_pejabat}
              className="p-3.5 bg-white flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#FAF9F6] border border-[#E7E5E4] text-[#7F1D1D]">
                    {off.id_pejabat}
                  </span>
                  <span className="text-sm font-semibold text-[#1C1917]">
                    {off.nama_pejabat}
                  </span>
                </div>
                <p className="text-xs text-[#57534E] mt-0.5">{off.jabatan}</p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditId(off.id_pejabat);
                    setNamaPejabat(off.nama_pejabat);
                    setJabatan(off.jabatan);
                  }}
                  className="sigap-btn-secondary text-xs py-1 px-2.5"
                >
                  Ubah
                </button>
                {off.id_pejabat.toUpperCase() !== 'PIM-01' && (
                  <button
                    type="button"
                    onClick={() => void handleDeleteOfficial(off.id_pejabat)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Hapus</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <form
          onSubmit={handleSaveOfficial}
          className="rounded-lg bg-[#FAF9F6] border border-[#E7E5E4] p-4 space-y-3"
        >
          <p className="text-xs font-bold text-[#1C1917]">
            {editId ? `Ubah Data Pejabat (${editId})` : 'Tambah Pejabat / Bidang Baru'}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={namaPejabat}
              onChange={(e) => setNamaPejabat(e.target.value)}
              placeholder="Nama Pejabat / Gelar (contoh: Dr. H. Ahmad Fauzi, M.Si.)"
              className="sigap-input text-xs"
            />
            <input
              type="text"
              required
              value={jabatan}
              onChange={(e) => setJabatan(e.target.value)}
              placeholder="Jabatan / Bidang (contoh: Kepala Bidang Perencanaan)"
              className="sigap-input text-xs"
            />
          </div>

          {officialMsg && (
            <p className="text-xs text-[#15803D] inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>{officialMsg}</span>
            </p>
          )}
          {officialErr && <p className="text-xs text-[#B91C1C]">{officialErr}</p>}

          <div className="flex justify-end gap-2">
            {editId && (
              <button
                type="button"
                onClick={() => {
                  setEditId('');
                  setNamaPejabat('');
                  setJabatan('');
                }}
                className="sigap-btn-secondary text-xs py-1.5 px-3"
              >
                Batal Ubah
              </button>
            )}
            <button
              type="submit"
              disabled={savingOfficial}
              className="sigap-btn-primary text-xs py-1.5 px-3.5"
            >
              {savingOfficial ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
              )}
              <span>{editId ? 'Simpan Perubahan' : 'Tambah Pejabat'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Kelola Akun Internal (Khusus Super Admin) */}
      {currentRole === 'SUPER_ADMIN' && (
        <section className="sigap-card p-5 space-y-4">
          <div>
            <h2 className="font-heading text-base font-bold text-[#1C1917]">
              Kelola Akun &amp; PIN Petugas Internal
            </h2>
            <p className="text-xs text-[#57534E] mt-0.5">
              PIN disimpan dalam bentuk hash SHA-256 pada sheet USERS_INTERNAL.
            </p>
          </div>

          {loadingUsers ? (
            <p className="text-xs text-[#78716C]">Memuat daftar akun internal...</p>
          ) : (
            <div className="divide-y divide-[#E7E5E4] border border-[#E7E5E4] rounded-lg overflow-hidden">
              {users.map((u) => (
                <div
                  key={u.user_id}
                  className="p-3 bg-white flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <span className="font-bold text-[#7F1D1D] mr-2">
                      {u.user_id}
                    </span>
                    <span className="font-semibold text-[#1C1917]">
                      {u.nama_petugas}
                    </span>
                    <span className="ml-2 px-2 py-0.5 rounded bg-[#FAF9F6] border border-[#E7E5E4] text-[#57534E]">
                      {ROLE_LABELS[u.role] || u.role}
                    </span>
                  </div>
                  <span
                    className={`font-semibold ${
                      u.status_aktif ? 'text-[#15803D]' : 'text-[#78716C]'
                    }`}
                  >
                    {u.status_aktif ? 'Aktif' : 'Nonaktif'}
                  </span>
                </div>
              ))}
            </div>
          )}

          <form
            onSubmit={handleAddUser}
            className="rounded-lg bg-[#FAF9F6] border border-[#E7E5E4] p-4 space-y-3"
          >
            <p className="text-xs font-bold text-[#1C1917]">
              Tambah Akun Petugas Baru
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={namaPetugas}
                onChange={(e) => setNamaPetugas(e.target.value)}
                placeholder="Nama Petugas"
                className="sigap-input text-xs"
              />
              <select
                value={rolePetugas}
                onChange={(e) => setRolePetugas(e.target.value as InternalRole)}
                className="sigap-input text-xs bg-white"
              >
                <option value="RESEPSIONIS">Resepsionis / Meja Depan</option>
                <option value="SEKRETARIS">Sekretaris / Ajudan</option>
                <option value="PIMPINAN">Pimpinan Instansi</option>
                <option value="SUPER_ADMIN">Super Admin</option>
              </select>
              <input
                type="password"
                required
                minLength={6}
                maxLength={12}
                value={pinPetugas}
                onChange={(e) => setPinPetugas(e.target.value)}
                placeholder="PIN Akses (min. 6 digit)"
                className="sigap-input text-xs"
              />
            </div>

            {userMsg && (
              <p className="text-xs text-[#15803D] inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{userMsg}</span>
              </p>
            )}
            {userErr && <p className="text-xs text-[#B91C1C]">{userErr}</p>}

            <div className="flex justify-end">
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
                <span>Simpan Akun Baru</span>
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
