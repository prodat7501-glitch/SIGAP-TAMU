/**
 * ============================================================================
 * SIGAP TAMU — Backend Google Apps Script (Code.gs)
 * Sistem Informasi Gerbang Administrasi Pelayanan Tamu
 * ============================================================================
 * Spesifikasi:
 * - Folder Penyimpanan Google Drive: 195nt60UsC7fRb-b387Pz3PIIlnkg9OEk
 * - Database: Google Sheets aktif (SpreadsheetApp.getActiveSpreadsheet())
 *   1. STATUS_PIMPINAN
 *   2. DATA_TAMU
 *   3. USERS_INTERNAL
 *   4. RENCANA_KUNJUNGAN
 *   5. SURVEI_KEPUASAN
 * - Endpoint Kontrak:
 *   POST dengan Content-Type: text/plain;charset=utf-8
 *   Body: JSON.stringify({ action: "...", payload: { ... } })
 *
 * CARA SETUP / UPDATE DI GOOGLE APPS SCRIPT:
 * 1. Tempel seluruh isi file ini ke Code.gs di proyek Google Apps Script
 *    yang terikat pada Google Spreadsheet database Anda, lalu Simpan (Ctrl+S).
 * 2. Jalankan fungsi `setupAwal()` sekali dari editor Apps Script untuk:
 *    - Membuat otomatis sheet yang belum ada beserta header & data awal
 *    - Mengotorisasi & menguji akses tulis ke folder Google Drive target
 * 3. Deploy -> Manage Deployments -> Edit (pensil) -> Version: New version
 *    - Execute as: Me
 *    - Who has access: Anyone
 * ============================================================================
 */

var CONFIG = {
  DRIVE_ROOT_FOLDER_ID: '195nt60UsC7fRb-b387Pz3PIIlnkg9OEk',
  TIMEZONE: 'Asia/Makassar',
  SHEETS: {
    STATUS_PIMPINAN: 'STATUS_PIMPINAN',
    DATA_TAMU: 'DATA_TAMU',
    USERS_INTERNAL: 'USERS_INTERNAL',
    RENCANA_KUNJUNGAN: 'RENCANA_KUNJUNGAN',
    SURVEI_KEPUASAN: 'SURVEI_KEPUASAN'
  },
  MIN_FACE_SCORE: 0.80,
  TOKEN_TTL_HOURS: 12,
  MAX_SELFIE_BASE64_LEN: 520000,
  MAX_OFFICIAL_BASE64_LEN: 950000,
  LOGIN_MAX_FAILS: 5,
  LOGIN_LOCK_SECONDS: 900,
  PUBLIC_WRITE_MAX_PER_5MIN: 30
};

var HEADERS = {
  STATUS_PIMPINAN: [
    'id_pejabat',
    'nama_pejabat',
    'jabatan',
    'status_kehadiran',
    'keterangan_publik',
    'terakhir_diperbarui',
    'diperbarui_oleh',
    'nip_pejabat',
    'fungsi_tupoksi',
    'url_foto_pejabat',
    'drive_foto_pejabat_id',
    'tampil_dashboard',
    'no_whatsapp_pejabat'
  ],
  DATA_TAMU: [
    'kode_tiket',
    'waktu_masuk',
    'waktu_keluar',
    'nama_tamu',
    'nik_atau_identitas',
    'asal_instansi',
    'no_whatsapp',
    'tujuan_pejabat',
    'kategori_keperluan',
    'maksud_tujuan',
    'jumlah_rombongan',
    'url_foto_swafoto',
    'drive_file_id',
    'skor_deteksi_wajah',
    'status_kunjungan',
    'catatan_pimpinan',
    'rating_layanan',
    'jenis_kelamin',
    'generasi_usia'
  ],
  USERS_INTERNAL: [
    'user_id',
    'nama_petugas',
    'role',
    'pin_akses',
    'status_aktif',
    'id_pejabat',
    'telegram_chat_id'
  ],
  RENCANA_KUNJUNGAN: [
    'kode_rencana',
    'waktu_dibuat',
    'tanggal_rencana',
    'jam_rencana',
    'jenis_tamu',
    'nama_tamu',
    'nik_atau_identitas',
    'asal_instansi',
    'alamat',
    'no_whatsapp',
    'email',
    'tujuan_pejabat',
    'kategori_keperluan',
    'maksud_tujuan',
    'jumlah_rombongan',
    'status_rencana',
    'catatan_petugas',
    'jenis_kelamin',
    'generasi_usia'
  ],
  SURVEI_KEPUASAN: [
    'id_survei',
    'waktu_survei',
    'kode_tiket',
    'nama_tamu',
    'tujuan_pejabat',
    'rating_utama',
    'skor_keramahan',
    'skor_kecepatan',
    'skor_kenyamanan',
    'skor_informasi',
    'saran_masukan',
    'jenis_kelamin',
    'generasi_usia'
  ]
};

var VALID_LEADER_STATUS = [
  'ADA_DI_KANTOR',
  'SEDANG_RAPAT',
  'DINAS_LUAR',
  'TIDAK_DI_TEMPAT'
];

var VALID_CATEGORIES = [
  'AUDIENSI_PIMPINAN',
  'KOORDINASI_DINAS',
  'LAYANAN_ADMINISTRASI',
  'LAINNYA'
];

var VALID_VISIT_STATUS = [
  'MENUNGGU_KONFIRMASI',
  'DISETUJUI_MASUK',
  'DIALIHKAN',
  'DITOLAK_JADWAL_ULANG',
  'SELESAI'
];

var VALID_PLAN_STATUS = [
  'TERJADWAL',
  'DISETUJUI',
  'JADWAL_ULANG',
  'HADIR',
  'DIBATALKAN'
];

var VALID_ROLES = [
  'PIMPINAN',
  'PEJABAT',
  'SEKRETARIS',
  'RESEPSIONIS',
  'SUPER_ADMIN'
];

/**
 * ============================================================================
 * FUNGSI SETUP AWAL & INISIALISASI DATABASE
 * Jalankan `setupAwal()` sekali secara manual dari editor Google Apps Script.
 * ============================================================================
 */
function setupAwal() {
  var dbReport = initDatabase();
  var driveReport = testDriveAccess_();
  try {
    CacheService.getScriptCache().put('SIGAP_DB_READY_V4', '1', 21600);
  } catch (e) {
    // Abaikan jika CacheService tidak tersedia
  }

  var summary = {
    status: 'success',
    message: 'Inisialisasi SIGAP TAMU selesai dijalankan.',
    database: dbReport,
    drive: driveReport
  };

  Logger.log(JSON.stringify(summary, null, 2));
  return summary;
}

function ensureDatabaseReady_() {
  try {
    var cache = CacheService.getScriptCache();
    if (cache.get('SIGAP_DB_READY_V4') === '1') {
      return;
    }
    initDatabase();
    cache.put('SIGAP_DB_READY_V4', '1', 21600);
  } catch (e) {
    initDatabase();
  }
}

function initDatabase() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Spreadsheet aktif tidak ditemukan. Pastikan Apps Script terikat (container-bound) ke Google Sheets.');
  }

  var created = [];
  var nowIso = new Date().toISOString();

  // 1. Sheet STATUS_PIMPINAN
  var sheetPimpinan = ensureSheet_(ss, CONFIG.SHEETS.STATUS_PIMPINAN, HEADERS.STATUS_PIMPINAN, created);
  if (sheetPimpinan.getLastRow() < 2) {
    sheetPimpinan.getRange(2, 1, 4, HEADERS.STATUS_PIMPINAN.length).setValues([
      [
        'PIM-01',
        'Pimpinan Instansi',
        'Ketua / Pimpinan Instansi',
        'ADA_DI_KANTOR',
        'Pimpinan saat ini berada di kantor dan dapat menerima tamu.',
        nowIso,
        'Sistem',
        '',
        'Memimpin kebijakan kelembagaan, koordinasi strategis, dan audiensi pimpinan.',
        '',
        '',
        true,
        ''
      ],
      [
        'SEK-01',
        'Sekretaris Instansi',
        'Sekretariat & Protokol Pimpinan',
        'ADA_DI_KANTOR',
        'Tersedia untuk koordinasi, disposisi surat, dan penyampaian berkas pimpinan.',
        nowIso,
        'Sistem',
        '',
        'Mengelola administrasi kesekretariatan, protokol, disposisi surat, dan koordinasi antar bagian.',
        '',
        '',
        true,
        ''
      ],
      [
        'BID-01',
        'Kepala Bagian Umum',
        'Bagian Umum, Keuangan & Logistik',
        'ADA_DI_KANTOR',
        'Menerima kunjungan administrasi umum, logistik, dan urusan kepegawaian.',
        nowIso,
        'Sistem',
        '',
        'Menangani urusan rumah tangga kantor, tata usaha, logistik, keuangan, dan kepegawaian.',
        '',
        '',
        true,
        ''
      ],
      [
        'BID-02',
        'Kepala Bidang Pelayanan',
        'Bidang Teknis, Data & Informasi Publik',
        'ADA_DI_KANTOR',
        'Tersedia untuk konsultasi, permintaan data, dan layanan informasi masyarakat.',
        nowIso,
        'Sistem',
        '',
        'Melayani konsultasi teknis, permintaan data, PPID, dan informasi publik kepada masyarakat.',
        '',
        '',
        true,
        ''
      ]
    ]);
  }

  // 2. Sheet DATA_TAMU
  ensureSheet_(ss, CONFIG.SHEETS.DATA_TAMU, HEADERS.DATA_TAMU, created);

  // 3. Sheet USERS_INTERNAL
  var sheetUsers = ensureSheet_(ss, CONFIG.SHEETS.USERS_INTERNAL, HEADERS.USERS_INTERNAL, created);
  if (sheetUsers.getLastRow() < 2) {
    sheetUsers.getRange(2, 1, 4, HEADERS.USERS_INTERNAL.length).setValues([
      ['USR-01', 'Pimpinan Instansi', 'PIMPINAN', sha256Hex_('112233'), true, 'PIM-01', ''],
      ['USR-02', 'Sekretaris Pimpinan', 'SEKRETARIS', sha256Hex_('223344'), true, '', ''],
      ['USR-03', 'Petugas Front Office', 'RESEPSIONIS', sha256Hex_('334455'), true, '', ''],
      ['USR-04', 'Administrator Sistem', 'SUPER_ADMIN', sha256Hex_('998877'), true, '', '']
    ]);
  }

  // 4. Sheet RENCANA_KUNJUNGAN
  ensureSheet_(ss, CONFIG.SHEETS.RENCANA_KUNJUNGAN, HEADERS.RENCANA_KUNJUNGAN, created);

  // 5. Sheet SURVEI_KEPUASAN
  ensureSheet_(ss, CONFIG.SHEETS.SURVEI_KEPUASAN, HEADERS.SURVEI_KEPUASAN, created);

  getOrCreateSessionSecret_();

  return {
    spreadsheetId: ss.getId(),
    spreadsheetName: ss.getName(),
    createdSheets: created
  };
}

function ensureSheet_(ss, name, headers, createdList) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    createdList.push(name);
  }
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.getRange(1, 1, 1, headers.length)
      .setFontWeight('bold')
      .setBackground('#7F1D1D')
      .setFontColor('#FFFFFF');
    sheet.setFrozenRows(1);
  } else if (sheet.getLastColumn() < headers.length) {
    // Tambahkan kolom header baru secara aman tanpa mengganggu data lama
    var existingCols = sheet.getLastColumn();
    var missingHeaders = headers.slice(existingCols);
    if (missingHeaders.length > 0) {
      sheet.getRange(1, existingCols + 1, 1, missingHeaders.length).setValues([missingHeaders]);
      sheet.getRange(1, existingCols + 1, 1, missingHeaders.length)
        .setFontWeight('bold')
        .setBackground('#7F1D1D')
        .setFontColor('#FFFFFF');
    }
  }
  return sheet;
}

function testDriveAccess_() {
  var rootFolder = DriveApp.getFolderById(CONFIG.DRIVE_ROOT_FOLDER_ID);
  var monthlyFolder = getOrCreateMonthlyPhotoFolder_(new Date());
  var testFileName = '_SIGAP_TAMU_WRITE_CHECK_' + new Date().getTime() + '.txt';
  var testFile = monthlyFolder.createFile(testFileName, 'Verifikasi akses tulis SIGAP TAMU berhasil.');
  var testFileId = testFile.getId();
  testFile.setTrashed(true);

  return {
    rootFolderId: rootFolder.getId(),
    rootFolderName: rootFolder.getName(),
    monthlyFolderId: monthlyFolder.getId(),
    monthlyFolderName: monthlyFolder.getName(),
    writeTestPassed: true,
    verifiedTempFileId: testFileId
  };
}

/**
 * ============================================================================
 * HTTP ENTRY POINTS (doGet & doPost)
 * ============================================================================
 */
function doGet(e) {
  try {
    ensureDatabaseReady_();
    var params = (e && e.parameter) ? e.parameter : {};
    var action = String(params.action || 'ping').trim();

    switch (action) {
      case 'ping':
        return jsonSuccess_('Layanan SIGAP TAMU aktif dan siap menerima permintaan.', {
          service: 'SIGAP TAMU GAS API',
          timestamp: new Date().toISOString()
        });

      case 'getPublicStatus':
      case 'getPublicDashboard':
        return jsonSuccess_(
          'Data dasbor publik dan kehadiran pimpinan berhasil dimuat.',
          handleGetPublicStatus_({
            start_date: params.start_date || '',
            end_date: params.end_date || ''
          })
        );

      case 'getTicketStatus':
        return jsonSuccess_(
          'Data tiket kunjungan berhasil ditemukan.',
          handleGetTicketStatus_({ kode_tiket: params.kode_tiket || '' })
        );

      case 'getPublicSurveySummary':
        return jsonSuccess_(
          'Ringkasan hasil survei kepuasan berhasil dimuat.',
          handleGetPublicSurveySummary_()
        );

      default:
        return jsonError_('Aksi GET "' + action + '" tidak dikenali.');
    }
  } catch (err) {
    return jsonError_(formatErrorMessage_(err));
  }
}

function doPost(e) {
  try {
    ensureDatabaseReady_();

    if (!e || !e.postData || !e.postData.contents) {
      return jsonError_('Data permintaan tidak ditemukan.');
    }

    var body;
    try {
      body = JSON.parse(e.postData.contents);
    } catch (parseErr) {
      return jsonError_('Format data JSON tidak valid.');
    }

    var action = String(body.action || '').trim();
    var payload = body.payload || {};

    switch (action) {
      case 'getPublicStatus':
      case 'getPublicDashboard':
        return jsonSuccess_(
          'Status kehadiran pimpinan dan statistik publik berhasil dimuat.',
          handleGetPublicStatus_(payload)
        );

      case 'submitGuestCheckIn':
        return jsonSuccess_(
          'Data kunjungan Anda telah tercatat. Silakan tunjukkan kode tiket ini kepada petugas meja depan.',
          handleSubmitGuestCheckIn_(payload)
        );

      case 'submitPlannedVisit':
        return jsonSuccess_(
          'Rencana kunjungan Anda telah terjadwal. Simpan kode rencana ini untuk mempercepat pendaftaran saat tiba di kantor.',
          handleSubmitPlannedVisit_(payload)
        );

      case 'lookupPlannedVisit':
        return jsonSuccess_(
          'Data rencana kunjungan ditemukan.',
          handleLookupPlannedVisit_(payload)
        );

      case 'findVisitsForSurvey':
        return jsonSuccess_(
          'Data kunjungan untuk survei ditemukan.',
          handleFindVisitsForSurvey_(payload)
        );

      case 'submitSurvey':
        return jsonSuccess_(
          'Terima kasih atas penilaian dan masukan Anda. Survei kepuasan layanan telah kami catat.',
          handleSubmitSurvey_(payload)
        );

      case 'getPublicSurveySummary':
        return jsonSuccess_(
          'Ringkasan hasil survei kepuasan berhasil dimuat.',
          handleGetPublicSurveySummary_()
        );

      case 'getTicketStatus':
        return jsonSuccess_(
          'Status tiket kunjungan berhasil dimuat.',
          handleGetTicketStatus_(payload)
        );

      case 'checkoutGuest':
        return jsonSuccess_(
          'Terima kasih atas kunjungan Anda. Proses selesai kunjungan telah tercatat.',
          handleCheckoutGuest_(payload)
        );

      case 'loginInternal':
        return jsonSuccess_(
          'Berhasil masuk ke Panel Internal SIGAP TAMU.',
          handleLoginInternal_(payload)
        );

      case 'getDashboardData':
        var userDash = requireAuth_(payload.token, VALID_ROLES);
        return jsonSuccess_(
          'Data dasbor internal berhasil dimuat.',
          handleGetDashboardData_(payload, userDash)
        );

      case 'updateLeaderStatus':
        var userLeader = requireAuth_(payload.token, VALID_ROLES);
        return jsonSuccess_(
          'Status kehadiran pimpinan berhasil diperbarui.',
          handleUpdateLeaderStatus_(payload, userLeader)
        );

      case 'updateGuestDisposition':
        var userDisp = requireAuth_(payload.token, VALID_ROLES);
        return jsonSuccess_(
          'Status dan disposisi kunjungan tamu berhasil diperbarui.',
          handleUpdateGuestDisposition_(payload, userDisp)
        );

      case 'updatePlannedVisitStatus':
        var userPlan = requireAuth_(payload.token, VALID_ROLES);
        return jsonSuccess_(
          'Status rencana kunjungan berhasil diperbarui.',
          handleUpdatePlannedVisitStatus_(payload, userPlan)
        );

      case 'deleteGuestVisit':
        requireAuth_(payload.token, ['SUPER_ADMIN']);
        return jsonSuccess_(
          'Data kunjungan tamu berhasil dihapus dari sistem.',
          handleDeleteGuestVisit_(payload)
        );

      case 'deletePlannedVisit':
        requireAuth_(payload.token, ['SUPER_ADMIN']);
        return jsonSuccess_(
          'Data rencana kunjungan berhasil dihapus dari sistem.',
          handleDeletePlannedVisit_(payload)
        );

      case 'manageOfficial':
        var userOff = requireAuth_(payload.token, ['SUPER_ADMIN']);
        return jsonSuccess_(
          'Data pejabat tujuan berhasil disimpan.',
          handleManageOfficial_(payload, userOff)
        );

      case 'getUsersInternal':
        requireAuth_(payload.token, ['SUPER_ADMIN']);
        return jsonSuccess_(
          'Daftar akun internal berhasil dimuat.',
          handleGetUsersInternal_()
        );

      case 'manageInternalUser':
        requireAuth_(payload.token, ['SUPER_ADMIN']);
        return jsonSuccess_(
          'Data petugas internal berhasil diperbarui.',
          handleManageInternalUser_(payload)
        );

      case 'changeOwnPin':
        var userChangePin = requireAuth_(payload.token, VALID_ROLES);
        return jsonSuccess_(
          'PIN akses Anda berhasil diperbarui. Gunakan PIN baru saat masuk berikutnya.',
          handleChangeOwnPin_(payload, userChangePin)
        );

      case 'getTelegramConfig':
        requireAuth_(payload.token, ['SUPER_ADMIN']);
        return jsonSuccess_(
          'Status notifikasi Bot Telegram berhasil dimuat.',
          handleGetTelegramConfig_()
        );

      case 'setupTelegramWebhook':
        requireAuth_(payload.token, ['SUPER_ADMIN']);
        return jsonSuccess_(
          'Balasan otomatis /start Bot Telegram berhasil diaktifkan.',
          handleSetupTelegramWebhook_(payload)
        );

      case 'removeTelegramWebhook':
        requireAuth_(payload.token, ['SUPER_ADMIN']);
        return jsonSuccess_(
          'Balasan otomatis /start Bot Telegram telah dinonaktifkan.',
          handleRemoveTelegramWebhook_()
        );

      case 'telegramWebhook':
        return jsonSuccess_(
          'Webhook Telegram diproses.',
          handleTelegramWebhook_(payload)
        );

      case 'saveTelegramConfig':
        requireAuth_(payload.token, ['SUPER_ADMIN']);
        return jsonSuccess_(
          'Pengaturan Bot Telegram berhasil disimpan.',
          handleSaveTelegramConfig_(payload)
        );

      case 'testTelegramNotification':
        var userTestTg = requireAuth_(payload.token, ['SUPER_ADMIN']);
        return jsonSuccess_(
          'Pesan uji coba Telegram berhasil dikirim.',
          handleTestTelegramNotification_(payload, userTestTg)
        );

      default:
        return jsonError_('Aksi "' + action + '" tidak dikenali oleh server.');
    }
  } catch (err) {
    return jsonError_(formatErrorMessage_(err));
  }
}

/**
 * ============================================================================
 * HANDLERS PUBLIK (DASHBOARD STATISTIK, BUKU TAMU, RENCANA KUNJUNGAN, SURVEI)
 * ============================================================================
 */
function isOfficialVisibleOnDashboard_(val) {
  if (val === false) return false;
  if (String(val).trim().toUpperCase() === 'FALSE') return false;
  return true;
}

function handleGetPublicStatus_(payload) {
  payload = payload || {};
  var officials = readSheetObjects_(CONFIG.SHEETS.STATUS_PIMPINAN);
  var pimpinanUtama = null;
  var pejabatHadir = 0;
  var totalPejabatDashboard = 0;

  for (var i = 0; i < officials.length; i++) {
    var tampil = isOfficialVisibleOnDashboard_(officials[i].tampil_dashboard);
    officials[i].tampil_dashboard = tampil;
    // Privasi (UU PDP): nomor WhatsApp pejabat hanya tersedia di Panel Internal terautentikasi
    delete officials[i].no_whatsapp_pejabat;

    if (String(officials[i].id_pejabat).toUpperCase() === 'PIM-01') {
      pimpinanUtama = officials[i];
    }
    if (tampil) {
      totalPejabatDashboard++;
      if (String(officials[i].status_kehadiran).toUpperCase() === 'ADA_DI_KANTOR') {
        pejabatHadir++;
      }
    }
  }
  if (!pimpinanUtama && officials.length > 0) {
    pimpinanUtama = officials[0];
  }

  var now = new Date();
  var todayKey = formatDatePart_(now, 'yyyy-MM-dd');
  var defaultStartDate = new Date(now.getTime() - (90 * 24 * 60 * 60 * 1000));
  var startKey = cleanDateKey_(payload.start_date) || formatDatePart_(defaultStartDate, 'yyyy-MM-dd');
  var endKey = cleanDateKey_(payload.end_date) || todayKey;

  var guests = readSheetObjects_(CONFIG.SHEETS.DATA_TAMU);
  var plans = readSheetObjects_(CONFIG.SHEETS.RENCANA_KUNJUNGAN);
  var surveys = readSheetObjects_(CONFIG.SHEETS.SURVEI_KEPUASAN);

  var todayTotal = 0;
  var todayWaiting = 0;
  var todayInProgress = 0;
  var todayPlanned = 0;
  var pendingPlanned = 0;

  // Statistik anonim dalam rentang tanggal (tanpa membocorkan data pribadi tamu)
  var rangeTotal = 0;
  var hourBuckets = {};
  var weekdayBuckets = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }; // 1=Senin..5=Jumat
  var categoryBuckets = {};
  var targetBuckets = {};
  var weekBuckets = {};

  for (var h = 7; h <= 17; h++) {
    hourBuckets[h] = 0;
  }

  for (var j = 0; j < guests.length; j++) {
    var g = guests[j];
    if (!g.waktu_masuk) continue;
    var dObj = new Date(g.waktu_masuk);
    if (isNaN(dObj.getTime())) continue;

    var dateKey = formatDatePart_(dObj, 'yyyy-MM-dd');

    if (dateKey === todayKey) {
      todayTotal++;
      if (g.status_kunjungan === 'MENUNGGU_KONFIRMASI') todayWaiting++;
      if (g.status_kunjungan === 'DISETUJUI_MASUK') todayInProgress++;
    }

    if (dateKey >= startKey && dateKey <= endKey) {
      rangeTotal++;

      var hourNum = parseInt(formatDatePart_(dObj, 'H'), 10);
      if (hourBuckets[hourNum] !== undefined) {
        hourBuckets[hourNum]++;
      } else {
        hourBuckets[hourNum] = 1;
      }

      var isoDay = parseInt(formatDatePart_(dObj, 'u'), 10); // 1=Mon..7=Sun
      if (isoDay >= 1 && isoDay <= 5) {
        weekdayBuckets[isoDay]++;
      }

      var cat = normalizeCategoryLabel_(g.kategori_keperluan);
      categoryBuckets[cat] = (categoryBuckets[cat] || 0) + 1;

      var target = String(g.tujuan_pejabat || 'Pimpinan Instansi').trim();
      targetBuckets[target] = (targetBuckets[target] || 0) + 1;

      var weekStart = getMondayKey_(dObj);
      weekBuckets[weekStart] = (weekBuckets[weekStart] || 0) + 1;
    }
  }

  for (var p = 0; p < plans.length; p++) {
    var planStatus = String(plans[p].status_rencana || 'TERJADWAL').trim().toUpperCase();
    if (planStatus === 'TERJADWAL') {
      pendingPlanned++;
    }
    if (String(plans[p].tanggal_rencana || '').slice(0, 10) === todayKey) {
      todayPlanned++;
    }
  }

  // Hitung jam tersibuk
  var busiestHour = '—';
  var maxHourCount = 0;
  for (var hk in hourBuckets) {
    if (hourBuckets[hk] > maxHourCount) {
      maxHourCount = hourBuckets[hk];
      busiestHour = String(hk).padStart(2, '0') + ':00';
    }
  }

  // Hitung hari tersibuk
  var dayNames = { 1: 'Senin', 2: 'Selasa', 3: 'Rabu', 4: 'Kamis', 5: 'Jumat' };
  var busiestDay = '—';
  var maxDayCount = 0;
  var perHari = [];
  for (var dn = 1; dn <= 5; dn++) {
    var cnt = weekdayBuckets[dn] || 0;
    perHari.push({ hari: dayNames[dn], jumlah: cnt });
    if (cnt > maxDayCount) {
      maxDayCount = cnt;
      busiestDay = dayNames[dn];
    }
  }

  // Susun per_jam (07:00 - 17:00)
  var perJam = [];
  for (var hh = 7; hh <= 17; hh++) {
    perJam.push({
      jam: String(hh).padStart(2, '0') + ':00',
      jumlah: hourBuckets[hh] || 0
    });
  }

  // Susun per_tujuan (top 8)
  var perTujuan = [];
  for (var tKey in targetBuckets) {
    perTujuan.push({ tujuan: tKey, jumlah: targetBuckets[tKey] });
  }
  perTujuan.sort(function (a, b) {
    return b.jumlah - a.jumlah;
  });
  perTujuan = perTujuan.slice(0, 8);

  // Susun tren_mingguan (8 minggu terakhir atau sesuai bucket)
  var weekKeys = Object.keys(weekBuckets).sort();
  var trenMingguan = [];
  if (weekKeys.length === 0) {
    for (var w = 5; w >= 0; w--) {
      var wd = new Date(now.getTime() - (w * 7 * 24 * 60 * 60 * 1000));
      var wKey = getMondayKey_(wd);
      trenMingguan.push({
        minggu: wKey,
        label: wKey.slice(8, 10) + '/' + wKey.slice(5, 7),
        jumlah: 0
      });
    }
  } else {
    weekKeys = weekKeys.slice(-10);
    for (var wi = 0; wi < weekKeys.length; wi++) {
      var k = weekKeys[wi];
      trenMingguan.push({
        minggu: k,
        label: k.slice(8, 10) + '/' + k.slice(5, 7),
        jumlah: weekBuckets[k] || 0
      });
    }
  }

  // Ringkasan rata-rata survei kepuasan
  var surveySum = 0;
  var surveyCount = 0;
  for (var si = 0; si < surveys.length; si++) {
    var sr = parseFloat(surveys[si].rating_utama);
    if (!isNaN(sr) && sr > 0) {
      surveySum += sr;
      surveyCount++;
    }
  }

  return {
    pimpinan: pimpinanUtama,
    daftar_pejabat: officials,
    ringkasan_hari_ini: {
      tanggal: todayKey,
      total_tamu: todayTotal,
      menunggu_konfirmasi: todayWaiting,
      sedang_bertamu: todayInProgress,
      rencana_hari_ini: todayPlanned,
      rencana_menunggu: pendingPlanned
    },
    statistik_publik: {
      rentang_dari: startKey,
      rentang_sampai: endKey,
      total_kunjungan: rangeTotal,
      jam_tersibuk: busiestHour,
      hari_tersibuk: busiestDay,
      pejabat_hadir: pejabatHadir,
      total_pejabat: totalPejabatDashboard,
      rata_rata_survei: surveyCount > 0 ? Number((surveySum / surveyCount).toFixed(2)) : 0,
      jumlah_responden_survei: surveyCount,
      tren_mingguan: trenMingguan,
      per_kategori: categoryBuckets,
      per_tujuan: perTujuan,
      per_jam: perJam,
      per_hari: perHari
    },
    waktu_server: now.toISOString()
  };
}

