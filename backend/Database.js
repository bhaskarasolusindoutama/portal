// Code.gs
// ===== BLOK: CONFIG =====
const SHEETS = {
  PengaturanWeb: ['ID', 'Dibuat', 'NamaPerusahaan', 'DeskripsiProfil', 'AlamatLengkap', 'Telepon', 'Email', 'LinkGoogleMaps'],
  Pengguna: ['ID', 'Dibuat', 'Username', 'Password', 'NamaLengkap', 'Role', 'IDSekutu', 'Status', 'IDSekutuPasif', 'IDSekutuAktif'],
  DataSekutuPasif: ['ID', 'Dibuat', 'NamaSekutu', 'JenisSekutu', 'PersentaseBagiHasil', 'Status'],
  DataSekutuAktif: ['ID', 'Dibuat', 'NamaSekutu', 'JenisSekutu', 'PersentaseBagiHasil', 'Status'],
  DataProyek: ['ID', 'Dibuat', 'NamaProyek', 'Klien', 'NilaiKontrak', 'Status', 'TampilLandingPage', 'FotoProyek'],
  ArusKas: ['ID', 'Dibuat', 'Tanggal', 'JenisArusKas', 'KategoriTransaksi', 'KategoriItem', 'IDProyek', 'Nominal', 'Keterangan', 'Jumlah', 'HargaSatuan'],
  PencatatanModal: ['ID', 'Dibuat', 'Tanggal', 'IDSekutu', 'JenisTransaksi', 'Nominal', 'Keterangan'],
  PembagianKeuntungan: ['ID', 'Dibuat', 'IDSekutu', 'JenisKeuntungan', 'IDProyek', 'PeriodeBulan', 'PeriodeTahun', 'NominalBagian', 'StatusPembayaran', 'Keterangan'],
  PenarikanDividen: ['ID', 'Dibuat', 'Tanggal', 'IDSekutu', 'NamaSekutu', 'JenisSekutu', 'Nominal', 'MetodePenyaluran', 'Keterangan', 'Status', 'IDArusKas', 'IDProyek', 'NamaProyek', 'DiajukanOleh', 'DisetujuiOleh', 'TanggalDisetujui'],
  DataPajak: ['ID', 'Dibuat', 'JenisPajak', 'MasaPajakBulan', 'MasaPajakTahun', 'Nominal', 'TanggalBayar', 'StatusPembayaran', 'Keterangan'],
  DataInvoice: ['ID', 'Dibuat', 'NoInvoice', 'NoTrans', 'Kepada', 'Tanggal', 'JudulPekerjaan', 'ItemsJSON', 'Subtotal', 'PpnPersen', 'PpnNominal', 'TotalTagihan', 'BankPembayaran', 'NoRekening', 'AtasNama', 'NamaPenandatangan', 'Status', 'Keterangan'],
  DataAset: ['ID', 'Dibuat', 'KodeAset', 'NamaAset', 'KategoriAset', 'TanggalPerolehan', 'HargaPerolehan', 'Kondisi', 'StatusAset', 'Lokasi', 'PenanggungJawab', 'NomorSeri', 'Keterangan'],
  DataPersediaan: ['ID', 'Dibuat', 'KodeBarang', 'NamaBarang', 'KategoriPersediaan', 'TanggalMasuk', 'Jumlah', 'Satuan', 'HargaSatuan', 'TotalNilai', 'StatusStok', 'Lokasi', 'PenanggungJawab', 'Keterangan'],
  DataBelanjaProyek: ['ID', 'Dibuat', 'IDProyek', 'Tanggal', 'KategoriKebutuhan', 'Nominal', 'Keterangan', 'Jumlah', 'HargaSatuan', 'IDPersediaan', 'SumberBarang'],
  DataProposal: ['ID', 'Dibuat', 'NoProposal', 'JudulProposal', 'Kategori', 'Tanggal', 'Status', 'NamaFile', 'TipeMime', 'UkuranByte', 'SumberSimpan', 'FileIdDrive', 'DiuploadOleh', 'Keterangan'],
  DataProposalFile: ['ID', 'IDProposal', 'Urutan', 'ChunkBase64'],
  LogAktivitas: ['ID', 'Dibuat', 'Waktu', 'Username', 'NamaPengguna', 'Role', 'Modul', 'Aksi', 'TargetID', 'Ringkasan', 'DetailJSON', 'Sumber', 'Status']
};

let ssGlobal = null;
function getSS_() {
  if (!ssGlobal) ssGlobal = SpreadsheetApp.getActiveSpreadsheet();
  return ssGlobal;
}
// ===== AKHIR BLOK: CONFIG =====

