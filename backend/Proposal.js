// ===== BLOK: M19_PROPOSAL_PENAWARAN =====
const PROPOSAL_LIST_CACHE_KEY_ = 'api_proposal_list_v1';
const PROPOSAL_FOLDER_NAME_ = 'Proposal Penawaran';
const PROPOSAL_ALLOWED_EXT_ = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'jpg', 'jpeg', 'png', 'webp'];
const PROPOSAL_MIME_MAP_ = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp'
};

function otorisasiIzinDrive() {
  const folder = dapatkanFolderProposalDrive_();
  return 'Izin Google Drive aktif. Folder siap: AppScript / PortalBSU / ' + folder.getName() + ' (' + folder.getId() + ')';
}

function dapatkanFolderProposalDrive_() {
  return dapatkanFolderDriveMenu_(PROPOSAL_FOLDER_NAME_);
}

function validasiMagicBytesProposal_(ext, bytes) {
  const b = (idx) => (bytes[idx] & 0xFF);
  const len = bytes ? bytes.length : 0;

  if (ext === 'pdf') {
    if (len < 5 || b(0) !== 0x25 || b(1) !== 0x50 || b(2) !== 0x44 || b(3) !== 0x46 || b(4) !== 0x2D) {
      throw new Error('Isi file bukan dokumen PDF yang valid (%PDF-). Pastikan tidak mengunggah file yang hanya diganti ekstensinya.');
    }
    return;
  }
  if (ext === 'png') {
    if (len < 8 || b(0) !== 0x89 || b(1) !== 0x50 || b(2) !== 0x4E || b(3) !== 0x47) {
      throw new Error('Isi file bukan gambar PNG yang valid.');
    }
    return;
  }
  if (ext === 'jpg' || ext === 'jpeg') {
    if (len < 3 || b(0) !== 0xFF || b(1) !== 0xD8 || b(2) !== 0xFF) {
      throw new Error('Isi file bukan gambar JPEG/JPG yang valid.');
    }
    return;
  }
  if (ext === 'webp') {
    if (len < 12 || b(0) !== 0x52 || b(1) !== 0x49 || b(2) !== 0x46 || b(3) !== 0x46 || b(8) !== 0x57 || b(9) !== 0x45 || b(10) !== 0x42 || b(11) !== 0x50) {
      throw new Error('Isi file bukan gambar WEBP yang valid.');
    }
    return;
  }
  if (ext === 'docx' || ext === 'xlsx' || ext === 'pptx') {
    if (len < 4 || b(0) !== 0x50 || b(1) !== 0x4B || (b(2) !== 0x03 && b(2) !== 0x05 && b(2) !== 0x07)) {
      throw new Error('Isi file tidak cocok dengan format Office Open XML (.' + ext + ').');
    }
    return;
  }
  if (ext === 'doc' || ext === 'xls' || ext === 'ppt') {
    const isOle2 = len >= 8 && b(0) === 0xD0 && b(1) === 0xCF && b(2) === 0x11 && b(3) === 0xE0;
    const isRtfDoc = ext === 'doc' && len >= 5 && b(0) === 0x7B && b(1) === 0x5C && b(2) === 0x72 && b(3) === 0x74 && b(4) === 0x66;
    if (!isOle2 && !isRtfDoc) {
      throw new Error('Isi file tidak cocok dengan format dokumen (.' + ext + ').');
    }
  }
}