function handleSubmitGuestCheckIn_(payload) {
  var namaTamu = cleanText_(payload.nama_tamu, 120);
  var nikIdentitas = cleanText_(payload.nik_atau_identitas, 40);
  var asalInstansi = cleanText_(payload.asal_instansi, 160);
  var noWhatsapp = normalizeWhatsApp_(payload.no_whatsapp);
  var tujuanPejabat = cleanText_(payload.tujuan_pejabat, 120) || 'Pimpinan Instansi';
  var kategoriKeperluan = cleanText_(payload.kategori_keperluan, 120) || 'Lainnya';
  var maksudTujuan = cleanText_(payload.maksud_tujuan, 600);
  var jumlahRombongan = parseInt(payload.jumlah_rombongan, 10);
  var jenisKelamin = cleanText_(payload.jenis_kelamin, 30);
  var generasiUsia = cleanText_(payload.generasi_usia, 60);
  var fotoBase64 = String(payload.foto_base64 || '').trim();
  var skorDeteksi = parseFloat(payload.skor_deteksi_wajah);
  var kodeRencanaAsal = cleanText_(payload.kode_rencana, 40).toUpperCase();

  enforceRateLimit_(
    'SIGAP_RL_CHECKIN',
    CONFIG.PUBLIC_WRITE_MAX_PER_5MIN,
    300,
    'Terlalu banyak pendaftaran masuk dalam waktu singkat. Mohon tunggu beberapa menit lalu coba kembali.'
  );

  if (!namaTamu || namaTamu.length < 2) {
    throw new Error('Mohon lengkapi nama lengkap Anda.');
  }
  if (!asalInstansi || asalInstansi.length < 2) {
    throw new Error('Mohon cantumkan asal instansi, perusahaan, atau alamat Anda.');
  }
  if (!noWhatsapp || noWhatsapp.length < 10) {
    throw new Error('Nomor WhatsApp tidak valid. Mohon masukkan nomor yang aktif.');
  }
  if (!maksudTujuan || maksudTujuan.length < 3) {
    throw new Error('Mohon uraikan topik atau maksud kedatangan Anda secara singkat.');
  }
  if (isNaN(jumlahRombongan) || jumlahRombongan < 1) {
    jumlahRombongan = 1;
  }
  if (jumlahRombongan > 50) {
    jumlahRombongan = 50;
  }

  // Validasi aturan bisnis swafoto & deteksi wajah (06-BUSINESS-RULES.md)
  if (!fotoBase64) {
    throw new Error('Swafoto verifikasi wajib diambil terlebih dahulu sebelum mengirim formulir.');
  }
  if (isNaN(skorDeteksi) || skorDeteksi < CONFIG.MIN_FACE_SCORE) {
    throw new Error('Verifikasi deteksi wajah belum memenuhi syarat (minimal 80%). Mohon ulangi pengambilan foto.');
  }

  var lock = LockService.getScriptLock();
  var acquired = lock.tryLock(25000);
  if (!acquired) {
    throw new Error('Sistem sedang sibuk melayani pendaftaran lain. Mohon coba beberapa saat lagi.');
  }

  try {
    var now = new Date();
    var nowIso = now.toISOString();
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(CONFIG.SHEETS.DATA_TAMU);

    // 1. Generate kode tiket unik T-YYMMDD-XXXX secara atomik
    var kodeTiket = generateNextCode_(sheet, 'T', now);

    // 2. Simpan foto swafoto ke Google Drive (SIGAP_TAMU_FOTO_YYYY-MM)
    var driveResult = saveSelfieToDrive_(fotoBase64, kodeTiket, namaTamu, now);

    // 3. Tulis baris baru ke DATA_TAMU
    var skorFormatted = Number(skorDeteksi.toFixed(4));
    var newRow = [
      kodeTiket,                               // A: kode_tiket
      nowIso,                                  // B: waktu_masuk
      '',                                      // C: waktu_keluar
      sanitizeSheetCell_(namaTamu),            // D: nama_tamu
      sanitizeSheetCell_(nikIdentitas),        // E: nik_atau_identitas
      sanitizeSheetCell_(asalInstansi),        // F: asal_instansi
      "'" + noWhatsapp,                        // G: no_whatsapp
      sanitizeSheetCell_(tujuanPejabat),       // H: tujuan_pejabat
      sanitizeSheetCell_(kategoriKeperluan),   // I: kategori_keperluan
      sanitizeSheetCell_(maksudTujuan),        // J: maksud_tujuan
      jumlahRombongan,                         // K: jumlah_rombongan
      driveResult.url,                         // L: url_foto_swafoto
      driveResult.fileId,                      // M: drive_file_id
      skorFormatted,                           // N: skor_deteksi_wajah
      'MENUNGGU_KONFIRMASI',                   // O: status_kunjungan
      '',                                      // P: catatan_pimpinan
      '',                                      // Q: rating_layanan
      sanitizeSheetCell_(jenisKelamin),        // R: jenis_kelamin
      sanitizeSheetCell_(generasiUsia)         // S: generasi_usia
    ];

    sheet.appendRow(newRow);

    // Jika berasal dari kode rencana kunjungan, tandai sebagai HADIR
    if (kodeRencanaAsal) {
      markPlannedVisitArrived_(kodeRencanaAsal, kodeTiket);
    }

    SpreadsheetApp.flush();

    try {
      sendTelegramCheckInNotification_({
        kode_tiket: kodeTiket,
        nama_tamu: namaTamu,
        asal_instansi: asalInstansi,
        tujuan_pejabat: tujuanPejabat,
        kategori_keperluan: kategoriKeperluan,
        maksud_tujuan: maksudTujuan,
        jumlah_rombongan: jumlahRombongan,
        skor_deteksi_wajah: skorFormatted
      });
    } catch (tgErr) {
      Logger.log('Telegram check-in notify dilewati: ' + formatErrorMessage_(tgErr));
    }

    return sanitizePublicTicket_({
      kode_tiket: kodeTiket,
      waktu_masuk: nowIso,
      waktu_keluar: '',
      nama_tamu: namaTamu,
      nik_atau_identitas: nikIdentitas,
      asal_instansi: asalInstansi,
      no_whatsapp: noWhatsapp,
      tujuan_pejabat: tujuanPejabat,
      kategori_keperluan: kategoriKeperluan,
      maksud_tujuan: maksudTujuan,
      jumlah_rombongan: jumlahRombongan,
      url_foto_swafoto: driveResult.url,
      drive_file_id: driveResult.fileId,
      skor_deteksi_wajah: skorFormatted,
      status_kunjungan: 'MENUNGGU_KONFIRMASI',
      catatan_pimpinan: '',
      rating_layanan: ''
    });
  } finally {
    lock.releaseLock();
  }
}

function handleSubmitPlannedVisit_(payload) {
  var tanggalRencana = cleanDateKey_(payload.tanggal_rencana);
  var jamRencana = cleanText_(payload.jam_rencana, 10);
  var jenisTamu = String(payload.jenis_tamu || 'EKSTERNAL').trim().toUpperCase();
  var namaTamu = cleanText_(payload.nama_tamu, 120);
  var nikIdentitas = cleanText_(payload.nik_atau_identitas, 40);
  var asalInstansi = cleanText_(payload.asal_instansi, 160);
  var alamat = cleanText_(payload.alamat, 240);
  var noWhatsapp = normalizeWhatsApp_(payload.no_whatsapp);
  var email = cleanText_(payload.email, 120);
  var tujuanPejabat = cleanText_(payload.tujuan_pejabat, 120) || 'Pimpinan Instansi';
  var kategoriKeperluan = cleanText_(payload.kategori_keperluan, 120) || 'Lainnya';
  var maksudTujuan = cleanText_(payload.maksud_tujuan, 600);
  var jumlahRombongan = parseInt(payload.jumlah_rombongan, 10);
  var jenisKelamin = cleanText_(payload.jenis_kelamin, 30);
  var generasiUsia = cleanText_(payload.generasi_usia, 60);

  if (!tanggalRencana) {
    throw new Error('Mohon pilih tanggal rencana kunjungan.');
  }
  if (!jamRencana) {
    throw new Error('Mohon pilih perkiraan jam kedatangan.');
  }
  if (!namaTamu || namaTamu.length < 2) {
    throw new Error('Mohon lengkapi nama lengkap Anda.');
  }
  if (!asalInstansi || asalInstansi.length < 2) {
    throw new Error('Mohon cantumkan asal instansi atau satuan kerja Anda.');
  }
  if (!noWhatsapp || noWhatsapp.length < 10) {
    throw new Error('Nomor WhatsApp aktif wajib diisi dengan benar.');
  }
  if (!maksudTujuan || maksudTujuan.length < 3) {
    throw new Error('Mohon tuliskan topik atau maksud kunjungan Anda.');
  }
  if (jenisTamu !== 'INTERNAL' && jenisTamu !== 'EKSTERNAL') {
    jenisTamu = 'EKSTERNAL';
  }
  if (isNaN(jumlahRombongan) || jumlahRombongan < 1) {
    jumlahRombongan = 1;
  }

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) {
    throw new Error('Sistem sedang sibuk. Mohon coba sesaat lagi.');
  }

  enforceRateLimit_(
    'SIGAP_RL_PLAN',
    CONFIG.PUBLIC_WRITE_MAX_PER_5MIN,
    300,
    'Terlalu banyak pengajuan rencana dalam waktu singkat. Mohon tunggu beberapa menit.'
  );

  try {
    var now = new Date();
    var nowIso = now.toISOString();
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(CONFIG.SHEETS.RENCANA_KUNJUNGAN);
    var kodeRencana = generateNextCode_(sheet, 'R', now);

    sheet.appendRow([
      kodeRencana,
      nowIso,
      "'" + tanggalRencana,
      "'" + jamRencana,
      jenisTamu,
      sanitizeSheetCell_(namaTamu),
      sanitizeSheetCell_(nikIdentitas),
      sanitizeSheetCell_(asalInstansi),
      sanitizeSheetCell_(alamat),
      "'" + noWhatsapp,
      sanitizeSheetCell_(email),
      sanitizeSheetCell_(tujuanPejabat),
      sanitizeSheetCell_(kategoriKeperluan),
      sanitizeSheetCell_(maksudTujuan),
      jumlahRombongan,
      'TERJADWAL',
      '',
      sanitizeSheetCell_(jenisKelamin),
      sanitizeSheetCell_(generasiUsia)
    ]);
    SpreadsheetApp.flush();

    try {
      sendTelegramPlannedVisitNotification_({
        kode_rencana: kodeRencana,
        tanggal_rencana: tanggalRencana,
        jam_rencana: jamRencana,
        nama_tamu: namaTamu,
        asal_instansi: asalInstansi,
        tujuan_pejabat: tujuanPejabat,
        kategori_keperluan: kategoriKeperluan,
        maksud_tujuan: maksudTujuan,
        jumlah_rombongan: jumlahRombongan,
        jenis_tamu: jenisTamu
      });
    } catch (tgErr) {
      Logger.log('Telegram plan notify dilewati: ' + formatErrorMessage_(tgErr));
    }

    return {
      kode_rencana: kodeRencana,
      waktu_dibuat: nowIso,
      tanggal_rencana: tanggalRencana,
      jam_rencana: jamRencana,
      jenis_tamu: jenisTamu,
      nama_tamu: namaTamu,
      asal_instansi: asalInstansi,
      whatsapp_tersamarkan: maskSensitive_(noWhatsapp, 4, 3),
      tujuan_pejabat: tujuanPejabat,
      kategori_keperluan: kategoriKeperluan,
      maksud_tujuan: maksudTujuan,
      jumlah_rombongan: jumlahRombongan,
      status_rencana: 'TERJADWAL',
      catatan_petugas: ''
    };
  } finally {
    lock.releaseLock();
  }
}

function handleLookupPlannedVisit_(payload) {
  var kode = String(payload.kode_rencana || '').trim().toUpperCase();
  var verifWaDigits = String(payload.verifikasi_wa || '').replace(/[^0-9]/g, '');
  if (!kode) {
    throw new Error('Mohon masukkan kode rencana kunjungan Anda.');
  }

  var plans = readSheetObjects_(CONFIG.SHEETS.RENCANA_KUNJUNGAN);
  for (var i = 0; i < plans.length; i++) {
    if (String(plans[i].kode_rencana).trim().toUpperCase() === kode) {
      var p = plans[i];
      var storedPhone = normalizeWhatsApp_(p.no_whatsapp);
      var waVerified = false;
      if (verifWaDigits.length >= 4 && storedPhone) {
        if (
          storedPhone === normalizeWhatsApp_(verifWaDigits) ||
          storedPhone.slice(-4) === verifWaDigits.slice(-4)
        ) {
          waVerified = true;
        }
      }

      if (verifWaDigits && !waVerified) {
        throw new Error('4 digit terakhir Nomor WhatsApp tidak cocok dengan data rencana kunjungan ini.');
      }

      return {
        kode_rencana: String(p.kode_rencana || ''),
        tanggal_rencana: String(p.tanggal_rencana || ''),
        jam_rencana: String(p.jam_rencana || ''),
        jenis_tamu: String(p.jenis_tamu || 'EKSTERNAL'),
        nama_tamu: String(p.nama_tamu || ''),
        nik_atau_identitas: waVerified ? String(p.nik_atau_identitas || '') : '',
        nik_tersamarkan: maskSensitive_(p.nik_atau_identitas, 4, 3),
        asal_instansi: String(p.asal_instansi || ''),
        no_whatsapp: waVerified ? String(p.no_whatsapp || '') : '',
        whatsapp_tersamarkan: maskSensitive_(p.no_whatsapp, 4, 3),
        wa_terverifikasi: waVerified,
        tujuan_pejabat: String(p.tujuan_pejabat || ''),
        kategori_keperluan: String(p.kategori_keperluan || ''),
        maksud_tujuan: String(p.maksud_tujuan || ''),
        jumlah_rombongan: Number(p.jumlah_rombongan) || 1,
        status_rencana: String(p.status_rencana || 'TERJADWAL'),
        catatan_petugas: String(p.catatan_petugas || ''),
        jenis_kelamin: String(p.jenis_kelamin || ''),
        generasi_usia: String(p.generasi_usia || '')
      };
    }
  }

  throw new Error('Kode rencana kunjungan "' + kode + '" tidak ditemukan.');
}

function markPlannedVisitArrived_(kodeRencana, kodeTiket) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(CONFIG.SHEETS.RENCANA_KUNJUNGAN);
  if (!sheet || sheet.getLastRow() < 2) return;

  var data = sheet.getDataRange().getValues();
  for (var r = 1; r < data.length; r++) {
    if (String(data[r][0]).trim().toUpperCase() === kodeRencana) {
      sheet.getRange(r + 1, 16).setValue('HADIR');
      sheet.getRange(r + 1, 17).setValue('Tercatat hadir dengan tiket ' + kodeTiket);
      break;
    }
  }
}

function handleFindVisitsForSurvey_(payload) {
  var queryRaw = String(payload.query || '').trim();
  if (!queryRaw) {
    throw new Error('Mohon masukkan nomor WhatsApp atau kode tiket kunjungan Anda.');
  }

  var queryUpper = queryRaw.toUpperCase();
  var queryPhone = normalizeWhatsApp_(queryRaw);
  var isTicketSearch = queryUpper.indexOf('T-') === 0;

  var guests = readSheetObjects_(CONFIG.SHEETS.DATA_TAMU);
  var matches = [];

  for (var i = guests.length - 1; i >= 0; i--) {
    var g = guests[i];
    if (isTicketSearch) {
      if (String(g.kode_tiket).trim().toUpperCase() === queryUpper) {
        matches.push(sanitizePublicTicket_(g));
        break;
      }
    } else if (queryPhone.length >= 9) {
      var storedPhone = normalizeWhatsApp_(g.no_whatsapp);
      if (storedPhone && storedPhone === queryPhone) {
        matches.push(sanitizePublicTicket_(g));
        if (matches.length >= 5) break;
      }
    }
  }

  if (matches.length === 0) {
    throw new Error(
      'Data kunjungan tidak ditemukan untuk "' +
        queryRaw +
        '". Pastikan nomor WhatsApp atau kode tiket sesuai dengan yang didaftarkan.'
    );
  }

  return {
    kunjungan: matches
  };
}

function handleSubmitSurvey_(payload) {
  var kodeTiket = String(payload.kode_tiket || '').trim().toUpperCase();
  var ratingUtama = parseInt(payload.rating_utama, 10);
  var skorKeramahan = parseInt(payload.skor_keramahan, 10) || ratingUtama;
  var skorKecepatan = parseInt(payload.skor_kecepatan, 10) || ratingUtama;
  var skorKenyamanan = parseInt(payload.skor_kenyamanan, 10) || ratingUtama;
  var skorInformasi = parseInt(payload.skor_informasi, 10) || ratingUtama;
  var saranMasukan = cleanText_(payload.saran_masukan, 500);

  if (!kodeTiket) {
    throw new Error('Kode tiket kunjungan wajib dipilih sebelum mengirim survei.');
  }
  if (isNaN(ratingUtama) || ratingUtama < 1 || ratingUtama > 5) {
    throw new Error('Penilaian kepuasan harus dipilih antara 1 hingga 5 bintang.');
  }

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) {
    throw new Error('Sistem sedang sibuk. Mohon ulangi beberapa saat lagi.');
  }

  enforceRateLimit_(
    'SIGAP_RL_SURVEY',
    CONFIG.PUBLIC_WRITE_MAX_PER_5MIN,
    300,
    'Terlalu banyak pengiriman survei dalam waktu singkat. Mohon coba sesaat lagi.'
  );

  try {
    var found = findGuestRowByTicket_(kodeTiket);
    if (!found) {
      throw new Error('Tiket kunjungan "' + kodeTiket + '" tidak ditemukan.');
    }

    var now = new Date();
    var nowIso = now.toISOString();
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var surveySheet = ss.getSheetByName(CONFIG.SHEETS.SURVEI_KEPUASAN);

    // Proteksi 1 tiket = maksimal 1 kali pengisian survei (mencegah duplikasi & manipulasi IKM)
    if (surveySheet.getLastRow() >= 2) {
      var existingTickets = surveySheet.getRange(2, 3, surveySheet.getLastRow() - 1, 1).getValues();
      for (var et = 0; et < existingTickets.length; et++) {
        if (String(existingTickets[et][0] || '').trim().toUpperCase() === kodeTiket) {
          throw new Error(
            'Survei kepuasan untuk tiket "' +
              kodeTiket +
              '" sudah pernah dikirim sebelumnya. Terima kasih atas partisipasi Anda.'
          );
        }
      }
    }

    var idSurvei = generateNextCode_(surveySheet, 'S', now);

    var guestGender = cleanText_(found.record.jenis_kelamin, 30);
    var guestGen = cleanText_(found.record.generasi_usia, 60);

    surveySheet.appendRow([
      idSurvei,
      nowIso,
      kodeTiket,
      sanitizeSheetCell_(found.record.nama_tamu),
      sanitizeSheetCell_(found.record.tujuan_pejabat),
      ratingUtama,
      clampScore_(skorKeramahan),
      clampScore_(skorKecepatan),
      clampScore_(skorKenyamanan),
      clampScore_(skorInformasi),
      sanitizeSheetCell_(saranMasukan),
      sanitizeSheetCell_(guestGender),
      sanitizeSheetCell_(guestGen)
    ]);

    // Sekaligus perbarui rating & tandai Check-Out selesai di DATA_TAMU
    var guestSheet = found.sheet;
    var rowNum = found.rowNumber;
    if (!found.record.waktu_keluar) {
      guestSheet.getRange(rowNum, 3).setValue(nowIso);
      found.record.waktu_keluar = nowIso;
    }
    guestSheet.getRange(rowNum, 15).setValue('SELESAI');
    guestSheet.getRange(rowNum, 17).setValue(ratingUtama);
    found.record.status_kunjungan = 'SELESAI';
    found.record.rating_layanan = ratingUtama;

    SpreadsheetApp.flush();

    return {
      id_survei: idSurvei,
      tiket: sanitizePublicTicket_(found.record)
    };
  } finally {
    lock.releaseLock();
  }
}

function handleGetPublicSurveySummary_() {
  var surveys = readSheetObjects_(CONFIG.SHEETS.SURVEI_KEPUASAN);
  var guests = readSheetObjects_(CONFIG.SHEETS.DATA_TAMU);
  var guestByTicket = {};
  for (var gi = 0; gi < guests.length; gi++) {
    var tk = String(guests[gi].kode_tiket || '').trim().toUpperCase();
    if (tk) guestByTicket[tk] = guests[gi];
  }

  var total = 0;
  var sumUtama = 0;
  var sumKeramahan = 0;
  var sumKecepatan = 0;
  var sumKenyamanan = 0;
  var sumInformasi = 0;
  var dist = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  var genderCounts = { 'Laki-laki': 0, 'Perempuan': 0 };
  var generationCounts = {};
  var earliestDate = '';
  var latestDate = '';
  var saranPublik = [];

  for (var i = 0; i < surveys.length; i++) {
    var s = surveys[i];
    var rUtama = parseFloat(s.rating_utama);
    if (isNaN(rUtama) || rUtama <= 0) continue;

    var rKeramahan = parseFloat(s.skor_keramahan) || rUtama;
    var rKecepatan = parseFloat(s.skor_kecepatan) || rUtama;
    var rKenyamanan = parseFloat(s.skor_kenyamanan) || rUtama;
    var rInformasi = parseFloat(s.skor_informasi) || rUtama;

    total++;
    sumUtama += rUtama;
    sumKeramahan += rKeramahan;
    sumKecepatan += rKecepatan;
    sumKenyamanan += rKenyamanan;
    sumInformasi += rInformasi;

    var rounded = Math.max(1, Math.min(5, Math.round(rUtama)));
    dist[rounded] = (dist[rounded] || 0) + 1;

    // Ambil demografi dari SURVEI_KEPUASAN (fallback ke DATA_TAMU jika survei lama)
    var ticketRef = String(s.kode_tiket || '').trim().toUpperCase();
    var linkedGuest = guestByTicket[ticketRef] || {};
    var jk = cleanText_(s.jenis_kelamin || linkedGuest.jenis_kelamin, 30);
    var gen = cleanText_(s.generasi_usia || linkedGuest.generasi_usia, 60);

    if (jk.toLowerCase().indexOf('laki') !== -1) {
      genderCounts['Laki-laki']++;
    } else if (jk.toLowerCase().indexOf('perempuan') !== -1) {
      genderCounts['Perempuan']++;
    }

    if (gen) {
      generationCounts[gen] = (generationCounts[gen] || 0) + 1;
    } else {
      generationCounts['Belum Diisi'] = (generationCounts['Belum Diisi'] || 0) + 1;
    }

    if (s.waktu_survei) {
      var dObj = new Date(s.waktu_survei);
      if (!isNaN(dObj.getTime())) {
        var dk = formatDatePart_(dObj, 'yyyy-MM-dd');
        if (!earliestDate || dk < earliestDate) earliestDate = dk;
        if (!latestDate || dk > latestDate) latestDate = dk;
      }
    }

    var saranText = cleanText_(s.saran_masukan, 600);
    if (saranText) {
      saranPublik.push({
        id: String(s.id_survei || ('SRV-' + (i + 1))),
        waktu_survei: String(s.waktu_survei || ''),
        rating_utama: Number(rUtama.toFixed(2)),
        saran_masukan: saranText,
        generasi_usia: gen || ''
      });
    }
  }

  saranPublik.sort(function (a, b) {
    return String(b.waktu_survei || '').localeCompare(String(a.waktu_survei || ''));
  });

  var genderTotal = genderCounts['Laki-laki'] + genderCounts['Perempuan'];
  var perJenisKelamin = {
    laki_laki: genderCounts['Laki-laki'],
    laki_laki_persen: genderTotal > 0 ? Number(((genderCounts['Laki-laki'] / genderTotal) * 100).toFixed(2)) : 0,
    perempuan: genderCounts['Perempuan'],
    perempuan_persen: genderTotal > 0 ? Number(((genderCounts['Perempuan'] / genderTotal) * 100).toFixed(2)) : 0
  };

  var perGenerasi = [];
  for (var genKey in generationCounts) {
    if (generationCounts[genKey] > 0) {
      perGenerasi.push({
        generasi: genKey,
        jumlah: generationCounts[genKey],
        persentase: total > 0 ? Number(((generationCounts[genKey] / total) * 100).toFixed(1)) : 0
      });
    }
  }
  perGenerasi.sort(function (a, b) {
    return b.jumlah - a.jumlah;
  });

  var avgUtama = total > 0 ? Number((sumUtama / total).toFixed(2)) : 0;
  var avgKeramahan = total > 0 ? Number((sumKeramahan / total).toFixed(2)) : 0;
  var avgKecepatan = total > 0 ? Number((sumKecepatan / total).toFixed(2)) : 0;
  var avgKenyamanan = total > 0 ? Number((sumKenyamanan / total).toFixed(2)) : 0;
  var avgInformasi = total > 0 ? Number((sumInformasi / total).toFixed(2)) : 0;

  var tingkatKepuasan = total > 0 ? Number(((avgUtama / 5) * 100).toFixed(1)) : 0;
  var mutuKode = '—';
  var mutuLabel = 'Belum Ada Data';

  if (total > 0) {
    if (tingkatKepuasan >= 88.31) {
      mutuKode = 'A';
      mutuLabel = 'Sangat Baik';
    } else if (tingkatKepuasan >= 76.61) {
      mutuKode = 'B';
      mutuLabel = 'Baik';
    } else if (tingkatKepuasan >= 65.0) {
      mutuKode = 'C';
      mutuLabel = 'Kurang Baik';
    } else {
      mutuKode = 'D';
      mutuLabel = 'Tidak Baik';
    }
  }

  return {
    total_responden: total,
    nilai_rata_rata: avgUtama,
    skala_maksimal: 5,
    tingkat_kepuasan: tingkatKepuasan,
    mutu_kode: mutuKode,
    mutu_label: mutuLabel,
    periode_awal: earliestDate,
    periode_akhir: latestDate,
    distribusi_bintang: dist,
    per_jenis_kelamin: perJenisKelamin,
    per_generasi: perGenerasi,
    unsur_pelayanan: [
      {
        nomor: 1,
        nama: 'Keramahan Pelayanan',
        skor: avgKeramahan,
        persentase: total > 0 ? Number(((avgKeramahan / 5) * 100).toFixed(2)) : 0
      },
      {
        nomor: 2,
        nama: 'Kecepatan Pelayanan',
        skor: avgKecepatan,
        persentase: total > 0 ? Number(((avgKecepatan / 5) * 100).toFixed(2)) : 0
      },
      {
        nomor: 3,
        nama: 'Kenyamanan Ruangan',
        skor: avgKenyamanan,
        persentase: total > 0 ? Number(((avgKenyamanan / 5) * 100).toFixed(2)) : 0
      },
      {
        nomor: 4,
        nama: 'Kejelasan Informasi',
        skor: avgInformasi,
        persentase: total > 0 ? Number(((avgInformasi / 5) * 100).toFixed(2)) : 0
      }
    ],
    saran_publik: saranPublik.slice(0, 20),
    waktu_server: new Date().toISOString()
  };
}

function handleGetTicketStatus_(payload) {
  var kodeTiket = String(payload.kode_tiket || '').trim().toUpperCase();
  if (!kodeTiket) {
    throw new Error('Mohon masukkan kode tiket kunjungan Anda.');
  }

  var found = findGuestRowByTicket_(kodeTiket);
  if (!found) {
    throw new Error('Kode tiket "' + kodeTiket + '" tidak ditemukan. Mohon periksa kembali penulisan kode tiket Anda.');
  }

  return sanitizePublicTicket_(found.record);
}

function handleCheckoutGuest_(payload) {
  var kodeTiket = String(payload.kode_tiket || '').trim().toUpperCase();
  var rating = payload.rating_layanan !== undefined && payload.rating_layanan !== '' && payload.rating_layanan !== null
    ? parseInt(payload.rating_layanan, 10)
    : null;

  if (!kodeTiket) {
    throw new Error('Kode tiket wajib diisi untuk menyelesaikan kunjungan.');
  }
  if (rating !== null && (isNaN(rating) || rating < 1 || rating > 5)) {
    throw new Error('Penilaian layanan harus berupa angka 1 hingga 5 bintang.');
  }

  var lock = LockService.getScriptLock();
  var acquired = lock.tryLock(20000);
  if (!acquired) {
    throw new Error('Sistem sedang sibuk. Mohon coba kembali sesaat lagi.');
  }

  try {
    var found = findGuestRowByTicket_(kodeTiket);
    if (!found) {
      throw new Error('Kode tiket "' + kodeTiket + '" tidak ditemukan.');
    }

    var sheet = found.sheet;
    var rowNum = found.rowNumber;
    var nowIso = new Date().toISOString();

    if (String(found.record.status_kunjungan || '').toUpperCase() === 'SELESAI') {
      return sanitizePublicTicket_(found.record);
    }

    if (!found.record.waktu_keluar) {
      sheet.getRange(rowNum, 3).setValue(nowIso);
      found.record.waktu_keluar = nowIso;
    }

    sheet.getRange(rowNum, 15).setValue('SELESAI');
    found.record.status_kunjungan = 'SELESAI';

    if (rating !== null) {
      sheet.getRange(rowNum, 17).setValue(rating);
      found.record.rating_layanan = rating;
    }

    SpreadsheetApp.flush();
    return sanitizePublicTicket_(found.record);
  } finally {
    lock.releaseLock();
  }
}