// ===== BLOK: SETUP & REBUILD DATABASE =====
function bangunUlangDatabase_() {
  const ss = getSS_();
  
  // 1. Pastikan seluruh sheet resmi website terbuat dengan header yang tepat jika belum ada
  for (let sName in SHEETS) {
    let sheet = ss.getSheetByName(sName);
    if (!sheet) {
      sheet = ss.insertSheet(sName);
      sheet.appendRow(SHEETS[sName]);
      sheet.getRange(1, 1, 1, SHEETS[sName].length).setFontWeight("bold");
    } else {
      if (sheet.getLastRow() === 0) {
        sheet.appendRow(SHEETS[sName]);
        sheet.getRange(1, 1, 1, SHEETS[sName].length).setFontWeight("bold");
      }
    }
  }

  // 2. Bersihkan seluruh baris yang mengandung penanda dummy [CONTOH]
  hapusDataContoh_();

  // 3. Inisialisasi Akun Pengguna Administrator HANYA jika sheet Pengguna benar-benar kosong (0 akun)
  // JANGAN PERNAH membuat akun default (adminutama / userbiasa) jika di database sudah ada akun lain,
  // agar akun yang sengaja dihapus oleh pengguna tidak pernah dibuat ulang.
  const sheetPengguna = ss.getSheetByName('Pengguna');
  if (sheetPengguna && sheetPengguna.getLastRow() <= 1) {
    const props = PropertiesService.getScriptProperties();
    const initPass = String(props.getProperty('INIT_ADMIN_PASSWORD') || '').trim() || Utilities.getUuid().replace(/-/g, '').slice(0, 12);
    sheetPengguna.appendRow([
      buatID_('USR'),
      new Date(),
      'adminutama',
      Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, initPass).map(b => (b < 0 ? b + 256 : b).toString(16).padStart(2, '0')).join(''),
      'Administrator Utama',
      'Admin Utama',
      '',
      'Aktif',
      '',
      ''
    ]);
  }

  // 4. Inisialisasi Pengaturan Web Profil Korporat default jika belum ada
  const sheetWeb = ss.getSheetByName('PengaturanWeb');
  if (sheetWeb && sheetWeb.getLastRow() <= 1) {
    sheetWeb.appendRow([
      buatID_('WEB'),
      new Date(),
      'CV Bhaskara Solusindo Utama',
      'Mitra terpercaya penyedia layanan pengadaan teknologi informasi, instalasi infrastruktur jaringan, dan solusi operasional bisnis berintegritas tinggi.',
      'Jl. Raya Soekarno-Hatta No. 428, Bandung',
      '(022) 7564-8921',
      'kontak@bhaskarasolusindo.co.id',
      'https://maps.google.com'
    ]);
  }

  // 4.5. Hapus sheet yang tidak perlu & kolom yang tidak terpakai pada setiap tabel
  const hasilBersih = bersihkanStrukturDatabase_(ss);

  // 5. Bersihkan seluruh ScriptCache agar data web 100% segar
  bersihkanCacheSheet_();

  const ringkas = [];
  if (hasilBersih.sheetDihapus.length > 0) {
    ringkas.push(`${hasilBersih.sheetDihapus.length} sheet tidak perlu dihapus (${hasilBersih.sheetDihapus.join(', ')})`);
  }
  if (hasilBersih.kolomDihapus.length > 0) {
    ringkas.push(`${hasilBersih.kolomDihapus.length} kolom tidak terpakai dihapus (${hasilBersih.kolomDihapus.join(', ')})`);
  }
  if (hasilBersih.kolomDitambahkan.length > 0) {
    ringkas.push(`${hasilBersih.kolomDitambahkan.length} kolom resmi ditambahkan`);
  }

  return {
    pesan: ringkas.length > 0
      ? 'Database disinkronkan: ' + ringkas.join(' | ')
      : 'Database berhasil disinkronkan. Seluruh sheet dan kolom sudah bersih sesuai skema.',
    sheetDihapus: hasilBersih.sheetDihapus,
    kolomDihapus: hasilBersih.kolomDihapus,
    kolomDitambahkan: hasilBersih.kolomDitambahkan,
    ok: true
  };
}

function bersihkanStrukturDatabase_(ss) {
  const spreadsheet = ss || getSS_();
  const sheetDihapus = [];
  const kolomDihapus = [];
  const kolomDitambahkan = [];

  // A. Hapus seluruh sheet di luar daftar resmi SHEETS
  const semuaSheet = spreadsheet.getSheets();
  for (let i = 0; i < semuaSheet.length; i++) {
    const sh = semuaSheet[i];
    const nama = sh.getName();
    if (!SHEETS[nama]) {
      try {
        if (spreadsheet.getSheets().length > 1) {
          spreadsheet.deleteSheet(sh);
          sheetDihapus.push(nama);
        }
      } catch (eDelSheet) {
        console.error('Gagal menghapus sheet tidak terpakai:', nama, eDelSheet);
      }
    }
  }

  // B. Bersihkan kolom yang tidak terpakai & lengkapi kolom resmi yang kurang pada tiap sheet
  for (let sName in SHEETS) {
    const sheet = spreadsheet.getSheetByName(sName);
    if (!sheet) continue;
    const expectedCols = SHEETS[sName] || [];
    const expectedSet = {};
    expectedCols.forEach(c => { expectedSet[c] = true; });

    const lastCol = sheet.getLastColumn();
    if (lastCol <= 0) {
      sheet.appendRow(expectedCols);
      sheet.getRange(1, 1, 1, expectedCols.length).setFontWeight('bold');
      continue;
    }

    const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h || '').trim());

    // Hapus kolom dari kanan ke kiri agar indeks tidak bergeser
    const seenCols = {};
    for (let c = headers.length - 1; c >= 0; c--) {
      const hName = headers[c];
      const isDuplicate = hName && seenCols[hName];
      if (!hName || !expectedSet[hName] || isDuplicate) {
        try {
          if (sheet.getMaxColumns() > 1) {
            sheet.deleteColumn(c + 1);
            kolomDihapus.push(`${sName}.${hName || 'Kolom_' + (c + 1)}`);
          }
        } catch (eDelCol) {
          console.error('Gagal menghapus kolom:', sName, hName, eDelCol);
        }
      } else {
        seenCols[hName] = true;
      }
    }

    // Tambahkan kolom resmi yang belum ada di akhir header
    const curLastCol = sheet.getLastColumn();
    const curHeaders = curLastCol > 0
      ? sheet.getRange(1, 1, 1, curLastCol).getValues()[0].map(h => String(h || '').trim())
      : [];
    const curSet = {};
    curHeaders.forEach(h => { if (h) curSet[h] = true; });

    const missing = expectedCols.filter(col => !curSet[col]);
    if (missing.length > 0) {
      const startCol = curLastCol + 1;
      sheet.getRange(1, startCol, 1, missing.length).setValues([missing]).setFontWeight('bold');
      missing.forEach(m => kolomDitambahkan.push(`${sName}.${m}`));
    }
  }

  return {
    sheetDihapus: sheetDihapus,
    kolomDihapus: kolomDihapus,
    kolomDitambahkan: kolomDitambahkan
  };
}


