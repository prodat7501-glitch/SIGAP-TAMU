import type {
  InternalRole,
  LeaderPresenceStatus,
  VisitStatus,
} from '@/types/sigap';

export const LEADER_STATUS_META: Record<
  LeaderPresenceStatus,
  {
    label: string;
    shortLabel: string;
    defaultDescription: string;
    dotColor: string;
    badgeBg: string;
    badgeText: string;
    badgeBorder: string;
    bannerBg: string;
    bannerBorder: string;
    bannerAccent: string;
  }
> = {
  ADA_DI_KANTOR: {
    label: 'Ada',
    shortLabel: 'Ada',
    defaultDescription:
      'Pimpinan saat ini berada di kantor dan dapat menerima tamu.',
    dotColor: 'bg-[#15803D]',
    badgeBg: 'bg-[#F0FDF4]',
    badgeText: 'text-[#15803D]',
    badgeBorder: 'border-[#BBF7D0]',
    bannerBg: 'bg-[#FFFFFF]',
    bannerBorder: 'border-[#E7E5E4]',
    bannerAccent: 'border-l-[#15803D]',
  },
  SEDANG_RAPAT: {
    label: 'Sedang Rapat / Terbatas',
    shortLabel: 'Sedang Rapat',
    defaultDescription:
      'Pimpinan sedang mengikuti rapat. Permohonan Anda tetap dicatat dan akan diteruskan setelah rapat selesai.',
    dotColor: 'bg-[#B45309]',
    badgeBg: 'bg-[#FFFBEB]',
    badgeText: 'text-[#B45309]',
    badgeBorder: 'border-[#FDE68A]',
    bannerBg: 'bg-[#FFFBEB]',
    bannerBorder: 'border-[#FDE68A]',
    bannerAccent: 'border-l-[#B45309]',
  },
  DINAS_LUAR: {
    label: 'Dinas Luar',
    shortLabel: 'Dinas Luar',
    defaultDescription:
      'Pimpinan sedang melaksanakan dinas luar. Kunjungan dapat diarahkan ke sekretariat.',
    dotColor: 'bg-[#B91C1C]',
    badgeBg: 'bg-[#FEF2F2]',
    badgeText: 'text-[#B91C1C]',
    badgeBorder: 'border-[#FECACA]',
    bannerBg: 'bg-[#FEF2F2]',
    bannerBorder: 'border-[#FECACA]',
    bannerAccent: 'border-l-[#B91C1C]',
  },
  TIDAK_DI_TEMPAT: {
    label: 'Tidak di Tempat',
    shortLabel: 'Tidak di Tempat',
    defaultDescription:
      'Pimpinan sedang tidak berada di tempat. Kunjungan dapat diarahkan ke pejabat yang mewakili.',
    dotColor: 'bg-[#B91C1C]',
    badgeBg: 'bg-[#FEF2F2]',
    badgeText: 'text-[#B91C1C]',
    badgeBorder: 'border-[#FECACA]',
    bannerBg: 'bg-[#FEF2F2]',
    bannerBorder: 'border-[#FECACA]',
    bannerAccent: 'border-l-[#B91C1C]',
  },
};

export const VISIT_STATUS_META: Record<
  VisitStatus,
  {
    label: string;
    description: string;
    badgeBg: string;
    badgeText: string;
    badgeBorder: string;
  }
> = {
  MENUNGGU_KONFIRMASI: {
    label: 'Menunggu Konfirmasi',
    description:
      'Permohonan kunjungan Anda sedang menunggu arahan dari pimpinan atau petugas meja depan.',
    badgeBg: 'bg-[#FFFBEB]',
    badgeText: 'text-[#B45309]',
    badgeBorder: 'border-[#FDE68A]',
  },
  DISETUJUI_MASUK: {
    label: 'Silakan Masuk (Disetujui)',
    description:
      'Kunjungan Anda telah disetujui. Silakan menuju ruang tamu atau ruang pejabat tujuan.',
    badgeBg: 'bg-[#F0FDF4]',
    badgeText: 'text-[#15803D]',
    badgeBorder: 'border-[#BBF7D0]',
  },
  DIALIHKAN: {
    label: 'Dialihkan ke Pejabat Terkait',
    description:
      'Kunjungan Anda diarahkan ke pejabat atau bidang perwakilan sesuai catatan disposisi.',
    badgeBg: 'bg-[#FDF2F2]',
    badgeText: 'text-[#7F1D1D]',
    badgeBorder: 'border-[#F8D7DA]',
  },
  DITOLAK_JADWAL_ULANG: {
    label: 'Dijadwalkan Ulang',
    description:
      'Pejabat tujuan belum dapat menerima kunjungan saat ini. Mohon periksa catatan penjadwalan ulang.',
    badgeBg: 'bg-[#FEF2F2]',
    badgeText: 'text-[#B91C1C]',
    badgeBorder: 'border-[#FECACA]',
  },
  SELESAI: {
    label: 'Selesai Kunjungan',
    description:
      'Kunjungan telah selesai tercatat. Terima kasih atas kehadiran Anda.',
    badgeBg: 'bg-[#F5F5F4]',
    badgeText: 'text-[#44403C]',
    badgeBorder: 'border-[#D6D3D1]',
  },
};