/**
 * ============================================================================
 * HANDLERS INTERNAL (PIMPINAN, SEKRETARIS, RESEPSIONIS, SUPER ADMIN)
 * ============================================================================
 */
function handleLoginInternal_(payload) {
  var pin = String(payload.pin || '').trim();
  if (!pin || pin.length < 4) {
    throw new Error('Mohon masukkan PIN akses internal Anda.');
  }

  var cache = CacheService.getScriptCache();
  var lockKey = 'SIGAP_LOGIN_LOCKED';
  var failKey = 'SIGAP_LOGIN_FAILS';
  if (cache.get(lockKey) === '1') {
    throw new Error(
      'Terlalu banyak percobaan PIN gagal. Demi keamanan, akses login dikunci sementara selama 15 menit.'
    );
  }

  var hashedInput = sha256Hex_(pin);
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var userSheet = ss.getSheetByName(CONFIG.SHEETS.USERS_INTERNAL);
  var rawRows = userSheet && userSheet.getLastRow() >= 2 ? userSheet.getDataRange().getValues() : [];
  var matched = null;
  var matchedRowNum = -1;
  var matchedPlaintext = false;

  for (var i = 1; i < rawRows.length; i++) {
    var row = rawRows[i];
    var isActive = row[4] === true || String(row[4]).toUpperCase() === 'TRUE';
    if (!isActive) continue;

    var storedPin = String(row[3] || '').trim();
    if (constantTimeEquals_(storedPin, hashedInput)) {
      matched = {
        user_id: String(row[0] || '').trim().toUpperCase(),
        nama_petugas: String(row[1] || '').trim(),
        role: row[2],
        pin_hash: storedPin,
        id_pejabat: String(row[5] || '').trim().toUpperCase()
      };
      matchedRowNum = i + 1;
      break;
    }
    if (storedPin && constantTimeEquals_(storedPin, pin)) {
      matched = {
        user_id: String(row[0] || '').trim().toUpperCase(),
        nama_petugas: String(row[1] || '').trim(),
        role: row[2],
        pin_hash: hashedInput,
        id_pejabat: String(row[5] || '').trim().toUpperCase()
      };
      matchedRowNum = i + 1;
      matchedPlaintext = true;
      break;
    }
  }

  if (!matched) {
    var fails = parseInt(cache.get(failKey) || '0', 10) + 1;
    if (fails >= CONFIG.LOGIN_MAX_FAILS) {
      cache.put(lockKey, '1', CONFIG.LOGIN_LOCK_SECONDS);
      cache.remove(failKey);
      throw new Error(
        'Terlalu banyak percobaan PIN salah (5 kali). Akses login dikunci sementara selama 15 menit.'
      );
    }
    cache.put(failKey, String(fails), 300);
    var sisa = CONFIG.LOGIN_MAX_FAILS - fails;
    throw new Error(
      'PIN akses tidak sesuai atau akun belum diaktifkan. Sisa percobaan: ' + sisa + '.'
    );
  }

  // Login sukses: bersihkan hitungan gagal & migrasi otomatis PIN plaintext ke SHA-256
  cache.remove(failKey);
  if (matchedPlaintext && matchedRowNum >= 2) {
    try {
      userSheet.getRange(matchedRowNum, 4).setValue(hashedInput);
      SpreadsheetApp.flush();
      invalidateUsersCache_();
    } catch (migErr) {
      Logger.log('Peringatan migrasi hash PIN: ' + formatErrorMessage_(migErr));
    }
  }

  var matchedRole = normalizeRole_(matched.role);
  if (VALID_ROLES.indexOf(matchedRole) === -1) {
    throw new Error(
      'Peran akun ("' +
        String(matched.role || '').trim() +
        '") pada sheet USERS_INTERNAL tidak valid. Gunakan salah satu: SUPER_ADMIN, RESEPSIONIS, SEKRETARIS, PIMPINAN, atau PEJABAT.'
    );
  }
  var matchedOfficialId = matched.id_pejabat;
  if (!matchedOfficialId && matchedRole === 'PIMPINAN') {
    matchedOfficialId = 'PIM-01';
  }

  var sessionUser = {
    user_id: matched.user_id,
    nama_petugas: matched.nama_petugas,
    role: matchedRole,
    id_pejabat: matchedOfficialId,
    pin_version: String(matched.pin_hash || '').slice(0, 12)
  };

  var token = createSessionToken_(sessionUser);

  return {
    user: {
      user_id: sessionUser.user_id,
      nama_petugas: sessionUser.nama_petugas,
      role: sessionUser.role,
      id_pejabat: sessionUser.id_pejabat
    },
    token: token,
    expires_in_hours: CONFIG.TOKEN_TTL_HOURS
  };
}

function getEffectiveOfficialId_(currentUser) {
  var id = String((currentUser && currentUser.id_pejabat) || '').trim().toUpperCase();
  if (!id && currentUser && currentUser.role === 'PIMPINAN') {
    return 'PIM-01';
  }
  return id;
}

function matchesOfficialTarget_(tujuanText, officialObj) {
  if (!officialObj) return false;
  var tujuan = String(tujuanText || '').trim().toLowerCase();
  if (!tujuan) return false;

  var offId = String(officialObj.id_pejabat || '').trim().toUpperCase();
  var offName = String(officialObj.nama_pejabat || '').trim().toLowerCase();

  if (offId === 'PIM-01' && (tujuan === 'pimpinan instansi' || tujuan.indexOf('pimpinan instansi') === 0)) {
    return true;
  }
  if (!offName || offName.length < 4) return false;
  if (
    tujuan === offName ||
    tujuan.indexOf(offName + ' (') === 0 ||
    tujuan.indexOf(offName + ' —') === 0 ||
    tujuan.indexOf(offName + ' -') === 0
  ) {
    return true;
  }
  return tujuan.indexOf(offName) !== -1;
}

function canUserAccessTarget_(currentUser, tujuanText, officials) {
  var role = String(currentUser.role || '').toUpperCase();
  if (role === 'SUPER_ADMIN' || role === 'RESEPSIONIS') {
    return true;
  }

  // Sekretaris: hanya melihat seluruh tamu jajaran Pimpinan (pejabat yang tampil di Dashboard)
  if (role === 'SEKRETARIS') {
    var lower = String(tujuanText || '').trim().toLowerCase();
    if (lower.indexOf('pimpinan instansi') !== -1) return true;
    for (var i = 0; i < officials.length; i++) {
      if (isOfficialVisibleOnDashboard_(officials[i].tampil_dashboard)) {
        if (matchesOfficialTarget_(tujuanText, officials[i])) {
          return true;
        }
      }
    }
    return false;
  }

  // Pejabat / Pimpinan individu: hanya melihat tamu yang berkunjung kepada dirinya sendiri
  var myId = getEffectiveOfficialId_(currentUser);
  if (!myId) return false;
  for (var j = 0; j < officials.length; j++) {
    if (String(officials[j].id_pejabat).trim().toUpperCase() === myId) {
      return matchesOfficialTarget_(tujuanText, officials[j]);
    }
  }
  return false;
}

function canUserManageOfficial_(currentUser, officialObj) {
  if (!officialObj) return false;
  var role = String(currentUser.role || '').toUpperCase();
  if (role === 'SUPER_ADMIN' || role === 'RESEPSIONIS') {
    return true;
  }
  if (role === 'SEKRETARIS') {
    return isOfficialVisibleOnDashboard_(officialObj.tampil_dashboard);
  }
  var myId = getEffectiveOfficialId_(currentUser);
  return Boolean(myId) && String(officialObj.id_pejabat).trim().toUpperCase() === myId;
}

function handleGetDashboardData_(payload, currentUser) {
  var officials = readSheetObjects_(CONFIG.SHEETS.STATUS_PIMPINAN);
  for (var oi = 0; oi < officials.length; oi++) {
    officials[oi].tampil_dashboard = isOfficialVisibleOnDashboard_(officials[oi].tampil_dashboard);
  }

  var rawGuests = readSheetObjects_(CONFIG.SHEETS.DATA_TAMU);
  var rawPlans = readSheetObjects_(CONFIG.SHEETS.RENCANA_KUNJUNGAN);
  var rawSurveys = readSheetObjects_(CONFIG.SHEETS.SURVEI_KEPUASAN);

  // Saring data langsung di server sesuai hak akses role & id_pejabat
  var allGuests = [];
  for (var gi = 0; gi < rawGuests.length; gi++) {
    if (canUserAccessTarget_(currentUser, rawGuests[gi].tujuan_pejabat, officials)) {
      allGuests.push(rawGuests[gi]);
    }
  }

  var allPlans = [];
  for (var pi = 0; pi < rawPlans.length; pi++) {
    if (canUserAccessTarget_(currentUser, rawPlans[pi].tujuan_pejabat, officials)) {
      allPlans.push(rawPlans[pi]);
    }
  }

  var guestByTicketMap = {};
  for (var gm = 0; gm < rawGuests.length; gm++) {
    var gTicket = String(rawGuests[gm].kode_tiket || '').trim().toUpperCase();
    if (gTicket) guestByTicketMap[gTicket] = rawGuests[gm];
  }

  var isSuperAdmin = normalizeRole_(currentUser.role) === 'SUPER_ADMIN';
  var allSurveys = [];
  for (var si = 0; si < rawSurveys.length; si++) {
    if (canUserAccessTarget_(currentUser, rawSurveys[si].tujuan_pejabat, officials)) {
      var sItem = rawSurveys[si];
      var sTicket = String(sItem.kode_tiket || '').trim().toUpperCase();
      var linkedGuestRec = guestByTicketMap[sTicket] || {};
      var resolvedName = String(sItem.nama_tamu || linkedGuestRec.nama_tamu || '').trim();
      allSurveys.push({
        id_survei: String(sItem.id_survei || ''),
        waktu_survei: String(sItem.waktu_survei || ''),
        kode_tiket: isSuperAdmin ? sTicket : '',
        nama_tamu: isSuperAdmin ? resolvedName : 'Responden Anonim',
        tujuan_pejabat: String(sItem.tujuan_pejabat || ''),
        rating_utama: Number(sItem.rating_utama) || 0,
        skor_keramahan: Number(sItem.skor_keramahan) || 0,
        skor_kecepatan: Number(sItem.skor_kecepatan) || 0,
        skor_kenyamanan: Number(sItem.skor_kenyamanan) || 0,
        skor_informasi: Number(sItem.skor_informasi) || 0,
        saran_masukan: String(sItem.saran_masukan || ''),
        jenis_kelamin: String(sItem.jenis_kelamin || ''),
        generasi_usia: String(sItem.generasi_usia || '')
      });
    }
  }

  var manageableOfficials = [];
  var linkedOfficialName = '';
  var effectiveId = getEffectiveOfficialId_(currentUser);
  for (var mi = 0; mi < officials.length; mi++) {
    if (canUserManageOfficial_(currentUser, officials[mi])) {
      manageableOfficials.push(officials[mi]);
    }
    if (effectiveId && String(officials[mi].id_pejabat).trim().toUpperCase() === effectiveId) {
      linkedOfficialName = String(officials[mi].nama_pejabat || '');
    }
  }

  allGuests.sort(function (a, b) {
    return String(b.waktu_masuk || '').localeCompare(String(a.waktu_masuk || ''));
  });

  allPlans.sort(function (a, b) {
    return String(b.tanggal_rencana || '').localeCompare(String(a.tanggal_rencana || ''));
  });

  allSurveys.sort(function (a, b) {
    return String(b.waktu_survei || '').localeCompare(String(a.waktu_survei || ''));
  });

  var todayKey = formatDatePart_(new Date(), 'yyyy-MM-dd');
  var currentMonthKey = formatDatePart_(new Date(), 'yyyy-MM');

  var totalHariIni = 0;
  var totalBulanIni = 0;
  var menunggu = 0;
  var disetujui = 0;
  var dialihkan = 0;
  var selesai = 0;
  var ratingSum = 0;
  var ratingCount = 0;
  var durationSumMinutes = 0;
  var durationCount = 0;

  var byCategory = {};

  var dailyCountsMap = {};

  for (var i = 0; i < allGuests.length; i++) {
    var g = allGuests[i];
    var dObj = g.waktu_masuk ? new Date(g.waktu_masuk) : null;
    var dateKey = dObj && !isNaN(dObj.getTime()) ? formatDatePart_(dObj, 'yyyy-MM-dd') : '';
    var monthKey = dObj && !isNaN(dObj.getTime()) ? formatDatePart_(dObj, 'yyyy-MM') : '';

    if (dateKey === todayKey) {
      totalHariIni++;
      if (g.status_kunjungan === 'MENUNGGU_KONFIRMASI') menunggu++;
      else if (g.status_kunjungan === 'DISETUJUI_MASUK') disetujui++;
      else if (g.status_kunjungan === 'DIALIHKAN') dialihkan++;
      else if (g.status_kunjungan === 'SELESAI') selesai++;
    }

    if (monthKey === currentMonthKey) {
      totalBulanIni++;
    }

    if (dateKey) {
      dailyCountsMap[dateKey] = (dailyCountsMap[dateKey] || 0) + 1;
    }

    var cat = normalizeCategoryLabel_(g.kategori_keperluan);
    byCategory[cat] = (byCategory[cat] || 0) + 1;

    var r = parseInt(g.rating_layanan, 10);
    if (!isNaN(r) && r >= 1 && r <= 5) {
      ratingSum += r;
      ratingCount++;
    }

    if (g.waktu_masuk && g.waktu_keluar) {
      var tIn = new Date(g.waktu_masuk).getTime();
      var tOut = new Date(g.waktu_keluar).getTime();
      if (!isNaN(tIn) && !isNaN(tOut) && tOut > tIn) {
        durationSumMinutes += (tOut - tIn) / 60000;
        durationCount++;
      }
    }
  }

  var trenHarian = [];
  for (var offset = 6; offset >= 0; offset--) {
    var dt = new Date();
    dt.setDate(dt.getDate() - offset);
    var dk = formatDatePart_(dt, 'yyyy-MM-dd');
    trenHarian.push({
      tanggal: dk,
      label: formatDatePart_(dt, 'dd/MM'),
      jumlah: dailyCountsMap[dk] || 0
    });
  }

  var pimpinanUtama = null;
  for (var p = 0; p < officials.length; p++) {
    officials[p].tampil_dashboard = isOfficialVisibleOnDashboard_(officials[p].tampil_dashboard);
    if (String(officials[p].id_pejabat).toUpperCase() === 'PIM-01') {
      pimpinanUtama = officials[p];
    }
  }
  if (!pimpinanUtama && officials.length > 0) {
    pimpinanUtama = officials[0];
  }

  return {
    user: {
      user_id: currentUser.user_id,
      nama_petugas: currentUser.nama_petugas,
      role: currentUser.role,
      id_pejabat: effectiveId,
      nama_pejabat_tertaut: linkedOfficialName
    },
    pimpinan: pimpinanUtama,
    daftar_pejabat: officials,
    daftar_pejabat_kelola: manageableOfficials,
    daftar_tamu: allGuests.slice(0, 300),
    daftar_rencana: allPlans.slice(0, 150),
    daftar_survei: allSurveys.slice(0, 150),
    statistik: {
      total_semua: allGuests.length,
      total_hari_ini: totalHariIni,
      total_bulan_ini: totalBulanIni,
      menunggu_hari_ini: menunggu,
      sedang_bertamu_hari_ini: disetujui,
      dialihkan_hari_ini: dialihkan,
      selesai_hari_ini: selesai,
      rata_rata_rating: ratingCount > 0 ? Number((ratingSum / ratingCount).toFixed(2)) : 0,
      jumlah_penilaian: ratingCount,
      rata_rata_durasi_menit: durationCount > 0 ? Math.round(durationSumMinutes / durationCount) : 0,
      per_kategori: byCategory,
      tren_7_hari: trenHarian
    },
    waktu_server: new Date().toISOString()
  };
}