function sinkronDatabase(token) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);
    try { rekonsiliasiSinkronBelanjaDanArusKas_(); } catch(e){}
    try { sinkronPajakProyekLunas_(); } catch(e){}
    try { sinkronInvoiceProyekSelesai_(); } catch(e){}
    try { sinkronSemuaInvoiceLunasKeArusKas_(); } catch(e){}
    try { sinkronisasiDividenProyekLunas_(); } catch(e){}
    try { sinkronisasiPenggunaSekutu_(); } catch(e){}
    const resBangun = bangunUlangDatabase_();
    catatLogAktivitas_({
      modul: 'Sistem',
      aksi: 'SINKRON_DB',
      targetId: '-',
      ringkasan: 'Menjalankan sinkronisasi & verifikasi ulang struktur database serta modul terkait',
      detail: resBangun,
      sumber: 'Backend',
      status: 'Berhasil'
    });
    return resBangun;
  });
}
// ===== AKHIR BLOK: SETUP & REBUILD DATABASE =====

// ===== BLOK: PEMBERSIHAN DATA CONTOH =====
function hapusDataContoh_() {
  const ss = getSS_();
  const allSheets = ss.getSheets();
  for (let s of allSheets) {
    const sName = s.getName();
    if (sName === 'Pengguna') continue;
    const lastRow = s.getLastRow();
    if (lastRow <= 1) continue;
    
    const data = s.getDataRange().getValues();
    for (let i = data.length - 1; i >= 1; i--) {
      const rowStr = JSON.stringify(data[i]);
      if (rowStr.includes('[CONTOH]')) {
        s.deleteRow(i + 1);
      }
    }
  }
}


// ===== AKHIR BLOK: PEMBERSIHAN DATA CONTOH =====

// ===== BLOK: HELPER =====

// ===== SHARED BUSINESS LOGIC UTILITIES (TABLE B) =====
function hitungPorsiDividen_(labaBersih) {
  const laba = Math.max(0, Number(labaBersih) || 0);
  return {
    labaBersih: laba,
    operasional: Math.round(laba * 0.20),
    pasifTotal: Math.round(laba * 0.30),
    aktifTotal: Math.round(laba * 0.50),
    bagianPasif: function(persen) {
      return Math.round(laba * 0.30 * ((Number(persen) || 0) / 100));
    },
    bagianAktif: function(persen) {
      return Math.round(laba * 0.50 * ((Number(persen) || 0) / 100));
    },
    efektifPasif: function(persen) {
      return persen != null ? (Number(persen) * 0.30).toFixed(1) : null;
    },
    efektifAktif: function(persen) {
      return persen != null ? (Number(persen) * 0.50).toFixed(1) : null;
    }
  };
}

function cariSekutuUser_(user, pasifList, aktifList) {
  if (!user) return { sekutuPasif: null, sekutuAktif: null };
  const namaTarget = String(user.NamaLengkap || '').toLowerCase().trim();
  const sp = user.IDSekutuPasif 
    ? (pasifList || []).find(x => x.ID === user.IDSekutuPasif) 
    : (pasifList || []).find(x => String(x.NamaSekutu || '').toLowerCase().trim() === namaTarget);
  const sa = user.IDSekutuAktif 
    ? (aktifList || []).find(x => x.ID === user.IDSekutuAktif) 
    : (aktifList || []).find(x => String(x.NamaSekutu || '').toLowerCase().trim() === namaTarget);
  return { sekutuPasif: sp || null, sekutuAktif: sa || null };
}

function parseNominal_(val) {
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  if (!val && val !== 0) return 0;
  var s = String(val).trim();
  if (!s) return 0;
  var isNeg = s.indexOf('-') === 0 || (s.indexOf('(') !== -1 && s.indexOf(')') !== -1);
  s = s.replace(/[^0-9.,]/g, '');
  if (!s) return 0;

  var lastDot = s.lastIndexOf('.');
  var lastComma = s.lastIndexOf(',');

  if (lastDot !== -1 && lastComma !== -1) {
    if (lastComma > lastDot) {
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      s = s.replace(/,/g, '');
    }
  } else if (lastComma !== -1) {
    var parts = s.split(',');
    if (parts.length > 2) {
      s = s.replace(/,/g, '');
    } else {
      s = s.replace(',', '.');
    }
  } else if (lastDot !== -1) {
    var partsD = s.split('.');
    if (partsD.length > 2) {
      s = s.replace(/\./g, '');
    } else if (partsD.length === 2 && /^\d{3}$/.test(partsD[1]) && partsD[0].length >= 1 && partsD[0].length <= 3) {
      s = partsD[0] + partsD[1];
    }
  }

  var num = parseFloat(s);
  if (isNaN(num)) return 0;
  return isNeg ? -Math.abs(num) : num;
}

function formatRp_(angka) {
  var num = typeof angka === 'number' ? angka : parseNominal_(angka);
  return 'Rp ' + Number(num || 0).toLocaleString('id-ID', { maximumFractionDigits: 2 });
}

