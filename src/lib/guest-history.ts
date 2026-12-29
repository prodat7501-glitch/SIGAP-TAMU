import {
  formatIndonesianDateTime,
  formatPlanDateIndo,
  PLAN_STATUS_META,
  VISIT_STATUS_META,
} from '@/lib/formatters';
import type { FullGuestRecord, FullPlannedVisitRecord } from '@/types/sigap';

export interface GuestHistoryEvent {
  id: string;
  type: 'KUNJUNGAN' | 'RENCANA';
  code: string;
  sortKey: string;
  dateLabel: string;
  tujuan: string;
  kategori: string;
  maksud: string;
  statusRaw: string;
  statusLabel: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  note: string;
  isReschedule: boolean;
  isAccepted: boolean;
  photoUrl?: string;
  driveFileId?: string;
}

export interface GuestHistorySummary {
  rescheduleCount: number;
  acceptedCount: number;
  totalPastInteractions: number;
  lastRescheduleDateLabel: string;
  lastRescheduleNote: string;
  lastAcceptedDateLabel: string;
  timeline: GuestHistoryEvent[];
}

export interface VisitorHistoryProfile {
  key: string;
  nama_tamu: string;
  asal_instansi: string;
  no_whatsapp: string;
  nik_atau_identitas: string;
  photoUrl?: string;
  driveFileId?: string;
  acceptedCount: number;
  rescheduleCount: number;
  totalEvents: number;
  latestDateLabel: string;
  latestSortKey: string;
  lastRescheduleDateLabel: string;
  lastRescheduleNote: string;
  lastAcceptedDateLabel: string;
  tujuanTerakhir: string;
  timeline: GuestHistoryEvent[];
}

function normalizePhoneKey(raw?: string): string {
  const digits = String(raw || '').replace(/[^0-9]/g, '');
  if (digits.length < 9) return '';
  let normalized = digits;
  if (normalized.startsWith('0')) {
    normalized = `62${normalized.slice(1)}`;
  } else if (normalized.startsWith('8')) {
    normalized = `62${normalized}`;
  }
  // Gunakan 10 digit terakhir agar 08xxx / +628xxx / 628xxx tetap cocok konsisten
  return normalized.length >= 10 ? normalized.slice(-10) : normalized;
}

function normalizeNikKey(raw?: string): string {
  const cleaned = String(raw || '')
    .replace(/\s+/g, '')
    .toUpperCase();
  return cleaned.length >= 8 ? cleaned : '';
}

function normalizeNameKey(raw?: string): string {
  const cleaned = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ');
  return cleaned.length >= 4 ? cleaned : '';
}

interface IdentityInput {
  nama_tamu?: string;
  no_whatsapp?: string;
  nik_atau_identitas?: string;
}

function isSameVisitor(a: IdentityInput, b: IdentityInput): boolean {
  const waA = normalizePhoneKey(a.no_whatsapp);
  const waB = normalizePhoneKey(b.no_whatsapp);
  if (waA && waB && waA === waB) return true;

  const nikA = normalizeNikKey(a.nik_atau_identitas);
  const nikB = normalizeNikKey(b.nik_atau_identitas);
  if (nikA && nikB && nikA === nikB) return true;

  // Fallback nama hanya bila keduanya sama persis (>= 5 karakter) agar meminimalkan salah cocok
  const nameA = normalizeNameKey(a.nama_tamu);
  const nameB = normalizeNameKey(b.nama_tamu);
  if (nameA && nameB && nameA.length >= 5 && nameA === nameB) {
    // Bila keduanya memiliki WA yang berbeda jelas, jangan samakan berdasarkan nama saja
    if (waA && waB && waA !== waB) return false;
    return true;
  }

  return false;
}