function handleUpdateLeaderStatus_(payload, currentUser) {
  var idPejabat = String(payload.id_pejabat || 'PIM-01').trim().toUpperCase();
  var statusKehadiran = String(payload.status_kehadiran || '').trim().toUpperCase();
  var keteranganPublik = cleanText_(payload.keterangan_publik, 300);

  if (VALID_LEADER_STATUS.indexOf(statusKehadiran) === -1) {
    throw new Error('Pilihan status kehadiran pimpinan tidak valid.');
  }

  if (!keteranganPublik) {
    keteranganPublik = getDefaultLeaderNote_(statusKehadiran);
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(CONFIG.SHEETS.STATUS_PIMPINAN);
  var data = sheet.getDataRange().getValues();
  var nowIso = new Date().toISOString();
  var updatedBy = currentUser.nama_petugas + ' (' + currentUser.role + ')';

  for (var r = 1; r < data.length; r++) {
    if (String(data[r][0]).trim().toUpperCase() === idPejabat) {
      var targetOfficialObj = {
        id_pejabat: data[r][0],
        nama_pejabat: data[r][1],
        tampil_dashboard: isOfficialVisibleOnDashboard_(data[r][11])
      };
      if (!canUserManageOfficial_(currentUser, targetOfficialObj)) {
        throw new Error('Anda hanya berwenang memperbarui status kehadiran sesuai kewenangan akun Anda.');
      }

      var rowNum = r + 1;
      sheet.getRange(rowNum, 4, 1, 4).setValues([[
        statusKehadiran,
        sanitizeSheetCell_(keteranganPublik),
        nowIso,
        sanitizeSheetCell_(updatedBy)
      ]]);

      var currentTampil = isOfficialVisibleOnDashboard_(data[r][11]);
      if (payload.tampil_dashboard !== undefined) {
        if (currentUser.role !== 'SUPER_ADMIN' && currentUser.role !== 'RESEPSIONIS') {
          throw new Error('Hanya Front Office atau Super Admin yang dapat mengubah tampilan pejabat di Dashboard.');
        }
        currentTampil = isOfficialVisibleOnDashboard_(payload.tampil_dashboard);
        sheet.getRange(rowNum, 12).setValue(currentTampil);
      }

      SpreadsheetApp.flush();

      return {
        id_pejabat: data[r][0],
        nama_pejabat: data[r][1],
        jabatan: data[r][2],
        status_kehadiran: statusKehadiran,
        keterangan_publik: keteranganPublik,
        terakhir_diperbarui: nowIso,
        diperbarui_oleh: updatedBy,
        tampil_dashboard: currentTampil
      };
    }
  }

  throw new Error('Data pejabat dengan kode "' + idPejabat + '" tidak ditemukan.');
}

function handleUpdateGuestDisposition_(payload, currentUser) {
  var kodeTiket = String(payload.kode_tiket || '').trim().toUpperCase();
  var statusKunjungan = String(payload.status_kunjungan || '').trim().toUpperCase();
  var catatanPimpinan = cleanText_(payload.catatan_pimpinan, 400);
  var tujuanBaru = cleanText_(payload.tujuan_pejabat, 120);

  if (!kodeTiket) {
    throw new Error('Kode tiket wajib ditentukan.');
  }
  if (VALID_VISIT_STATUS.indexOf(statusKunjungan) === -1) {
    throw new Error('Status kunjungan tidak valid.');
  }

  var lock = LockService.getScriptLock();
  var acquired = lock.tryLock(20000);
  if (!acquired) {
    throw new Error('Sistem sedang sibuk. Mohon ulangi beberapa saat lagi.');
  }

  try {
    var found = findGuestRowByTicket_(kodeTiket);
    if (!found) {
      throw new Error('Tiket "' + kodeTiket + '" tidak ditemukan.');
    }

    var allOfficials = readSheetObjects_(CONFIG.SHEETS.STATUS_PIMPINAN);
    if (!canUserAccessTarget_(currentUser, found.record.tujuan_pejabat, allOfficials)) {
      throw new Error('Anda tidak memiliki kewenangan memproses tamu yang ditujukan kepada pejabat lain.');
    }

    var prevStatus = String(found.record.status_kunjungan || 'MENUNGGU_KONFIRMASI').trim().toUpperCase();
    if (prevStatus === 'SELESAI') {
      throw new Error('Kunjungan ini sudah selesai dan terkunci.');
    }
    if (prevStatus === 'DITOLAK_JADWAL_ULANG') {
      throw new Error('Keputusan kunjungan ini sudah tercatat sebagai Dijadwalkan Ulang dan terkunci untuk mencegah perubahan ganda.');
    }
    if (prevStatus === 'DISETUJUI_MASUK' && statusKunjungan !== 'SELESAI') {
      throw new Error('Tamu ini sudah disetujui masuk (keputusan terkunci). Aksi yang tersedia hanya Tandai Selesai (Check-Out).');
    }

    var sheet = found.sheet;
    var rowNum = found.rowNumber;

    if (tujuanBaru) {
      sheet.getRange(rowNum, 8).setValue(sanitizeSheetCell_(tujuanBaru));
      found.record.tujuan_pejabat = tujuanBaru;
    }

    sheet.getRange(rowNum, 15).setValue(statusKunjungan);
    found.record.status_kunjungan = statusKunjungan;

    var auditStamp = formatAuditStamp_(currentUser);
    var finalNote = catatanPimpinan;
    if (finalNote) {
      if (finalNote.indexOf('• ') === -1 || finalNote.indexOf('WITA') === -1) {
        finalNote = finalNote + ' [' + auditStamp + ']';
      }
    } else if (statusKunjungan === 'DISETUJUI_MASUK') {
      finalNote = 'Disetujui masuk oleh ' + auditStamp + '.';
    } else if (statusKunjungan === 'DIALIHKAN' && tujuanBaru) {
      finalNote = 'Diarahkan ke ' + tujuanBaru + ' oleh ' + auditStamp + '.';
    }

    if (finalNote) {
      sheet.getRange(rowNum, 16).setValue(sanitizeSheetCell_(finalNote));
      found.record.catatan_pimpinan = finalNote;
    } else if (payload.catatan_pimpinan !== undefined) {
      sheet.getRange(rowNum, 16).setValue('');
      found.record.catatan_pimpinan = '';
    }

    if (statusKunjungan === 'SELESAI' && !found.record.waktu_keluar) {
      var nowIso = new Date().toISOString();
      sheet.getRange(rowNum, 3).setValue(nowIso);
      found.record.waktu_keluar = nowIso;
    }

    SpreadsheetApp.flush();
    return {
      tiket: found.record,
      diperbarui_oleh: currentUser.nama_petugas
    };
  } finally {
    lock.releaseLock();
  }
}

function handleUpdatePlannedVisitStatus_(payload, currentUser) {
  var kodeRencana = String(payload.kode_rencana || '').trim().toUpperCase();
  var statusRencana = String(payload.status_rencana || '').trim().toUpperCase();
  var catatanPetugas = cleanText_(payload.catatan_petugas, 400);

  if (!kodeRencana) {
    throw new Error('Kode rencana kunjungan wajib ditentukan.');
  }
  if (VALID_PLAN_STATUS.indexOf(statusRencana) === -1) {
    throw new Error('Status rencana kunjungan tidak valid.');
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(CONFIG.SHEETS.RENCANA_KUNJUNGAN);
  var data = sheet.getDataRange().getValues();
  var allOfficials = readSheetObjects_(CONFIG.SHEETS.STATUS_PIMPINAN);
  var tujuanBaru = cleanText_(payload.tujuan_pejabat, 120);

  for (var r = 1; r < data.length; r++) {
    if (String(data[r][0]).trim().toUpperCase() === kodeRencana) {
      if (!canUserAccessTarget_(currentUser, data[r][11], allOfficials)) {
        throw new Error('Anda tidak memiliki kewenangan memproses rencana kunjungan milik pejabat lain.');
      }

      var prevStatus = String(data[r][15] || 'TERJADWAL').trim().toUpperCase();
      var actorRole = normalizeRole_(currentUser.role);

      if (prevStatus !== 'TERJADWAL') {
        var prevLabel =
          prevStatus === 'DISETUJUI'
            ? 'Jadwal Disetujui'
            : prevStatus === 'JADWAL_ULANG'
              ? 'Dijadwalkan Ulang'
              : prevStatus === 'HADIR'
                ? 'Sudah Hadir'
                : prevStatus === 'DIBATALKAN'
                  ? 'Dibatalkan'
                  : prevStatus;
        throw new Error(
          'Keputusan untuk rencana kunjungan ini sudah tercatat sebagai "' +
            prevLabel +
            '" dan terkunci agar tidak terjadi perubahan ganda.'
        );
      }

      if (actorRole === 'RESEPSIONIS' && statusRencana === 'DISETUJUI') {
        throw new Error(
          'Front Office hanya berwenang mengarahkan tujuan kunjungan. Persetujuan jadwal dilakukan oleh Pejabat Tujuan, Sekretaris Pimpinan, atau Super Admin.'
        );
      }

      if (tujuanBaru) {
        sheet.getRange(r + 1, 12).setValue(sanitizeSheetCell_(tujuanBaru));
      }

      var auditStamp = formatAuditStamp_(currentUser);
      var actionPrefix =
        statusRencana === 'DISETUJUI' && prevStatus !== 'DISETUJUI'
          ? 'Disetujui oleh ' + auditStamp
          : tujuanBaru
            ? 'Diarahkan ke ' + tujuanBaru + ' oleh ' + auditStamp
            : statusRencana === 'JADWAL_ULANG'
              ? 'Dijadwalkan ulang oleh ' + auditStamp
              : 'Diperbarui oleh ' + auditStamp;

      var stampedNote = catatanPetugas
        ? actionPrefix + ' — ' + catatanPetugas
        : actionPrefix + '.';

      sheet.getRange(r + 1, 16).setValue(statusRencana);
      sheet.getRange(r + 1, 17).setValue(sanitizeSheetCell_(stampedNote));
      SpreadsheetApp.flush();
      return {
        kode_rencana: kodeRencana,
        status_rencana: statusRencana,
        catatan_petugas: stampedNote
      };
    }
  }

  throw new Error('Rencana kunjungan "' + kodeRencana + '" tidak ditemukan.');
}

function handleDeleteGuestVisit_(payload) {
  var kodeTiket = String(payload.kode_tiket || '').trim().toUpperCase();
  var hapusSurvei = payload.hapus_survei !== false;

  if (!kodeTiket) {
    throw new Error('Kode tiket wajib ditentukan.');
  }

  var lock = LockService.getScriptLock();
  var acquired = lock.tryLock(20000);
  if (!acquired) {
    throw new Error('Sistem sedang sibuk. Mohon ulangi beberapa saat lagi.');
  }

  try {
    var found = findGuestRowByTicket_(kodeTiket);
    if (!found) {
      throw new Error('Tiket "' + kodeTiket + '" tidak ditemukan.');
    }

    var driveFileId = String(found.record.drive_file_id || '').trim();
    var photoDeleted = false;
    if (driveFileId) {
      try {
        var driveFile = DriveApp.getFileById(driveFileId);
        driveFile.setTrashed(true);
        photoDeleted = true;
      } catch (driveErr) {
        Logger.log('Hapus foto swafoto Drive (' + driveFileId + ') dilewati: ' + formatErrorMessage_(driveErr));
      }
    }

    found.sheet.deleteRow(found.rowNumber);

    var surveysDeleted = 0;
    if (hapusSurvei) {
      var ss = SpreadsheetApp.getActiveSpreadsheet();
      var surveySheet = ss.getSheetByName(CONFIG.SHEETS.SURVEI_KEPUASAN);
      if (surveySheet && surveySheet.getLastRow() >= 2) {
        var sData = surveySheet.getDataRange().getValues();
        for (var sr = sData.length - 1; sr >= 1; sr--) {
          if (String(sData[sr][2] || '').trim().toUpperCase() === kodeTiket) {
            surveySheet.deleteRow(sr + 1);
            surveysDeleted++;
          }
        }
      }
    }

    SpreadsheetApp.flush();
    return {
      deleted_ticket: kodeTiket,
      photo_deleted: photoDeleted,
      surveys_deleted: surveysDeleted
    };
  } finally {
    lock.releaseLock();
  }
}

function handleDeletePlannedVisit_(payload) {
  var kodeRencana = String(payload.kode_rencana || '').trim().toUpperCase();
  if (!kodeRencana) {
    throw new Error('Kode rencana kunjungan wajib ditentukan.');
  }

  var lock = LockService.getScriptLock();
  var acquired = lock.tryLock(20000);
  if (!acquired) {
    throw new Error('Sistem sedang sibuk. Mohon ulangi beberapa saat lagi.');
  }

  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(CONFIG.SHEETS.RENCANA_KUNJUNGAN);
    if (!sheet || sheet.getLastRow() < 2) {
      throw new Error('Rencana kunjungan "' + kodeRencana + '" tidak ditemukan.');
    }

    var data = sheet.getDataRange().getValues();
    for (var r = 1; r < data.length; r++) {
      if (String(data[r][0] || '').trim().toUpperCase() === kodeRencana) {
        sheet.deleteRow(r + 1);
        SpreadsheetApp.flush();
        return {
          deleted_plan: kodeRencana
        };
      }
    }

    throw new Error('Rencana kunjungan "' + kodeRencana + '" tidak ditemukan.');
  } finally {
    lock.releaseLock();
  }
}

function handleManageOfficial_(payload, currentUser) {
  var mode = String(payload.mode || 'upsert').toLowerCase();
  var idPejabat = cleanText_(payload.id_pejabat, 24).toUpperCase();
  var namaPejabat = cleanText_(payload.nama_pejabat, 120);
  var jabatan = cleanText_(payload.jabatan, 120);
  var statusKehadiran = String(payload.status_kehadiran || 'ADA_DI_KANTOR').toUpperCase();
  var keteranganPublik = cleanText_(payload.keterangan_publik, 300);
  var nipPejabat = cleanText_(payload.nip_pejabat, 40);
  var fungsiTupoksi = cleanText_(payload.fungsi_tupoksi, 500);
  var urlFotoManual = cleanText_(payload.url_foto_pejabat, 400);
  if (urlFotoManual && !/^https:\/\//i.test(urlFotoManual)) {
    throw new Error('URL foto pejabat manual wajib menggunakan protokol https:// yang aman.');
  }
  var fotoBase64 = String(payload.foto_base64 || '').trim();
  var hapusFoto = payload.hapus_foto === true;
  var hasTampilParam = payload.tampil_dashboard !== undefined;
  var tampilDashboardInput = isOfficialVisibleOnDashboard_(payload.tampil_dashboard);
  var hasWaParam = payload.no_whatsapp_pejabat !== undefined;
  var noWaPejabatInput = hasWaParam ? normalizeWhatsApp_(payload.no_whatsapp_pejabat) : '';

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(CONFIG.SHEETS.STATUS_PIMPINAN);
  var data = sheet.getDataRange().getValues();
  var nowIso = new Date().toISOString();
  var updatedBy = currentUser.nama_petugas + ' (' + currentUser.role + ')';

  if (mode === 'delete') {
    if (!idPejabat || idPejabat === 'PIM-01') {
      throw new Error('Data Pimpinan Utama (PIM-01) tidak dapat dihapus.');
    }
    for (var d = 1; d < data.length; d++) {
      if (String(data[d][0]).trim().toUpperCase() === idPejabat) {
        sheet.deleteRow(d + 1);
        SpreadsheetApp.flush();
        return { deleted: idPejabat };
      }
    }
    throw new Error('Pejabat tidak ditemukan.');
  }

  if (!namaPejabat || !jabatan) {
    throw new Error('Nama pejabat dan jabatan/bagian wajib diisi.');
  }
  if (VALID_LEADER_STATUS.indexOf(statusKehadiran) === -1) {
    statusKehadiran = 'ADA_DI_KANTOR';
  }
  if (!keteranganPublik) {
    keteranganPublik = getDefaultLeaderNote_(statusKehadiran);
  }

  var targetId = idPejabat || ('BID-' + String(data.length).padStart(2, '0'));
  var uploadedPhoto = null;
  if (fotoBase64) {
    uploadedPhoto = saveOfficialPhotoToDrive_(fotoBase64, targetId, namaPejabat);
  }

  if (idPejabat) {
    for (var r = 1; r < data.length; r++) {
      if (String(data[r][0]).trim().toUpperCase() === idPejabat) {
        var prevStatus = String(data[r][3] || statusKehadiran);
        var prevKet = String(data[r][4] || keteranganPublik);
        var prevUrlFoto = String(data[r][9] || '');
        var prevDriveId = String(data[r][10] || '');
        var prevTampil = isOfficialVisibleOnDashboard_(data[r][11]);
        var finalTampil = hasTampilParam ? tampilDashboardInput : prevTampil;
        var prevWaPejabat = String(data[r][12] || '').replace(/^'+/, '').trim();
        var finalWaPejabat = hasWaParam ? noWaPejabatInput : prevWaPejabat;

        var finalStatus = payload.status_kehadiran ? statusKehadiran : prevStatus;
        var finalKet = payload.keterangan_publik !== undefined && payload.keterangan_publik !== '' ? keteranganPublik : prevKet;
        var finalUrlFoto = hapusFoto
          ? ''
          : uploadedPhoto
            ? uploadedPhoto.url
            : urlFotoManual
              ? urlFotoManual
              : prevUrlFoto;
        var finalDriveId = hapusFoto
          ? ''
          : uploadedPhoto
            ? uploadedPhoto.fileId
            : (urlFotoManual && urlFotoManual !== prevUrlFoto)
              ? ''
              : prevDriveId;

        sheet.getRange(r + 1, 1, 1, 13).setValues([[
          idPejabat,
          sanitizeSheetCell_(namaPejabat),
          sanitizeSheetCell_(jabatan),
          finalStatus,
          sanitizeSheetCell_(finalKet),
          nowIso,
          sanitizeSheetCell_(updatedBy),
          sanitizeSheetCell_(nipPejabat),
          sanitizeSheetCell_(fungsiTupoksi),
          finalUrlFoto,
          finalDriveId,
          finalTampil,
          finalWaPejabat ? "'" + finalWaPejabat : ''
        ]]);
        SpreadsheetApp.flush();
        return {
          id_pejabat: idPejabat,
          nama_pejabat: namaPejabat,
          jabatan: jabatan,
          status_kehadiran: finalStatus,
          keterangan_publik: finalKet,
          terakhir_diperbarui: nowIso,
          diperbarui_oleh: updatedBy,
          nip_pejabat: nipPejabat,
          fungsi_tupoksi: fungsiTupoksi,
          url_foto_pejabat: finalUrlFoto,
          drive_foto_pejabat_id: finalDriveId,
          tampil_dashboard: finalTampil,
          no_whatsapp_pejabat: finalWaPejabat
        };
      }
    }
  }

  var finalNewUrl = uploadedPhoto ? uploadedPhoto.url : urlFotoManual;
  var finalNewDriveId = uploadedPhoto ? uploadedPhoto.fileId : '';
  var finalNewTampil = hasTampilParam ? tampilDashboardInput : true;
  var finalNewWaPejabat = hasWaParam ? noWaPejabatInput : '';

  sheet.appendRow([
    targetId,
    sanitizeSheetCell_(namaPejabat),
    sanitizeSheetCell_(jabatan),
    statusKehadiran,
    sanitizeSheetCell_(keteranganPublik),
    nowIso,
    sanitizeSheetCell_(updatedBy),
    sanitizeSheetCell_(nipPejabat),
    sanitizeSheetCell_(fungsiTupoksi),
    finalNewUrl,
    finalNewDriveId,
    finalNewTampil,
    finalNewWaPejabat ? "'" + finalNewWaPejabat : ''
  ]);
  SpreadsheetApp.flush();

  return {
    id_pejabat: targetId,
    nama_pejabat: namaPejabat,
    jabatan: jabatan,
    status_kehadiran: statusKehadiran,
    keterangan_publik: keteranganPublik,
    terakhir_diperbarui: nowIso,
    diperbarui_oleh: updatedBy,
    nip_pejabat: nipPejabat,
    fungsi_tupoksi: fungsiTupoksi,
    url_foto_pejabat: finalNewUrl,
    drive_foto_pejabat_id: finalNewDriveId,
    tampil_dashboard: finalNewTampil,
    no_whatsapp_pejabat: finalNewWaPejabat
  };
}

function saveOfficialPhotoToDrive_(fotoBase64, idPejabat, namaPejabat) {
  if (fotoBase64.length > CONFIG.MAX_OFFICIAL_BASE64_LEN) {
    throw new Error('Ukuran berkas foto pejabat terlalu besar. Mohon gunakan foto di bawah 650 KB.');
  }
  var rootFolder = DriveApp.getFolderById(CONFIG.DRIVE_ROOT_FOLDER_ID);
  var folderName = 'SIGAP_TAMU_FOTO_PEJABAT';
  var existing = rootFolder.getFoldersByName(folderName);
  var targetFolder = existing.hasNext() ? existing.next() : rootFolder.createFolder(folderName);

  var cleanedBase64 = fotoBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
  var bytes = Utilities.base64Decode(cleanedBase64);
  validateImageBytes_(bytes, 'Foto pejabat harus berupa gambar JPG atau PNG yang valid.');
  var slug = String(namaPejabat || 'PEJABAT')
    .replace(/[^a-zA-Z0-9]/g, '_')
    .toUpperCase()
    .slice(0, 24);
  var fileName = 'PEJABAT_' + idPejabat + '_' + slug + '_' + new Date().getTime() + '.jpg';
  var blob = Utilities.newBlob(bytes, 'image/jpeg', fileName);
  var file = targetFolder.createFile(blob);

  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e1) {
    try {
      file.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (e2) {
      Logger.log('Peringatan setSharing foto pejabat dilewati: ' + formatErrorMessage_(e2));
    }
  }

  var fileId = file.getId();
  return {
    fileId: fileId,
    url: 'https://drive.google.com/uc?export=view&id=' + fileId
  };
}

function handleGetUsersInternal_() {
  var users = readSheetObjects_(CONFIG.SHEETS.USERS_INTERNAL);
  return users.map(function (u) {
    return {
      user_id: String(u.user_id || '').trim().toUpperCase(),
      nama_petugas: String(u.nama_petugas || ''),
      role: normalizeRole_(u.role || 'RESEPSIONIS'),
      status_aktif: u.status_aktif === true || String(u.status_aktif).toUpperCase() === 'TRUE',
      id_pejabat: String(u.id_pejabat || '').trim().toUpperCase(),
      telegram_chat_id: cleanTelegramChatId_(u.telegram_chat_id)
    };
  });
}

function handleManageInternalUser_(payload) {
  var userId = cleanText_(payload.user_id, 24).toUpperCase();
  var namaPetugas = cleanText_(payload.nama_petugas, 100);
  var role = normalizeRole_(payload.role || 'RESEPSIONIS');
  var pinBaru = String(payload.pin_akses || '').trim();
  var statusAktif = payload.status_aktif !== false && String(payload.status_aktif).toUpperCase() !== 'FALSE';
  var idPejabatTautan = cleanText_(payload.id_pejabat, 24).toUpperCase();
  var hasTelegramParam = payload.telegram_chat_id !== undefined;
  var telegramChatId = cleanTelegramChatId_(payload.telegram_chat_id);

  if (VALID_ROLES.indexOf(role) === -1) {
    throw new Error('Peran petugas tidak valid.');
  }
  if (!namaPetugas) {
    throw new Error('Nama petugas wajib diisi.');
  }
  if ((role === 'PIMPINAN' || role === 'PEJABAT') && !idPejabatTautan) {
    throw new Error('Untuk akun Pimpinan atau Pejabat, wajib memilih pejabat yang ditautkan.');
  }
  if (role === 'SUPER_ADMIN' || role === 'RESEPSIONIS' || role === 'SEKRETARIS') {
    idPejabatTautan = '';
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(CONFIG.SHEETS.USERS_INTERNAL);
  var data = sheet.getDataRange().getValues();

  if (pinBaru) {
    if (pinBaru.length < 6 || pinBaru.length > 24 || /\s/.test(pinBaru)) {
      throw new Error('PIN akses harus terdiri dari 6 hingga 24 karakter tanpa spasi.');
    }
    var candidateHash = sha256Hex_(pinBaru);
    for (var chk = 1; chk < data.length; chk++) {
      var rowUid = String(data[chk][0] || '').trim().toUpperCase();
      if (userId && rowUid === userId) continue;
      var rowStored = String(data[chk][3] || '').trim();
      if (rowStored && (rowStored === candidateHash || rowStored === pinBaru)) {
        throw new Error('PIN tersebut sudah digunakan oleh akun lain. Mohon gunakan kombinasi PIN yang berbeda.');
      }
    }
  }

  if (userId) {
    for (var r = 1; r < data.length; r++) {
      if (String(data[r][0]).trim().toUpperCase() === userId) {
        var prevRole = normalizeRole_(data[r][2]);
        var prevActive = data[r][4] === true || String(data[r][4]).toUpperCase() === 'TRUE';

        if (prevRole === 'SUPER_ADMIN' && prevActive && (role !== 'SUPER_ADMIN' || !statusAktif)) {
          var otherActiveSuperAdmins = 0;
          for (var sa = 1; sa < data.length; sa++) {
            if (sa === r) continue;
            var saRole = normalizeRole_(data[sa][2]);
            var saActive = data[sa][4] === true || String(data[sa][4]).toUpperCase() === 'TRUE';
            if (saRole === 'SUPER_ADMIN' && saActive) {
              otherActiveSuperAdmins++;
            }
          }
          if (otherActiveSuperAdmins === 0) {
            throw new Error(
              'Minimal harus terdapat satu akun Super Admin yang aktif agar akses pengelolaan sistem tidak terkunci.'
            );
          }
        }

        var existingPin = data[r][3];
        var nextPin = pinBaru ? sha256Hex_(pinBaru) : existingPin;
        var nextTgChatId = hasTelegramParam
          ? telegramChatId
          : cleanTelegramChatId_(data[r][6]);
        sheet.getRange(r + 1, 1, 1, 7).setValues([[
          userId,
          sanitizeSheetCell_(namaPetugas),
          role,
          nextPin,
          statusAktif,
          idPejabatTautan,
          nextTgChatId ? "'" + nextTgChatId : ''
        ]]);
        SpreadsheetApp.flush();
        invalidateUsersCache_();
        return {
          user_id: userId,
          nama_petugas: namaPetugas,
          role: role,
          status_aktif: statusAktif,
          id_pejabat: idPejabatTautan,
          telegram_chat_id: nextTgChatId
        };
      }
    }
  }

  if (!pinBaru || pinBaru.length < 6) {
    throw new Error('PIN akses untuk akun baru minimal 6 digit.');
  }

  var nextId = 'USR-' + String(data.length).padStart(2, '0');
  sheet.appendRow([
    nextId,
    sanitizeSheetCell_(namaPetugas),
    role,
    sha256Hex_(pinBaru),
    statusAktif,
    idPejabatTautan,
    telegramChatId ? "'" + telegramChatId : ''
  ]);
  SpreadsheetApp.flush();
  invalidateUsersCache_();

  return {
    user_id: nextId,
    nama_petugas: namaPetugas,
    role: role,
    status_aktif: statusAktif,
    id_pejabat: idPejabatTautan,
    telegram_chat_id: telegramChatId
  };
}

function handleChangeOwnPin_(payload, currentUser) {
  var pinLama = String(payload.pin_lama || '').trim();
  var pinBaru = String(payload.pin_baru || '').trim();
  var konfirmasiPin = String(payload.konfirmasi_pin || '').trim();

  if (!pinLama) {
    throw new Error('Mohon masukkan PIN lama Anda terlebih dahulu.');
  }
  if (!pinBaru || pinBaru.length < 6 || pinBaru.length > 24 || /\s/.test(pinBaru)) {
    throw new Error('PIN baru harus terdiri dari 6 hingga 24 karakter tanpa spasi.');
  }
  if (konfirmasiPin && konfirmasiPin !== pinBaru) {
    throw new Error('Konfirmasi PIN baru tidak cocok.');
  }
  if (pinBaru === pinLama) {
    throw new Error('PIN baru harus berbeda dari PIN lama Anda.');
  }

  var lock = LockService.getScriptLock();
  var acquired = lock.tryLock(20000);
  if (!acquired) {
    throw new Error('Sistem sedang sibuk. Mohon coba kembali beberapa saat lagi.');
  }

  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(CONFIG.SHEETS.USERS_INTERNAL);
    var data = sheet.getDataRange().getValues();
    var targetUserId = String(currentUser.user_id || '').trim().toUpperCase();
    var oldHash = sha256Hex_(pinLama);
    var newHash = sha256Hex_(pinBaru);
    var targetRowIndex = -1;

    for (var i = 1; i < data.length; i++) {
      var rowUid = String(data[i][0] || '').trim().toUpperCase();
      if (rowUid === targetUserId) {
        var isActive = data[i][4] === true || String(data[i][4]).toUpperCase() === 'TRUE';
        if (!isActive) {
          throw new Error('Akun Anda saat ini tidak aktif.');
        }
        var currentStored = String(data[i][3] || '').trim();
        if (currentStored !== oldHash && currentStored !== pinLama) {
          throw new Error('PIN lama yang Anda masukkan tidak sesuai.');
        }
        targetRowIndex = i + 1;
        break;
      }
    }

    if (targetRowIndex === -1) {
      throw new Error('Data akun Anda tidak ditemukan di sistem.');
    }

    for (var j = 1; j < data.length; j++) {
      var otherUid = String(data[j][0] || '').trim().toUpperCase();
      if (otherUid === targetUserId) continue;
      var otherStored = String(data[j][3] || '').trim();
      if (otherStored && (otherStored === newHash || otherStored === pinBaru)) {
        throw new Error('PIN baru tidak dapat digunakan karena sudah dipakai oleh akun lain. Mohon pilih kombinasi lain.');
      }
    }

    sheet.getRange(targetRowIndex, 4).setValue(newHash);
    SpreadsheetApp.flush();
    invalidateUsersCache_();

    // Terbitkan token baru agar sesi aktif pengguna tetap berjalan sementara sesi di perangkat lain dicabut
    var refreshedToken = createSessionToken_({
      user_id: targetUserId,
      nama_petugas: currentUser.nama_petugas,
      role: currentUser.role,
      id_pejabat: currentUser.id_pejabat || '',
      pin_version: newHash.slice(0, 12)
    });

    return {
      user_id: targetUserId,
      nama_petugas: currentUser.nama_petugas,
      updated_at: new Date().toISOString(),
      token: refreshedToken
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * ============================================================================
 * PENYIMPANAN GOOGLE DRIVE & GENERATOR KODE UNIK
 * ============================================================================
 */
function getOrCreateMonthlyPhotoFolder_(dateObj) {
  var rootFolder;
  try {
    rootFolder = DriveApp.getFolderById(CONFIG.DRIVE_ROOT_FOLDER_ID);
  } catch (err) {
    throw new Error(
      'Akses ke Folder Google Drive (' +
        CONFIG.DRIVE_ROOT_FOLDER_ID +
        ') ditolak. Pastikan akun Google pemilik Apps Script memiliki izin Editor pada folder tersebut dan sudah menjalankan fungsi setupAwal(). Detail: ' +
        formatErrorMessage_(err)
    );
  }

  var subFolderName = 'SIGAP_TAMU_FOTO_' + formatDatePart_(dateObj, 'yyyy-MM');
  var existing = rootFolder.getFoldersByName(subFolderName);

  if (existing.hasNext()) {
    return existing.next();
  }
  return rootFolder.createFolder(subFolderName);
}

function saveSelfieToDrive_(fotoBase64, kodeTiket, namaTamu, dateObj) {
  if (fotoBase64.length > CONFIG.MAX_SELFIE_BASE64_LEN) {
    throw new Error('Ukuran foto swafoto melebihi batas maksimal. Mohon ulangi pengambilan foto.');
  }
  var cleanedBase64 = fotoBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
  var bytes = Utilities.base64Decode(cleanedBase64);
  validateImageBytes_(bytes, 'Berkas swafoto tidak valid. Pastikan foto diambil langsung melalui kamera.');

  var yyyymmdd = formatDatePart_(dateObj, 'yyyyMMdd');
  var hhmmss = formatDatePart_(dateObj, 'HHmmss');
  var namaDepan = String(namaTamu || 'TAMU')
    .trim()
    .split(/\s+/)[0]
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 20) || 'TAMU';

  var fileName = 'TAMU_' + yyyymmdd + '_' + hhmmss + '_' + kodeTiket + '_' + namaDepan + '.jpg';
  var blob = Utilities.newBlob(bytes, 'image/jpeg', fileName);

  var targetFolder = getOrCreateMonthlyPhotoFolder_(dateObj);
  var file = targetFolder.createFile(blob);

  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (shareErr1) {
    try {
      file.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (shareErr2) {
      Logger.log('Peringatan setSharing dilewati: ' + formatErrorMessage_(shareErr2));
    }
  }

  var fileId = file.getId();
  return {
    fileId: fileId,
    fileName: fileName,
    url: 'https://drive.google.com/uc?export=view&id=' + fileId
  };
}

function generateNextCode_(sheet, letterPrefix, dateObj) {
  var yymmdd = formatDatePart_(dateObj, 'yyMMdd');
  var prefix = letterPrefix + '-' + yymmdd + '-';
  var lastRow = sheet.getLastRow();
  var maxSeq = 0;

  if (lastRow >= 2) {
    var codes = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < codes.length; i++) {
      var code = String(codes[i][0] || '').trim().toUpperCase();
      if (code.indexOf(prefix) === 0) {
        var rest = code.substring(prefix.length);
        var seqPart = rest.split('-')[0];
        var seqNum = parseInt(seqPart, 10);
        if (!isNaN(seqNum) && seqNum > maxSeq) {
          maxSeq = seqNum;
        }
      }
    }
  }

  var nextSeq = String(maxSeq + 1).padStart(4, '0');
  var suffix = generateRandomCodeSuffix_(4);
  return prefix + nextSeq + '-' + suffix;
}

function generateRandomCodeSuffix_(length) {
  var alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  var uuidHex = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  var out = '';
  for (var i = 0; i < length; i++) {
    var byteVal = parseInt(uuidHex.substr(i * 2, 2), 16);
    out += alphabet.charAt(byteVal % alphabet.length);
  }
  return out;
}

/**
 * ============================================================================
 * UTILITAS DATABASE, PRIVASI & KEAMANAN TOKEN
 * ============================================================================
 */
function readSheetObjects_(sheetName) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() < 2) {
    return [];
  }

  var values = sheet.getDataRange().getValues();
  var headers = values[0];
  var results = [];

  for (var r = 1; r < values.length; r++) {
    var row = values[r];
    var isEmptyRow = true;
    var obj = {};

    for (var c = 0; c < headers.length; c++) {
      var key = String(headers[c]).trim();
      var val = row[c];
      if (val !== '' && val !== null && val !== undefined) {
        isEmptyRow = false;
      }
      if (val instanceof Date) {
        if (key === 'tanggal_rencana') {
          val = formatDatePart_(val, 'yyyy-MM-dd');
        } else if (key === 'jam_rencana') {
          val = formatDatePart_(val, 'HH:mm');
        } else {
          val = val.toISOString();
        }
      }
      obj[key] = val;
    }

    if (!isEmptyRow) {
      results.push(obj);
    }
  }

  return results;
}

function findGuestRowByTicket_(kodeTiket) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(CONFIG.SHEETS.DATA_TAMU);
  if (!sheet || sheet.getLastRow() < 2) {
    return null;
  }

  var values = sheet.getDataRange().getValues();
  var headers = values[0];

  for (var r = 1; r < values.length; r++) {
    if (String(values[r][0]).trim().toUpperCase() === kodeTiket) {
      var record = {};
      for (var c = 0; c < headers.length; c++) {
        var val = values[r][c];
        if (val instanceof Date) val = val.toISOString();
        record[String(headers[c]).trim()] = val;
      }
      return {
        sheet: sheet,
        rowNumber: r + 1,
        record: record
      };
    }
  }

  return null;
}

function sanitizePublicTicket_(record) {
  return {
    kode_tiket: record.kode_tiket,
    waktu_masuk: record.waktu_masuk,
    waktu_keluar: record.waktu_keluar || '',
    nama_tamu: record.nama_tamu,
    nik_tersamarkan: maskSensitive_(record.nik_atau_identitas, 4, 3),
    asal_instansi: record.asal_instansi,
    whatsapp_tersamarkan: maskSensitive_(record.no_whatsapp, 4, 3),
    tujuan_pejabat: record.tujuan_pejabat,
    kategori_keperluan: record.kategori_keperluan,
    maksud_tujuan: record.maksud_tujuan,
    jumlah_rombongan: Number(record.jumlah_rombongan) || 1,
    // Foto swafoto tidak diekspos pada endpoint publik guna mencegah scraping wajah (hanya tampil di Panel Internal & pratinjau lokal)
    url_foto_swafoto: '',
    drive_file_id: '',
    skor_deteksi_wajah: Number(record.skor_deteksi_wajah) || 0,
    status_kunjungan: record.status_kunjungan,
    catatan_pimpinan: record.catatan_pimpinan || '',
    rating_layanan: record.rating_layanan ? Number(record.rating_layanan) : null
  };
}

function maskSensitive_(value, keepStart, keepEnd) {
  var str = String(value || '').trim();
  if (!str) return '';
  if (str.length <= keepStart + keepEnd) {
    return str.slice(0, 2) + '***';
  }
  var maskedLen = Math.max(3, str.length - keepStart - keepEnd);
  return str.slice(0, keepStart) + '*'.repeat(maskedLen) + str.slice(str.length - keepEnd);
}

function normalizeWhatsApp_(input) {
  var digits = String(input || '').replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.indexOf('0') === 0) {
    return '62' + digits.substring(1);
  }
  if (digits.indexOf('8') === 0) {
    return '62' + digits;
  }
  return digits;
}

function formatRoleLabel_(role) {
  var r = normalizeRole_(role);
  if (r === 'SUPER_ADMIN') return 'Super Admin';
  if (r === 'RESEPSIONIS') return 'Front Office';
  if (r === 'SEKRETARIS') return 'Sekretaris Pimpinan';
  if (r === 'PIMPINAN') return 'Pimpinan';
  if (r === 'PEJABAT') return 'Pejabat';
  return r || 'Petugas';
}

function formatAuditStamp_(currentUser) {
  var nama = cleanText_((currentUser && currentUser.nama_petugas) || 'Petugas', 80);
  var roleLabel = formatRoleLabel_(currentUser && currentUser.role);
  var waktu = formatDatePart_(new Date(), 'dd-MM-yyyy HH:mm') + ' WITA';
  return nama + ' (' + roleLabel + ') • ' + waktu;
}

function normalizeRole_(rawRole) {
  var r = String(rawRole || '')
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_');
  if (r === 'SUPERADMIN') return 'SUPER_ADMIN';
  if (r === 'FRONT_OFFICE' || r === 'FRONTOFFICE') return 'RESEPSIONIS';
  return r;
}

function normalizeCategoryLabel_(raw) {
  var val = cleanText_(raw, 120);
  if (!val) return 'Lainnya';
  var upper = val.toUpperCase();
  if (upper === 'AUDIENSI_PIMPINAN') return 'Pertemuan Audiensi';
  if (upper === 'KOORDINASI_DINAS') return 'Koordinasi Kelembagaan';
  if (upper === 'LAYANAN_ADMINISTRASI') return 'Permohonan Informasi';
  if (upper === 'LAINNYA') return 'Lainnya';
  return val;
}

function cleanText_(value, maxLength) {
  var str = String(value || '').replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (maxLength && str.length > maxLength) {
    return str.slice(0, maxLength);
  }
  return str;
}

function cleanDateKey_(value) {
  var str = String(value || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return str;
  }
  return '';
}

function clampScore_(num) {
  var n = parseInt(num, 10);
  if (isNaN(n) || n < 1) return 1;
  if (n > 5) return 5;
  return n;
}

function getMondayKey_(dateObj) {
  var isoDay = parseInt(formatDatePart_(dateObj, 'u'), 10); // 1=Mon..7=Sun
  var diff = isoDay - 1;
  var monday = new Date(dateObj.getTime() - (diff * 24 * 60 * 60 * 1000));
  return formatDatePart_(monday, 'yyyy-MM-dd');
}

function getDefaultLeaderNote_(status) {
  switch (status) {
    case 'ADA_DI_KANTOR':
      return 'Saat ini berada di kantor dan dapat menerima tamu.';
    case 'SEDANG_RAPAT':
      return 'Sedang mengikuti rapat. Permohonan Anda tetap dicatat dan akan diteruskan setelah rapat selesai.';
    case 'DINAS_LUAR':
      return 'Sedang melaksanakan dinas luar. Kunjungan dapat diarahkan ke sekretariat.';
    case 'TIDAK_DI_TEMPAT':
      return 'Sedang tidak berada di tempat. Kunjungan dapat diarahkan ke pejabat atau pegawai yang mewakili.';
    default:
      return '';
  }
}