function validasiFileProposal_(namaFile, mimeType, base64Data) {
  const cleanName = String(namaFile || '').trim().replace(/[\\/:*?"<>|]+/g, '_');
  if (!cleanName) throw new Error('Nama file dokumen wajib diisi.');
  const extMatch = cleanName.match(/\.([a-z0-9]+)$/i);
  const ext = extMatch ? extMatch[1].toLowerCase() : '';
  if (!ext || !PROPOSAL_ALLOWED_EXT_.includes(ext)) {
    throw new Error('Format file tidak diizinkan. Gunakan PDF, DOC/DOCX, XLS/XLSX, PPT/PPTX, JPG, PNG, atau WEBP.');
  }

  let cleanB64 = String(base64Data || '').trim();
  if (!cleanB64) throw new Error('Isi file dokumen kosong atau gagal dibaca.');
  const idxComma = cleanB64.indexOf('base64,');
  if (idxComma !== -1) {
    cleanB64 = cleanB64.slice(idxComma + 7);
  }
  cleanB64 = cleanB64.replace(/\s+/g, '');

  let bytes;
  try {
    bytes = Utilities.base64Decode(cleanB64);
  } catch (e) {
    throw new Error('Format isi file tidak valid (gagal decode base64).');
  }

  const ukuranByte = bytes ? bytes.length : 0;
  if (ukuranByte <= 0) throw new Error('File dokumen kosong (0 byte).');
  if (ukuranByte > 15 * 1024 * 1024) {
    throw new Error('Ukuran file melebihi batas maksimal 15 MB.');
  }

  // Validasi tanda tangan header biner (Magic Bytes)
  validasiMagicBytesProposal_(ext, bytes);

  let mimeFinal = String(mimeType || '').trim();
  if (!mimeFinal || mimeFinal === 'application/octet-stream') {
    mimeFinal = PROPOSAL_MIME_MAP_[ext] || 'application/octet-stream';
  }

  return {
    namaFile: cleanName,
    ext: ext,
    mimeType: mimeFinal,
    cleanBase64: cleanB64,
    bytes: bytes,
    ukuranByte: ukuranByte
  };
}

function hapusChunkFileProposalTanpaLock_(idProposal) {
  const targetId = String(idProposal || '').trim();
  if (!targetId) return;
  const sheet = dapatkanAtauBuatSheet_('DataProposalFile');
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return;

  // Baca hanya kolom B (IDProposal) agar cepat
  const colIds = sheet.getRange(2, 2, lastRow - 1, 1).getValues();
  const matchedRows = [];
  for (let i = 0; i < colIds.length; i++) {
    if (String(colIds[i][0] || '').trim() === targetId) {
      matchedRows.push(i + 2);
    }
  }
  if (matchedRows.length === 0) return;

  // Kelompokkan menjadi rentang berurutan dan hapus dari bawah ke atas
  const ranges = [];
  let start = matchedRows[0];
  let count = 1;
  for (let j = 1; j < matchedRows.length; j++) {
    if (matchedRows[j] === matchedRows[j - 1] + 1) {
      count++;
    } else {
      ranges.push({ start: start, count: count });
      start = matchedRows[j];
      count = 1;
    }
  }
  ranges.push({ start: start, count: count });

  for (let k = ranges.length - 1; k >= 0; k--) {
    const r = ranges[k];
    try {
      sheet.deleteRows(r.start, r.count);
    } catch (eDel) {
      try { sheet.getRange(r.start, 1, r.count, 4).clearContent(); } catch (eClr) {}
    }
  }
  bersihkanCacheSheet_('DataProposalFile');
}

function hapusChunkFileProposal_(idProposal) {
  const targetId = String(idProposal || '').trim();
  if (!targetId) return;
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    hapusChunkFileProposalTanpaLock_(targetId);
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}

function simpanChunkFileProposal_(idProposal, cleanBase64, isNewProposal) {
  const targetId = String(idProposal || '').trim();
  if (!targetId || !cleanBase64) throw new Error('ID Proposal atau isi file tidak lengkap.');
  const CHUNK_SIZE = 45000;
  const baru = [];
  let urut = 1;
  for (let i = 0; i < cleanBase64.length; i += CHUNK_SIZE) {
    baru.push([
      buatID_('PRF'),
      targetId,
      urut++,
      'B64:' + cleanBase64.slice(i, i + CHUNK_SIZE)
    ]);
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    if (!isNewProposal) {
      hapusChunkFileProposalTanpaLock_(targetId);
    }
    const sheet = dapatkanAtauBuatSheet_('DataProposalFile');
    const appendStartRow = Math.max(2, sheet.getLastRow() + 1);
    sheet.getRange(appendStartRow, 1, baru.length, 4).setValues(baru);
    bersihkanCacheSheet_('DataProposalFile');
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}

function bacaChunkFileProposal_(idProposal) {
  const targetId = String(idProposal || '').trim();
  if (!targetId) return '';
  const sheet = dapatkanAtauBuatSheet_('DataProposalFile');
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return '';

  // Scan hanya kolom B terlebih dahulu, lalu baca rentang baris yang diperlukan saja
  const colIds = sheet.getRange(2, 2, lastRow - 1, 1).getValues();
  let minRow = -1;
  let maxRow = -1;
  for (let i = 0; i < colIds.length; i++) {
    if (String(colIds[i][0] || '').trim() === targetId) {
      const rNum = i + 2;
      if (minRow === -1) minRow = rNum;
      maxRow = rNum;
    }
  }
  if (minRow === -1) return '';

  const sliceData = sheet.getRange(minRow, 2, maxRow - minRow + 1, 3).getValues();
  const bagian = sliceData
    .filter(r => String(r[0] || '').trim() === targetId)
    .sort((a, b) => Number(a[1] || 0) - Number(b[1] || 0))
    .map(r => String(r[2] || '').replace(/^B64:/, ''));
  return bagian.join('');
}

function hapusFileFisikProposal_(item) {
  if (!item) return;
  if (item.SumberSimpan === 'DRIVE' && item.FileIdDrive) {
    try {
      const f = DriveApp.getFileById(String(item.FileIdDrive).trim());
      if (f) f.setTrashed(true);
    } catch (e) {
      console.error('Gagal memindahkan file proposal Drive ke sampah:', e);
    }
  } else if (item.SumberSimpan === 'SHEET' && item.ID) {
    try {
      hapusChunkFileProposal_(item.ID);
    } catch (e) {
      console.error('Gagal menghapus chunk proposal di sheet:', e);
    }
  }
}

function generateNoProposalOtomatis_(listExisting) {
  const tz = Session.getScriptTimeZone() || 'Asia/Jakarta';
  const ym = Utilities.formatDate(new Date(), tz, 'yyyy/MM');
  const prefix = 'PROP/' + ym + '/';
  let maxUrut = 0;
  (listExisting || []).forEach(p => {
    const no = String(p.NoProposal || '').trim();
    if (no.startsWith(prefix)) {
      const angka = parseInt(no.slice(prefix.length), 10);
      if (!isNaN(angka) && angka > maxUrut) maxUrut = angka;
    }
  });
  return prefix + String(maxUrut + 1).padStart(3, '0');
}

function ambilDaftarProposalTersortir_(isAdmin) {
  const cache = CacheService.getScriptCache();
  let semua = null;
  try {
    const cached = cache.get(PROPOSAL_LIST_CACHE_KEY_);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed)) semua = parsed;
    }
  } catch (e) {}

  if (!semua) {
    const list = bacaSheet_('DataProposal') || [];
    semua = urutkanTerbaru_(list, 'Tanggal');
    try {
      const jsonStr = JSON.stringify(semua);
      if (jsonStr.length < 95000) {
        cache.put(PROPOSAL_LIST_CACHE_KEY_, jsonStr, 300);
      }
    } catch (ePut) {}
  }

  if (isAdmin) return semua;
  return semua.filter(p => String(p.Status || '').trim() !== 'Tidak Aktif');
}