function formatTglISO_(d) {
  if (!d) return '';
  if (typeof d === 'string') {
    const s = d.trim();
    const m1 = s.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
    if (m1) return `${m1[1]}-${String(m1[2]).padStart(2, '0')}-${String(m1[3]).padStart(2, '0')}`;
    const m2 = s.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/);
    if (m2) return `${m2[3]}-${String(m2[2]).padStart(2, '0')}-${String(m2[1]).padStart(2, '0')}`;
  }
  const date = d instanceof Date ? d : new Date(d);
  if (isNaN(date.getTime())) return '';
  try {
    return Utilities.formatDate(date, Session.getScriptTimeZone(), "yyyy-MM-dd");
  } catch(e) {
    return date.toISOString().split('T')[0];
  }
}
// ===== END SHARED BUSINESS LOGIC UTILITIES =====

function buatID_(prefix) {
  return prefix + '-' + Math.random().toString(36).substr(2, 6).toUpperCase();
}

function dapatkanAtauBuatSheet_(sheetName) {
  const ss = getSS_();
  let sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    if (SHEETS[sheetName]) {
      sheet.appendRow(SHEETS[sheetName]);
      sheet.getRange(1, 1, 1, SHEETS[sheetName].length).setFontWeight("bold");
    }
  } else if (SHEETS[sheetName] && sheet.getLastRow() > 0 && sheet.getLastColumn() > 0) {
    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    const missing = [];
    SHEETS[sheetName].forEach(col => {
      if (headers.indexOf(col) === -1) missing.push(col);
    });
    if (missing.length > 0) {
      sheet.getRange(1, headers.length + 1, 1, missing.length).setValues([missing]).setFontWeight("bold");
    }
  }
  return sheet;
}

// In-memory cache per eksekusi request untuk memangkas duplikasi getValues() Google Sheets
let _memCacheSheet = {};

// Fungsi pembersih cache granular & global
function bersihkanCacheSheet_(sheetName) {
  try {
    const cache = CacheService.getScriptCache();
    if (sheetName) {
      cache.remove(sheetName);
      cache.remove('sheet_' + sheetName);
      if (sheetName === 'DataProposal') {
        cache.remove('api_proposal_list_v1');
      }
      if (_memCacheSheet) delete _memCacheSheet[sheetName];
    } else {
      const keys = [];
      for (let s in SHEETS) {
        keys.push(s);
        keys.push('sheet_' + s);
      }
      keys.push('DataSekutu', 'DataSekutu1', 'DataSekutu2', 'sheet_DataSekutu', 'api_proposal_list_v1');
      cache.removeAll(keys);
      _memCacheSheet = {};
    }
  } catch(e) {}
}

// Membaca data secara real-time dari Google Sheets dengan 2-Level Cache (Memory + ScriptCache)
function bacaSheet_(sheetName, forceRefresh) {
  if (!forceRefresh && _memCacheSheet && _memCacheSheet[sheetName]) {
    return _memCacheSheet[sheetName];
  }

  // 1. Coba baca dari ScriptCache Apps Script jika bukan forceRefresh
  if (!forceRefresh) {
    try {
      const cache = CacheService.getScriptCache();
      const cached = cache.get('sheet_' + sheetName) || cache.get(sheetName);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) {
          if (!_memCacheSheet) _memCacheSheet = {};
          _memCacheSheet[sheetName] = parsed;
          return parsed;
        }
      }
    } catch(eCache) {}
  }

  const ss = getSS_();
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) return [];
  
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  if (lastRow <= 1 || lastCol === 0) return [];

  const data = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  const headers = data[0];
  const result = [];
  
  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    const idVal = String(row[0] || '').trim();
    if (!idVal) continue;
    
    const strRow = JSON.stringify(row);
    if (strRow.includes('[CONTOH]')) continue;

    let obj = {};
    for (let j = 0; j < headers.length; j++) {
      let val = row[j];
      if (val instanceof Date) {
        val = Utilities.formatDate(val, Session.getScriptTimeZone(), headers[j] === 'Dibuat' ? "yyyy-MM-dd HH:mm:ss" : "yyyy-MM-dd");
      }
      obj[headers[j]] = val !== undefined ? val : '';
    }
    if (sheetName === 'DataBelanjaProyek') {
      obj.KategoriKebutuhan = obj.KategoriKebutuhan || obj.Kategori || obj.KategoriItem || obj.Kebutuhan || '';
      obj.Keterangan = obj.Keterangan || obj.Uraian || obj.Deskripsi || '';
    } else if (sheetName === 'ArusKas') {
      const matchSekutu = (obj.Keterangan || '').match(/\[SEKUTU:([^\]]+)\]/);
      if (matchSekutu) {
        obj.IDSekutu = obj.IDSekutu || matchSekutu[1];
      }
    }
    result.push(obj);
  }
  if (!_memCacheSheet) _memCacheSheet = {};
  _memCacheSheet[sheetName] = result;

  // 2. Simpan ke ScriptCache (TTL 5 menit) jika ukuran memenuhi syarat (< 95KB)
  try {
    const jsonStr = JSON.stringify(result);
    if (jsonStr.length < 95000) {
      const cache = CacheService.getScriptCache();
      cache.put('sheet_' + sheetName, jsonStr, 300);
      cache.put(sheetName, jsonStr, 300);
    }
  } catch(ePut) {}

  return result;
}

// Mengurutkan data dari yang terbaru ke terlama (data yang baru diinput selalu berada paling atas)
function urutkanTerbaru_(arr, fieldTanggal) {
  if (!Array.isArray(arr) || arr.length === 0) return [];
  // Balikkan urutan dasar terlebih dahulu sehingga baris sheet terbawah (yang baru diinput) berada di atas
  const salinan = arr.slice().reverse();
  if (fieldTanggal) {
    salinan.sort((a, b) => {
      const valA = a[fieldTanggal];
      const valB = b[fieldTanggal];
      if (valA && valB) {
        const timeA = new Date(valA).getTime();
        const timeB = new Date(valB).getTime();
        if (!isNaN(timeA) && !isNaN(timeB) && timeA !== timeB) {
          return timeB - timeA; // Tanggal terbaru di atas
        }
      } else if (valB && !valA) {
        return 1;
      } else if (valA && !valB) {
        return -1;
      }
      return 0; // Jika tanggal sama, pertahankan yang baru diinput di atas
    });
  }
  return salinan;
}