function buildGuestEvent(g: FullGuestRecord): GuestHistoryEvent {
  const meta =
    VISIT_STATUS_META[g.status_kunjungan] ||
    VISIT_STATUS_META.MENUNGGU_KONFIRMASI;
  const isReschedule = g.status_kunjungan === 'DITOLAK_JADWAL_ULANG';
  const isAccepted =
    g.status_kunjungan === 'DISETUJUI_MASUK' ||
    g.status_kunjungan === 'SELESAI';

  return {
    id: `g-${g.kode_tiket}`,
    type: 'KUNJUNGAN',
    code: g.kode_tiket,
    sortKey: g.waktu_masuk || '',
    dateLabel: g.waktu_masuk ? formatIndonesianDateTime(g.waktu_masuk) : '—',
    tujuan: g.tujuan_pejabat || '—',
    kategori: String(g.kategori_keperluan || ''),
    maksud: g.maksud_tujuan || '',
    statusRaw: g.status_kunjungan,
    statusLabel: meta.label,
    badgeBg: meta.badgeBg,
    badgeText: meta.badgeText,
    badgeBorder: meta.badgeBorder,
    note: g.catatan_pimpinan || '',
    isReschedule,
    isAccepted,
    photoUrl: g.url_foto_swafoto || undefined,
    driveFileId: g.drive_file_id || undefined,
  };
}

function buildPlanEvent(p: FullPlannedVisitRecord): GuestHistoryEvent {
  const meta =
    PLAN_STATUS_META[p.status_rencana] || PLAN_STATUS_META.TERJADWAL;
  const isReschedule = p.status_rencana === 'JADWAL_ULANG';
  const isAccepted = p.status_rencana === 'HADIR';
  const datePart = p.tanggal_rencana ? formatPlanDateIndo(p.tanggal_rencana) : '—';
  const sortKey =
    p.waktu_dibuat ||
    (p.tanggal_rencana ? `${p.tanggal_rencana}T00:00:00.000Z` : '');

  return {
    id: `p-${p.kode_rencana}`,
    type: 'RENCANA',
    code: p.kode_rencana,
    sortKey,
    dateLabel: p.jam_rencana ? `${datePart} • ${p.jam_rencana} WITA` : datePart,
    tujuan: p.tujuan_pejabat || '—',
    kategori: String(p.kategori_keperluan || ''),
    maksud: p.maksud_tujuan || '',
    statusRaw: p.status_rencana,
    statusLabel: meta.label,
    badgeBg: meta.badgeBg,
    badgeText: meta.badgeText,
    badgeBorder: meta.badgeBorder,
    note: p.catatan_petugas || '',
    isReschedule,
    isAccepted,
  };
}

export function getGuestHistorySummary(
  target: IdentityInput,
  allGuests: FullGuestRecord[],
  allPlans: FullPlannedVisitRecord[],
  excludeCode?: string
): GuestHistorySummary {
  const excludeUpper = String(excludeCode || '')
    .trim()
    .toUpperCase();

  const timeline: GuestHistoryEvent[] = [];

  for (const g of allGuests) {
    if (excludeUpper && String(g.kode_tiket || '').toUpperCase() === excludeUpper) {
      continue;
    }
    if (isSameVisitor(target, g)) {
      timeline.push(buildGuestEvent(g));
    }
  }

  for (const p of allPlans) {
    if (excludeUpper && String(p.kode_rencana || '').toUpperCase() === excludeUpper) {
      continue;
    }
    // Abaikan rencana yang sudah berubah menjadi check-in agar tidak terlihat ganda jika sudah ada tiket
    if (isSameVisitor(target, p)) {
      timeline.push(buildPlanEvent(p));
    }
  }

  timeline.sort((a, b) => String(b.sortKey).localeCompare(String(a.sortKey)));

  const rescheduled = timeline.filter((e) => e.isReschedule);
  const accepted = timeline.filter((e) => e.isAccepted);

  return {
    rescheduleCount: rescheduled.length,
    acceptedCount: accepted.length,
    totalPastInteractions: timeline.length,
    lastRescheduleDateLabel: rescheduled[0]?.dateLabel || '',
    lastRescheduleNote: rescheduled[0]?.note || '',
    lastAcceptedDateLabel: accepted[0]?.dateLabel || '',
    timeline,
  };
}