function getProposal(token) {
  return respon(() => {
    const user = cekSesi(token);
    const isAdmin = (user.role === 'Admin Utama' || user.role === 'User Admin');
    return ambilDaftarProposalTersortir_(isAdmin);
  });
}

function simpanProposal(token, data) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);

    const d = data || {};
    const idEdit = String(d.ID || '').trim();
    const judul = String(d.JudulProposal || '').trim();
    if (!judul) throw new Error('Judul Proposal wajib diisi.');

    const listExisting = bacaSheet_('DataProposal') || [];
    let oldItem = null;
    if (idEdit) {
      oldItem = listExisting.find(x => String(x.ID) === idEdit);
      if (!oldItem) throw new Error('Data proposal yang akan diubah tidak ditemukan.');
    }

    const adaFileBaru = !!(d.FileBase64 && String(d.FileBase64).trim());
    if (!idEdit && !adaFileBaru) {
      throw new Error('Dokumen proposal wajib diunggah.');
    }

    const tz = Session.getScriptTimeZone() || 'Asia/Jakarta';
    const tanggal = String(d.Tanggal || '').trim() || (oldItem ? oldItem.Tanggal : Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd'));
    const kategori = String(d.Kategori || 'Pengadaan & Jasa').trim();
    const statusRaw = String(d.Status || '').trim();
    const status = statusRaw === 'Tidak Aktif' ? 'Tidak Aktif' : 'Aktif';
    const keterangan = String(d.Keterangan || '').trim();

    let infoFile = null;
    let sumberSimpanBaru = oldItem ? (oldItem.SumberSimpan || '') : '';
    let fileIdDriveBaru = oldItem ? (oldItem.FileIdDrive || '') : '';
    let namaFileBaru = oldItem ? (oldItem.NamaFile || '') : '';
    let mimeBaru = oldItem ? (oldItem.TipeMime || '') : '';
    let ukuranBaru = oldItem ? (Number(oldItem.UkuranByte) || 0) : 0;
    let pendingSheetChunkBase64 = '';
    let uploadedDriveFile = null;

    if (adaFileBaru) {
      infoFile = validasiFileProposal_(d.NamaFile, d.TipeMime, d.FileBase64);
      namaFileBaru = buatNamaFileDariJudul_(judul, infoFile.ext, infoFile.namaFile);
      mimeBaru = infoFile.mimeType;
      ukuranBaru = infoFile.ukuranByte;

      // Coba simpan ke Google Drive terlebih dahulu (AppScript / PortalBSU / Proposal Penawaran)
      let driveBerhasil = false;
      try {
        const folder = dapatkanFolderProposalDrive_();
        const blob = Utilities.newBlob(infoFile.bytes, infoFile.mimeType, namaFileBaru);
        uploadedDriveFile = folder.createFile(blob);
        sumberSimpanBaru = 'DRIVE';
        fileIdDriveBaru = uploadedDriveFile.getId();
        driveBerhasil = true;
      } catch (errDrive) {
        console.warn('Simpan ke Drive belum tersedia, cek fallback sheet:', String((errDrive && errDrive.message) || errDrive || ''));
      }

      if (!driveBerhasil) {
        if (infoFile.ukuranByte > 3 * 1024 * 1024) {
          throw new Error('File di atas 3 MB memerlukan izin Google Drive. Jalankan fungsi otorisasiIzinDrive() 1x di editor Apps Script atau unggah file di bawah 3 MB.');
        }
        sumberSimpanBaru = 'SHEET';
        fileIdDriveBaru = '';
        pendingSheetChunkBase64 = infoFile.cleanBase64;
      }
    } else if (oldItem && namaFileBaru) {
      namaFileBaru = buatNamaFileDariJudul_(judul, namaFileBaru, namaFileBaru);
      if (sumberSimpanBaru === 'DRIVE' && fileIdDriveBaru) {
        try {
          const fDrive = DriveApp.getFileById(String(fileIdDriveBaru).trim());
          if (fDrive && !fDrive.isTrashed() && fDrive.getName() !== namaFileBaru) {
            fDrive.setName(namaFileBaru);
          }
        } catch (eRename) {}
      }
    }

    const payload = {
      NoProposal: oldItem ? (oldItem.NoProposal || '') : '',
      JudulProposal: judul,
      Kategori: kategori,
      Tanggal: tanggal,
      Status: status,
      NamaFile: namaFileBaru,
      TipeMime: mimeBaru,
      UkuranByte: ukuranBaru,
      SumberSimpan: sumberSimpanBaru,
      FileIdDrive: fileIdDriveBaru,
      DiuploadOleh: user.nama || user.username || (oldItem ? oldItem.DiuploadOleh : 'Admin'),
      Keterangan: keterangan
    };

    let res;
    try {
      if (idEdit) {
        if (!payload.NoProposal) {
          payload.NoProposal = generateNoProposalOtomatis_(listExisting);
        }
        if (pendingSheetChunkBase64) {
          simpanChunkFileProposal_(idEdit, pendingSheetChunkBase64, false);
        }
        res = ubahData_('DataProposal', idEdit, payload);
        if (adaFileBaru && oldItem) {
          if (oldItem.SumberSimpan === 'DRIVE' && oldItem.FileIdDrive && oldItem.FileIdDrive !== fileIdDriveBaru) {
            hapusFileFisikProposal_(oldItem);
          } else if (oldItem.SumberSimpan === 'SHEET' && sumberSimpanBaru === 'DRIVE') {
            hapusChunkFileProposal_(idEdit);
          }
        }
      } else {
        // Kunci penomoran & append baris baru agar multi-admin tidak bentrok NoProposal
        const lockNo = LockService.getScriptLock();
        lockNo.waitLock(10000);
        try {
          const listFresh = bacaSheet_('DataProposal', true) || [];
          payload.NoProposal = generateNoProposalOtomatis_(listFresh);
          res = tambahData_('DataProposal', payload);
        } finally {
          try { lockNo.releaseLock(); } catch (eLock) {}
        }

        if (pendingSheetChunkBase64 && res && res.ID) {
          try {
            simpanChunkFileProposal_(res.ID, pendingSheetChunkBase64, true);
          } catch (errChunk) {
            try { hapusData_('DataProposal', res.ID); } catch (eDel) {}
            throw errChunk;
          }
        }
      }
    } catch (errSave) {
      // Anti-orphan: bersihkan file Drive yang terlanjur dibuat jika penyimpanan metadata gagal
      if (uploadedDriveFile) {
        try { uploadedDriveFile.setTrashed(true); } catch (eTrash) {}
      }
      throw errSave;
    }

    try {
      const cache = CacheService.getScriptCache();
      cache.remove(PROPOSAL_LIST_CACHE_KEY_);
      if (res && res.ID) cache.remove('prop_file_' + res.ID);
    } catch (eClr) {}
    return res;
  });
}