function cleanPublicNoteForBot_(rawNote, status, isLeader) {
  var note = String(rawNote || '').trim();
  if (!note) return '';
  var lower = note.toLowerCase();
  // Untuk status Ada, hindari teks baku berulang "(Pimpinan saat ini berada di kantor...)"
  if (String(status || '').toUpperCase() === 'ADA_DI_KANTOR') {
    if (
      lower.indexOf('berada di kantor') !== -1 ||
      lower.indexOf('dapat menerima tamu') !== -1
    ) {
      return '';
    }
  }
  if (!isLeader) {
    note = note.replace(/^Pimpinan\s+/i, '');
    if (note) {
      note = note.charAt(0).toUpperCase() + note.slice(1);
    }
  }
  return note;
}

function formatDatePart_(dateObj, pattern) {
  return Utilities.formatDate(dateObj, CONFIG.TIMEZONE, pattern);
}

function formatDateDdMmYyyy_(raw) {
  var s = String(raw === undefined || raw === null ? '' : raw).trim();
  if (!s) return '—';
  var ymd = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (ymd) {
    return ymd[3] + '-' + ymd[2] + '-' + ymd[1];
  }
  var dmy = s.match(/^(\d{2})-(\d{2})-(\d{4})/);
  if (dmy) {
    return dmy[1] + '-' + dmy[2] + '-' + dmy[3];
  }
  var dt = new Date(s);
  if (!isNaN(dt.getTime())) {
    return formatDatePart_(dt, 'dd-MM-yyyy');
  }
  return s;
}

function sanitizeSheetCell_(value) {
  var str = String(value === undefined || value === null ? '' : value);
  if (!str) return '';
  if (/^\s*[=+\-@\t\r]/.test(str)) {
    return "'" + str;
  }
  return str;
}

function enforceRateLimit_(bucketKey, maxHits, windowSeconds, errorMessage) {
  try {
    var cache = CacheService.getScriptCache();
    var current = parseInt(cache.get(bucketKey) || '0', 10);
    if (current >= maxHits) {
      throw new Error(errorMessage || 'Terlalu banyak permintaan. Mohon coba kembali beberapa saat lagi.');
    }
    cache.put(bucketKey, String(current + 1), windowSeconds);
  } catch (err) {
    if (err && err.message && err.message === errorMessage) {
      throw err;
    }
    if (err && err.message && err.message.indexOf('Terlalu banyak') !== -1) {
      throw err;
    }
  }
}

function validateImageBytes_(bytes, errorMessage) {
  if (!bytes || bytes.length < 100) {
    throw new Error(errorMessage || 'Berkas gambar tidak valid.');
  }
  var b0 = (bytes[0] + 256) % 256;
  var b1 = (bytes[1] + 256) % 256;
  var b2 = (bytes[2] + 256) % 256;
  var b3 = (bytes[3] + 256) % 256;
  var isJpeg = b0 === 0xff && b1 === 0xd8 && b2 === 0xff;
  var isPng = b0 === 0x89 && b1 === 0x50 && b2 === 0x4e && b3 === 0x47;
  if (!isJpeg && !isPng) {
    throw new Error(errorMessage || 'Format gambar harus berupa JPG atau PNG yang valid.');
  }
}

function sha256Hex_(input) {
  var raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(input), Utilities.Charset.UTF_8);
  var hex = [];
  for (var i = 0; i < raw.length; i++) {
    var b = raw[i];
    if (b < 0) b += 256;
    var s = b.toString(16);
    if (s.length === 1) s = '0' + s;
    hex.push(s);
  }
  return hex.join('');
}

function hmacSha256Hex_(message, secret) {
  var raw = Utilities.computeHmacSha256Signature(String(message), String(secret), Utilities.Charset.UTF_8);
  var hex = [];
  for (var i = 0; i < raw.length; i++) {
    var b = raw[i];
    if (b < 0) b += 256;
    var s = b.toString(16);
    if (s.length === 1) s = '0' + s;
    hex.push(s);
  }
  return hex.join('');
}

function constantTimeEquals_(a, b) {
  var sa = String(a || '');
  var sb = String(b || '');
  if (sa.length !== sb.length) return false;
  var diff = 0;
  for (var i = 0; i < sa.length; i++) {
    diff |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
  }
  return diff === 0;
}

function getCachedUsersInternal_() {
  var cacheKey = 'SIGAP_USERS_CACHE_V2';
  try {
    var cached = CacheService.getScriptCache().get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }
  } catch (e) {
    // Abaikan cache error
  }

  var users = readSheetObjects_(CONFIG.SHEETS.USERS_INTERNAL).map(function (u) {
    return {
      user_id: String(u.user_id || '').trim().toUpperCase(),
      nama_petugas: String(u.nama_petugas || '').trim(),
      role: normalizeRole_(u.role || 'RESEPSIONIS'),
      pin_version: String(u.pin_akses || '').trim().slice(0, 12),
      status_aktif: u.status_aktif === true || String(u.status_aktif).toUpperCase() === 'TRUE',
      id_pejabat: String(u.id_pejabat || '').trim().toUpperCase(),
      telegram_chat_id: cleanTelegramChatId_(u.telegram_chat_id)
    };
  });

  try {
    CacheService.getScriptCache().put(cacheKey, JSON.stringify(users), 30);
  } catch (e2) {
    // Abaikan
  }
  return users;
}

function invalidateUsersCache_() {
  try {
    CacheService.getScriptCache().remove('SIGAP_USERS_CACHE_V2');
  } catch (e) {
    // Abaikan
  }
}

function getOrCreateSessionSecret_() {
  var props = PropertiesService.getScriptProperties();
  var secret = props.getProperty('SIGAP_TAMU_SESSION_SECRET');
  if (!secret) {
    secret = Utilities.getUuid() + '-' + Utilities.getUuid();
    props.setProperty('SIGAP_TAMU_SESSION_SECRET', secret);
  }
  return secret;
}

function createSessionToken_(userObj) {
  var exp = new Date().getTime() + (CONFIG.TOKEN_TTL_HOURS * 60 * 60 * 1000);
  var payloadObj = {
    user_id: userObj.user_id,
    nama_petugas: userObj.nama_petugas,
    role: userObj.role,
    id_pejabat: userObj.id_pejabat || '',
    pv: userObj.pin_version || '',
    exp: exp
  };
  var encoded = Utilities.base64EncodeWebSafe(JSON.stringify(payloadObj));
  var sig = hmacSha256Hex_(encoded, getOrCreateSessionSecret_());
  return encoded + '.' + sig;
}

function requireAuth_(token, allowedRoles) {
  var raw = String(token || '').trim();
  if (!raw || raw.indexOf('.') === -1) {
    throw new Error('Sesi internal tidak valid atau telah berakhir. Silakan masuk kembali.');
  }

  var parts = raw.split('.');
  var encoded = parts[0];
  var sig = parts[1];
  var secret = getOrCreateSessionSecret_();
  var expectedHmac = hmacSha256Hex_(encoded, secret);

  if (!constantTimeEquals_(sig, expectedHmac)) {
    throw new Error('Tanda tangan sesi tidak valid. Silakan masuk kembali.');
  }

  var decodedBytes = Utilities.base64DecodeWebSafe(encoded);
  var session = JSON.parse(Utilities.newBlob(decodedBytes).getDataAsString());

  if (!session.exp || new Date().getTime() > session.exp) {
    throw new Error('Sesi kerja Anda telah berakhir. Silakan masuk kembali menggunakan PIN.');
  }

  // Re-verifikasi status akun aktif, peran terbaru, dan versi PIN (revokasi instan bila PIN berubah / akun dinonaktifkan)
  var liveUsers = getCachedUsersInternal_();
  var liveUser = null;
  var sessionUid = String(session.user_id || '').trim().toUpperCase();
  for (var i = 0; i < liveUsers.length; i++) {
    if (liveUsers[i].user_id === sessionUid) {
      liveUser = liveUsers[i];
      break;
    }
  }

  if (!liveUser || !liveUser.status_aktif) {
    throw new Error('Sesi Anda telah dicabut karena akun tidak aktif. Silakan hubungi Super Admin.');
  }
  if (session.pv && liveUser.pin_version && !constantTimeEquals_(session.pv, liveUser.pin_version)) {
    throw new Error('PIN akun Anda telah diperbarui. Silakan masuk kembali menggunakan PIN baru.');
  }

  var normalizedRole = normalizeRole_(liveUser.role || session.role);
  if (allowedRoles && allowedRoles.indexOf(normalizedRole) === -1) {
    throw new Error('Akun Anda tidak memiliki kewenangan untuk tindakan ini.');
  }

  var liveOfficialId = liveUser.id_pejabat || session.id_pejabat || '';
  if (!liveOfficialId && normalizedRole === 'PIMPINAN') {
    liveOfficialId = 'PIM-01';
  }

  return {
    user_id: liveUser.user_id,
    nama_petugas: liveUser.nama_petugas || session.nama_petugas,
    role: normalizedRole,
    id_pejabat: liveOfficialId
  };
}

function jsonSuccess_(message, data) {
  return ContentService
    .createTextOutput(JSON.stringify({
      status: 'success',
      message: message,
      data: data
    }))
    .setMimeType(ContentService.MimeType.JSON);
}

function jsonError_(message) {
  return ContentService
    .createTextOutput(JSON.stringify({
      status: 'error',
      message: message || 'Terjadi kendala pada layanan. Mohon coba beberapa saat lagi.',
      data: null
    }))
    .setMimeType(ContentService.MimeType.JSON);
}

function formatErrorMessage_(err) {
  if (!err) return 'Terjadi kesalahan tidak terduga.';
  if (typeof err === 'string') return err;
  return err.message || String(err);
}

/**
 * ============================================================================
 * INTEGRASI NOTIFIKASI BOT TELEGRAM (24/7, RBAC-SCOPED, TANPA HARDCODE TOKEN)
 * Token disimpan di Script Properties: TELEGRAM_BOT_TOKEN
 * Opsional: TELEGRAM_DEFAULT_CHAT_ID (grup internal cadangan), SIGAP_APP_URL
 * ============================================================================
 */