export function buildVisitorHistoryDirectory(
  allGuests: FullGuestRecord[],
  allPlans: FullPlannedVisitRecord[]
): VisitorHistoryProfile[] {
  const profiles: VisitorHistoryProfile[] = [];

  const getOrCreateProfile = (
    item: IdentityInput & { asal_instansi?: string; tujuan_pejabat?: string },
    sortKey: string
  ): VisitorHistoryProfile => {
    const existing = profiles.find((prof) => isSameVisitor(prof, item));
    if (existing) {
      if (!existing.no_whatsapp && item.no_whatsapp) {
        existing.no_whatsapp = item.no_whatsapp;
      }
      if (!existing.nik_atau_identitas && item.nik_atau_identitas) {
        existing.nik_atau_identitas = item.nik_atau_identitas;
      }
      if (!existing.asal_instansi && item.asal_instansi) {
        existing.asal_instansi = item.asal_instansi;
      }
      if (sortKey > existing.latestSortKey) {
        existing.latestSortKey = sortKey;
        if (item.nama_tamu) existing.nama_tamu = item.nama_tamu;
        if (item.asal_instansi) existing.asal_instansi = item.asal_instansi;
        if (item.tujuan_pejabat) existing.tujuanTerakhir = item.tujuan_pejabat;
      }
      return existing;
    }

    const waKey = normalizePhoneKey(item.no_whatsapp);
    const nikKey = normalizeNikKey(item.nik_atau_identitas);
    const nameKey = normalizeNameKey(item.nama_tamu);
    const profileKey = waKey
      ? `wa:${waKey}`
      : nikKey
        ? `nik:${nikKey}`
        : `name:${nameKey || profiles.length}`;

    const created: VisitorHistoryProfile = {
      key: profileKey,
      nama_tamu: item.nama_tamu || 'Tamu Tanpa Nama',
      asal_instansi: item.asal_instansi || '—',
      no_whatsapp: item.no_whatsapp || '',
      nik_atau_identitas: item.nik_atau_identitas || '',
      acceptedCount: 0,
      rescheduleCount: 0,
      totalEvents: 0,
      latestDateLabel: '',
      latestSortKey: sortKey,
      lastRescheduleDateLabel: '',
      lastRescheduleNote: '',
      lastAcceptedDateLabel: '',
      tujuanTerakhir: item.tujuan_pejabat || '—',
      timeline: [],
    };
    profiles.push(created);
    return created;
  };

  for (const g of allGuests) {
    const ev = buildGuestEvent(g);
    const prof = getOrCreateProfile(g, ev.sortKey);
    prof.timeline.push(ev);
    if (!prof.photoUrl && ev.photoUrl) {
      prof.photoUrl = ev.photoUrl;
      prof.driveFileId = ev.driveFileId;
    }
  }

  for (const p of allPlans) {
    const ev = buildPlanEvent(p);
    const prof = getOrCreateProfile(p, ev.sortKey);
    prof.timeline.push(ev);
  }

  for (const prof of profiles) {
    prof.timeline.sort((a, b) =>
      String(b.sortKey).localeCompare(String(a.sortKey))
    );
    const rescheduled = prof.timeline.filter((e) => e.isReschedule);
    const accepted = prof.timeline.filter((e) => e.isAccepted);
    prof.totalEvents = prof.timeline.length;
    prof.rescheduleCount = rescheduled.length;
    prof.acceptedCount = accepted.length;
    prof.latestDateLabel = prof.timeline[0]?.dateLabel || '—';
    prof.lastRescheduleDateLabel = rescheduled[0]?.dateLabel || '';
    prof.lastRescheduleNote = rescheduled[0]?.note || '';
    prof.lastAcceptedDateLabel = accepted[0]?.dateLabel || '';
  }

  // Prioritaskan yang pernah dijadwalkan ulang atau terbaru berinteraksi
  profiles.sort((a, b) =>
    String(b.latestSortKey).localeCompare(String(a.latestSortKey))
  );

  return profiles;
}