let _aktorLogAktif = null;
function setAktorLogAktif_(userObj) {
  if (userObj && typeof userObj === 'object') {
    _aktorLogAktif = {
      username: userObj.username || userObj.Username || '-',
      nama: userObj.nama || userObj.NamaLengkap || '-',
      role: userObj.role || userObj.Role || '-'
    };
  }
}

function namaModulDariSheet_(sheetName) {
  const map = {
    DataProyek: 'Data Proyek',
    ArusKas: 'Buku Arus Kas',
    DataBelanjaProyek: 'Belanja Proyek',
    DataInvoice: 'Invoice Tagihan',
    DataAset: 'Daftar Aset',
    DataPersediaan: 'Persediaan Barang',
    DataProposal: 'Proposal Penawaran',
    PencatatanModal: 'Pencatatan Modal',
    PembagianKeuntungan: 'Pembagian Dividen',
    PenarikanDividen: 'Penarikan Dividen',
    DataPajak: 'Kewajiban Pajak',
    DataSekutuPasif: 'Sekutu Pasif',
    DataSekutuAktif: 'Sekutu Aktif',
    Pengguna: 'Control User',
    PengaturanWeb: 'Web Profil CV'
  };
  return map[sheetName] || sheetName;
}

function sanitasiDetailLog_(val, depth) {
  const d = depth || 0;
  if (val === null || val === undefined) return val;
  if (val instanceof Date) {
    return Utilities.formatDate(val, Session.getScriptTimeZone() || 'Asia/Jakarta', 'yyyy-MM-dd HH:mm:ss');
  }
  if (typeof val === 'string') {
    if (val.startsWith('data:image/')) return '[Gambar Base64]';
    if (val.length > 500) return val.slice(0, 500) + '... [terpotong]';
    return val;
  }
  if (typeof val !== 'object') return val;
  if (d > 3) return '[Objek]';
  if (Array.isArray(val)) {
    return val.slice(0, 20).map(item => sanitasiDetailLog_(item, d + 1));
  }
  const out = {};
  const secretKeys = ['password', 'pass', 'apikey', 'api_key', 'token', 'jwt', 'secret'];
  for (let k in val) {
    if (!Object.prototype.hasOwnProperty.call(val, k)) continue;
    const lowK = String(k).toLowerCase();
    if (secretKeys.some(sk => lowK.includes(sk))) {
      out[k] = '[DIRAHASIAKAN]';
    } else {
      out[k] = sanitasiDetailLog_(val[k], d + 1);
    }
  }
  return out;
}

function formatDetailJsonLog_(obj) {
  if (!obj) return '';
  try {
    let s = JSON.stringify(sanitasiDetailLog_(obj, 0));
    if (s.length > 4000) s = s.slice(0, 3990) + '...}';
    return s;
  } catch (e) {
    return String(obj).slice(0, 500);
  }
}

function ringkasObjekLog_(sheetName, obj) {
  if (!obj || typeof obj !== 'object') return '';
  const rp = n => 'Rp ' + (Number(n) || 0).toLocaleString('id-ID');
  if (sheetName === 'DataProyek') return `${obj.NamaProyek || '-'} (${obj.Status || '-'}, ${rp(obj.NilaiKontrak)})`;
  if (sheetName === 'ArusKas') return `${obj.JenisArusKas || '-'} • ${obj.KategoriTransaksi || '-'} (${rp(obj.Nominal)})`;
  if (sheetName === 'DataBelanjaProyek') return `${obj.KategoriKebutuhan || obj.Kategori || 'Belanja'} (${rp(obj.Nominal)})`;
  if (sheetName === 'DataInvoice') return `${obj.NoInvoice || '-'} • ${obj.Kepada || '-'} (${rp(obj.TotalTagihan)}, ${obj.Status || '-'})`;
  if (sheetName === 'DataAset') return `${obj.KodeAset ? obj.KodeAset + ' - ' : ''}${obj.NamaAset || '-'} (${rp(obj.HargaPerolehan)})`;
  if (sheetName === 'DataPersediaan') return `${obj.KodeBarang ? obj.KodeBarang + ' - ' : ''}${obj.NamaBarang || '-'} (${obj.Jumlah || 0} ${obj.Satuan || ''})`;
  if (sheetName === 'DataProposal') return `${obj.NoProposal ? obj.NoProposal + ' - ' : ''}${obj.JudulProposal || '-'} (${obj.Kategori || '-'}, ${obj.Status || 'Aktif'}, ${obj.NamaFile || 'Tanpa File'})`;
  if (sheetName === 'PencatatanModal') return `${obj.JenisTransaksi || '-'} (${rp(obj.Nominal)})`;
  if (sheetName === 'PembagianKeuntungan') return `${obj.JenisKeuntungan || '-'} (${rp(obj.NominalBagian)})`;
  if (sheetName === 'PenarikanDividen') return `${obj.NamaSekutu || '-'} • ${obj.Status || '-'} (${rp(obj.Nominal)})`;
  if (sheetName === 'DataPajak') return `${obj.JenisPajak || '-'} ${obj.MasaPajakBulan || ''} ${obj.MasaPajakTahun || ''} (${rp(obj.Nominal)}, ${obj.StatusPembayaran || '-'})`;
  if (sheetName === 'DataSekutuPasif' || sheetName === 'DataSekutuAktif') return `${obj.NamaSekutu || '-'} (${obj.PersentaseBagiHasil || 0}%, ${obj.Status || '-'})`;
  if (sheetName === 'Pengguna') return `${obj.Username || '-'} (${obj.NamaLengkap || '-'}, ${obj.Role || '-'})`;
  if (sheetName === 'PengaturanWeb') return `${obj.NamaPerusahaan || 'Profil CV'}`;
  return obj.Nama || obj.Keterangan || obj.ID || '';
}