function cleanTelegramChatId_(raw) {
  var s = String(raw || '').replace(/^'+/, '').trim();
  if (!s) return '';
  var m = s.match(/^-?\d{4,20}$/);
  return m ? m[0] : '';
}

function escapeTelegramHtml_(raw) {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function getTelegramBotConfig_() {
  var props = PropertiesService.getScriptProperties();
  var token = String(props.getProperty('TELEGRAM_BOT_TOKEN') || '').trim();
  var defaultChatId = cleanTelegramChatId_(props.getProperty('TELEGRAM_DEFAULT_CHAT_ID'));
  var appUrl = String(props.getProperty('SIGAP_APP_URL') || 'https://sigap-tamu.vercel.app').trim();
  var botUsername = String(props.getProperty('TELEGRAM_BOT_USERNAME') || '').trim();
  var webhookUrl = String(props.getProperty('TELEGRAM_WEBHOOK_URL') || '').trim();
  var webhookSecret = String(props.getProperty('TELEGRAM_WEBHOOK_SECRET') || '').trim();
  var geminiApiKey = String(props.getProperty('GEMINI_API_KEY') || '').trim();
  var geminiModel = String(props.getProperty('GEMINI_MODEL') || 'auto-flash').trim() || 'auto-flash';
  appUrl = appUrl.replace(/\/+$/, '');
  if (!/^https:\/\//i.test(appUrl)) {
    appUrl = 'https://sigap-tamu.vercel.app';
  }
  return {
    token: token,
    defaultChatId: defaultChatId,
    appUrl: appUrl,
    botUsername: botUsername,
    webhookUrl: webhookUrl,
    webhookSecret: webhookSecret,
    geminiApiKey: geminiApiKey,
    geminiModel: geminiModel
  };
}

function getOrCreateTelegramWebhookSecret_() {
  var props = PropertiesService.getScriptProperties();
  var existing = String(props.getProperty('TELEGRAM_WEBHOOK_SECRET') || '').trim();
  if (/^[A-Za-z0-9_-]{24,128}$/.test(existing)) {
    return existing;
  }
  var generated = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  props.setProperty('TELEGRAM_WEBHOOK_SECRET', generated);
  return generated;
}

function deleteTelegramWebhook_(token) {
  if (!token) return;
  try {
    UrlFetchApp.fetch(
      'https://api.telegram.org/bot' + encodeURIComponent(token) + '/deleteWebhook',
      {
        method: 'post',
        contentType: 'application/json',
        payload: JSON.stringify({ drop_pending_updates: false }),
        muteHttpExceptions: true
      }
    );
  } catch (e) {
    Logger.log('Telegram deleteWebhook diabaikan: ' + formatErrorMessage_(e));
  }
}

function sendTelegramReply_(token, chatId, htmlText, replyMarkup) {
  if (!token || !chatId) return false;
  var bodyPayload = {
    chat_id: chatId,
    text: htmlText,
    parse_mode: 'HTML',
    disable_web_page_preview: true
  };
  if (replyMarkup) {
    bodyPayload.reply_markup = replyMarkup;
  }
  var res = UrlFetchApp.fetch(
    'https://api.telegram.org/bot' + encodeURIComponent(token) + '/sendMessage',
    {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify(bodyPayload),
      muteHttpExceptions: true
    }
  );
  var code = res.getResponseCode();
  var body = JSON.parse(res.getContentText() || '{}');
  if (code >= 400 || !body.ok) {
    Logger.log('Telegram sendTelegramReply gagal ke ' + chatId + ': ' + (body.description || code));
    return false;
  }
  return true;
}

function answerTelegramCallback_(token, callbackQueryId, text, showAlert) {
  if (!token || !callbackQueryId) return;
  try {
    UrlFetchApp.fetch(
      'https://api.telegram.org/bot' + encodeURIComponent(token) + '/answerCallbackQuery',
      {
        method: 'post',
        contentType: 'application/json',
        payload: JSON.stringify({
          callback_query_id: callbackQueryId,
          text: String(text || '').slice(0, 190),
          show_alert: showAlert === true
        }),
        muteHttpExceptions: true
      }
    );
  } catch (e) {
    Logger.log('Telegram answerCallbackQuery error: ' + formatErrorMessage_(e));
  }
}

function editTelegramMessageMarkup_(token, chatId, messageId, replyMarkup) {
  if (!token || !chatId || !messageId) return;
  try {
    UrlFetchApp.fetch(
      'https://api.telegram.org/bot' + encodeURIComponent(token) + '/editMessageReplyMarkup',
      {
        method: 'post',
        contentType: 'application/json',
        payload: JSON.stringify({
          chat_id: chatId,
          message_id: messageId,
          reply_markup: replyMarkup || { inline_keyboard: [] }
        }),
        muteHttpExceptions: true
      }
    );
  } catch (e) {
    Logger.log('Telegram editMessageReplyMarkup error: ' + formatErrorMessage_(e));
  }
}

function editTelegramMessageText_(token, chatId, messageId, htmlText, replyMarkup) {
  if (!token || !chatId || !messageId) return false;
  try {
    var payload = {
      chat_id: chatId,
      message_id: messageId,
      text: htmlText,
      parse_mode: 'HTML',
      disable_web_page_preview: true
    };
    if (replyMarkup) {
      payload.reply_markup = replyMarkup;
    }
    var res = UrlFetchApp.fetch(
      'https://api.telegram.org/bot' + encodeURIComponent(token) + '/editMessageText',
      {
        method: 'post',
        contentType: 'application/json',
        payload: JSON.stringify(payload),
        muteHttpExceptions: true
      }
    );
    var body = JSON.parse(res.getContentText() || '{}');
    return Boolean(body.ok);
  } catch (e) {
    Logger.log('Telegram editMessageText error: ' + formatErrorMessage_(e));
    return false;
  }
}

function setTelegramBotCommands_(token) {
  if (!token) return;
  try {
    UrlFetchApp.fetch(
      'https://api.telegram.org/bot' + encodeURIComponent(token) + '/setMyCommands',
      {
        method: 'post',
        contentType: 'application/json',
        payload: JSON.stringify({
          commands: [
            { command: 'menu', description: 'Menu interaktif SIGAP TAMU' },
            { command: 'antrean', description: 'Cek antrean & jadwal aktif saya' },
            { command: 'status', description: 'Ubah status kehadiran saya' },
            { command: 'ringkasan', description: 'Ringkasan kunjungan hari ini' },
            { command: 'id', description: 'Lihat Chat ID Telegram' },
            { command: 'batal', description: 'Batalkan input tertunda' }
          ]
        }),
        muteHttpExceptions: true
      }
    );
  } catch (e) {
    Logger.log('Telegram setMyCommands error: ' + formatErrorMessage_(e));
  }
}

function findActiveUserByTelegramChatId_(chatId) {
  var clean = cleanTelegramChatId_(chatId);
  if (!clean || clean.charAt(0) === '-') return null;
  var users = getCachedUsersInternal_();
  for (var i = 0; i < users.length; i++) {
    if (users[i].status_aktif && cleanTelegramChatId_(users[i].telegram_chat_id) === clean) {
      return users[i];
    }
  }
  return null;
}

function getMainReplyKeyboardMarkup_() {
  return {
    keyboard: [
      [{ text: '📋 Antrean & Jadwal' }, { text: '🟢 Ubah Status Saya' }],
      [{ text: '📊 Ringkasan Hari Ini' }, { text: '🤖 Tanya Asisten AI' }]
    ],
    resize_keyboard: true,
    is_persistent: true
  };
}

function getMainMenuMarkup_() {
  return {
    inline_keyboard: [
      [
        { text: '📋 Antrean & Jadwal', callback_data: 'menu:queue' },
        { text: '🟢 Ubah Status Saya', callback_data: 'menu:status' }
      ],
      [
        { text: '📊 Ringkasan Hari Ini', callback_data: 'menu:summary' },
        { text: '🤖 Tanya Asisten AI', callback_data: 'menu:ai' }
      ]
    ]
  };
}

function formatPresenceLabelId_(status) {
  var s = String(status || '').toUpperCase();
  if (s === 'ADA_DI_KANTOR') return 'Ada';
  if (s === 'SEDANG_RAPAT') return 'Sedang Rapat';
  if (s === 'DINAS_LUAR') return 'Dinas Luar';
  if (s === 'TIDAK_DI_TEMPAT') return 'Tidak di Tempat';
  return s || '—';
}

function buildStatusPickerPayload_(user) {
  var officials = readSheetObjects_(CONFIG.SHEETS.STATUS_PIMPINAN);
  var manageable = [];
  for (var i = 0; i < officials.length; i++) {
    if (canUserManageOfficial_(user, officials[i])) {
      manageable.push(officials[i]);
    }
  }
  if (manageable.length === 0) {
    return {
      text: 'Akun Anda belum tertaut ke pejabat tertentu di Panel Internal. Hubungi Super Admin.',
      markup: { inline_keyboard: [[{ text: '⬅ Kembali ke Menu', callback_data: 'menu:home' }]] }
    };
  }

  var rows = [];
  if (manageable.length === 1) {
    var off = manageable[0];
    var textSingle = [
      '<b>UBAH STATUS KEHADIRAN</b>',
      'Pejabat: <b>' + escapeTelegramHtml_(off.nama_pejabat) + '</b>',
      'Status saat ini: <b>' + escapeTelegramHtml_(formatPresenceLabelId_(off.status_kehadiran)) + '</b>',
      '',
      'Pilih status kehadiran baru Anda:'
    ].join('\n');
    rows = [
      [
        { text: '🟢 Ada', callback_data: 'set_st:' + off.id_pejabat + ':ADA_DI_KANTOR' },
        { text: '🟡 Rapat', callback_data: 'set_st:' + off.id_pejabat + ':SEDANG_RAPAT' }
      ],
      [
        { text: '🔴 Dinas Luar', callback_data: 'set_st:' + off.id_pejabat + ':DINAS_LUAR' },
        { text: '⚪ Tidak di Tempat', callback_data: 'set_st:' + off.id_pejabat + ':TIDAK_DI_TEMPAT' }
      ],
      [{ text: '⬅ Kembali ke Menu', callback_data: 'menu:home' }]
    ];
    return { text: textSingle, markup: { inline_keyboard: rows } };
  }

  var lines = ['<b>PILIH PEJABAT UNTUK DIUBAH STATUSNYA</b>', ''];
  var limit = Math.min(manageable.length, 8);
  for (var m = 0; m < limit; m++) {
    var item = manageable[m];
    lines.push('• <b>' + escapeTelegramHtml_(item.nama_pejabat) + '</b> — ' + escapeTelegramHtml_(formatPresenceLabelId_(item.status_kehadiran)));
    rows.push([{ text: '✏️ ' + String(item.nama_pejabat).slice(0, 32), callback_data: 'pick_st:' + item.id_pejabat }]);
  }
  rows.push([{ text: '⬅ Kembali ke Menu', callback_data: 'menu:home' }]);
  return { text: lines.join('\n'), markup: { inline_keyboard: rows } };
}

function buildQueueSummaryPayload_(user, appUrl) {
  var officials = readSheetObjects_(CONFIG.SHEETS.STATUS_PIMPINAN);
  var allPlans = readSheetObjects_(CONFIG.SHEETS.RENCANA_KUNJUNGAN);
  var allGuests = readSheetObjects_(CONFIG.SHEETS.DATA_TAMU);

  var pendingPlans = [];
  for (var p = 0; p < allPlans.length; p++) {
    var stPlan = String(allPlans[p].status_rencana || 'TERJADWAL').toUpperCase();
    if (stPlan === 'TERJADWAL' && canUserAccessTarget_(user, allPlans[p].tujuan_pejabat, officials)) {
      pendingPlans.push(allPlans[p]);
    }
  }
  var activeGuests = [];
  for (var g = 0; g < allGuests.length; g++) {
    var stG = String(allGuests[g].status_kunjungan || '').toUpperCase();
    if ((stG === 'MENUNGGU_KONFIRMASI' || stG === 'DISETUJUI_MASUK' || stG === 'DIALIHKAN') &&
        canUserAccessTarget_(user, allGuests[g].tujuan_pejabat, officials)) {
      activeGuests.push(allGuests[g]);
    }
  }

  var lines = ['<b>ANTREAN &amp; RENCANA AKTIF ANDA</b>'];
  var kbRows = [];
  var canApprove = normalizeRole_(user.role) !== 'RESEPSIONIS';

  if (pendingPlans.length === 0 && activeGuests.length === 0) {
    lines.push('', 'Tidak ada rencana kunjungan maupun tamu aktif di lobi saat ini.');
  } else {
    if (pendingPlans.length > 0) {
      lines.push('', '<b>📅 Rencana Menunggu Konfirmasi (' + pendingPlans.length + '):</b>');
      var maxP = Math.min(pendingPlans.length, 4);
      for (var pi = 0; pi < maxP; pi++) {
        var pl = pendingPlans[pi];
        lines.push(
          (pi + 1) + '. <b>' + escapeTelegramHtml_(pl.nama_tamu) + '</b> (' + escapeTelegramHtml_(formatDateDdMmYyyy_(pl.tanggal_rencana)) + ' ' + escapeTelegramHtml_(pl.jam_rencana) + ' WITA) — <code>' + escapeTelegramHtml_(pl.kode_rencana) + '</code>'
        );
        if (canApprove) {
          kbRows.push([
            { text: '✅ Setujui ' + String(pl.nama_tamu).slice(0, 14), callback_data: 'plan_approve:' + pl.kode_rencana },
            { text: '🕒 Jadwal Ulang', callback_data: 'plan_resched:' + pl.kode_rencana }
          ]);
        }
      }
    }
    if (activeGuests.length > 0) {
      lines.push('', '<b>🏢 Tamu Aktif di Lobi (' + activeGuests.length + '):</b>');
      var maxG = Math.min(activeGuests.length, 4);
      for (var gi = 0; gi < maxG; gi++) {
        var gu = activeGuests[gi];
        var gStatus = String(gu.status_kunjungan || '').toUpperCase();
        lines.push(
          (gi + 1) + '. <b>' + escapeTelegramHtml_(gu.nama_tamu) + '</b> (' + escapeTelegramHtml_(gu.asal_instansi) + ') — <code>' + escapeTelegramHtml_(gu.kode_tiket) + '</code>'
        );
        if (gStatus === 'DISETUJUI_MASUK') {
          kbRows.push([
            { text: '🚪 Selesai ' + String(gu.nama_tamu).slice(0, 16), callback_data: 'guest_out:' + gu.kode_tiket }
          ]);
        } else {
          kbRows.push([
            { text: '✅ Masuk ' + String(gu.nama_tamu).slice(0, 14), callback_data: 'guest_in:' + gu.kode_tiket },
            { text: '🚪 Selesai', callback_data: 'guest_out:' + gu.kode_tiket }
          ]);
        }
      }
    }
  }

  kbRows.push([
    { text: '🔄 Muat Ulang', callback_data: 'menu:queue' },
    { text: '⬅ Menu Utama', callback_data: 'menu:home' }
  ]);
  if (appUrl && /^https:\/\//i.test(appUrl)) {
    kbRows.push([{ text: 'Buka Panel Internal', url: appUrl + '/panel' }]);
  }
  return { text: lines.join('\n'), markup: { inline_keyboard: kbRows } };
}

function buildTodaySummaryText_(user) {
  var officials = readSheetObjects_(CONFIG.SHEETS.STATUS_PIMPINAN);
  var allPlans = readSheetObjects_(CONFIG.SHEETS.RENCANA_KUNJUNGAN);
  var allGuests = readSheetObjects_(CONFIG.SHEETS.DATA_TAMU);
  var todayKey = formatDatePart_(new Date(), 'yyyy-MM-dd');

  var totalToday = 0;
  var waitingToday = 0;
  var insideToday = 0;
  var doneToday = 0;
  var pendingPlans = 0;
  var approvedPlans = 0;

  for (var i = 0; i < allGuests.length; i++) {
    var g = allGuests[i];
    if (!canUserAccessTarget_(user, g.tujuan_pejabat, officials)) continue;
    if (!g.waktu_masuk) continue;
    var dObj = new Date(g.waktu_masuk);
    if (isNaN(dObj.getTime())) continue;
    if (formatDatePart_(dObj, 'yyyy-MM-dd') === todayKey) {
      totalToday++;
      var gst = String(g.status_kunjungan || '').toUpperCase();
      if (gst === 'MENUNGGU_KONFIRMASI' || gst === 'DIALIHKAN') waitingToday++;
      else if (gst === 'DISETUJUI_MASUK') insideToday++;
      else if (gst === 'SELESAI') doneToday++;
    }
  }

  for (var p = 0; p < allPlans.length; p++) {
    var pl = allPlans[p];
    if (!canUserAccessTarget_(user, pl.tujuan_pejabat, officials)) continue;
    var pst = String(pl.status_rencana || 'TERJADWAL').toUpperCase();
    if (pst === 'TERJADWAL') pendingPlans++;
    else if (pst === 'DISETUJUI') approvedPlans++;
  }

  return [
    '<b>RINGKASAN KUNJUNGAN HARI INI</b>',
    'Tanggal: <b>' + formatDatePart_(new Date(), 'dd-MM-yyyy') + '</b>',
    'Akun: ' + escapeTelegramHtml_(user.nama_petugas) + ' (' + escapeTelegramHtml_(formatRoleLabel_(user.role)) + ')',
    '',
    '• Total tamu hari ini: <b>' + totalToday + '</b>',
    '• Menunggu di lobi: <b>' + waitingToday + '</b>',
    '• Sedang bertamu: <b>' + insideToday + '</b>',
    '• Selesai (Check-Out): <b>' + doneToday + '</b>',
    '• Rencana menunggu konfirmasi: <b>' + pendingPlans + '</b>',
    '• Rencana disetujui (belum hadir): <b>' + approvedPlans + '</b>'
  ].join('\n');
}

function formatVisitStatusLabelId_(status) {
  var s = String(status || '').toUpperCase();
  if (s === 'MENUNGGU_KONFIRMASI') return 'Menunggu Konfirmasi';
  if (s === 'DISETUJUI_MASUK') return 'Silakan Masuk';
  if (s === 'DIALIHKAN') return 'Dialihkan';
  if (s === 'DITOLAK_JADWAL_ULANG') return 'Dijadwalkan Ulang';
  if (s === 'SELESAI') return 'Selesai';
  return s || '—';
}

function formatPlanStatusLabelId_(status) {
  var s = String(status || '').toUpperCase();
  if (s === 'TERJADWAL') return 'Menunggu Konfirmasi';
  if (s === 'DISETUJUI') return 'Jadwal Disetujui';
  if (s === 'JADWAL_ULANG') return 'Dijadwalkan Ulang';
  if (s === 'HADIR') return 'Sudah Hadir';
  if (s === 'DIBATALKAN') return 'Dibatalkan';
  return s || '—';
}

function findOfficialsMentionedInText_(lowerText, officials) {
  var stopWords = {
    'yang': 1, 'pada': 1, 'dari': 1, 'untuk': 1, 'dengan': 1, 'atau': 1, 'divisi': 1,
    'bagian': 1, 'anggota': 1, 'kepala': 1, 'subbag': 1, 'subbagian': 1, 'pelayanan': 1,
    'umum': 1, 'data': 1, 'kantor': 1, 'siapa': 1, 'apakah': 1, 'bapak': 1, 'ibuk': 1,
    'hukum': 1, 'sdm': 1, 'keuangan': 1, 'logistik': 1, 'teknis': 1, 'perencanaan': 1,
    'informasi': 1, 'penyelenggaraan': 1, 'pengawasan': 1, 'sosialisasi': 1, 'pengembangan': 1,
    'sumber': 1, 'daya': 1, 'manusia': 1, 'parhubmas': 1, 'penata': 1, 'kelola': 1, 'pemilu': 1,
    'ahli': 1, 'muda': 1, 'pertama': 1, 'bendahara': 1, 'pelaksana': 1, 'sekretaris': 1, 'ketua': 1
  };
  var matched = [];
  var seen = {};
  for (var i = 0; i < officials.length; i++) {
    var off = officials[i];
    var nameRaw = String(off.nama_pejabat || '').toLowerCase().replace(/[.,()]/g, ' ');
    var tokens = nameRaw.split(/\s+/);
    for (var t = 0; t < tokens.length; t++) {
      var tok = tokens[t];
      if (tok.length >= 4 && !stopWords[tok] && lowerText.indexOf(tok) !== -1) {
        if (!seen[off.id_pejabat]) {
          seen[off.id_pejabat] = true;
          matched.push(off);
        }
        break;
      }
    }
  }
  if (matched.length === 0 && /\bketua\b/.test(lowerText)) {
    for (var k = 0; k < officials.length; k++) {
      if (String(officials[k].id_pejabat || '').toUpperCase() === 'PIM-01' ||
          String(officials[k].jabatan || '').toLowerCase().indexOf('ketua') !== -1) {
        matched.push(officials[k]);
        break;
      }
    }
  }
  if (matched.length === 0 && /\bsekretaris\b/.test(lowerText)) {
    for (var s = 0; s < officials.length; s++) {
      if (String(officials[s].id_pejabat || '').toUpperCase() === 'SEK-01' ||
          String(officials[s].jabatan || '').toLowerCase().indexOf('sekretaris') !== -1) {
        matched.push(officials[s]);
        break;
      }
    }
  }
  return matched;
}

function buildSinglePresenceText_(matchedList) {
  var mLines = ['<b>STATUS KEHADIRAN SAAT INI</b>'];
  for (var mo = 0; mo < Math.min(matchedList.length, 4); mo++) {
    var offM = matchedList[mo];
    var iconSt = offM.status_kehadiran === 'ADA_DI_KANTOR' ? '🟢' : offM.status_kehadiran === 'SEDANG_RAPAT' ? '🟡' : '🔴';
    var isLeadOff = isOfficialVisibleOnDashboard_(offM.tampil_dashboard);
    var cleanNoteBot = cleanPublicNoteForBot_(offM.keterangan_publik, offM.status_kehadiran, isLeadOff);
    mLines.push(
      '',
      iconSt + ' <b>' + escapeTelegramHtml_(offM.nama_pejabat) + '</b>',
      '<i>' + escapeTelegramHtml_(offM.jabatan) + '</i>',
      'Status: <b>' + escapeTelegramHtml_(formatPresenceLabelId_(offM.status_kehadiran)) + '</b>',
      cleanNoteBot ? 'Ket: ' + escapeTelegramHtml_(cleanNoteBot) : ''
    );
  }
  return mLines.filter(Boolean).join('\n');
}

function buildAllPresenceText_(officials, filterSt) {
  var leaders = [];
  var staff = [];
  for (var li = 0; li < officials.length; li++) {
    var oL = officials[li];
    if (filterSt && String(oL.status_kehadiran || '').toUpperCase() !== filterSt) continue;
    var ic = oL.status_kehadiran === 'ADA_DI_KANTOR' ? '🟢' : oL.status_kehadiran === 'SEDANG_RAPAT' ? '🟡' : '🔴';
    var row = ic + ' <b>' + escapeTelegramHtml_(oL.nama_pejabat) + '</b> — ' + escapeTelegramHtml_(formatPresenceLabelId_(oL.status_kehadiran));
    if (isOfficialVisibleOnDashboard_(oL.tampil_dashboard)) {
      leaders.push(row);
    } else {
      staff.push(row);
    }
  }
  var heading = filterSt
    ? '<b>KEHADIRAN (' + escapeTelegramHtml_(formatPresenceLabelId_(filterSt).toUpperCase()) + ')</b>'
    : '<b>DAFTAR KEHADIRAN LENGKAP</b>';
  var lines = [heading];
  if (leaders.length === 0 && staff.length === 0) {
    lines.push('', 'Tidak ada pimpinan atau pegawai dengan status tersebut saat ini.');
    return lines.join('\n');
  }
  if (leaders.length > 0) {
    lines.push('', '<b>Pimpinan Utama:</b>');
    lines = lines.concat(leaders);
  }
  if (staff.length > 0) {
    lines.push('', '<b>Pejabat &amp; Pegawai Sekretariat:</b>');
    lines = lines.concat(staff);
  }
  return lines.join('\n');
}

function tryLocalSmartAnswer_(rawText, user, appUrl) {
  var text = String(rawText || '').trim();
  if (!text) return null;
  var lower = text.toLowerCase().replace(/\s+/g, ' ');
  var officials = readSheetObjects_(CONFIG.SHEETS.STATUS_PIMPINAN);

  // 1. Sapaan / terima kasih / permintaan maaf / bantuan
  var greetClean = lower.replace(/[!.,?]+$/g, '').trim();
  if (/^(oh\s+)?(maaf|mohon\s+maaf|sorry|maaf\s+ya|maaf\s+deh|eh\s+maaf)(\s+(ya|kak|pak|bu|min|bot))?$/.test(greetClean)) {
    return user
      ? 'Tidak apa-apa, santai saja. Silakan beri tahu bila ada yang ingin dicek terkait layanan atau kunjungan di KPU Kabupaten Gorontalo.'
      : 'Tidak apa-apa, santai saja. Silakan ketik <b>/menu</b> atau tanyakan informasi layanan KPU Kabupaten Gorontalo kapan saja.';
  }
  if (/^(halo|hai|hi|hello|p|tes|test|assalamu\s*'?alaikum|selamat\s+(pagi|siang|sore|malam)|pagi|siang|sore|malam|terima\s*kasih|makasih|ok|oke|siap)$/.test(greetClean)) {
    if (!user) {
      return 'Halo! Ketik <b>/start</b> untuk melihat Chat ID Telegram Anda. Anda juga dapat menanyakan <i>jam layanan</i>, <i>alamat kantor</i>, atau <i>status kehadiran pimpinan</i>.';
    }
    if (greetClean.indexOf('terima') !== -1 || greetClean === 'makasih') {
      return 'Sama-sama, <b>' + escapeTelegramHtml_(user.nama_petugas) + '</b>. Silakan tanya kapan saja atau ketuk tombol menu di bawah.';
    }
    return [
      'Halo <b>' + escapeTelegramHtml_(user.nama_petugas) + '</b>! Ada yang bisa saya bantu?',
      '<i>(Jawaban cepat langsung dari data SIGAP TAMU — 0 kuota)</i>',
      '',
      'Contoh pertanyaan:',
      '• <i>"Apakah ada tamu saya hari ini?"</i>',
      '• <i>"Jadwal besok?"</i> atau <i>"Rencana minggu ini?"</i>',
      '• <i>"Apakah Pak Kadir ada di kantor?"</i>',
      '• <i>"Siapa yang sedang rapat / dinas luar?"</i>',
      '• <i>"Tupoksi Divisi Teknis?"</i>'
    ].join('\n');
  }

  if (/\b(bantuan|help|bisa apa|cara pakai|contoh pertanyaan|panduan)\b/.test(lower)) {
    return [
      '<b>PANDUAN ASISTEN CEPAT SIGAP TAMU</b> <i>(0 Kuota)</i>',
      'Cukup ketik pertanyaan biasa seperti:',
      '• <i>"Tamu saya hari ini"</i> / <i>"Ada antrean?"</i>',
      '• <i>"Jadwal besok"</i> / <i>"Rencana minggu ini"</i>',
      '• <i>"Cek kode R-..."</i> atau <i>"Cek tiket T-..."</i>',
      '• <i>"Status Pak Windarto"</i> / <i>"Siapa yang rapat?"</i>',
      '• <i>"Riwayat reschedule"</i> / <i>"Hasil survei IKM"</i>',
      '• <i>"Tupoksi Divisi Hukum"</i> / <i>"Jam layanan kantor"</i>',
      '',
      'Untuk mengubah status atau menyetujui jadwal, gunakan 4 tombol di bawah.'
    ].join('\n');
  }

  // 2. Informasi umum kantor (alamat, jam layanan, link)
  if (/\b(alamat|lokasi|dimana kantor|di mana kantor|jam layanan|jam buka|jam kerja|buka jam|kapan buka|hari buka|hari kerja|link aplikasi|website)\b/.test(lower)) {
    return [
      '<b>INFORMASI KANTOR — KPU KABUPATEN GORONTALO</b>',
      '• Alamat: Jl. Katili Dulanimo Kel. Kayumerah Kec. Limboto',
      '• Jam Layanan: Senin – Jumat, <b>08:00 – 16:00 WITA</b>',
      '• Aplikasi: ' + escapeTelegramHtml_(appUrl || 'https://sigap-tamu.vercel.app')
    ].join('\n');
  }

  // 3. Cek kode tiket / rencana spesifik (T-... / R-...)
  var codeMatch = text.toUpperCase().match(/\b([TR]-\d{6}-\d{4}(?:-[A-Z0-9]{4})?)\b/);
  if (codeMatch) {
    if (!user) {
      return 'Pencarian kode kunjungan khusus untuk akun internal tertaut. Ketik <b>/start</b> lalu hubungi Super Admin.';
    }
    var targetCode = codeMatch[1];
    if (targetCode.charAt(0) === 'R') {
      var plansC = readSheetObjects_(CONFIG.SHEETS.RENCANA_KUNJUNGAN);
      for (var cp = 0; cp < plansC.length; cp++) {
        if (String(plansC[cp].kode_rencana || '').toUpperCase() === targetCode) {
          if (!canUserAccessTarget_(user, plansC[cp].tujuan_pejabat, officials)) {
            return 'Maaf, kode <code>' + escapeTelegramHtml_(targetCode) + '</code> berada di luar cakupan akses akun Anda.';
          }
          var plFound = plansC[cp];
          return [
            '<b>DETAIL RENCANA <code>' + escapeTelegramHtml_(targetCode) + '</code></b>',
            '• Nama: <b>' + escapeTelegramHtml_(plFound.nama_tamu) + '</b> (' + escapeTelegramHtml_(plFound.jumlah_rombongan || 1) + ' orang)',
            '• Instansi: ' + escapeTelegramHtml_(plFound.asal_instansi),
            '• Jadwal: <b>' + escapeTelegramHtml_(formatDateDdMmYyyy_(plFound.tanggal_rencana)) + ' • Pukul ' + escapeTelegramHtml_(plFound.jam_rencana) + ' WITA</b>',
            '• Tujuan: ' + escapeTelegramHtml_(plFound.tujuan_pejabat),
            '• Maksud: ' + escapeTelegramHtml_(plFound.kategori_keperluan),
            '• Status: <b>' + escapeTelegramHtml_(formatPlanStatusLabelId_(plFound.status_rencana)) + '</b>',
            plFound.catatan_petugas ? '• Catatan: <i>' + escapeTelegramHtml_(plFound.catatan_petugas) + '</i>' : ''
          ].filter(Boolean).join('\n');
        }
      }
      return 'Kode rencana <code>' + escapeTelegramHtml_(targetCode) + '</code> tidak ditemukan.';
    } else {
      var guestsC = readSheetObjects_(CONFIG.SHEETS.DATA_TAMU);
      for (var cg = 0; cg < guestsC.length; cg++) {
        if (String(guestsC[cg].kode_tiket || '').toUpperCase() === targetCode) {
          if (!canUserAccessTarget_(user, guestsC[cg].tujuan_pejabat, officials)) {
            return 'Maaf, tiket <code>' + escapeTelegramHtml_(targetCode) + '</code> berada di luar cakupan akses akun Anda.';
          }
          var gFound = guestsC[cg];
          return [
            '<b>DETAIL TIKET <code>' + escapeTelegramHtml_(targetCode) + '</code></b>',
            '• Nama: <b>' + escapeTelegramHtml_(gFound.nama_tamu) + '</b> (' + escapeTelegramHtml_(gFound.jumlah_rombongan || 1) + ' orang)',
            '• Instansi: ' + escapeTelegramHtml_(gFound.asal_instansi),
            '• Tanggal Hadir: <b>' + escapeTelegramHtml_(formatDateDdMmYyyy_(gFound.waktu_masuk)) + '</b>',
            '• Tujuan: ' + escapeTelegramHtml_(gFound.tujuan_pejabat),
            '• Maksud: ' + escapeTelegramHtml_(gFound.kategori_keperluan),
            '• Status: <b>' + escapeTelegramHtml_(formatVisitStatusLabelId_(gFound.status_kunjungan)) + '</b>',
            gFound.catatan_pimpinan ? '• Catatan: <i>' + escapeTelegramHtml_(gFound.catatan_pimpinan) + '</i>' : ''
          ].filter(Boolean).join('\n');
        }
      }
      return 'Tiket <code>' + escapeTelegramHtml_(targetCode) + '</code> tidak ditemukan.';
    }
  }

  // 4. Tupoksi / Divisi / Tugas & Fungsi pejabat
  if (/\b(tupoksi|tugas|fungsi|divisi|bagian|wewenang)\b/.test(lower)) {
    var tupMatches = findOfficialsMentionedInText_(lower, officials);
    if (tupMatches.length === 0) {
      var divKeys = ['teknis', 'hukum', 'keuangan', 'logistik', 'sdm', 'parhubmas', 'perencanaan', 'datin', 'data', 'pengawasan', 'sosialisasi', 'sekretariat'];
      for (var dk = 0; dk < divKeys.length; dk++) {
        if (lower.indexOf(divKeys[dk]) !== -1) {
          for (var oi = 0; oi < officials.length; oi++) {
            var jabLower = String(officials[oi].jabatan || '').toLowerCase();
            var tupLower = String(officials[oi].fungsi_tupoksi || '').toLowerCase();
            if (jabLower.indexOf(divKeys[dk]) !== -1 || tupLower.indexOf(divKeys[dk]) !== -1) {
              tupMatches.push(officials[oi]);
            }
          }
          break;
        }
      }
    }
    if (tupMatches.length > 0) {
      var tLines = ['<b>TUGAS &amp; FUNGSI (TUPOKSI)</b>'];
      var tLimit = Math.min(tupMatches.length, 4);
      for (var tm = 0; tm < tLimit; tm++) {
        var oItem = tupMatches[tm];
        tLines.push(
          '',
          '• <b>' + escapeTelegramHtml_(oItem.nama_pejabat) + '</b>',
          '  <i>' + escapeTelegramHtml_(oItem.jabatan) + '</i>',
          '  ' + escapeTelegramHtml_(oItem.fungsi_tupoksi || 'Uraian tupoksi belum diisi.')
        );
      }
      return tLines.join('\n');
    }
  }

  // 5. Status kehadiran pejabat/pegawai (spesifik nama, atau tanya nama dulu bila belum disebut)
  var asksPresence = /\b(ada di kantor|sedang apa|hadir|rapat|dinas luar|tidak di tempat|status|kehadiran|di kantor|posisi|keberadaan|dimana|di mana|cek pegawai|cek pimpinan)\b/.test(lower);
  var mentionedOffs = findOfficialsMentionedInText_(lower, officials);
  if (asksPresence && mentionedOffs.length > 0 && !/\b(tamu|rencana|jadwal|kunjungan|antrean)\b/.test(lower)) {
    return buildSinglePresenceText_(mentionedOffs);
  }
  if (asksPresence && !/\b(tamu|rencana|jadwal|kunjungan|antrean|saya)\b/.test(lower)) {
    var wantsAll = /\b(semua|seluruh|semuanya|daftar lengkap|semua pegawai|semua pimpinan)\b/.test(lower);
    var specificFilter = '';
    if (lower.indexOf('rapat') !== -1) specificFilter = 'SEDANG_RAPAT';
    else if (lower.indexOf('dinas') !== -1) specificFilter = 'DINAS_LUAR';
    else if (lower.indexOf('tidak di tempat') !== -1) specificFilter = 'TIDAK_DI_TEMPAT';

    if (wantsAll || specificFilter) {
      return buildAllPresenceText_(officials, specificFilter);
    }

    // Jika belum menyebut nama dan belum bilang "semua", tanyakan dulu siapa yang ingin dicek
    return {
      text: 'Tentu! Siapa nama pimpinan atau pegawai yang ingin Anda cek status kehadirannya?\n\nKetik namanya (mis. <i>Windarto</i> atau <i>Eriyanto</i>), atau ketik <b>semua</b> jika ingin menampilkan seluruh daftar.',
      markup: {
        inline_keyboard: [
          [
            { text: '👥 Tampilkan Semua', callback_data: 'pres:all' },
            { text: '❌ Batal', callback_data: 'cancel_state' }
          ]
        ]
      },
      setState: { kind: 'ASK_PRESENCE' }
    };
  }

  // 6. Pertanyaan data internal (khusus akun internal tertaut)
  var asksInternal = /\b(tamu|kunjungan|antrean|antrian|jadwal|rencana|agenda|besok|minggu|hari ini|ringkasan|rekap|laporan|statistik|berapa|total|survei|ikm|kepuasan|riwayat|reschedule|jadwal ulang|konfirmasi|menunggu)\b/.test(lower);
  if (!asksInternal) return null;

  if (!user) {
    return 'Data tamu, jadwal, dan laporan hanya dapat diakses oleh akun internal yang sudah ditautkan. Ketik <b>/start</b> lalu kirimkan Chat ID Anda ke Super Admin.';
  }

  // 6a. Survei / IKM
  if (/\b(survei|survey|ikm|kepuasan|rating|nilai)\b/.test(lower)) {
    var surveys = readSheetObjects_(CONFIG.SHEETS.SURVEI_KEPUASAN);
    var sSum = 0;
    var sCnt = 0;
    for (var sv = 0; sv < surveys.length; sv++) {
      var rt = parseFloat(surveys[sv].rating_utama);
      if (!isNaN(rt) && rt > 0) {
        sSum += rt;
        sCnt++;
      }
    }
    var avg = sCnt > 0 ? (sSum / sCnt).toFixed(2) : '0.00';
    return [
      '<b>RINGKASAN SURVEI KEPUASAN (IKM)</b>',
      '• Total responden: <b>' + sCnt + '</b>',
      '• Rata-rata penilaian: <b>' + avg + ' / 5.00</b>',
      '• Lihat rincian lengkap di: ' + escapeTelegramHtml_(appUrl || 'https://sigap-tamu.vercel.app') + '/survei'
    ].join('\n');
  }

  // 6b. Ringkasan / rekap / berapa total
  if (/\b(ringkasan|rekap|laporan|statistik)\b/.test(lower) || /\bberapa\b.*\b(tamu|kunjungan|rencana)\b/.test(lower)) {
    return buildTodaySummaryText_(user);
  }

  var nowDt = new Date();
  var todayKey = formatDatePart_(nowDt, 'yyyy-MM-dd');
  var tomorrowDt = new Date(nowDt.getTime() + 86400000);
  var tomorrowKey = formatDatePart_(tomorrowDt, 'yyyy-MM-dd');
  var weekEndDt = new Date(nowDt.getTime() + 7 * 86400000);
  var weekEndKey = formatDatePart_(weekEndDt, 'yyyy-MM-dd');

  // 6c. Riwayat & reschedule
  if (/\b(riwayat|reschedule|jadwal ulang|dijadwalkan ulang|pernah datang|selesai)\b/.test(lower)) {
    var gAllR = readSheetObjects_(CONFIG.SHEETS.DATA_TAMU);
    var pAllR = readSheetObjects_(CONFIG.SHEETS.RENCANA_KUNJUNGAN);
    var reschList = [];
    var doneList = [];
    for (var rp = pAllR.length - 1; rp >= 0; rp--) {
      var pr = pAllR[rp];
      if (!canUserAccessTarget_(user, pr.tujuan_pejabat, officials)) continue;
      if (String(pr.status_rencana || '').toUpperCase() === 'JADWAL_ULANG' && reschList.length < 5) {
        reschList.push('• <b>' + escapeTelegramHtml_(pr.nama_tamu) + '</b> (' + escapeTelegramHtml_(formatDateDdMmYyyy_(pr.tanggal_rencana)) + ') — <code>' + escapeTelegramHtml_(pr.kode_rencana) + '</code>');
      }
    }
    for (var rg = gAllR.length - 1; rg >= 0; rg--) {
      var gr = gAllR[rg];
      if (!canUserAccessTarget_(user, gr.tujuan_pejabat, officials)) continue;
      var gstR = String(gr.status_kunjungan || '').toUpperCase();
      if (gstR === 'DITOLAK_JADWAL_ULANG' && reschList.length < 6) {
        reschList.push('• <b>' + escapeTelegramHtml_(gr.nama_tamu) + '</b> (' + escapeTelegramHtml_(formatDateDdMmYyyy_(gr.waktu_masuk)) + ') — <code>' + escapeTelegramHtml_(gr.kode_tiket) + '</code>');
      } else if (gstR === 'SELESAI' && doneList.length < 5) {
        doneList.push('• <b>' + escapeTelegramHtml_(gr.nama_tamu) + '</b> (' + escapeTelegramHtml_(formatDateDdMmYyyy_(gr.waktu_masuk)) + ') — ' + escapeTelegramHtml_(gr.asal_instansi));
      }
    }
    var hLines = ['<b>RIWAYAT KUNJUNGAN TERBARU</b>'];
    if (reschList.length > 0) {
      hLines.push('', '<b>🕒 Pernah Dijadwalkan Ulang:</b>');
      hLines = hLines.concat(reschList);
    }
    if (doneList.length > 0 && lower.indexOf('reschedule') === -1 && lower.indexOf('jadwal ulang') === -1) {
      hLines.push('', '<b>✅ Selesai Kunjungan:</b>');
      hLines = hLines.concat(doneList);
    }
    if (hLines.length === 1) {
      hLines.push('', 'Belum ada riwayat kunjungan yang tercatat dalam cakupan akun Anda.');
    }
    return hLines.join('\n');
  }

  // 6d. Rencana kunjungan / jadwal (hari ini, besok, minggu ini, atau umum)
  var wantsPlan = /\b(rencana|jadwal|agenda|besok|minggu|konfirmasi|menunggu)\b/.test(lower);
  if (wantsPlan && !/\b(antrean|antrian|di lobi)\b/.test(lower)) {
    var allPlansQ = readSheetObjects_(CONFIG.SHEETS.RENCANA_KUNJUNGAN);
    var hits = [];
    var labelScope = 'Rencana Kunjungan Aktif';
    for (var qp = 0; qp < allPlansQ.length; qp++) {
      var pObj = allPlansQ[qp];
      if (!canUserAccessTarget_(user, pObj.tujuan_pejabat, officials)) continue;
      var pStat = String(pObj.status_rencana || 'TERJADWAL').toUpperCase();
      if (pStat === 'HADIR' || pStat === 'DIBATALKAN') continue;
      var pDate = String(pObj.tanggal_rencana || '').slice(0, 10);

      if (lower.indexOf('besok') !== -1) {
        labelScope = 'Jadwal Besok (' + formatDateDdMmYyyy_(tomorrowKey) + ')';
        if (pDate !== tomorrowKey) continue;
      } else if (lower.indexOf('hari ini') !== -1) {
        labelScope = 'Jadwal Hari Ini (' + formatDateDdMmYyyy_(todayKey) + ')';
        if (pDate !== todayKey) continue;
      } else if (lower.indexOf('minggu') !== -1) {
        labelScope = 'Jadwal 7 Hari ke Depan';
        if (pDate < todayKey || pDate > weekEndKey) continue;
      }
      hits.push(pObj);
    }
    hits.sort(function (a, b) {
      return String(a.tanggal_rencana || '').localeCompare(String(b.tanggal_rencana || ''));
    });

    var pLines = ['<b>📅 ' + escapeTelegramHtml_(labelScope) + ' (' + hits.length + ')</b>'];
    if (hits.length === 0) {
      pLines.push('', 'Tidak ada rencana kunjungan aktif pada periode tersebut.');
    } else {
      for (var hi = 0; hi < Math.min(hits.length, 8); hi++) {
        var hp = hits[hi];
        pLines.push(
          '',
          (hi + 1) + '. <b>' + escapeTelegramHtml_(hp.nama_tamu) + '</b> (' + escapeTelegramHtml_(hp.asal_instansi) + ')',
          '   🗓 ' + escapeTelegramHtml_(formatDateDdMmYyyy_(hp.tanggal_rencana)) + ' • ' + escapeTelegramHtml_(hp.jam_rencana) + ' WITA',
          '   Status: <b>' + escapeTelegramHtml_(formatPlanStatusLabelId_(hp.status_rencana)) + '</b> | <code>' + escapeTelegramHtml_(hp.kode_rencana) + '</code>'
        );
      }
      if (hits.length > 8) {
        pLines.push('', '<i>...dan ' + (hits.length - 8) + ' rencana lainnya. Buka Panel Internal untuk daftar lengkap.</i>');
      }
    }
    return pLines.join('\n');
  }

  // 6e. Tamu hari ini & antrean aktif di lobi
  var allGuestsQ = readSheetObjects_(CONFIG.SHEETS.DATA_TAMU);
  var todayGuests = [];
  var activeLobby = [];
  for (var qg = 0; qg < allGuestsQ.length; qg++) {
    var gObj = allGuestsQ[qg];
    if (!canUserAccessTarget_(user, gObj.tujuan_pejabat, officials)) continue;
    var gStat = String(gObj.status_kunjungan || '').toUpperCase();
    if (gStat === 'MENUNGGU_KONFIRMASI' || gStat === 'DISETUJUI_MASUK' || gStat === 'DIALIHKAN') {
      activeLobby.push(gObj);
    }
    if (gObj.waktu_masuk) {
      var gDt = new Date(gObj.waktu_masuk);
      if (!isNaN(gDt.getTime()) && formatDatePart_(gDt, 'yyyy-MM-dd') === todayKey) {
        todayGuests.push(gObj);
      }
    }
  }

  var allPlansToday = readSheetObjects_(CONFIG.SHEETS.RENCANA_KUNJUNGAN);
  var pendingPlansCnt = 0;
  for (var tp = 0; tp < allPlansToday.length; tp++) {
    if (canUserAccessTarget_(user, allPlansToday[tp].tujuan_pejabat, officials) &&
        String(allPlansToday[tp].status_rencana || 'TERJADWAL').toUpperCase() === 'TERJADWAL') {
      pendingPlansCnt++;
    }
  }

  var gLines = ['<b>🏢 KUNJUNGAN &amp; ANTREAN HARI INI (' + formatDatePart_(nowDt, 'dd-MM-yyyy') + ')</b>'];
  if (todayGuests.length === 0 && activeLobby.length === 0) {
    gLines.push('', 'Belum ada tamu yang hadir di lobi hari ini.');
  } else {
    var showList = activeLobby.length > 0 ? activeLobby : todayGuests;
    for (var gi2 = 0; gi2 < Math.min(showList.length, 8); gi2++) {
      var sg = showList[gi2];
      gLines.push(
        '',
        (gi2 + 1) + '. <b>' + escapeTelegramHtml_(sg.nama_tamu) + '</b> (' + escapeTelegramHtml_(sg.asal_instansi) + ')',
        '   Status: <b>' + escapeTelegramHtml_(formatVisitStatusLabelId_(sg.status_kunjungan)) + '</b> | <code>' + escapeTelegramHtml_(sg.kode_tiket) + '</code>'
      );
    }
  }
  if (pendingPlansCnt > 0) {
    gLines.push('', '📅 Ada <b>' + pendingPlansCnt + '</b> rencana kunjungan menunggu konfirmasi. Ketuk tombol <b>📋 Antrean &amp; Jadwal</b> untuk memproses.');
  }
  return gLines.join('\n');
}

function getGeminiCandidateModels_(apiKey, preferredModel) {
  var ordered = [];
  var seen = {};
  function addUnique(name) {
    var clean = String(name || '').replace(/^models\//, '').trim();
    if (clean && !seen[clean] && clean !== 'auto-flash') {
      seen[clean] = true;
      ordered.push(clean);
    }
  }

  try {
    var workingCached = CacheService.getScriptCache().get('GEMINI_WORKING_MODEL_V2');
    if (workingCached) addUnique(workingCached);
  } catch (e) {}

  try {
    var listRes = UrlFetchApp.fetch(
      'https://generativelanguage.googleapis.com/v1beta/models',
      {
        method: 'get',
        headers: { 'x-goog-api-key': apiKey },
        muteHttpExceptions: true
      }
    );
    if (listRes.getResponseCode() < 400) {
      var listBody = JSON.parse(listRes.getContentText() || '{}');
      var models = listBody.models || [];
      var stableLite = [];
      var stableFlash = [];
      var fallbackFlash = [];

      for (var i = 0; i < models.length; i++) {
        var m = models[i];
        var methods = m.supportedGenerationMethods || [];
        if (methods.indexOf('generateContent') === -1) continue;
        var rawName = String(m.name || '').replace(/^models\//, '');
        if (!rawName || rawName.indexOf('flash') === -1) continue;
        if (
          rawName.indexOf('image') !== -1 ||
          rawName.indexOf('tts') !== -1 ||
          rawName.indexOf('audio') !== -1 ||
          rawName.indexOf('thinking') !== -1 ||
          rawName.indexOf('embed') !== -1 ||
          rawName.indexOf('exp') !== -1 ||
          rawName.indexOf('vision') !== -1 ||
          rawName.indexOf('native') !== -1 ||
          rawName.indexOf('live') !== -1
        ) {
          continue;
        }
        var isPreview = rawName.indexOf('preview') !== -1 || rawName.indexOf('latest') !== -1;
        if (!isPreview && rawName.indexOf('lite') !== -1) {
          stableLite.push(rawName);
        } else if (!isPreview) {
          stableFlash.push(rawName);
        } else {
          fallbackFlash.push(rawName);
        }
      }

      stableLite.sort(function (a, b) { return b.localeCompare(a, undefined, { numeric: true }); });
      stableFlash.sort(function (a, b) { return b.localeCompare(a, undefined, { numeric: true }); });
      fallbackFlash.sort(function (a, b) { return b.localeCompare(a, undefined, { numeric: true }); });

      // Prioritaskan model flash-lite stabil (kuota gratis jauh lebih lega), lalu flash stabil, lalu fallback
      for (var a = 0; a < stableLite.length; a++) addUnique(stableLite[a]);
      for (var b = 0; b < stableFlash.length; b++) addUnique(stableFlash[b]);
      for (var c = 0; c < fallbackFlash.length; c++) addUnique(fallbackFlash[c]);
    }
  } catch (err) {
    Logger.log('List Gemini models gagal: ' + formatErrorMessage_(err));
  }

  addUnique(preferredModel);
  return ordered.slice(0, 5);
}

function callGeminiAssistant_(question, user) {
  var cfg = getTelegramBotConfig_();
  if (!cfg.geminiApiKey) {
    return null;
  }

  var officials = readSheetObjects_(CONFIG.SHEETS.STATUS_PIMPINAN);
  var publicOfficials = [];
  for (var i = 0; i < officials.length; i++) {
    var isLeadCtx = isOfficialVisibleOnDashboard_(officials[i].tampil_dashboard);
    var cleanedKet = cleanPublicNoteForBot_(officials[i].keterangan_publik, officials[i].status_kehadiran, isLeadCtx);
    publicOfficials.push({
      id: officials[i].id_pejabat,
      nama: officials[i].nama_pejabat,
      jabatan: officials[i].jabatan,
      kategori: isLeadCtx ? 'Pimpinan Utama' : 'Pegawai / Sekretariat',
      status: formatPresenceLabelId_(officials[i].status_kehadiran),
      keterangan: cleanedKet ? cleanedKet.slice(0, 140) : '',
      tupoksi: String(officials[i].fungsi_tupoksi || '').slice(0, 200)
    });
  }

  var contextObj = {
    instansi: 'KPU Kabupaten Gorontalo',
    alamat: 'Jl. Katili Dulanimo Kel. Kayumerah Kec. Limboto',
    jam_layanan: 'Senin - Jumat, 08:00 - 16:00 WITA',
    waktu_sekarang_wita: formatDatePart_(new Date(), 'dd-MM-yyyy HH:mm') + ' WITA',
    pengguna: user ? { nama: user.nama_petugas, peran: formatRoleLabel_(user.role) } : { peran: 'Tamu / Belum Tertaut' },
    kehadiran_pejabat: publicOfficials
  };

  if (user) {
    var allGuests = readSheetObjects_(CONFIG.SHEETS.DATA_TAMU);
    var allPlans = readSheetObjects_(CONFIG.SHEETS.RENCANA_KUNJUNGAN);
    var scopedGuests = [];
    for (var gi = allGuests.length - 1; gi >= 0 && scopedGuests.length < 10; gi--) {
      if (canUserAccessTarget_(user, allGuests[gi].tujuan_pejabat, officials)) {
        scopedGuests.push({
          kode: allGuests[gi].kode_tiket,
          nama: allGuests[gi].nama_tamu,
          instansi: allGuests[gi].asal_instansi,
          tujuan: allGuests[gi].tujuan_pejabat,
          maksud: allGuests[gi].kategori_keperluan,
          topik: String(allGuests[gi].maksud_tujuan || '').slice(0, 120),
          status: allGuests[gi].status_kunjungan,
          waktu: formatDateDdMmYyyy_(allGuests[gi].waktu_masuk)
        });
      }
    }
    var scopedPlans = [];
    for (var pi = allPlans.length - 1; pi >= 0 && scopedPlans.length < 10; pi--) {
      if (canUserAccessTarget_(user, allPlans[pi].tujuan_pejabat, officials)) {
        scopedPlans.push({
          kode: allPlans[pi].kode_rencana,
          nama: allPlans[pi].nama_tamu,
          instansi: allPlans[pi].asal_instansi,
          tujuan: allPlans[pi].tujuan_pejabat,
          tanggal: formatDateDdMmYyyy_(allPlans[pi].tanggal_rencana),
          jam: allPlans[pi].jam_rencana,
          maksud: allPlans[pi].kategori_keperluan,
          status: allPlans[pi].status_rencana
        });
      }
    }
    contextObj.data_tamu_terbaru = scopedGuests;
    contextObj.rencana_kunjungan_terbaru = scopedPlans;
  }

  var systemPrompt = [
    'Anda adalah asisten informasi resmi SIGAP TAMU — KPU Kabupaten Gorontalo.',
    'Jawab dalam Bahasa Indonesia yang sopan, ringkas, jelas, dan profesional.',
    'Gunakan format tanggal DD-MM-YYYY.',
    'HANYA jawab berdasarkan DATA KONTEKS JSON berikut. Jangan mengarang data.',
    'Anda bersifat baca-saja: bila pengguna meminta mengubah status, menyetujui jadwal, atau menjadwalkan ulang, arahkan mereka untuk mengetik /menu atau menekan tombol aksi langsung.',
    'Jangan mengawali jawaban dengan kata "Halo" apabila pengguna tidak sedang menyapa (misalnya saat meminta maaf, berterima kasih, atau melanjutkan percakapan).',
    'Untuk status kehadiran "Ada" tanpa keterangan khusus, cukup tulis "Status: Ada" tanpa menambahkan kalimat dalam kurung seperti "(Pimpinan saat ini berada di kantor...)".',
    'Bedakan kategori "Pimpinan Utama" dan "Pegawai / Sekretariat"; jangan menyebut pegawai non-pimpinan sebagai "Pimpinan".',
    'Jangan pernah menampilkan NIK, nomor WhatsApp mentah, PIN, atau data pejabat lain di luar konteks yang diberikan.',
    'Tulis teks polos rapi dengan tanda hubung/poin. DILARANG memakai format Markdown seperti **tebal** atau tag HTML.'
  ].join(' ');

  var candidates = getGeminiCandidateModels_(cfg.geminiApiKey, cfg.geminiModel);
  if (candidates.length === 0) {
    throw new Error('Tidak ditemukan model Gemini yang aktif pada API Key ini.');
  }

  var reqPayload = JSON.stringify({
    systemInstruction: { parts: [{ text: systemPrompt }] },
    contents: [
      {
        role: 'user',
        parts: [
          {
            text:
              'DATA KONTEKS:\n' +
              JSON.stringify(contextObj) +
              '\n\nPERTANYAAN PENGGUNA:\n' +
              String(question || '').slice(0, 600)
          }
        ]
      }
    ],
    generationConfig: {
      temperature: 0.2,
      maxOutputTokens: 380
    }
  });

  var lastCode = 0;
  var lastErrMsg = '';
  var triedModels = [];

  for (var ci = 0; ci < candidates.length; ci++) {
    var modelName = candidates[ci];
    triedModels.push(modelName);
    var endpoint =
      'https://generativelanguage.googleapis.com/v1beta/models/' +
      encodeURIComponent(modelName) +
      ':generateContent';

    var res = UrlFetchApp.fetch(endpoint, {
      method: 'post',
      contentType: 'application/json',
      headers: { 'x-goog-api-key': cfg.geminiApiKey },
      payload: reqPayload,
      muteHttpExceptions: true
    });

    var code = res.getResponseCode();
    var rawResp = res.getContentText() || '{}';
    var body = {};
    try {
      body = JSON.parse(rawResp);
    } catch (pe) {}

    if (code < 400 && body.candidates && body.candidates[0] && body.candidates[0].content) {
      try {
        CacheService.getScriptCache().put('GEMINI_WORKING_MODEL_V2', modelName, 21600);
      } catch (ce) {}
      var parts = body.candidates[0].content.parts || [];
      var out = [];
      for (var k = 0; k < parts.length; k++) {
        if (parts[k].text) out.push(String(parts[k].text));
      }
      return out.join('\n').replace(/\*\*/g, '').trim();
    }

    lastCode = code;
    lastErrMsg = (body.error && body.error.message) ? String(body.error.message).slice(0, 180) : '';
    Logger.log('Gemini API error [' + modelName + '] (' + code + '): ' + rawResp.slice(0, 350));

    if (code === 401 || code === 403) {
      throw new Error('Gemini API Key ditolak atau tidak memiliki izin. Periksa kembali key di Panel Internal.');
    }

    // Jika 429 (kuota model habis) atau 404 (model pensiun), langsung pindah ke model cadangan berikutnya
    if (code === 429 || code === 404) {
      try { CacheService.getScriptCache().remove('GEMINI_WORKING_MODEL_V2'); } catch (ce2) {}
      continue;
    }

    break;
  }

  if (lastCode === 429) {
    var hasZeroLimit = lastErrMsg.toLowerCase().indexOf('limit: 0') !== -1;
    if (hasZeroLimit) {
      throw new Error(
        'API Key Google AI Studio ini memiliki kuota gratis 0 (limit: 0) pada model yang dicoba (' +
          triedModels.join(', ') +
          '). Biasanya perlu membuat key baru di proyek AI Studio dengan akses Free Tier aktif atau mengaktifkan Billing. Sementara itu gunakan 4 tombol menu di bawah.'
      );
    }
    throw new Error(
      'Kuota gratis Gemini sedang penuh pada model (' +
        triedModels.join(', ') +
        '). Mohon tunggu 1 menit lalu coba lagi, atau gunakan 4 tombol menu di bawah.'
    );
  }
  throw new Error(
    'Asisten AI belum dapat menjawab (HTTP ' +
      lastCode +
      '). Silakan gunakan 4 tombol menu di bawah.'
  );
}

function verifyTelegramBotToken_(token) {
  var res = UrlFetchApp.fetch(
    'https://api.telegram.org/bot' + encodeURIComponent(token) + '/getMe',
    { method: 'get', muteHttpExceptions: true }
  );
  var json = JSON.parse(res.getContentText() || '{}');
  if (!json.ok || !json.result) {
    throw new Error('Token Bot Telegram tidak valid atau ditolak oleh Telegram.');
  }
  return String(json.result.username || '');
}

function sendTelegramMessage_(token, chatId, htmlText, panelUrl, customReplyMarkup) {
  if (!token || !chatId) return false;
  var payload = {
    chat_id: chatId,
    text: htmlText,
    parse_mode: 'HTML',
    disable_web_page_preview: true
  };
  if (customReplyMarkup) {
    payload.reply_markup = customReplyMarkup;
  } else if (panelUrl && /^https:\/\//i.test(panelUrl)) {
    payload.reply_markup = {
      inline_keyboard: [[{ text: 'Buka Panel Internal', url: panelUrl }]]
    };
  }
  var res = UrlFetchApp.fetch(
    'https://api.telegram.org/bot' + encodeURIComponent(token) + '/sendMessage',
    {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    }
  );
  var code = res.getResponseCode();
  var body = JSON.parse(res.getContentText() || '{}');
  if (code >= 400 || !body.ok) {
    Logger.log('Telegram sendMessage gagal ke ' + chatId + ': ' + (body.description || code));
    return false;
  }
  return true;
}

function collectTelegramRecipientsDetailed_(tujuanPejabat, defaultChatId) {
  var officials = readSheetObjects_(CONFIG.SHEETS.STATUS_PIMPINAN);
  var users = getCachedUsersInternal_();
  var chatMap = {};
  var recipients = [];

  for (var i = 0; i < users.length; i++) {
    var u = users[i];
    if (!u.status_aktif || !u.telegram_chat_id) continue;
    if (canUserAccessTarget_(u, tujuanPejabat, officials)) {
      var clean = cleanTelegramChatId_(u.telegram_chat_id);
      if (clean && !chatMap[clean]) {
        chatMap[clean] = true;
        recipients.push({
          chatId: clean,
          role: normalizeRole_(u.role),
          isPrivate: clean.charAt(0) !== '-'
        });
      }
    }
  }

  var cleanDef = cleanTelegramChatId_(defaultChatId);
  if (cleanDef && !chatMap[cleanDef]) {
    chatMap[cleanDef] = true;
    recipients.push({
      chatId: cleanDef,
      role: 'GROUP',
      isPrivate: cleanDef.charAt(0) !== '-'
    });
  }
  return recipients;
}

function sendTelegramPlannedVisitNotification_(plan) {
  var cfg = getTelegramBotConfig_();
  if (!cfg.token) return;
  var recipients = collectTelegramRecipientsDetailed_(plan.tujuan_pejabat, cfg.defaultChatId);
  if (recipients.length === 0) return;

  var text = [
    '<b>RENCANA KUNJUNGAN BARU — SIGAP TAMU</b>',
    'Kode: <code>' + escapeTelegramHtml_(plan.kode_rencana) + '</code>',
    'Jadwal: <b>' + escapeTelegramHtml_(formatDateDdMmYyyy_(plan.tanggal_rencana)) + ' • Pukul ' + escapeTelegramHtml_(plan.jam_rencana) + ' WITA</b>',
    'Nama: <b>' + escapeTelegramHtml_(plan.nama_tamu) + '</b> (' + escapeTelegramHtml_(plan.jumlah_rombongan) + ' orang)',
    'Instansi: ' + escapeTelegramHtml_(plan.asal_instansi),
    'Tujuan: <b>' + escapeTelegramHtml_(plan.tujuan_pejabat) + '</b>',
    'Maksud: ' + escapeTelegramHtml_(plan.kategori_keperluan),
    'Topik: ' + escapeTelegramHtml_(plan.maksud_tujuan),
    '',
    'Gunakan tombol aksi di bawah atau buka Panel Internal.'
  ].join('\n');

  var panelUrl = cfg.appUrl + '/panel';
  for (var r = 0; r < recipients.length; r++) {
    var rec = recipients[r];
    var markup = { inline_keyboard: [[{ text: 'Buka Panel Internal', url: panelUrl }]] };
    if (rec.isPrivate && rec.role !== 'RESEPSIONIS' && rec.role !== 'GROUP') {
      markup = {
        inline_keyboard: [
          [
            { text: '✅ Setujui Jadwal', callback_data: 'plan_approve:' + plan.kode_rencana },
            { text: '🕒 Jadwalkan Ulang', callback_data: 'plan_resched:' + plan.kode_rencana }
          ],
          [{ text: 'Buka Panel Internal', url: panelUrl }]
        ]
      };
    }
    sendTelegramMessage_(cfg.token, rec.chatId, text, panelUrl, markup);
  }
}

function sendTelegramCheckInNotification_(guest) {
  var cfg = getTelegramBotConfig_();
  if (!cfg.token) return;
  var recipients = collectTelegramRecipientsDetailed_(guest.tujuan_pejabat, cfg.defaultChatId);
  if (recipients.length === 0) return;

  var scorePct = Math.round(Number(guest.skor_deteksi_wajah || 0) * 100);
  var text = [
    '<b>TAMU HADIR DI LOBI — SIGAP TAMU</b>',
    'Kode Tiket: <code>' + escapeTelegramHtml_(guest.kode_tiket) + '</code>',
    'Nama: <b>' + escapeTelegramHtml_(guest.nama_tamu) + '</b> (' + escapeTelegramHtml_(guest.jumlah_rombongan) + ' orang)',
    'Instansi: ' + escapeTelegramHtml_(guest.asal_instansi),
    'Tujuan: <b>' + escapeTelegramHtml_(guest.tujuan_pejabat) + '</b>',
    'Maksud: ' + escapeTelegramHtml_(guest.kategori_keperluan),
    'Topik: ' + escapeTelegramHtml_(guest.maksud_tujuan),
    'Swafoto: Terverifikasi (' + scorePct + '%)',
    '',
    'Gunakan tombol disposisi di bawah atau buka Panel Internal.'
  ].join('\n');

  var panelUrl = cfg.appUrl + '/panel';
  for (var r = 0; r < recipients.length; r++) {
    var rec = recipients[r];
    var markup = { inline_keyboard: [[{ text: 'Buka Panel Internal', url: panelUrl }]] };
    if (rec.isPrivate && rec.role !== 'GROUP') {
      markup = {
        inline_keyboard: [
          [
            { text: '✅ Silakan Masuk', callback_data: 'guest_in:' + guest.kode_tiket },
            { text: '🚪 Selesai', callback_data: 'guest_out:' + guest.kode_tiket }
          ],
          [
            { text: '🕒 Jadwalkan Ulang', callback_data: 'guest_resched:' + guest.kode_tiket },
            { text: 'Buka Panel Internal', url: panelUrl }
          ]
        ]
      };
    }
    sendTelegramMessage_(cfg.token, rec.chatId, text, panelUrl, markup);
  }
}

function handleGetTelegramConfig_() {
  var cfg = getTelegramBotConfig_();
  var users = getCachedUsersInternal_();
  var linkedCount = 0;
  for (var i = 0; i < users.length; i++) {
    if (users[i].status_aktif && users[i].telegram_chat_id) {
      linkedCount++;
    }
  }
  return {
    configured: Boolean(cfg.token),
    bot_username: cfg.botUsername,
    default_chat_id: cfg.defaultChatId,
    app_url: cfg.appUrl,
    linked_users_count: linkedCount,
    webhook_active: Boolean(cfg.token && cfg.webhookUrl && cfg.webhookSecret),
    webhook_url: cfg.webhookUrl || '',
    ai_configured: Boolean(cfg.geminiApiKey),
    ai_model: cfg.geminiModel
  };
}

function handleSaveTelegramConfig_(payload) {
  var props = PropertiesService.getScriptProperties();
  var oldToken = String(props.getProperty('TELEGRAM_BOT_TOKEN') || '').trim();
  var newToken = String(payload.bot_token || '').trim();
  var clearToken = payload.clear_token === true;
  var rawDefaultChat = payload.default_chat_id;
  var rawAppUrl = String(payload.app_url || '').trim().replace(/\/+$/, '');
  var newAiKey = String(payload.gemini_api_key || '').trim();
  var clearAiKey = payload.clear_ai_key === true;

  if (clearToken) {
    deleteTelegramWebhook_(oldToken);
    props.deleteProperty('TELEGRAM_BOT_TOKEN');
    props.deleteProperty('TELEGRAM_BOT_USERNAME');
    props.deleteProperty('TELEGRAM_WEBHOOK_URL');
    props.deleteProperty('TELEGRAM_WEBHOOK_SECRET');
  } else if (newToken) {
    if (!/^\d{6,}:[A-Za-z0-9_-]{25,}$/.test(newToken)) {
      throw new Error('Format Token Bot Telegram tidak sesuai. Pastikan menyalin token lengkap dari @BotFather.');
    }
    var botUsername = verifyTelegramBotToken_(newToken);
    props.setProperty('TELEGRAM_BOT_TOKEN', newToken);
    props.setProperty('TELEGRAM_BOT_USERNAME', botUsername);
    if (oldToken && oldToken !== newToken) {
      props.deleteProperty('TELEGRAM_WEBHOOK_URL');
    }
  }

  if (clearAiKey) {
    props.deleteProperty('GEMINI_API_KEY');
  } else if (newAiKey) {
    if (newAiKey.length < 20 || /\s/.test(newAiKey)) {
      throw new Error('Format Gemini API Key tidak valid. Salin lengkap dari Google AI Studio (tanpa spasi).');
    }
    props.setProperty('GEMINI_API_KEY', newAiKey);
  }

  if (rawDefaultChat !== undefined) {
    var trimmed = String(rawDefaultChat || '').trim();
    if (trimmed) {
      var cleanChat = cleanTelegramChatId_(trimmed);
      if (!cleanChat) {
        throw new Error('Chat ID Telegram harus berupa angka (contoh: 123456789 atau -1001234567890).');
      }
      props.setProperty('TELEGRAM_DEFAULT_CHAT_ID', cleanChat);
    } else {
      props.deleteProperty('TELEGRAM_DEFAULT_CHAT_ID');
    }
  }

  if (rawAppUrl) {
    if (!/^https:\/\//i.test(rawAppUrl)) {
      throw new Error('URL aplikasi publik wajib diawali https://.');
    }
    props.setProperty('SIGAP_APP_URL', rawAppUrl);
  }

  return handleGetTelegramConfig_();
}

function handleTestTelegramNotification_(payload, currentUser) {
  var cfg = getTelegramBotConfig_();
  if (!cfg.token) {
    throw new Error('Token Bot Telegram belum dikonfigurasi. Simpan Token Bot dari @BotFather terlebih dahulu.');
  }

  var targetChatId = cleanTelegramChatId_(payload.chat_id) || cfg.defaultChatId;
  if (!targetChatId) {
    var users = getCachedUsersInternal_();
    for (var i = 0; i < users.length; i++) {
      if (users[i].user_id === currentUser.user_id && users[i].telegram_chat_id) {
        targetChatId = users[i].telegram_chat_id;
        break;
      }
    }
  }
  if (!targetChatId) {
    throw new Error('Masukkan Chat ID tujuan uji coba, atau isi Chat ID Grup Cadangan / akun Anda terlebih dahulu.');
  }

  var text = [
    '<b>UJI COBA NOTIFIKASI — SIGAP TAMU</b>',
    'Halo ' + escapeTelegramHtml_(currentUser.nama_petugas) + ',',
    'Bot Telegram SIGAP TAMU berhasil terhubung dan aktif 24/7 untuk mengirim pemberitahuan rencana kunjungan dan tamu hadir.',
    '',
    'Waktu Server: ' + formatDatePart_(new Date(), 'dd-MM-yyyy HH:mm') + ' WITA'
  ].join('\n');

  var ok = sendTelegramMessage_(cfg.token, targetChatId, text, cfg.appUrl + '/panel');
  if (!ok) {
    throw new Error('Pesan gagal dikirim ke Chat ID ' + targetChatId + '. Pastikan pengguna sudah menekan /start pada bot atau bot sudah dimasukkan ke grup tersebut.');
  }
  return { sent: true, chat_id: targetChatId };
}

function handleSetupTelegramWebhook_(payload) {
  var cfg = getTelegramBotConfig_();
  if (!cfg.token) {
    throw new Error('Simpan Token Bot Telegram dari @BotFather terlebih dahulu sebelum mengaktifkan balasan otomatis /start.');
  }

  var props = PropertiesService.getScriptProperties();
  var appUrl = String((payload && payload.app_url) || cfg.appUrl || '').trim().replace(/\/+$/, '');
  if (!/^https:\/\//i.test(appUrl)) {
    throw new Error('URL aplikasi publik wajib diawali https:// (contoh: https://sigap-tamu.vercel.app).');
  }
  if (appUrl !== cfg.appUrl) {
    props.setProperty('SIGAP_APP_URL', appUrl);
  }

  var webhookUrl = appUrl + '/api/telegram-webhook';
  var webhookSecret = getOrCreateTelegramWebhookSecret_();

  var res = UrlFetchApp.fetch(
    'https://api.telegram.org/bot' + encodeURIComponent(cfg.token) + '/setWebhook',
    {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({
        url: webhookUrl,
        secret_token: webhookSecret,
        allowed_updates: ['message', 'callback_query', 'my_chat_member'],
        drop_pending_updates: true
      }),
      muteHttpExceptions: true
    }
  );
  var body = JSON.parse(res.getContentText() || '{}');
  if (res.getResponseCode() >= 400 || !body.ok) {
    throw new Error(
      'Telegram menolak pendaftaran webhook: ' +
        (body.description || 'Pastikan aplikasi Vercel terbaru sudah ter-deploy di ' + webhookUrl)
    );
  }

  setTelegramBotCommands_(cfg.token);
  props.setProperty('TELEGRAM_WEBHOOK_URL', webhookUrl);
  return handleGetTelegramConfig_();
}

function handleRemoveTelegramWebhook_() {
  var cfg = getTelegramBotConfig_();
  var props = PropertiesService.getScriptProperties();
  deleteTelegramWebhook_(cfg.token);
  props.deleteProperty('TELEGRAM_WEBHOOK_URL');
  props.deleteProperty('TELEGRAM_WEBHOOK_SECRET');
  return handleGetTelegramConfig_();
}

function handleTelegramWebhook_(payload) {
  var cfg = getTelegramBotConfig_();
  if (!cfg.token || !cfg.webhookSecret) {
    return { ok: true, replied: false, reason: 'not_configured' };
  }

  var incomingSecret = String((payload && payload.webhook_secret) || '').trim();
  if (!constantTimeEquals_(incomingSecret, cfg.webhookSecret)) {
    throw new Error('Tanda tangan webhook Telegram tidak valid.');
  }

  var update = (payload && payload.update) ? payload.update : {};
  var updateId = update.update_id;
  if (typeof updateId === 'number') {
    var cacheKey = 'TG_UPD_' + String(updateId);
    try {
      var cache = CacheService.getScriptCache();
      if (cache.get(cacheKey) === '1') {
        return { ok: true, replied: false, reason: 'duplicate' };
      }
      cache.put(cacheKey, '1', 300);
    } catch (e) {
      // Abaikan jika CacheService bermasalah
    }
  }

  // 1. Jika bot baru ditambahkan ke grup internal
  if (update.my_chat_member && update.my_chat_member.chat) {
    var mChat = update.my_chat_member.chat;
    var mChatType = String(mChat.type || '');
    var newStatus = String((update.my_chat_member.new_chat_member && update.my_chat_member.new_chat_member.status) || '');
    var oldStatus = String((update.my_chat_member.old_chat_member && update.my_chat_member.old_chat_member.status) || '');
    var joinedGroup = (newStatus === 'member' || newStatus === 'administrator') && (oldStatus === 'left' || oldStatus === 'kicked' || !oldStatus);
    if (joinedGroup && (mChatType === 'group' || mChatType === 'supergroup')) {
      var groupId = cleanTelegramChatId_(mChat.id);
      if (groupId) {
        var grpMsg = [
          '<b>BOT SIGAP TAMU TERHUBUNG KE GRUP</b>',
          'Nama Grup: <b>' + escapeTelegramHtml_(mChat.title || 'Grup Internal') + '</b>',
          '',
          '<b>Chat ID Grup Anda:</b>',
          '<code>' + escapeTelegramHtml_(groupId) + '</code>',
          '<i>(Ketuk angka di atas untuk menyalin)</i>',
          '',
          'Tempelkan angka tersebut ke kolom <b>Chat ID Grup Internal Cadangan</b> di Panel Internal SIGAP TAMU (Super Admin).'
        ].join('\n');
        var grpSent = sendTelegramReply_(cfg.token, groupId, grpMsg);
        return { ok: true, replied: grpSent };
      }
    }
    return { ok: true, replied: false };
  }

  // 2. Interaksi tombol aksi inline (callback_query) — khusus chat pribadi akun internal aktif
  if (update.callback_query) {
    var cb = update.callback_query;
    var cbId = cb.id;
    var cbData = String(cb.data || '').trim();
    var cbMsg = cb.message || {};
    var cbChat = cbMsg.chat || {};
    var cbChatId = cleanTelegramChatId_(cbChat.id);
    var cbChatType = String(cbChat.type || '');
    var cbMsgId = cbMsg.message_id;

    if (!cbChatId || cbChatType !== 'private') {
      answerTelegramCallback_(cfg.token, cbId, 'Aksi ini hanya tersedia di obrolan pribadi bot.', true);
      return { ok: true, replied: false };
    }

    var stateCache = CacheService.getScriptCache();
    var stateKey = 'TG_STATE_' + cbChatId;

    // Aksi publik: Tampilkan Semua Kehadiran & Batal (boleh juga sebelum akun ditautkan)
    if (cbData === 'pres:all') {
      stateCache.remove(stateKey);
      answerTelegramCallback_(cfg.token, cbId, 'Menampilkan seluruh daftar kehadiran.', false);
      var allOffPres = readSheetObjects_(CONFIG.SHEETS.STATUS_PIMPINAN);
      sendTelegramReply_(
        cfg.token,
        cbChatId,
        buildAllPresenceText_(allOffPres, ''),
        findActiveUserByTelegramChatId_(cbChatId) ? getMainReplyKeyboardMarkup_() : null
      );
      return { ok: true, replied: true };
    }

    if (cbData === 'cancel_state') {
      stateCache.remove(stateKey);
      answerTelegramCallback_(cfg.token, cbId, 'Dibatalkan.', false);
      var cancelUser = findActiveUserByTelegramChatId_(cbChatId);
      editTelegramMessageText_(
        cfg.token,
        cbChatId,
        cbMsgId,
        'Permintaan dibatalkan.',
        cancelUser ? getMainMenuMarkup_() : undefined
      );
      return { ok: true, replied: true };
    }

    var cbUser = findActiveUserByTelegramChatId_(cbChatId);
    if (!cbUser) {
      answerTelegramCallback_(cfg.token, cbId, 'Akun Telegram Anda belum ditautkan oleh Super Admin.', true);
      return { ok: true, replied: false };
    }

    if (cbData === 'menu:home') {
      stateCache.remove(stateKey);
      answerTelegramCallback_(cfg.token, cbId, '', false);
      editTelegramMessageText_(
        cfg.token,
        cbChatId,
        cbMsgId,
        '<b>MENU INTERAKTIF — SIGAP TAMU</b>\nHalo <b>' + escapeTelegramHtml_(cbUser.nama_petugas) + '</b> (' + escapeTelegramHtml_(formatRoleLabel_(cbUser.role)) + ')\n\nPilih layanan di bawah, atau ketik pertanyaan langsung untuk Asisten AI:',
        getMainMenuMarkup_()
      );
      return { ok: true, replied: true };
    }

    if (cbData === 'menu:status') {
      answerTelegramCallback_(cfg.token, cbId, '', false);
      var stPayload = buildStatusPickerPayload_(cbUser);
      editTelegramMessageText_(cfg.token, cbChatId, cbMsgId, stPayload.text, stPayload.markup);
      return { ok: true, replied: true };
    }

    if (cbData.indexOf('pick_st:') === 0) {
      var pickId = cbData.slice(8).trim().toUpperCase();
      var allOff = readSheetObjects_(CONFIG.SHEETS.STATUS_PIMPINAN);
      var picked = null;
      for (var po = 0; po < allOff.length; po++) {
        if (String(allOff[po].id_pejabat || '').toUpperCase() === pickId) {
          picked = allOff[po];
          break;
        }
      }
      if (!picked || !canUserManageOfficial_(cbUser, picked)) {
        answerTelegramCallback_(cfg.token, cbId, 'Tidak berwenang mengubah pejabat ini.', true);
        return { ok: true, replied: false };
      }
      answerTelegramCallback_(cfg.token, cbId, '', false);
      editTelegramMessageText_(
        cfg.token,
        cbChatId,
        cbMsgId,
        '<b>UBAH STATUS KEHADIRAN</b>\nPejabat: <b>' + escapeTelegramHtml_(picked.nama_pejabat) + '</b>\nSaat ini: <b>' + escapeTelegramHtml_(formatPresenceLabelId_(picked.status_kehadiran)) + '</b>\n\nPilih status baru:',
        {
          inline_keyboard: [
            [
              { text: '🟢 Ada', callback_data: 'set_st:' + picked.id_pejabat + ':ADA_DI_KANTOR' },
              { text: '🟡 Rapat', callback_data: 'set_st:' + picked.id_pejabat + ':SEDANG_RAPAT' }
            ],
            [
              { text: '🔴 Dinas Luar', callback_data: 'set_st:' + picked.id_pejabat + ':DINAS_LUAR' },
              { text: '⚪ Tidak di Tempat', callback_data: 'set_st:' + picked.id_pejabat + ':TIDAK_DI_TEMPAT' }
            ],
            [{ text: '⬅ Kembali', callback_data: 'menu:status' }]
          ]
        }
      );
      return { ok: true, replied: true };
    }

    if (cbData.indexOf('set_st:') === 0) {
      var stParts = cbData.split(':');
      var targetOffId = stParts[1] || '';
      var newSt = stParts[2] || '';
      try {
        var updOff = handleUpdateLeaderStatus_({ id_pejabat: targetOffId, status_kehadiran: newSt }, cbUser);
        var labelSt = formatPresenceLabelId_(updOff.status_kehadiran);
        answerTelegramCallback_(cfg.token, cbId, 'Status diperbarui: ' + labelSt, false);
        editTelegramMessageText_(
          cfg.token,
          cbChatId,
          cbMsgId,
          '✅ <b>Status Kehadiran Diperbarui</b>\nPejabat: <b>' + escapeTelegramHtml_(updOff.nama_pejabat) + '</b>\nStatus baru: <b>' + escapeTelegramHtml_(labelSt) + '</b>\n<i>Langsung tampil real-time di Dashboard publik.</i>',
          {
            inline_keyboard: [
              [{ text: '🟢 Ubah Lagi', callback_data: 'menu:status' }, { text: '⬅ Menu Utama', callback_data: 'menu:home' }]
            ]
          }
        );
      } catch (stErr) {
        answerTelegramCallback_(cfg.token, cbId, formatErrorMessage_(stErr), true);
      }
      return { ok: true, replied: true };
    }

    if (cbData === 'menu:queue') {
      answerTelegramCallback_(cfg.token, cbId, '', false);
      var qPayload = buildQueueSummaryPayload_(cbUser, cfg.appUrl);
      editTelegramMessageText_(cfg.token, cbChatId, cbMsgId, qPayload.text, qPayload.markup);
      return { ok: true, replied: true };
    }

    if (cbData === 'menu:summary') {
      answerTelegramCallback_(cfg.token, cbId, '', false);
      editTelegramMessageText_(
        cfg.token,
        cbChatId,
        cbMsgId,
        buildTodaySummaryText_(cbUser),
        {
          inline_keyboard: [
            [{ text: '🔄 Muat Ulang', callback_data: 'menu:summary' }, { text: '⬅ Menu Utama', callback_data: 'menu:home' }]
          ]
        }
      );
      return { ok: true, replied: true };
    }

    if (cbData === 'menu:ai') {
      answerTelegramCallback_(cfg.token, cbId, '', false);
      var aiHint = cfg.geminiApiKey
        ? '🤖 <b>Asisten AI Aktif!</b>\n\nSilakan langsung ketik pertanyaan Anda di obrolan ini, misalnya:\n• <i>"Siapa saja tamu saya yang belum dikonfirmasi?"</i>\n• <i>"Apakah Pak Kadir sedang ada di kantor?"</i>\n• <i>"Apa tupoksi Divisi Teknis?"</i>\n• <i>"Ringkas jadwal kunjungan minggu ini."</i>'
        : 'ℹ️ <b>Asisten AI Belum Diaktifkan</b>\n\nSuper Admin dapat menambahkan <b>Gemini API Key</b> (gratis dari Google AI Studio) di <b>Panel Internal → Pejabat &amp; Akun → Notifikasi Bot Telegram</b> untuk mengaktifkan tanya-jawab bahasa alami.';
      editTelegramMessageText_(cfg.token, cbChatId, cbMsgId, aiHint, {
        inline_keyboard: [[{ text: '⬅ Kembali ke Menu', callback_data: 'menu:home' }]]
      });
      return { ok: true, replied: true };
    }

    if (cbData.indexOf('plan_approve:') === 0) {
      var approveCode = cbData.slice(13).trim().toUpperCase();
      try {
        handleUpdatePlannedVisitStatus_(
          {
            kode_rencana: approveCode,
            status_rencana: 'DISETUJUI',
            catatan_petugas: 'Jadwal kunjungan disetujui via Telegram. Silakan hadir sesuai waktu yang dijadwalkan.'
          },
          cbUser
        );
        answerTelegramCallback_(cfg.token, cbId, 'Jadwal ' + approveCode + ' disetujui & terkunci.', false);
        editTelegramMessageMarkup_(cfg.token, cbChatId, cbMsgId, {
          inline_keyboard: [
            [{ text: '🔒 Keputusan terkunci: Jadwal Disetujui', callback_data: 'noop' }],
            [{ text: 'Buka Panel Internal', url: cfg.appUrl + '/panel' }]
          ]
        });
        sendTelegramReply_(
          cfg.token,
          cbChatId,
          '✅ <b>Rencana ' + escapeTelegramHtml_(approveCode) + ' berhasil disetujui.</b>\nKeputusan telah dikunci dan tercatat atas nama ' + escapeTelegramHtml_(cbUser.nama_petugas) + '.'
        );
      } catch (apErr) {
        answerTelegramCallback_(cfg.token, cbId, formatErrorMessage_(apErr), true);
      }
      return { ok: true, replied: true };
    }

    if (cbData.indexOf('plan_resched:') === 0) {
      var reschedCode = cbData.slice(13).trim().toUpperCase();
      if (normalizeRole_(cbUser.role) === 'RESEPSIONIS') {
        // Resepsionis tetap boleh menjadwalkan ulang sesuai UI
      }
      stateCache.put(stateKey, JSON.stringify({ kind: 'PLAN_RESCHED', code: reschedCode }), 600);
      answerTelegramCallback_(cfg.token, cbId, 'Ketik alasan penjadwalan ulang.', false);
      sendTelegramReply_(
        cfg.token,
        cbChatId,
        '🕒 <b>Jadwalkan Ulang Rencana <code>' + escapeTelegramHtml_(reschedCode) + '</code></b>\nSilakan <b>ketik dan kirim alasan serta usulan jadwal pengganti</b> dalam 1 pesan (mis. <i>"Mohon geser ke 05-01-2027 pukul 10:00 WITA karena rapat pleno"</i>).',
        { inline_keyboard: [[{ text: '❌ Batal', callback_data: 'cancel_state' }]] }
      );
      return { ok: true, replied: true };
    }

    if (cbData.indexOf('guest_in:') === 0) {
      var gInCode = cbData.slice(9).trim().toUpperCase();
      try {
        handleUpdateGuestDisposition_(
          {
            kode_tiket: gInCode,
            status_kunjungan: 'DISETUJUI_MASUK',
            catatan_pimpinan: 'Silakan masuk menuju ruang penerimaan tamu.'
          },
          cbUser
        );
        answerTelegramCallback_(cfg.token, cbId, 'Disposisi Silakan Masuk tersimpan.', false);
        editTelegramMessageMarkup_(cfg.token, cbChatId, cbMsgId, {
          inline_keyboard: [
            [{ text: '🔒 Silakan Masuk', callback_data: 'noop' }, { text: '🚪 Selesai', callback_data: 'guest_out:' + gInCode }],
            [{ text: 'Buka Panel Internal', url: cfg.appUrl + '/panel' }]
          ]
        });
        sendTelegramReply_(cfg.token, cbChatId, '✅ Tamu <b><code>' + escapeTelegramHtml_(gInCode) + '</code></b> dipersilakan masuk.');
      } catch (giErr) {
        answerTelegramCallback_(cfg.token, cbId, formatErrorMessage_(giErr), true);
      }
      return { ok: true, replied: true };
    }

    if (cbData.indexOf('guest_out:') === 0) {
      var gOutCode = cbData.slice(10).trim().toUpperCase();
      try {
        handleUpdateGuestDisposition_(
          {
            kode_tiket: gOutCode,
            status_kunjungan: 'SELESAI',
            catatan_pimpinan: 'Kunjungan selesai dicatat via Telegram.'
          },
          cbUser
        );
        answerTelegramCallback_(cfg.token, cbId, 'Kunjungan ditandai selesai.', false);
        editTelegramMessageMarkup_(cfg.token, cbChatId, cbMsgId, {
          inline_keyboard: [
            [{ text: '🔒 Kunjungan Selesai (Check-Out)', callback_data: 'noop' }],
            [{ text: 'Buka Panel Internal', url: cfg.appUrl + '/panel' }]
          ]
        });
        sendTelegramReply_(cfg.token, cbChatId, '🚪 Kunjungan <b><code>' + escapeTelegramHtml_(gOutCode) + '</code></b> ditandai selesai (pindah ke Riwayat Tamu).');
      } catch (goErr) {
        answerTelegramCallback_(cfg.token, cbId, formatErrorMessage_(goErr), true);
      }
      return { ok: true, replied: true };
    }

    if (cbData.indexOf('guest_resched:') === 0) {
      var gResCode = cbData.slice(14).trim().toUpperCase();
      stateCache.put(stateKey, JSON.stringify({ kind: 'GUEST_RESCHED', code: gResCode }), 600);
      answerTelegramCallback_(cfg.token, cbId, 'Ketik alasan penjadwalan ulang.', false);
      sendTelegramReply_(
        cfg.token,
        cbChatId,
        '🕒 <b>Jadwalkan Ulang Kunjungan <code>' + escapeTelegramHtml_(gResCode) + '</code></b>\nSilakan <b>ketik alasan &amp; usulan jadwal pengganti</b> dalam 1 pesan.',
        { inline_keyboard: [[{ text: '❌ Batal', callback_data: 'cancel_state' }]] }
      );
      return { ok: true, replied: true };
    }

    if (cbData === 'noop') {
      answerTelegramCallback_(cfg.token, cbId, 'Keputusan sudah terkunci.', false);
      return { ok: true, replied: false };
    }

    answerTelegramCallback_(cfg.token, cbId, '', false);
    return { ok: true, replied: false };
  }

  // 3. Pesan teks / perintah interaktif / tanya-jawab AI
  if (!update.message || !update.message.chat) {
    return { ok: true, replied: false };
  }

  var msg = update.message;
  var text = String(msg.text || '').trim();
  if (!text) {
    return { ok: true, replied: false };
  }

  var chatId = cleanTelegramChatId_(msg.chat.id);
  if (!chatId) {
    return { ok: true, replied: false };
  }

  var chatType = String(msg.chat.type || 'private');
  var firstName = (msg.from && msg.from.first_name) ? String(msg.from.first_name).trim() : 'Bapak/Ibu';
  var isGroup = chatType === 'group' || chatType === 'supergroup';
  var cmdMatch = text.match(/^\/([a-z]+)(?:@([A-Za-z0-9_]+))?(?:\s|$)/i);

  if (cmdMatch) {
    var cmdName = cmdMatch[1].toLowerCase();
    var mentionedBot = cmdMatch[2] ? String(cmdMatch[2]).toLowerCase() : '';
    if (mentionedBot && cfg.botUsername && mentionedBot !== cfg.botUsername.toLowerCase()) {
      return { ok: true, replied: false };
    }

    if (isGroup) {
      if (cmdName === 'start' || cmdName === 'id' || cmdName === 'chatid') {
        var grpReply = [
          '<b>INFORMASI CHAT ID GRUP — SIGAP TAMU</b>',
          'Grup: <b>' + escapeTelegramHtml_(msg.chat.title || 'Grup Internal') + '</b>',
          '',
          '<b>Chat ID Grup:</b>',
          '<code>' + escapeTelegramHtml_(chatId) + '</code>',
          '<i>(Ketuk angka di atas untuk menyalin)</i>',
          '',
          'Masukkan angka tersebut ke kolom <b>Chat ID Grup Internal Cadangan</b> di Panel Internal SIGAP TAMU.'
        ].join('\n');
        return { ok: true, replied: sendTelegramReply_(cfg.token, chatId, grpReply) };
      }
      return { ok: true, replied: false };
    }

    var registeredUser = findActiveUserByTelegramChatId_(chatId);
    var msgCache = CacheService.getScriptCache();

    if (cmdName === 'batal' || cmdName === 'cancel') {
      msgCache.remove('TG_STATE_' + chatId);
      return { ok: true, replied: sendTelegramReply_(cfg.token, chatId, 'Aksi tertunda dibatalkan.', registeredUser ? getMainReplyKeyboardMarkup_() : null) };
    }

    if (cmdName === 'id' || cmdName === 'chatid') {
      return {
        ok: true,
        replied: sendTelegramReply_(
          cfg.token,
          chatId,
          '<b>Chat ID Telegram Anda:</b>\n<code>' + escapeTelegramHtml_(chatId) + '</code>\n<i>(Ketuk angka di atas untuk menyalin)</i>'
        )
      };
    }

    if (cmdName === 'start' || cmdName === 'menu') {
      msgCache.remove('TG_STATE_' + chatId);
      if (registeredUser) {
        var welcomeReg = [
          'Halo <b>' + escapeTelegramHtml_(registeredUser.nama_petugas) + '</b> (' + escapeTelegramHtml_(formatRoleLabel_(registeredUser.role)) + '),',
          'Selamat datang di <b>Bot Interaktif SIGAP TAMU — KPU Kabupaten Gorontalo</b>.',
          '',
          'Chat ID Anda: <code>' + escapeTelegramHtml_(chatId) + '</code> (Sudah tertaut ✅)',
          '',
          'Tombol menu sudah dipasang permanen <b>di bawah kotak ketik pesan</b>. Anda juga bisa langsung mengetik pertanyaan bebas untuk <b>Asisten AI</b>.'
        ].join('\n');
        return { ok: true, replied: sendTelegramReply_(cfg.token, chatId, welcomeReg, getMainReplyKeyboardMarkup_()) };
      }
      var welcomeGuest = [
        'Halo <b>' + escapeTelegramHtml_(firstName) + '</b>,',
        'Selamat datang di <b>Bot Notifikasi SIGAP TAMU — KPU Kabupaten Gorontalo</b>.',
        '',
        'Izin pengiriman notifikasi ke akun Telegram Anda <b>sudah aktif</b>.',
        '',
        '<b>Chat ID Telegram Anda:</b>',
        '<code>' + escapeTelegramHtml_(chatId) + '</code>',
        '<i>(Ketuk angka di atas untuk menyalin)</i>',
        '',
        'Silakan kirimkan angka <b>Chat ID</b> tersebut kepada <b>Super Admin SIGAP TAMU</b> agar akun internal Anda ditautkan dan menu interaktif aktif.'
      ].join('\n');
      return { ok: true, replied: sendTelegramReply_(cfg.token, chatId, welcomeGuest) };
    }

    if (!registeredUser) {
      return {
        ok: true,
        replied: sendTelegramReply_(
          cfg.token,
          chatId,
          'Akun Telegram Anda (<code>' + escapeTelegramHtml_(chatId) + '</code>) belum ditautkan oleh Super Admin. Kirimkan angka tersebut ke Super Admin untuk mengaktifkan perintah internal.'
        )
      };
    }

    if (cmdName === 'status') {
      var sPick = buildStatusPickerPayload_(registeredUser);
      return { ok: true, replied: sendTelegramReply_(cfg.token, chatId, sPick.text, sPick.markup) };
    }
    if (cmdName === 'antrean') {
      var qPick = buildQueueSummaryPayload_(registeredUser, cfg.appUrl);
      return { ok: true, replied: sendTelegramReply_(cfg.token, chatId, qPick.text, qPick.markup) };
    }
    if (cmdName === 'ringkasan') {
      return {
        ok: true,
        replied: sendTelegramReply_(cfg.token, chatId, buildTodaySummaryText_(registeredUser), getMainReplyKeyboardMarkup_())
      };
    }

    return { ok: true, replied: false };
  }

  // Pesan bebas (non-perintah) — khusus obrolan pribadi
  if (isGroup) {
    return { ok: true, replied: false };
  }

  var chatUser = findActiveUserByTelegramChatId_(chatId);
  var pCache = CacheService.getScriptCache();
  var rawState = pCache.get('TG_STATE_' + chatId);

  // Tangani ketukan tombol Reply Keyboard permanen di bawah kotak ketik pesan
  if (chatUser) {
    if (text === '📋 Antrean & Jadwal') {
      pCache.remove('TG_STATE_' + chatId);
      var kbQ = buildQueueSummaryPayload_(chatUser, cfg.appUrl);
      return { ok: true, replied: sendTelegramReply_(cfg.token, chatId, kbQ.text, kbQ.markup) };
    }
    if (text === '🟢 Ubah Status Saya') {
      pCache.remove('TG_STATE_' + chatId);
      var kbS = buildStatusPickerPayload_(chatUser);
      return { ok: true, replied: sendTelegramReply_(cfg.token, chatId, kbS.text, kbS.markup) };
    }
    if (text === '📊 Ringkasan Hari Ini') {
      pCache.remove('TG_STATE_' + chatId);
      return {
        ok: true,
        replied: sendTelegramReply_(cfg.token, chatId, buildTodaySummaryText_(chatUser), getMainReplyKeyboardMarkup_())
      };
    }
    if (text === '🤖 Tanya Asisten AI') {
      pCache.remove('TG_STATE_' + chatId);
      var kbAiHint = [
        '🤖 <b>Asisten Cepat SIGAP TAMU</b> <i>(0 Kuota — Instan)</i>',
        '',
        'Silakan langsung ketik pertanyaan Anda, misalnya:',
        '• <i>"Apakah ada tamu saya hari ini?"</i>',
        '• <i>"Jadwal besok?"</i> atau <i>"Rencana minggu ini?"</i>',
        '• <i>"Apakah Pak Kadir ada di kantor?"</i>',
        '• <i>"Siapa yang sedang rapat / dinas luar?"</i>',
        '• <i>"Tupoksi Divisi Teknis?"</i>',
        '• <i>"Cek kode R-..."</i> atau <i>"Hasil survei IKM"</i>'
      ].join('\n');
      return { ok: true, replied: sendTelegramReply_(cfg.token, chatId, kbAiHint, getMainReplyKeyboardMarkup_()) };
    }
  }

  // Tangani balasan atas pertanyaan "siapa nama yang ingin dicek?" (ASK_PRESENCE — boleh untuk semua pengguna privat)
  if (rawState) {
    var stCheck = null;
    try { stCheck = JSON.parse(rawState); } catch (pe) {}
    if (stCheck && stCheck.kind === 'ASK_PRESENCE') {
      var ansLower = text.toLowerCase().replace(/[!.,?]+$/g, '').trim();
      var allOffAns = readSheetObjects_(CONFIG.SHEETS.STATUS_PIMPINAN);
      if (/^(batal|tidak|tidak jadi|gak jadi|cancel|stop)$/.test(ansLower)) {
        pCache.remove('TG_STATE_' + chatId);
        return {
          ok: true,
          replied: sendTelegramReply_(
            cfg.token,
            chatId,
            'Baik, dibatalkan. Silakan beri tahu bila butuh bantuan lainnya.',
            chatUser ? getMainReplyKeyboardMarkup_() : null
          )
        };
      }
      if (/\b(semua|seluruh|semuanya|all|tampilkan semua|semua saja)\b/.test(ansLower)) {
        pCache.remove('TG_STATE_' + chatId);
        return {
          ok: true,
          replied: sendTelegramReply_(
            cfg.token,
            chatId,
            buildAllPresenceText_(allOffAns, ''),
            chatUser ? getMainReplyKeyboardMarkup_() : null
          )
        };
      }
      var foundAns = findOfficialsMentionedInText_(ansLower, allOffAns);
      if (foundAns.length === 0 && ansLower.length >= 3) {
        for (var fa = 0; fa < allOffAns.length; fa++) {
          if (String(allOffAns[fa].nama_pejabat || '').toLowerCase().indexOf(ansLower) !== -1) {
            foundAns.push(allOffAns[fa]);
          }
        }
      }
      if (foundAns.length > 0) {
        pCache.remove('TG_STATE_' + chatId);
        return {
          ok: true,
          replied: sendTelegramReply_(
            cfg.token,
            chatId,
            buildSinglePresenceText_(foundAns),
            chatUser ? getMainReplyKeyboardMarkup_() : null
          )
        };
      }
      // Belum cocok — beri tahu dengan ramah dan biarkan state aktif 5 menit lagi
      pCache.put('TG_STATE_' + chatId, JSON.stringify({ kind: 'ASK_PRESENCE' }), 300);
      return {
        ok: true,
        replied: sendTelegramReply_(
          cfg.token,
          chatId,
          'Maaf, nama <b>' + escapeTelegramHtml_(cleanText_(text, 60)) + '</b> tidak ditemukan pada daftar pimpinan/pegawai.\nCoba ketik nama panggilan lain atau tekan tombol di bawah untuk melihat semuanya.',
          {
            inline_keyboard: [
              [
                { text: '👥 Tampilkan Semua', callback_data: 'pres:all' },
                { text: '❌ Batal', callback_data: 'cancel_state' }
              ]
            ]
          }
        )
      };
    }
  }

  if (rawState && chatUser) {
    pCache.remove('TG_STATE_' + chatId);
    var parsedState = JSON.parse(rawState);
    if (parsedState.kind === 'PLAN_RESCHED') {
      try {
        handleUpdatePlannedVisitStatus_(
          {
            kode_rencana: parsedState.code,
            status_rencana: 'JADWAL_ULANG',
            catatan_petugas: cleanText_(text, 320)
          },
          chatUser
        );
        return {
          ok: true,
          replied: sendTelegramReply_(
            cfg.token,
            chatId,
            '✅ Rencana <b><code>' + escapeTelegramHtml_(parsedState.code) + '</code></b> berhasil ditandai <b>Dijadwalkan Ulang</b>.\nCatatan: <i>' + escapeTelegramHtml_(cleanText_(text, 320)) + '</i>',
            getMainReplyKeyboardMarkup_()
          )
        };
      } catch (prErr) {
        return {
          ok: true,
          replied: sendTelegramReply_(cfg.token, chatId, '⚠️ ' + escapeTelegramHtml_(formatErrorMessage_(prErr)), getMainReplyKeyboardMarkup_())
        };
      }
    }
    if (parsedState.kind === 'GUEST_RESCHED') {
      try {
        handleUpdateGuestDisposition_(
          {
            kode_tiket: parsedState.code,
            status_kunjungan: 'DITOLAK_JADWAL_ULANG',
            catatan_pimpinan: cleanText_(text, 320)
          },
          chatUser
        );
        return {
          ok: true,
          replied: sendTelegramReply_(
            cfg.token,
            chatId,
            '✅ Kunjungan <b><code>' + escapeTelegramHtml_(parsedState.code) + '</code></b> ditandai <b>Dijadwalkan Ulang</b>.\nCatatan: <i>' + escapeTelegramHtml_(cleanText_(text, 320)) + '</i>',
            getMainReplyKeyboardMarkup_()
          )
        };
      } catch (grErr) {
        return {
          ok: true,
          replied: sendTelegramReply_(cfg.token, chatId, '⚠️ ' + escapeTelegramHtml_(formatErrorMessage_(grErr)), getMainReplyKeyboardMarkup_())
        };
      }
    }
  }

  // 1. Penjawab lokal cerdas langsung dari Google Sheets (INSTAN, 0 kuota, RBAC-aman)
  var localAnswer = tryLocalSmartAnswer_(text, chatUser, cfg.appUrl);
  if (localAnswer) {
    if (typeof localAnswer === 'object' && localAnswer.text) {
      if (localAnswer.setState) {
        pCache.put('TG_STATE_' + chatId, JSON.stringify(localAnswer.setState), 300);
      }
      return {
        ok: true,
        replied: sendTelegramReply_(
          cfg.token,
          chatId,
          localAnswer.text,
          localAnswer.markup || (chatUser ? getMainReplyKeyboardMarkup_() : null)
        )
      };
    }
    return {
      ok: true,
      replied: sendTelegramReply_(
        cfg.token,
        chatId,
        localAnswer,
        chatUser ? getMainReplyKeyboardMarkup_() : null
      )
    };
  }

  // 2. Fallback opsional ke Gemini AI hanya untuk pertanyaan bebas di luar pola lokal
  if (cfg.geminiApiKey) {
    try {
      var aiAnswer = callGeminiAssistant_(text, chatUser);
      if (aiAnswer) {
        return {
          ok: true,
          replied: sendTelegramReply_(
            cfg.token,
            chatId,
            escapeTelegramHtml_(aiAnswer),
            chatUser ? getMainReplyKeyboardMarkup_() : null
          )
        };
      }
    } catch (aiErr) {
      Logger.log('Gemini fallback gagal: ' + formatErrorMessage_(aiErr));
    }
  }

  if (chatUser) {
    return {
      ok: true,
      replied: sendTelegramReply_(
        cfg.token,
        chatId,
        'Maaf, saya belum menangkap pertanyaan tersebut. Coba ketik misalnya:\n• <i>"Tamu saya hari ini"</i>\n• <i>"Jadwal besok"</i>\n• <i>"Status Pak Windarto"</i>\n• <i>"Tupoksi Divisi Hukum"</i>\natau ketuk 4 tombol menu di bawah.',
        getMainReplyKeyboardMarkup_()
      )
    };
  }

  return {
    ok: true,
    replied: sendTelegramReply_(
      cfg.token,
      chatId,
      'Halo! Ketik /start untuk melihat Chat ID Telegram Anda dan tautkan ke Super Admin SIGAP TAMU.'
    )
  };
}
