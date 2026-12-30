import type {
  DashboardDataResponse,
  GasEnvelope,
  InternalRole,
  InternalUser,
  LeaderPresenceStatus,
  LoginResponse,
  OfficialRecord,
  PlannedVisitPublicRecord,
  PlannedVisitStatus,
  PublicStatusResponse,
  PublicSurveySummary,
  PublicTicketRecord,
  SubmitGuestCheckInPayload,
  SubmitPlannedVisitPayload,
  SubmitSurveyPayload,
  TelegramConfigStatus,
  VisitStatus,
} from '@/types/sigap';

export const DEFAULT_GAS_API_URL =
  'https://script.google.com/macros/s/AKfycbzdBKLCxgidgRLoKqDMWOv3-PK5SQm6Es8BGIghmfOYCiMjEuvfeKS2extjEebNEVuh6Q/exec';

export function getGasApiUrl(): string {
  const configured = process.env.NEXT_PUBLIC_GAS_API_URL?.trim();
  return configured || DEFAULT_GAS_API_URL;
}

/**
 * Mengirim permintaan POST ke Google Apps Script sesuai 05-API-SPEC.md:
 * Menggunakan Content-Type: text/plain;charset=utf-8 untuk menghindari preflight CORS OPTIONS.
 */
async function postGasAction<T>(
  action: string,
  payload: Record<string, unknown> = {}
): Promise<GasEnvelope<T>> {
  const url = getGasApiUrl();
  let response: Response;

  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({ action, payload }),
      redirect: 'follow',
      cache: 'no-store',
    });
  } catch {
    throw new Error(
      'Tidak dapat terhubung ke layanan server SIGAP TAMU. Mohon periksa koneksi internet Anda lalu coba kembali.'
    );
  }

  const rawText = await response.text();
  let parsed: GasEnvelope<T>;

  try {
    parsed = JSON.parse(rawText) as GasEnvelope<T>;
  } catch {
    throw new Error(
      'Server mengembalikan respons yang tidak dapat dibaca. Pastikan deployment Google Apps Script telah aktif dengan akses "Anyone".'
    );
  }

  if (!response.ok || parsed.status !== 'success') {
    throw new Error(
      parsed.message || 'Permintaan tidak dapat diproses saat ini. Mohon coba beberapa saat lagi.'
    );
  }

  return parsed;
}

export async function fetchPublicStatus(params?: {
  start_date?: string;
  end_date?: string;
}): Promise<GasEnvelope<PublicStatusResponse>> {
  return postGasAction<PublicStatusResponse>('getPublicStatus', {
    start_date: params?.start_date || '',
    end_date: params?.end_date || '',
  });
}

export async function submitGuestCheckIn(
  payload: SubmitGuestCheckInPayload
): Promise<GasEnvelope<PublicTicketRecord>> {
  return postGasAction<PublicTicketRecord>(
    'submitGuestCheckIn',
    payload as unknown as Record<string, unknown>
  );
}

export async function submitPlannedVisit(
  payload: SubmitPlannedVisitPayload
): Promise<GasEnvelope<PlannedVisitPublicRecord>> {
  return postGasAction<PlannedVisitPublicRecord>(
    'submitPlannedVisit',
    payload as unknown as Record<string, unknown>
  );
}

export async function lookupPlannedVisit(
  kodeRencana: string,
  verifikasiWa?: string
): Promise<GasEnvelope<PlannedVisitPublicRecord>> {
  return postGasAction<PlannedVisitPublicRecord>('lookupPlannedVisit', {
    kode_rencana: kodeRencana.trim().toUpperCase(),
    verifikasi_wa: verifikasiWa ? verifikasiWa.trim() : undefined,
  });
}

export async function findVisitsForSurvey(
  query: string
): Promise<GasEnvelope<{ kunjungan: PublicTicketRecord[] }>> {
  return postGasAction<{ kunjungan: PublicTicketRecord[] }>('findVisitsForSurvey', {
    query: query.trim(),
  });
}

export async function submitSurvey(
  payload: SubmitSurveyPayload
): Promise<GasEnvelope<{ id_survei: string; tiket: PublicTicketRecord }>> {
  return postGasAction<{ id_survei: string; tiket: PublicTicketRecord }>(
    'submitSurvey',
    payload as unknown as Record<string, unknown>
  );
}

export async function fetchPublicSurveySummary(): Promise<
  GasEnvelope<PublicSurveySummary>
> {
  return postGasAction<PublicSurveySummary>('getPublicSurveySummary', {});
}

export async function fetchTicketStatus(
  kodeTiket: string
): Promise<GasEnvelope<PublicTicketRecord>> {
  return postGasAction<PublicTicketRecord>('getTicketStatus', {
    kode_tiket: kodeTiket.trim().toUpperCase(),
  });
}

export async function submitGuestCheckout(
  kodeTiket: string,
  ratingLayanan?: number
): Promise<GasEnvelope<PublicTicketRecord>> {
  return postGasAction<PublicTicketRecord>('checkoutGuest', {
    kode_tiket: kodeTiket.trim().toUpperCase(),
    rating_layanan: ratingLayanan,
  });
}