function catatLogAktivitas_(entry) {
  try {
    const e = entry || {};
    const tz = Session.getScriptTimeZone() || 'Asia/Jakarta';
    const now = new Date();
    const waktuStr = Utilities.formatDate(now, tz, 'yyyy-MM-dd HH:mm:ss');
    const aktor = e.aktor || _aktorLogAktif || { username: 'sistem', nama: 'Sistem Otomatis', role: 'Sistem' };
    const newId = buatID_('LOG');
    const detailStr = typeof e.detail === 'string' ? e.detail.slice(0, 4000) : formatDetailJsonLog_(e.detail);

    const lock = LockService.getScriptLock();
    const locked = lock.tryLock(3000);
    try {
      const sheet = dapatkanAtauBuatSheet_('LogAktivitas');
      sheet.appendRow([
        newId,
        now,
        waktuStr,
        sanitasiFormula_(aktor.username || '-'),
        sanitasiFormula_(aktor.nama || '-'),
        sanitasiFormula_(aktor.role || '-'),
        sanitasiFormula_(e.modul || 'Sistem'),
        sanitasiFormula_(e.aksi || 'AKSI'),
        sanitasiFormula_(e.targetId || '-'),
        sanitasiFormula_(String(e.ringkasan || '').slice(0, 500)),
        detailStr,
        sanitasiFormula_(e.sumber || 'Backend'),
        sanitasiFormula_(e.status || 'Berhasil')
      ]);
      bersihkanCacheSheet_('LogAktivitas');
    } finally {
      if (locked) {
        try { lock.releaseLock(); } catch (errRel) { }
      }
    }
  } catch (errLog) {
    console.error('Gagal mencatat log aktivitas:', errLog);
  }
}

function tambahData_(sheetName, dataObj) {
  const lock = LockService.getScriptLock();
  lock.waitLock(5000);
  let res = null;
  try {
    const sheet = dapatkanAtauBuatSheet_(sheetName);
    let headers = [];
    if (sheet.getLastRow() > 0 && sheet.getLastColumn() > 0) {
      headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    }
    if (!headers || headers.length === 0) {
      headers = SHEETS[sheetName] || [];
    }

    const newId = buatID_(sheetName.substring(0, 3).toUpperCase());
    const now = new Date();
    const row = [];

    for (let i = 0; i < headers.length; i++) {
      const h = headers[i];
      if (h === 'ID') {
        row.push(newId);
      } else if (h === 'Dibuat') {
        row.push(now);
      } else {
        let val = dataObj[h];
        if (val === undefined) {
          if (h === 'KategoriKebutuhan') val = dataObj.Kategori || dataObj.KategoriItem || dataObj.Kebutuhan;
          else if (h === 'Kategori') val = dataObj.KategoriKebutuhan || dataObj.KategoriItem;
          else if (h === 'Keterangan') val = dataObj.Uraian || dataObj.Deskripsi;
          else if (h === 'Uraian') val = dataObj.Keterangan || dataObj.Deskripsi;
        }
        row.push(val !== undefined ? sanitasiFormula_(val) : '');
      }
    }
    sheet.appendRow(row);
    
    res = {};
    headers.forEach((h, i) => {
      let val = row[i];
      if (val instanceof Date) {
        val = Utilities.formatDate(val, Session.getScriptTimeZone(), h === 'Dibuat' ? "yyyy-MM-dd HH:mm:ss" : "yyyy-MM-dd");
      }
      res[h] = val;
    });

    bersihkanCacheSheet_(sheetName);
  } finally {
    lock.releaseLock();
  }

  if (sheetName !== 'LogAktivitas' && res) {
    const modulNama = namaModulDariSheet_(sheetName);
    catatLogAktivitas_({
      modul: modulNama,
      aksi: 'TAMBAH',
      targetId: res.ID || '-',
      ringkasan: `Menambah ${modulNama}: ${ringkasObjekLog_(sheetName, res)}`,
      detail: { sesudah: res },
      sumber: 'Backend',
      status: 'Berhasil'
    });
  }
  return res;
}