export const JENIS_KELAMIN_OPTIONS = ['Laki-laki', 'Perempuan'] as const;

export const GENERASI_USIA_OPTIONS = [
  { value: 'Gen Z', label: 'Gen Z (< 28 tahun • Lahir 1997–2012)' },
  { value: 'Milenial', label: 'Milenial (28–43 tahun • Lahir 1981–1996)' },
  { value: 'Gen X', label: 'Gen X (44–59 tahun • Lahir 1965–1980)' },
  {
    value: 'Baby Boomer / Lansia',
    label: 'Baby Boomer / Lansia (≥ 60 tahun • Lahir ≤ 1964)',
  },
] as const;

export const MAKSUD_KUNJUNGAN_OPTIONS = [
  'Permohonan Informasi',
  'Koordinasi Kelembagaan',
  'Konsultasi',
  'Pengajuan Permohonan Tertulis',
  'Penyampaian Surat Resmi',
  'Penyerahan Dokumen',
  'Pengambilan Dokumen',
  'Permintaan Data',
  'Pertemuan Audiensi',
  'Silaturahmi Institusional',
  'Lainnya',
] as const;

export const VISIT_CATEGORY_LABELS: Record<string, string> = {
  AUDIENSI_PIMPINAN: 'Pertemuan Audiensi',
  KOORDINASI_DINAS: 'Koordinasi Kelembagaan',
  LAYANAN_ADMINISTRASI: 'Permohonan Informasi',
  LAINNYA: 'Lainnya',
};

export function formatVisitCategory(raw?: string | null): string {
  const cleaned = String(raw || '').trim();
  if (!cleaned) return 'Lainnya';
  return VISIT_CATEGORY_LABELS[cleaned.toUpperCase()] || cleaned;
}

export const ROLE_LABELS: Record<InternalRole, string> = {
  PIMPINAN: 'Pimpinan / Komisioner',
  PEJABAT: 'Pejabat / Kasubbag',
  SEKRETARIS: 'Sekretaris Pimpinan',
  RESEPSIONIS: 'Front Office / Resepsionis',
  SUPER_ADMIN: 'Super Admin',
};

export function formatIndonesianDateTime(isoString?: string | null): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return String(isoString);

  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatIndonesianTime(isoString?: string | null): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return String(isoString);

  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDurationBetween(startIso?: string, endIso?: string): string {
  if (!startIso) return '—';
  const start = new Date(startIso).getTime();
  const end = endIso ? new Date(endIso).getTime() : Date.now();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return '—';

  const totalMinutes = Math.floor((end - start) / 60000);
  if (totalMinutes < 1) return 'Baru saja';
  if (totalMinutes < 60) return `${totalMinutes} menit`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours} jam ${mins} menit` : `${hours} jam`;
}

export function getDriveImageUrl(url?: string, fileId?: string): string {
  if (fileId) {
    return `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w640`;
  }
  return url || '';
}

export function formatWhatsAppLink(phone?: string): string {
  const digits = String(phone || '').replace(/[^0-9]/g, '');
  if (!digits) return '#';
  const normalized = digits.startsWith('0')
    ? `62${digits.slice(1)}`
    : digits.startsWith('8')
      ? `62${digits}`
      : digits;
  return `https://wa.me/${normalized}`;
}

export function normalizeWhatsAppInput(raw: string): string {
  return raw.replace(/[^0-9+\-\s]/g, '');
}
