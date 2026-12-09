export type LeaderPresenceStatus =
  | 'ADA_DI_KANTOR'
  | 'SEDANG_RAPAT'
  | 'DINAS_LUAR'
  | 'TIDAK_DI_TEMPAT';

export type VisitCategory =
  | 'AUDIENSI_PIMPINAN'
  | 'KOORDINASI_DINAS'
  | 'LAYANAN_ADMINISTRASI'
  | 'LAINNYA';

export type VisitStatus =
  | 'MENUNGGU_KONFIRMASI'
  | 'DISETUJUI_MASUK'
  | 'DIALIHKAN'
  | 'DITOLAK_JADWAL_ULANG'
  | 'SELESAI';

export type InternalRole =
  | 'PIMPINAN'
  | 'SEKRETARIS'
  | 'RESEPSIONIS'
  | 'SUPER_ADMIN';

export interface OfficialRecord {
  id_pejabat: string;
  nama_pejabat: string;
  jabatan: string;
  status_kehadiran: LeaderPresenceStatus;
  keterangan_publik: string;
  terakhir_diperbarui: string;
  diperbarui_oleh: string;
}

export interface PublicStatusResponse {
  pimpinan: OfficialRecord | null;
  daftar_pejabat: OfficialRecord[];
  ringkasan_hari_ini: {
    tanggal: string;
    total_tamu: number;
    menunggu_konfirmasi: number;
    sedang_bertamu: number;
  };
  waktu_server: string;
}

export interface PublicTicketRecord {
  kode_tiket: string;
  waktu_masuk: string;
  waktu_keluar: string;
  nama_tamu: string;
  nik_tersamarkan: string;
  asal_instansi: string;
  whatsapp_tersamarkan: string;
  tujuan_pejabat: string;
  kategori_keperluan: VisitCategory;
  maksud_tujuan: string;
  jumlah_rombongan: number;
  url_foto_swafoto: string;
  drive_file_id: string;
  skor_deteksi_wajah: number;
  status_kunjungan: VisitStatus;
  catatan_pimpinan: string;
  rating_layanan: number | null;
}

export interface FullGuestRecord {
  kode_tiket: string;
  waktu_masuk: string;
  waktu_keluar: string;
  nama_tamu: string;
  nik_atau_identitas: string;
  asal_instansi: string;
  no_whatsapp: string;
  tujuan_pejabat: string;
  kategori_keperluan: VisitCategory;
  maksud_tujuan: string;
  jumlah_rombongan: number;
  url_foto_swafoto: string;
  drive_file_id: string;
  skor_deteksi_wajah: number;
  status_kunjungan: VisitStatus;
  catatan_pimpinan: string;
  rating_layanan: number | string;
}

export interface InternalUser {
  user_id: string;
  nama_petugas: string;
  role: InternalRole;
  status_aktif?: boolean;
}

export interface LoginResponse {
  user: InternalUser;
  token: string;
  expires_in_hours: number;
}

export interface DashboardStats {
  total_semua: number;
  total_hari_ini: number;
  total_bulan_ini: number;
  menunggu_hari_ini: number;
  sedang_bertamu_hari_ini: number;
  dialihkan_hari_ini: number;
  selesai_hari_ini: number;
  rata_rata_rating: number;
  jumlah_penilaian: number;
  rata_rata_durasi_menit: number;
  per_kategori: Record<VisitCategory, number>;
  tren_7_hari: Array<{
    tanggal: string;
    label: string;
    jumlah: number;
  }>;
}

export interface DashboardDataResponse {
  user: InternalUser;
  pimpinan: OfficialRecord | null;
  daftar_pejabat: OfficialRecord[];
  daftar_tamu: FullGuestRecord[];
  statistik: DashboardStats;
  waktu_server: string;
}

export interface SubmitGuestCheckInPayload {
  nama_tamu: string;
  nik_atau_identitas: string;
  asal_instansi: string;
  no_whatsapp: string;
  tujuan_pejabat: string;
  kategori_keperluan: VisitCategory;
  maksud_tujuan: string;
  jumlah_rombongan: number;
  foto_base64: string;
  skor_deteksi_wajah: number;
}

export interface GasEnvelope<T> {
  status: 'success' | 'error';
  message: string;
  data: T;
}