function ubahData_(sheetName, id, dataObj) {
  const lock = LockService.getScriptLock();
  lock.waitLock(5000);
  let res = null;
  let beforeSnap = null;
  let changedFields = {};
  let targetSheetFinal = sheetName;
  try {
    const sheet = dapatkanAtauBuatSheet_(sheetName);
    if (!sheet || sheet.getLastRow() <= 1) {
      throw new Error("Sheet kosong atau tidak ditemukan");
    }

    const data = sheet.getDataRange().getValues();
    const headers = data[0];
    const idColIdx = headers.indexOf('ID');
    const colToSearch = idColIdx !== -1 ? idColIdx : 0;

    for (let i = 1; i < data.length; i++) {
      if (data[i][colToSearch] === id) {
        beforeSnap = {};
        headers.forEach((h, idx) => {
          let bv = data[i][idx];
          if (bv instanceof Date) {
            bv = Utilities.formatDate(bv, Session.getScriptTimeZone(), h === 'Dibuat' ? "yyyy-MM-dd HH:mm:ss" : "yyyy-MM-dd");
          }
          beforeSnap[h] = bv;
        });

        for (let j = 0; j < headers.length; j++) {
          const h = headers[j];
          if (h !== 'ID' && h !== 'Dibuat') {
            let val = dataObj[h];
            if (val === undefined) {
              if (h === 'KategoriKebutuhan') val = dataObj.Kategori || dataObj.KategoriItem || dataObj.Kebutuhan;
              else if (h === 'Kategori') val = dataObj.KategoriKebutuhan || dataObj.KategoriItem;
              else if (h === 'Keterangan') val = dataObj.Uraian || dataObj.Deskripsi;
              else if (h === 'Uraian') val = dataObj.Keterangan || dataObj.Deskripsi;
            }
            if (val !== undefined) {
              const safeVal = sanitasiFormula_(val);
              sheet.getRange(i + 1, j + 1).setValue(safeVal);
              if (String(beforeSnap[h]) !== String(val)) {
                changedFields[h] = { sebelum: beforeSnap[h], sesudah: val };
              }
              data[i][j] = val;
            }
          }
        }
        bersihkanCacheSheet_(sheetName);
        res = {};
        headers.forEach((h, idx) => {
          let val = data[i][idx];
          if (val instanceof Date) {
            val = Utilities.formatDate(val, Session.getScriptTimeZone(), h === 'Dibuat' ? "yyyy-MM-dd HH:mm:ss" : "yyyy-MM-dd");
          }
          res[h] = val;
        });
        break;
      }
    }

    // Fallback jika ID sekutu ada di pasangan sheet sekutu yang lain (Pasif / Aktif)
    if (!res) {
      const pasanganSekutu = sheetName === 'DataSekutuPasif' ? 'DataSekutuAktif' : (sheetName === 'DataSekutuAktif' ? 'DataSekutuPasif' : null);
      if (pasanganSekutu) {
        const sAlt = getSS_().getSheetByName(pasanganSekutu);
        if (sAlt && sAlt.getLastRow() > 1) {
          const dAlt = sAlt.getDataRange().getValues();
          const hAlt = dAlt[0];
          for (let rowIdx = 1; rowIdx < dAlt.length; rowIdx++) {
            if (dAlt[rowIdx][0] === id) {
              targetSheetFinal = pasanganSekutu;
              beforeSnap = {};
              hAlt.forEach((h, idx) => {
                let bv = dAlt[rowIdx][idx];
                if (bv instanceof Date) {
                  bv = Utilities.formatDate(bv, Session.getScriptTimeZone(), h === 'Dibuat' ? "yyyy-MM-dd HH:mm:ss" : "yyyy-MM-dd");
                }
                beforeSnap[h] = bv;
              });
              for (let colIdx = 0; colIdx < hAlt.length; colIdx++) {
                const h = hAlt[colIdx];
                if (h !== 'ID' && h !== 'Dibuat' && dataObj[h] !== undefined) {
                  sAlt.getRange(rowIdx + 1, colIdx + 1).setValue(dataObj[h]);
                  if (String(beforeSnap[h]) !== String(dataObj[h])) {
                    changedFields[h] = { sebelum: beforeSnap[h], sesudah: dataObj[h] };
                  }
                  dAlt[rowIdx][colIdx] = dataObj[h];
                }
              }
              bersihkanCacheSheet_(pasanganSekutu);
              res = {};
              hAlt.forEach((h, idx) => {
                let val = dAlt[rowIdx][idx];
                if (val instanceof Date) {
                  val = Utilities.formatDate(val, Session.getScriptTimeZone(), h === 'Dibuat' ? "yyyy-MM-dd HH:mm:ss" : "yyyy-MM-dd");
                }
                res[h] = val;
              });
              break;
            }
          }
        }
      }
    }

    if (!res) {
      throw new Error("Data dengan ID " + id + " tidak ditemukan di database.");
    }
  } finally {
    lock.releaseLock();
  }

  if (targetSheetFinal !== 'LogAktivitas' && res) {
    const modulNama = namaModulDariSheet_(targetSheetFinal);
    const jmlUbah = Object.keys(changedFields).length;
    catatLogAktivitas_({
      modul: modulNama,
      aksi: 'UBAH',
      targetId: id || '-',
      ringkasan: `Mengubah ${modulNama}: ${ringkasObjekLog_(targetSheetFinal, res)} (${jmlUbah} kolom diubah)`,
      detail: { perubahan: changedFields, sebelum: beforeSnap, sesudah: res },
      sumber: 'Backend',
      status: 'Berhasil'
    });
  }
  return res;
}