export async function loginInternal(pin: string): Promise<GasEnvelope<LoginResponse>> {
  return postGasAction<LoginResponse>('loginInternal', { pin: pin.trim() });
}

export async function fetchDashboardData(
  token: string
): Promise<GasEnvelope<DashboardDataResponse>> {
  return postGasAction<DashboardDataResponse>('getDashboardData', { token });
}

export async function updateLeaderStatus(params: {
  token: string;
  id_pejabat?: string;
  status_kehadiran: LeaderPresenceStatus;
  keterangan_publik: string;
  tampil_dashboard?: boolean;
}): Promise<GasEnvelope<OfficialRecord>> {
  return postGasAction<OfficialRecord>('updateLeaderStatus', params);
}

export async function updateGuestDisposition(params: {
  token: string;
  kode_tiket: string;
  status_kunjungan: VisitStatus;
  catatan_pimpinan?: string;
  tujuan_pejabat?: string;
}): Promise<GasEnvelope<{ tiket: Record<string, unknown>; diperbarui_oleh: string }>> {
  return postGasAction('updateGuestDisposition', params);
}

export async function updatePlannedVisitStatus(params: {
  token: string;
  kode_rencana: string;
  status_rencana: PlannedVisitStatus;
  catatan_petugas?: string;
  tujuan_pejabat?: string;
}): Promise<GasEnvelope<{ kode_rencana: string; status_rencana: PlannedVisitStatus }>> {
  return postGasAction('updatePlannedVisitStatus', params);
}

export async function deleteGuestVisit(params: {
  token: string;
  kode_tiket: string;
  hapus_survei?: boolean;
}): Promise<
  GasEnvelope<{
    deleted_ticket: string;
    photo_deleted: boolean;
    surveys_deleted: number;
  }>
> {
  return postGasAction('deleteGuestVisit', params);
}

export async function deletePlannedVisit(params: {
  token: string;
  kode_rencana: string;
}): Promise<GasEnvelope<{ deleted_plan: string }>> {
  return postGasAction('deletePlannedVisit', params);
}

export async function manageOfficial(params: {
  token: string;
  mode?: 'upsert' | 'delete';
  id_pejabat?: string;
  nama_pejabat?: string;
  jabatan?: string;
  status_kehadiran?: LeaderPresenceStatus;
  keterangan_publik?: string;
  nip_pejabat?: string;
  fungsi_tupoksi?: string;
  url_foto_pejabat?: string;
  foto_base64?: string;
  hapus_foto?: boolean;
  tampil_dashboard?: boolean;
  no_whatsapp_pejabat?: string;
}): Promise<GasEnvelope<OfficialRecord | { deleted: string }>> {
  return postGasAction('manageOfficial', params);
}

export async function fetchUsersInternal(
  token: string
): Promise<GasEnvelope<InternalUser[]>> {
  return postGasAction<InternalUser[]>('getUsersInternal', { token });
}

export async function manageInternalUser(params: {
  token: string;
  user_id?: string;
  nama_petugas: string;
  role: InternalRole;
  pin_akses?: string;
  status_aktif?: boolean;
  id_pejabat?: string;
  telegram_chat_id?: string;
}): Promise<GasEnvelope<InternalUser>> {
  return postGasAction<InternalUser>('manageInternalUser', params);
}

export async function fetchTelegramConfig(
  token: string
): Promise<GasEnvelope<TelegramConfigStatus>> {
  return postGasAction<TelegramConfigStatus>('getTelegramConfig', { token });
}

export async function saveTelegramConfig(params: {
  token: string;
  bot_token?: string;
  clear_token?: boolean;
  default_chat_id?: string;
  app_url?: string;
  gemini_api_key?: string;
  clear_ai_key?: boolean;
}): Promise<GasEnvelope<TelegramConfigStatus>> {
  return postGasAction<TelegramConfigStatus>('saveTelegramConfig', params);
}

export async function testTelegramNotification(params: {
  token: string;
  chat_id?: string;
}): Promise<GasEnvelope<{ sent: boolean; chat_id: string }>> {
  return postGasAction('testTelegramNotification', params);
}

export async function setupTelegramWebhook(params: {
  token: string;
  app_url?: string;
}): Promise<GasEnvelope<TelegramConfigStatus>> {
  return postGasAction<TelegramConfigStatus>('setupTelegramWebhook', params);
}

export async function removeTelegramWebhook(
  token: string
): Promise<GasEnvelope<TelegramConfigStatus>> {
  return postGasAction<TelegramConfigStatus>('removeTelegramWebhook', { token });
}

export async function changeOwnPin(params: {
  token: string;
  pin_lama: string;
  pin_baru: string;
  konfirmasi_pin?: string;
}): Promise<
  GasEnvelope<{
    user_id: string;
    nama_petugas: string;
    updated_at: string;
    token?: string;
  }>
> {
  return postGasAction('changeOwnPin', params);
}
