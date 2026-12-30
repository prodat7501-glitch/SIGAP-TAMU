export type LeaderPresenceStatus =
  | 'ADA_DI_KANTOR'
  | 'SEDANG_RAPAT'
  | 'DINAS_LUAR'
  | 'TIDAK_DI_TEMPAT';

export type VisitCategory = string;

export type VisitStatus =
  | 'MENUNGGU_KONFIRMASI'
  | 'DISETUJUI_MASUK'
  | 'DIALIHKAN'
  | 'DITOLAK_JADWAL_ULANG'
  | 'SELESAI';

export type PlannedVisitStatus =
  | 'TERJADWAL'
  | 'DISETUJUI'
  | 'JADWAL_ULANG'
  | 'HADIR'
  | 'DIBATALKAN';

export type GuestType = 'EKSTERNAL' | 'INTERNAL';

export type InternalRole =
  | 'PIMPINAN'
  | 'PEJABAT'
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
  nip_pejabat?: string;
  fungsi_tupoksi?: string;
  url_foto_pejabat?: string;
  drive_foto_pejabat_id?: string;
  tampil_dashboard?: boolean;
  no_whatsapp_pejabat?: string;
}

export interface PublicDashboardStats {
  rentang_dari: string;
  rentang_sampai: string;
  total_kunjungan: number;
  jam_tersibuk: string;
  hari_tersibuk: string;
  pejabat_hadir: number;
  total_pejabat: number;
  rata_rata_survei: number;
  jumlah_responden_survei: number;
  tren_mingguan: Array<{
    minggu: string;
    label: string;
    jumlah: number;
  }>;
  per_kategori: Record<VisitCategory, number>;
  per_tujuan: Array<{
    tujuan: string;
    jumlah: number;
  }>;
  per_jam: Array<{
    jam: string;
    jumlah: number;
  }>;
  per_hari: Array<{
    hari: string;
    jumlah: number;
  }>;
}

export interface PublicStatusResponse {
  pimpinan: OfficialRecord | null;
  daftar_pejabat: OfficialRecord[];
  ringkasan_hari_ini: {
    tanggal: string;
    total_tamu: number;
    menunggu_konfirmasi: number;
    sedang_bertamu: number;
    rencana_hari_ini?: number;
    rencana_menunggu?: number;
  };
  statistik_publik?: PublicDashboardStats;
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

export interface PlannedVisitPublicRecord {
  kode_rencana: string;
  waktu_dibuat?: string;
  tanggal_rencana: string;
  jam_rencana: string;
  jenis_tamu: GuestType;
  nama_tamu: string;
  nik_atau_identitas?: string;
  nik_tersamarkan?: string;
  asal_instansi: string;
  whatsapp_tersamarkan?: string;
  no_whatsapp?: string;
  wa_terverifikasi?: boolean;
  tujuan_pejabat: string;
  kategori_keperluan: VisitCategory;
  maksud_tujuan: string;
  jumlah_rombongan: number;
  status_rencana: PlannedVisitStatus;
  catatan_petugas: string;
  jenis_kelamin?: string;
  generasi_usia?: string;
}

export interface FullPlannedVisitRecord extends PlannedVisitPublicRecord {
  nik_atau_identitas?: string;
  alamat?: string;
  email?: string;
  no_whatsapp: string;
}

export interface SurveyRecord {
  id_survei: string;
  waktu_survei: string;
  kode_tiket: string;
  nama_tamu: string;
  tujuan_pejabat: string;
  rating_utama: number;
  skor_keramahan: number;
  skor_kecepatan: number;
  skor_kenyamanan: number;
  skor_informasi: number;
  saran_masukan: string;
}

export interface PublicSurveyFeedbackItem {
  id: string;
  waktu_survei: string;
  rating_utama: number;
  saran_masukan: string;
  generasi_usia?: string;
}

export interface PublicSurveySummary {
  total_responden: number;
  nilai_rata_rata: number;
  skala_maksimal: number;
  tingkat_kepuasan: number;
  mutu_kode: string;
  mutu_label: string;
  periode_awal: string;
  periode_akhir: string;
  distribusi_bintang: Record<string, number>;
  per_jenis_kelamin?: {
    laki_laki: number;
    laki_laki_persen: number;
    perempuan: number;
    perempuan_persen: number;
  };
  per_generasi?: Array<{
    generasi: string;
    jumlah: number;
    persentase: number;
  }>;
  unsur_pelayanan: Array<{
    nomor: number;
    nama: string;
    skor: number;
    persentase: number;
  }>;
  saran_publik?: PublicSurveyFeedbackItem[];
  waktu_server: string;
}

export interface InternalUser {
  user_id: string;
  nama_petugas: string;
  role: InternalRole;
  status_aktif?: boolean;
  id_pejabat?: string;
  nama_pejabat_tertaut?: string;
  telegram_chat_id?: string;
}

export interface TelegramConfigStatus {
  configured: boolean;
  bot_username: string;
  default_chat_id: string;
  app_url: string;
  linked_users_count: number;
  webhook_active?: boolean;
  webhook_url?: string;
  ai_configured?: boolean;
  ai_model?: string;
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
  daftar_pejabat_kelola?: OfficialRecord[];
  daftar_tamu: FullGuestRecord[];
  daftar_rencana?: FullPlannedVisitRecord[];
  daftar_survei?: SurveyRecord[];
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
  kode_rencana?: string;
  jenis_kelamin?: string;
  generasi_usia?: string;
}

export interface SubmitPlannedVisitPayload {
  tanggal_rencana: string;
  jam_rencana: string;
  jenis_tamu: GuestType;
  nama_tamu: string;
  nik_atau_identitas?: string;
  asal_instansi: string;
  alamat?: string;
  no_whatsapp: string;
  email?: string;
  tujuan_pejabat: string;
  kategori_keperluan: VisitCategory;
  maksud_tujuan: string;
  jumlah_rombongan: number;
  jenis_kelamin?: string;
  generasi_usia?: string;
}

export interface SubmitSurveyPayload {
  kode_tiket: string;
  rating_utama: number;
  skor_keramahan: number;
  skor_kecepatan: number;
  skor_kenyamanan: number;
  skor_informasi: number;
  saran_masukan?: string;
}

export interface GasEnvelope<T> {
  status: 'success' | 'error';
  message: string;
  data: T;
}