function hapusData_(sheetName, id) {
  const lock = LockService.getScriptLock();
  lock.waitLock(5000);
  let deleted = false;
  let beforeSnap = null;
  let targetSheetFinal = sheetName;
  try {
    const sheet = dapatkanAtauBuatSheet_(sheetName);
    if (sheet && sheet.getLastRow() > 1) {
      const data = sheet.getDataRange().getValues();
      const headers = data[0];
      const idColIdx = headers.indexOf('ID');
      const colToSearch = idColIdx !== -1 ? idColIdx : 0;

      for (let i = 1; i < data.length; i++) {
        if (data[i][colToSearch] === id) {
          beforeSnap = {};
          headers.forEach((h, idx) => {
            let bv = data[i][idx];
            if (bv instanceof Date) {
              bv = Utilities.formatDate(bv, Session.getScriptTimeZone(), h === 'Dibuat' ? "yyyy-MM-dd HH:mm:ss" : "yyyy-MM-dd");
            }
            beforeSnap[h] = bv;
          });
          sheet.deleteRow(i + 1);
          bersihkanCacheSheet_(sheetName);
          deleted = true;
          break;
        }
      }
    }

    // Fallback pencarian hapus pada sheet pasangan sekutu
    if (!deleted) {
      const pasanganSekutu = sheetName === 'DataSekutuPasif' ? 'DataSekutuAktif' : (sheetName === 'DataSekutuAktif' ? 'DataSekutuPasif' : null);
      if (pasanganSekutu) {
        const sAlt = getSS_().getSheetByName(pasanganSekutu);
        if (sAlt && sAlt.getLastRow() > 1) {
          const dAlt = sAlt.getDataRange().getValues();
          const hAlt = dAlt[0];
          for (let j = 1; j < dAlt.length; j++) {
            if (dAlt[j][0] === id) {
              targetSheetFinal = pasanganSekutu;
              beforeSnap = {};
              hAlt.forEach((h, idx) => {
                let bv = dAlt[j][idx];
                if (bv instanceof Date) {
                  bv = Utilities.formatDate(bv, Session.getScriptTimeZone(), h === 'Dibuat' ? "yyyy-MM-dd HH:mm:ss" : "yyyy-MM-dd");
                }
                beforeSnap[h] = bv;
              });
              sAlt.deleteRow(j + 1);
              bersihkanCacheSheet_(pasanganSekutu);
              deleted = true;
              break;
            }
          }
        }
      }
    }

    if (!deleted) {
      throw new Error("Data dengan ID " + id + " tidak ditemukan di database.");
    }
  } finally {
    lock.releaseLock();
  }

  if (targetSheetFinal !== 'LogAktivitas' && deleted) {
    const modulNama = namaModulDariSheet_(targetSheetFinal);
    catatLogAktivitas_({
      modul: modulNama,
      aksi: 'HAPUS',
      targetId: id || '-',
      ringkasan: `Menghapus ${modulNama}: ${ringkasObjekLog_(targetSheetFinal, beforeSnap)}`,
      detail: { terhapus: beforeSnap },
      sumber: 'Backend',
      status: 'Berhasil'
    });
  }
  return true;
}

function respon(fn) {
  try {
    const hasil = fn();
    return { ok: true, data: hasil };
  } catch (e) {
    console.error("Kesalahan API:", e.message, e.stack);
    const msg = String(e.message || '');
    if (msg.includes('Exception:') || msg.includes('SpreadsheetApp') || msg.includes('ScriptApp')) {
      return { ok: false, pesan: "Terjadi kendala teknis pada server. Silakan hubungi admin atau coba sesaat lagi." };
    }
    return { ok: false, pesan: msg || "Terjadi kesalahan pada sistem." };
  }
}
function dapatkanAtauBuatSubfolderDrive_(parentFolder, namaFolder) {
  const it = parentFolder.getFoldersByName(namaFolder);
  while (it.hasNext()) {
    const f = it.next();
    if (f && !f.isTrashed()) return f;
  }
  return parentFolder.createFolder(namaFolder);
}

function dapatkanFolderDriveMenu_(namaMenu) {
  const menuClean = String(namaMenu || 'Umum')
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim() || 'Umum';
  const cacheKey = 'DRIVE_FOLDER_APPSCRIPT_PORTALBSU_' + menuClean.toUpperCase().replace(/[^A-Z0-9]+/g, '_');
  const props = PropertiesService.getScriptProperties();
  const savedId = String(props.getProperty(cacheKey) || '').trim();

  if (savedId) {
    try {
      const f = DriveApp.getFolderById(savedId);
      if (f && !f.isTrashed() && f.getName() === menuClean) {
        const p1 = f.getParents();
        if (p1.hasNext()) {
          const parentPortal = p1.next();
          if (parentPortal && !parentPortal.isTrashed() && parentPortal.getName() === 'PortalBSU') {
            const p2 = parentPortal.getParents();
            if (p2.hasNext()) {
              const parentAppScript = p2.next();
              if (parentAppScript && !parentAppScript.isTrashed() && parentAppScript.getName() === 'AppScript') {
                return f;
              }
            }
          }
        }
      }
    } catch (e) {}
  }

  const root = DriveApp.getRootFolder();
  const folderAppScript = dapatkanAtauBuatSubfolderDrive_(root, 'AppScript');
  const folderPortalBSU = dapatkanAtauBuatSubfolderDrive_(folderAppScript, 'PortalBSU');
  const folderMenu = dapatkanAtauBuatSubfolderDrive_(folderPortalBSU, menuClean);
  try { props.setProperty(cacheKey, folderMenu.getId()); } catch (e) {}
  return folderMenu;
}

function buatNamaFileDariJudul_(judul, extOrNamaAsli, fallbackNama) {
  const rawExt = String(extOrNamaAsli || '').trim();
  let ext = '';
  if (rawExt.includes('.')) {
    ext = rawExt.split('.').pop().toLowerCase().replace(/[^a-z0-9]/g, '');
  } else {
    ext = rawExt.toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  let base = String(judul || '')
    .replace(/[\x00-\x1F\x7F]/g, '')
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[.\s]+|[.\s]+$/g, '');

  if (!base) {
    const fb = String(fallbackNama || 'Dokumen')
      .replace(/[\x00-\x1F\x7F]/g, '')
      .replace(/[\\/:*?"<>|]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (ext && fb.toLowerCase().endsWith('.' + ext)) {
      base = fb.slice(0, -(ext.length + 1)).trim();
    } else {
      base = fb || 'Dokumen';
    }
  }

  if (base.length > 150) base = base.slice(0, 150).trim();
  if (!ext) return base;
  if (base.toLowerCase().endsWith('.' + ext)) return base;
  return base + '.' + ext;
}

// ===== AKHIR BLOK: HELPER =====