function hapusProposal(token, id) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);

    const targetId = String(id || '').trim();
    if (!targetId) throw new Error('ID proposal wajib diisi.');

    const list = bacaSheet_('DataProposal') || [];
    const item = list.find(x => String(x.ID) === targetId);
    if (item) {
      hapusFileFisikProposal_(item);
    } else {
      try { hapusChunkFileProposal_(targetId); } catch (e) {}
    }

    const resHapus = hapusData_('DataProposal', targetId);
    try {
      const cache = CacheService.getScriptCache();
      cache.remove(PROPOSAL_LIST_CACHE_KEY_);
      cache.remove('prop_file_' + targetId);
    } catch (eClr) {}
    return resHapus;
  });
}

function unduhDokumenProposal(token, id, mode) {
  return respon(() => {
    const user = cekSesi(token);
    const isAdmin = (user.role === 'Admin Utama' || user.role === 'User Admin');
    const targetId = String(id || '').trim();
    if (!targetId) throw new Error('ID proposal wajib diisi.');

    const cache = CacheService.getScriptCache();
    const fileCacheKey = 'prop_file_' + targetId;
    try {
      const cachedDoc = cache.get(fileCacheKey);
      if (cachedDoc) {
        const parsedDoc = JSON.parse(cachedDoc);
        if (parsedDoc && parsedDoc.Base64) {
          if (!isAdmin && String(parsedDoc.Status || '').trim() === 'Tidak Aktif') {
            throw new Error('Dokumen proposal ini berstatus Tidak Aktif dan tidak dapat diakses.');
          }
          return parsedDoc;
        }
      }
    } catch (eCache) {
      if (eCache && eCache.message && eCache.message.includes('Tidak Aktif')) throw eCache;
    }

    const list = bacaSheet_('DataProposal') || [];
    const item = list.find(x => String(x.ID) === targetId);
    if (!item) throw new Error('Dokumen proposal tidak ditemukan.');
    if (!isAdmin && String(item.Status || '').trim() === 'Tidak Aktif') {
      throw new Error('Dokumen proposal ini berstatus Tidak Aktif dan tidak dapat diakses.');
    }

    let base64 = '';
    let mimeType = String(item.TipeMime || '').trim();
    if (item.SumberSimpan === 'DRIVE' && item.FileIdDrive) {
      try {
        const file = DriveApp.getFileById(String(item.FileIdDrive).trim());
        const blob = file.getBlob();
        base64 = Utilities.base64Encode(blob.getBytes());
        if (!mimeType) mimeType = blob.getContentType() || 'application/octet-stream';
      } catch (errDrive) {
        throw new Error('File proposal di Google Drive tidak dapat diakses atau telah dihapus (' + errDrive.message + ').');
      }
    } else {
      base64 = bacaChunkFileProposal_(targetId);
    }

    if (!base64) {
      throw new Error('Isi dokumen proposal tidak ditemukan di penyimpanan.');
    }

    const hasil = {
      ID: item.ID,
      NoProposal: item.NoProposal || '-',
      JudulProposal: item.JudulProposal || '-',
      Kategori: item.Kategori || '-',
      Tanggal: item.Tanggal || '',
      Status: item.Status === 'Tidak Aktif' ? 'Tidak Aktif' : 'Aktif',
      NamaFile: item.NamaFile || 'dokumen_proposal',
      TipeMime: mimeType || 'application/octet-stream',
      UkuranByte: Number(item.UkuranByte) || 0,
      DiuploadOleh: item.DiuploadOleh || '-',
      Keterangan: item.Keterangan || '',
      SumberSimpan: item.SumberSimpan || '',
      Base64: base64
    };

    try {
      const jsonStr = JSON.stringify(hasil);
      if (jsonStr.length < 90000) {
        cache.put(fileCacheKey, jsonStr, 300);
      }
    } catch (ePut) {}

    return hasil;
  });
}
// ===== AKHIR BLOK: M19_PROPOSAL_PENAWARAN =====
