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
  DataBelanjaProyek: ['ID', 'Dibuat', 'IDProyek', 'Tanggal', 'KategoriKebutuhan', 'Nominal', 'Keterangan', 'Jumlah', 'HargaSatuan', 'IDPersediaan', 'SumberBarang']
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
    sheetPengguna.appendRow([
      buatID_('USR'),
      new Date(),
      'adminutama',
      Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'password123').map(b => (b < 0 ? b + 256 : b).toString(16).padStart(2, '0')).join(''),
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

  // 5. Bersihkan seluruh ScriptCache agar data web 100% segar
  bersihkanCacheSheet_();

  return { pesan: "Database berhasil disinkronkan dan diverifikasi.", ok: true };
}


function sinkronDatabase(token) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);
    try { rekonsiliasiSinkronBelanjaDanArusKas_(); } catch(e) { console.error(e); }
    try { sinkronPajakProyekLunas_(); } catch(e) { console.error(e); }
    try { sinkronInvoiceProyekSelesai_(); } catch(e) { console.error(e); }
    try { sinkronSemuaInvoiceLunasKeArusKas_(); } catch(e) { console.error(e); }
    try { sinkronisasiDividenProyekLunas_(); } catch(e) { console.error(e); }
    try { sinkronisasiPenggunaSekutu_(); } catch(e) { console.error(e); }
    return bangunUlangDatabase_();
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
    } else if (partsD.length === 2 && partsD[1] === '000') {
      s = partsD[0] + '000';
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
      if (_memCacheSheet) delete _memCacheSheet[sheetName];
    } else {
      const keys = [];
      for (let s in SHEETS) {
        keys.push(s);
        keys.push('sheet_' + s);
      }
      keys.push('DataSekutu', 'DataSekutu1', 'DataSekutu2', 'sheet_DataSekutu');
      cache.removeAll(keys);
      _memCacheSheet = {};
    }
  } catch(e) { console.error(e); }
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
    } catch(eCache) { console.error(eCache); }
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
  } catch(ePut) { console.error(ePut); }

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

function tambahData_(sheetName, dataObj) {
  const lock = LockService.getScriptLock();
  lock.waitLock(5000);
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
    
    let res = {};
    headers.forEach((h, i) => {
      let val = row[i];
      if (val instanceof Date) {
        val = Utilities.formatDate(val, Session.getScriptTimeZone(), h === 'Dibuat' ? "yyyy-MM-dd HH:mm:ss" : "yyyy-MM-dd");
      }
      res[h] = val;
    });

    bersihkanCacheSheet_(sheetName);
    return res;
  } finally {
    lock.releaseLock();
  }
}

function ubahData_(sheetName, id, dataObj) {
  const lock = LockService.getScriptLock();
  lock.waitLock(5000);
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
              data[i][j] = val;
            }
          }
        }
        bersihkanCacheSheet_(sheetName);
        let res = {};
        headers.forEach((h, idx) => {
          let val = data[i][idx];
          if (val instanceof Date) {
            val = Utilities.formatDate(val, Session.getScriptTimeZone(), h === 'Dibuat' ? "yyyy-MM-dd HH:mm:ss" : "yyyy-MM-dd");
          }
          res[h] = val;
        });
        return res;
      }
    }

    // Fallback jika ID sekutu ada di pasangan sheet sekutu yang lain (Pasif / Aktif)
    const pasanganSekutu = sheetName === 'DataSekutuPasif' ? 'DataSekutuAktif' : (sheetName === 'DataSekutuAktif' ? 'DataSekutuPasif' : null);
    if (pasanganSekutu) {
      const sAlt = getSS_().getSheetByName(pasanganSekutu);
      if (sAlt && sAlt.getLastRow() > 1) {
        const dAlt = sAlt.getDataRange().getValues();
        const hAlt = dAlt[0];
        for (let rowIdx = 1; rowIdx < dAlt.length; rowIdx++) {
          if (dAlt[rowIdx][0] === id) {
            for (let colIdx = 0; colIdx < hAlt.length; colIdx++) {
              const h = hAlt[colIdx];
              if (h !== 'ID' && h !== 'Dibuat' && dataObj[h] !== undefined) {
                sAlt.getRange(rowIdx + 1, colIdx + 1).setValue(dataObj[h]);
                dAlt[rowIdx][colIdx] = dataObj[h];
              }
            }
            bersihkanCacheSheet_(pasanganSekutu);
            let res = {};
            hAlt.forEach((h, idx) => {
              let val = dAlt[rowIdx][idx];
              if (val instanceof Date) {
                val = Utilities.formatDate(val, Session.getScriptTimeZone(), h === 'Dibuat' ? "yyyy-MM-dd HH:mm:ss" : "yyyy-MM-dd");
              }
              res[h] = val;
            });
            return res;
          }
        }
      }
    }

    throw new Error("Data dengan ID " + id + " tidak ditemukan di database.");
  } finally {
    lock.releaseLock();
  }
}

function hapusData_(sheetName, id) {
  const lock = LockService.getScriptLock();
  lock.waitLock(5000);
  try {
    const sheet = dapatkanAtauBuatSheet_(sheetName);
    if (sheet && sheet.getLastRow() > 1) {
      const data = sheet.getDataRange().getValues();
      const headers = data[0];
      const idColIdx = headers.indexOf('ID');
      const colToSearch = idColIdx !== -1 ? idColIdx : 0;

      for (let i = 1; i < data.length; i++) {
        if (data[i][colToSearch] === id) {
          sheet.deleteRow(i + 1);
          bersihkanCacheSheet_(sheetName);
          return true;
        }
      }
    }

    // Fallback pencarian hapus pada sheet pasangan sekutu
    const pasanganSekutu = sheetName === 'DataSekutuPasif' ? 'DataSekutuAktif' : (sheetName === 'DataSekutuAktif' ? 'DataSekutuPasif' : null);
    if (pasanganSekutu) {
      const sAlt = getSS_().getSheetByName(pasanganSekutu);
      if (sAlt && sAlt.getLastRow() > 1) {
        const dAlt = sAlt.getDataRange().getValues();
        for (let j = 1; j < dAlt.length; j++) {
          if (dAlt[j][0] === id) {
            sAlt.deleteRow(j + 1);
            bersihkanCacheSheet_(pasanganSekutu);
            return true;
          }
        }
      }
    }

    throw new Error("Data dengan ID " + id + " tidak ditemukan di database.");
  } finally {
    lock.releaseLock();
  }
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
// ===== AKHIR BLOK: HELPER =====