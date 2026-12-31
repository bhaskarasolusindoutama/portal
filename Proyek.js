// ===== BLOK: M6_PROYEK =====
function getProyek(token) {
  return respon(() => { 
    cekSesi(token); 
    const proyek = urutkanTerbaru_(bacaSheet_('DataProyek')) || [];
    const belanja = bacaSheet_('DataBelanjaProyek') || [];
    const arusKas = bacaSheet_('ArusKas') || [];
    
    const belanjaPerProyek = {};
    const countBelanjaPerProyek = {};
    belanja.forEach(b => {
      const idP = b.IDProyek;
      if (idP) {
        belanjaPerProyek[idP] = (belanjaPerProyek[idP] || 0) + (Number(b.Nominal) || 0);
        countBelanjaPerProyek[idP] = (countBelanjaPerProyek[idP] || 0) + 1;
      }
    });

    const kasMasukPerProyek = {};
    arusKas.forEach(k => {
      const nom = Number(k.Nominal) || 0;
      if (nom <= 0) return;
      const j = String(k.JenisArusKas || '').toLowerCase();
      const kt = String(k.KategoriTransaksi || '').toLowerCase();
      const isM = j.includes('masuk') || kt.includes('pendapatan') || kt.includes('penerimaan');
      if (isM) {
        let idP = k.IDProyek;
        if (!idP && k.Keterangan) {
          const matchP = k.Keterangan.match(/\[PROYEK:([^\]]+)\]/);
          if (matchP) idP = matchP[1];
        }
        if (idP) {
          kasMasukPerProyek[idP] = (kasMasukPerProyek[idP] || 0) + nom;
        }
      }
    });

    return proyek.map(p => {
      const nilaiK = Number(p.NilaiKontrak) || 0;
      const totalB = Number(belanjaPerProyek[p.ID]) || 0;
      const kasM = Number(kasMasukPerProyek[p.ID]) || 0;
      const sisaK = nilaiK - totalB;
      const countB = Number(countBelanjaPerProyek[p.ID]) || 0;
      return Object.assign({}, p, {
        TotalBelanja: totalB,
        KasMasuk: kasM,
        SisaKas: sisaK,
        JumlahTransaksiBelanja: countB
      });
    });
  });
}
function simpanProyek(token, data) {
  return respon(() => { 
    const user = cekSesi(token);
    wajibAdmin(user.role);
    if(!data.NamaProyek) throw new Error("Nama proyek wajib diisi");
    data.NilaiKontrak = parseNominal_(data.NilaiKontrak);
    dapatkanAtauBuatSheet_('DataProyek');
    const oldProyek = data.ID ? (bacaSheet_('DataProyek') || []).find(p => p.ID === data.ID) : null;
    const res = data.ID ? ubahData_('DataProyek', data.ID, data) : tambahData_('DataProyek', data);
    const baruJadiSelesai = (data.Status === 'Selesai' || data.Status === 'Lunas') && (!oldProyek || (oldProyek.Status !== 'Selesai' && oldProyek.Status !== 'Lunas'));
    const tzProyek = Session.getScriptTimeZone() || 'Asia/Jakarta';
    const tglSelesaiHariIni = Utilities.formatDate(new Date(), tzProyek, 'yyyy-MM-dd');
    if (data.ID) {
      try {
        const tagP = `[PROYEK:${data.ID}]`;
        const invList = bacaSheet_('DataInvoice') || [];
        invList.forEach(inv => {
          if ((inv.Keterangan || '').includes(tagP)) {
            const updInv = {};
            if (data.NamaProyek) updInv.JudulPekerjaan = data.NamaProyek;
            if (data.Klien) updInv.Kepada = data.Klien;
            if (Object.keys(updInv).length > 0) ubahData_('DataInvoice', inv.ID, updInv);
          }
        });
        if (data.NamaProyek) {
          const penList = bacaSheet_('PenarikanDividen') || [];
          penList.forEach(pn => {
            if (pn.IDProyek === data.ID && pn.NamaProyek !== data.NamaProyek) {
              ubahData_('PenarikanDividen', pn.ID, { NamaProyek: data.NamaProyek });
            }
          });
        }
      } catch (eSyncRel) {}
    }
    try {
      sinkronInvoiceProyekSelesai_(baruJadiSelesai ? { proyekBaruSelesaiId: res.ID, tanggalSelesai: tglSelesaiHariIni } : null);
    } catch(e){}
    try { sinkronPajakProyekLunas_(); } catch(e){}
    try { sinkronisasiDividenProyekLunas_(); } catch(e){}
    bersihkanCacheSheet_('DataProyek');
    bersihkanCacheSheet_('DataInvoice');
    bersihkanCacheSheet_('DataPajak');
    bersihkanCacheSheet_('PembagianKeuntungan');
    bersihkanCacheSheet_('PenarikanDividen');
    return res;
  });
}
function toggleBintangLandingProyek(token, idProyek) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);
    dapatkanAtauBuatSheet_('DataProyek');
    const proyekList = bacaSheet_('DataProyek');
    const target = (proyekList || []).find(p => p.ID === idProyek);
    if (!target) throw new Error("Data proyek tidak ditemukan");

    const cur = target.TampilLandingPage === true || target.TampilLandingPage === 'true' || target.TampilLandingPage === 'Ya' || target.Bintang === true || target.Bintang === 'Ya';
    const statusBaru = cur ? 'Tidak' : 'Ya';

    ubahData_('DataProyek', idProyek, { TampilLandingPage: statusBaru });
    return { id: idProyek, tampilLandingPage: statusBaru === 'Ya' };
  });
}
function hapusProyek(token, id) {
  return respon(() => { 
    const user = cekSesi(token); 
    wajibAdmin(user.role); 

    const tagProyek = `[PROYEK:${id}]`;

    // 1. Hapus semua data belanja khusus proyek ini
    try {
      const belanjaList = bacaSheet_('DataBelanjaProyek');
      (belanjaList || []).forEach(b => {
        if (b.IDProyek === id || (b.Uraian || '').includes(tagProyek) || (b.Keterangan || '').includes(tagProyek)) {
          hapusData_('DataBelanjaProyek', b.ID);
        }
      });
    } catch(e){}

    // 2. Hapus semua catatan pajak terkait proyek ini
    try {
      const pajakList = bacaSheet_('DataPajak');
      (pajakList || []).forEach(pj => {
        if ((pj.Keterangan || '').includes(tagProyek)) {
          hapusData_('DataPajak', pj.ID);
        }
      });
    } catch(e){}

    // 2.5 Hapus semua catatan pembagian keuntungan/dividen terkait proyek ini
    try {
      const divList = bacaSheet_('PembagianKeuntungan');
      (divList || []).forEach(d => {
        if (d.IDProyek === id || (d.Keterangan || '').includes(tagProyek)) {
          hapusData_('PembagianKeuntungan', d.ID);
        }
      });
    } catch(e){}

    // 3. Hapus semua invoice terkait proyek ini
    try {
      const invoiceList = bacaSheet_('DataInvoice');
      (invoiceList || []).forEach(inv => {
        if ((inv.Keterangan || '').includes(tagProyek)) {
          hapusData_('DataInvoice', inv.ID);
        }
      });
    } catch(e){}

    // 4. Hapus semua transaksi arus kas terkait proyek ini
    try {
      const kasList = bacaSheet_('ArusKas');
      (kasList || []).forEach(kas => {
        if (kas.IDProyek === id || (kas.Keterangan || '').includes(tagProyek)) {
          const tagKas = `[KAS:${kas.ID}]`;
          try {
            const asetList = bacaSheet_('DataAset');
            (asetList || []).forEach(a => {
              if ((a.Keterangan || '').includes(tagKas)) hapusData_('DataAset', a.ID);
            });
          } catch(eAset){}
          hapusData_('ArusKas', kas.ID);
        }
      });
    } catch(e){}

    // 5. Hapus data proyek utama
    const res = hapusData_('DataProyek', id); 

    // 6. Lakukan perhitungan ulang sinkronisasi
    try { sinkronPajakProyekLunas_(); } catch(e){}
    try {
      sinkronInvoiceProyekSelesai_(baruJadiSelesai ? { proyekBaruSelesaiId: res.ID, tanggalSelesai: tglSelesaiHariIni } : null);
    } catch(e){}
    try { sinkronSemuaInvoiceLunasKeArusKas_(); } catch(e){}
    try { sinkronisasiDividenProyekLunas_(); } catch(e){}
    try { sinkronisasiPenggunaSekutu_(); } catch(e){}

    bersihkanCacheSheet_('DataProyek');
    bersihkanCacheSheet_('DataBelanjaProyek');
    bersihkanCacheSheet_('DataPajak');
    bersihkanCacheSheet_('DataInvoice');
    bersihkanCacheSheet_('ArusKas');
    bersihkanCacheSheet_('PembagianKeuntungan');
    bersihkanCacheSheet_('DataAset');
    bersihkanCacheSheet_('DataPersediaan');

    return res; 
  });
}

// Sub-modul: Belanja Khusus Proyek (Tersinkronisasi Penuh Dua Arah dengan Buku Arus Kas)

// Rekonsiliasi & Sinkronisasi Dua Arah antara Transaksi Belanja Proyek & Buku Arus Kas
function rekonsiliasiSinkronBelanjaDanArusKas_() {
  try {
    const semuaBelanja = bacaSheet_('DataBelanjaProyek') || [];
    const semuaKas = bacaSheet_('ArusKas') || [];
    const validKasMap = new Map();
    semuaKas.forEach(k => validKasMap.set(String(k.ID), k));

    // 1. Rekonsiliasi dari DataBelanjaProyek -> ArusKas
    semuaBelanja.forEach(b => {
      const nomBelanja = Number(b.Nominal) || 0;
      if (nomBelanja <= 0 || !b.IDProyek) return;

      const rawKet = (b.Keterangan || '') + ' ' + (b.Uraian || '');

      // Lewati barang yang diambil dari persediaan (tidak masuk ke Arus Kas)
      if (b.SumberBarang === 'persediaan' || rawKet.includes('[SUMBER:PERSEDIAAN]') || rawKet.includes('[PERSEDIAAN:')) {
        return;
      }

      const matchKas = rawKet.match(/\[KAS:([^\]]+)\]/);
      const ketTanpaTag = rawKet
        .replace(/\[KAS:[^\]]+\]/g, '')
        .replace(/\[BELANJA:[^\]]+\]/g, '')
        .replace(/\[PROYEK:[^\]]+\]/g, '')
        .trim();
      const deskripsiBersih = ketTanpaTag || b.KategoriKebutuhan || 'Material Proyek';
      const katVal = b.KategoriKebutuhan || b.Kategori || 'Material Proyek';
      const tglVal = b.Tanggal;

      if (matchKas) {
        const idKas = matchKas[1];
        if (validKasMap.has(idKas)) {
          // Kas ada. Pastikan ArusKas memiliki nominal, tanggal, dan tag yang sinkron
          const kasObj = validKasMap.get(idKas);
          let perbaruiKas = false;
          let newKet = kasObj.Keterangan || '';
          if (!newKet.includes(`[BELANJA:${b.ID}]`)) {
            newKet += ` [BELANJA:${b.ID}]`;
            perbaruiKas = true;
          }
          if (!newKet.includes(`[PROYEK:${b.IDProyek}]`)) {
            newKet += ` [PROYEK:${b.IDProyek}]`;
            perbaruiKas = true;
          }
          if (kasObj.IDProyek !== b.IDProyek) {
            kasObj.IDProyek = b.IDProyek;
            perbaruiKas = true;
          }
          if (Number(kasObj.Nominal) !== nomBelanja) {
            kasObj.Nominal = nomBelanja;
            perbaruiKas = true;
          }
          if (!kasObj.JenisArusKas || !String(kasObj.JenisArusKas).toLowerCase().includes('keluar')) {
            kasObj.JenisArusKas = 'Pengeluaran (Belanja)';
            perbaruiKas = true;
          }
          if (perbaruiKas) {
            ubahData_('ArusKas', kasObj.ID, {
              JenisArusKas: kasObj.JenisArusKas || 'Pengeluaran (Belanja)',
              Keterangan: newKet.trim(),
              IDProyek: b.IDProyek,
              Nominal: nomBelanja,
              Tanggal: tglVal
            });
            kasObj.Keterangan = newKet.trim();
          }
        } else {
          // Kas dengan ID ini sudah tidak ada di ArusKas.
          // Cari kas pengeluaran untuk proyek ini dengan tanggal & nominal yang cocok
          const tglStr = String(tglVal || '').substring(0, 10);
          const matchKasPengganti = semuaKas.find(k => 
            String(k.JenisArusKas || '').includes('Pengeluaran') &&
            k.IDProyek === b.IDProyek &&
            Number(k.Nominal) === nomBelanja &&
            String(k.Tanggal || '').substring(0, 10) === tglStr &&
            !(k.Keterangan || '').includes('[BELANJA:')
          );

          if (matchKasPengganti) {
            const newKetKas = `${matchKasPengganti.Keterangan || deskripsiBersih} [PROYEK:${b.IDProyek}] [BELANJA:${b.ID}]`.trim();
            ubahData_('ArusKas', matchKasPengganti.ID, { Keterangan: newKetKas });
            matchKasPengganti.Keterangan = newKetKas;
            ubahData_('DataBelanjaProyek', b.ID, {
              Keterangan: `${deskripsiBersih} [KAS:${matchKasPengganti.ID}]`,
              Uraian: `${deskripsiBersih} [KAS:${matchKasPengganti.ID}]`
            });
          } else {
            // Kas tidak ditemukan karena sudah dihapus pengguna. Bersihkan tag kas lama agar tidak menunjuk ID fiktif
            ubahData_('DataBelanjaProyek', b.ID, {
              Keterangan: deskripsiBersih,
              Uraian: deskripsiBersih
            });
          }
        }
      } else {
        // Belanja belum punya tag [KAS:ID]
        // Cek apakah ada ArusKas yang memiliki tag [BELANJA:${b.ID}]
        const tagBelanja = `[BELANJA:${b.ID}]`;
        let matchKas = semuaKas.find(k => (k.Keterangan || '').includes(tagBelanja));

        if (!matchKas) {
          // Cari kas pengeluaran dengan IDProyek, tanggal & nominal sama yang belum tertaut
          const tglStr = String(tglVal || '').substring(0, 10);
          matchKas = semuaKas.find(k => 
            String(k.JenisArusKas || '').includes('Pengeluaran') &&
            k.IDProyek === b.IDProyek &&
            Number(k.Nominal) === nomBelanja &&
            String(k.Tanggal || '').substring(0, 10) === tglStr &&
            !(k.Keterangan || '').includes('[BELANJA:')
          );
        }

        if (matchKas) {
          const newKetKas = `${matchKas.Keterangan || deskripsiBersih} [PROYEK:${b.IDProyek}] [BELANJA:${b.ID}]`.trim();
          ubahData_('ArusKas', matchKas.ID, { Keterangan: newKetKas });
          matchKas.Keterangan = newKetKas;
          ubahData_('DataBelanjaProyek', b.ID, {
            Keterangan: `${deskripsiBersih} [KAS:${matchKas.ID}]`,
            Uraian: `${deskripsiBersih} [KAS:${matchKas.ID}]`
          });
        } else {
          // Tidak ada kas yang cocok. Jangan buat baru agar kas yang sengaja dihapus tidak muncul kembali
        }
      }
    });

    // 2. Rekonsiliasi dari ArusKas (Pengeluaran dengan IDProyek) -> DataBelanjaProyek
    const belanjaSegar = bacaSheet_('DataBelanjaProyek') || [];
    const belanjaKasSet = new Set();
    belanjaSegar.forEach(b => {
      const m = ((b.Keterangan || '') + ' ' + (b.Uraian || '')).match(/\[KAS:([^\]]+)\]/);
      if (m) belanjaKasSet.add(m[1]);
    });

    semuaKas.forEach(k => {
      const jenisK = String(k.JenisArusKas || '');
      if (!jenisK.includes('Pengeluaran') || !k.IDProyek) return;

      const tagKas = `[KAS:${k.ID}]`;
      const matchBelanja = (k.Keterangan || '').match(/\[BELANJA:([^\]]+)\]/);
      const idBelanja = matchBelanja ? matchBelanja[1] : null;

      const adaDiBelanja = idBelanja 
        ? belanjaSegar.some(b => b.ID === idBelanja)
        : belanjaKasSet.has(String(k.ID));

      if (!adaDiBelanja) {
        // Belanja sudah tidak ada / sengaja dihapus. Jangan buat ulang, cukup bersihkan tag belanja dari kas jika ada
        if (matchBelanja) {
          const newKetKas = (k.Keterangan || '').replace(matchBelanja[0], '').trim();
          ubahData_('ArusKas', k.ID, { Keterangan: newKetKas });
        }
      }
    });

  } catch(errRekon) {
    console.error('Error saat rekonsiliasi sinkron belanja & arus kas:', errRekon);
  }
}

function getBelanjaProyek(token, idProyek) {
  return respon(() => {
    cekSesi(token);

    // Rekonsiliasi sinkronisasi dua arah otomatis
    // Rekonsiliasi diabaikan saat read query untuk kecepatan maksimal

    const semua = bacaSheet_('DataBelanjaProyek') || [];
    const filtered = idProyek ? (semua || []).filter(b => b.IDProyek === idProyek) : (semua || []);

    const hasilBersih = [];
    filtered.forEach(b => {
      const nom = Number(b.Nominal) || 0;
      const rawKet = ((b.Keterangan || '') + ' ' + (b.Uraian || '')).replace(/\[[^\]]+\]/g, '').trim();
      const rawKat = (b.KategoriKebutuhan || b.Kategori || '').replace(/-/g, '').trim();

      // Hanya buang baris kosong korup yang nominalnya <= 0 tanpa keterangan & kategori
      if (nom <= 0 && (!rawKet || rawKet === '-') && (!rawKat || rawKat === '-')) {
        try { hapusData_('DataBelanjaProyek', b.ID); } catch(e){}
        return;
      }

      let kat = b.KategoriKebutuhan || b.KategoriItem || b.Kategori || b.Kebutuhan || '';
      if (!kat || kat === '-') kat = 'Material Proyek';
      b.KategoriKebutuhan = kat;

      let ket = (b.Keterangan || b.Uraian || b.Deskripsi || '').replace(/\[KAS:[^\]]+\]/g, '').replace(/\[BELANJA:[^\]]+\]/g, '').replace(/\[PROYEK:[^\]]+\]/g, '').trim();
      if (!ket || ket === '-') ket = 'Operasional Proyek';
      b.Keterangan = ket;

      hasilBersih.push(b);
    });

    return urutkanTerbaru_(hasilBersih, 'Tanggal');
  });
}

function simpanBelanjaProyek(token, data) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);
    if (!data.IDProyek) throw new Error("ID Proyek wajib ada");
    data.Nominal = parseNominal_(data.Nominal);
    if (data.Jumlah) data.Jumlah = parseNominal_(data.Jumlah);
    if (data.HargaSatuan) data.HargaSatuan = parseNominal_(data.HargaSatuan);
    if (isNaN(data.Nominal) || data.Nominal <= 0 || !data.Tanggal) throw new Error("Tanggal dan nominal belanja wajib diisi");

    const katVal = data.KategoriKebutuhan || data.Kategori || 'Material Proyek';
    const nomVal = data.Nominal;
    const tglVal = data.Tanggal;
    const isAmbilPersediaan = data.SumberBarang === 'persediaan' || Boolean(data.IDPersediaan);
    const idPrd = data.IDPersediaan || null;
    const jmlVal = parseNominal_(data.Jumlah) || (isAmbilPersediaan ? 1 : 0);
    const rawHargaSatuan = parseNominal_(data.HargaSatuan);
    const hargaSatuanVal = rawHargaSatuan > 0 ? rawHargaSatuan : (jmlVal > 0 ? Number((nomVal / jmlVal).toFixed(2)) : nomVal);

    let ketVal = (data.Keterangan || data.Uraian || '')
      .replace(/\[KAS:[^\]]+\]/g, '')
      .replace(/\[BELANJA:[^\]]+\]/g, '')
      .replace(/\[PROYEK:[^\]]+\]/g, '')
      .replace(/\[SUMBER:[^\]]+\]/g, '')
      .replace(/\[PERSEDIAAN:[^\]]+\]/g, '')
      .trim();

    // 1. Simpan atau perbarui data di DataBelanjaProyek
    let idBelanja = data.ID;
    let existingBelanja = null;
    if (idBelanja) {
      const belanjaList = bacaSheet_('DataBelanjaProyek') || [];
      existingBelanja = belanjaList.find(b => b.ID === idBelanja);
    }

    // Jika sebelumnya pernah mengambil persediaan, kembalikan stok lama sebelum potong stok baru
    if (existingBelanja) {
      const oldRawKet = (existingBelanja.Keterangan || '') + ' ' + (existingBelanja.Uraian || '');
      const oldMatchPrd = (existingBelanja.IDPersediaan) ? existingBelanja.IDPersediaan : (oldRawKet.match(/\[PERSEDIAAN:([^\]]+)\]/) || [])[1];
      const oldJml = Number(existingBelanja.Jumlah) || 0;
      if (oldMatchPrd && oldJml > 0) {
        try {
          const prdList = bacaSheet_('DataPersediaan') || [];
          const prdTarget = prdList.find(p => p.ID === oldMatchPrd);
          if (prdTarget) {
            const stokBalik = Math.max(0, Number(((Number(prdTarget.Jumlah) || 0) + oldJml).toFixed(4)));
            const hrg = Number(prdTarget.HargaSatuan) || 0;
            const statusStok = stokBalik <= 0 ? 'Habis' : (stokBalik <= 3 ? 'Menipis' : 'Tersedia');
            ubahData_('DataPersediaan', prdTarget.ID, {
              Jumlah: stokBalik,
              TotalNilai: stokBalik <= 0 ? 0 : Number((stokBalik * hrg).toFixed(2)),
              StatusStok: statusStok
            });
          }
        } catch(eBalik) {
          console.error("Gagal mengembalikan stok persediaan lama:", eBalik);
        }
      }
    }

    // Jika transaksi ini mengambil barang dari persediaan, potong stok persediaan
    if (isAmbilPersediaan && idPrd) {
      const prdList = bacaSheet_('DataPersediaan') || [];
      const prdTarget = prdList.find(p => p.ID === idPrd);
      if (!prdTarget) {
        throw new Error("Barang persediaan yang dipilih tidak ditemukan di database.");
      }
      const stokSekarang = Number(prdTarget.Jumlah) || 0;
      if (jmlVal > stokSekarang) {
        throw new Error(`Stok barang "${prdTarget.NamaBarang}" tidak mencukupi (Tersedia: ${stokSekarang} ${prdTarget.Satuan || 'Unit'}, Diminta: ${jmlVal}).`);
      }
      const sisaStok = Math.max(0, Number((stokSekarang - jmlVal).toFixed(4)));
      const hrg = Number(prdTarget.HargaSatuan) || 0;
      const statusStok = sisaStok <= 0 ? 'Habis' : (sisaStok <= 3 ? 'Menipis' : 'Tersedia');
      ubahData_('DataPersediaan', prdTarget.ID, {
        Jumlah: sisaStok,
        TotalNilai: sisaStok <= 0 ? 0 : Number((sisaStok * hrg).toFixed(2)),
        StatusStok: statusStok
      });
    }

    let idKasTerkait = null;
    if (existingBelanja) {
      const rawKet = (existingBelanja.Keterangan || '') + ' ' + (existingBelanja.Uraian || '');
      const matchKas = rawKet.match(/\[KAS:([^\]]+)\]/);
      if (matchKas) {
        idKasTerkait = matchKas[1];
      }
    }

    // Susun tag keterangan
    let tagTambahan = '';
    if (isAmbilPersediaan) {
      tagTambahan += ' [SUMBER:PERSEDIAAN]';
      if (idPrd) tagTambahan += ` [PERSEDIAAN:${idPrd}]`;
    }

    const payloadBelanja = {
      IDProyek: data.IDProyek,
      Tanggal: tglVal,
      KategoriKebutuhan: katVal,
      Nominal: nomVal,
      Jumlah: jmlVal,
      HargaSatuan: hargaSatuanVal,
      IDPersediaan: idPrd || '',
      SumberBarang: isAmbilPersediaan ? 'persediaan' : 'kas',
      Kategori: katVal
    };

    let resBelanja;
    if (idBelanja) {
      payloadBelanja.Keterangan = (ketVal + tagTambahan + (idKasTerkait && !isAmbilPersediaan ? ` [KAS:${idKasTerkait}]` : '')).trim();
      payloadBelanja.Uraian = payloadBelanja.Keterangan;
      resBelanja = ubahData_('DataBelanjaProyek', idBelanja, payloadBelanja);
    } else {
      payloadBelanja.Keterangan = (ketVal + tagTambahan).trim();
      payloadBelanja.Uraian = payloadBelanja.Keterangan;
      resBelanja = tambahData_('DataBelanjaProyek', payloadBelanja);
      idBelanja = resBelanja.ID;
    }

    // 2. Sinkronisasi dua arah ke ArusKas:
    // HANYA JIKA BUKAN DARI PERSEDIAAN! Barang dari persediaan TIDAK MASUK KE ARUS KAS.
    if (isAmbilPersediaan) {
      // Jika sebelumnya pernah dibuatkan transaksi Arus Kas (misal diubah dari non-persediaan ke persediaan), hapus kas tersebut
      if (idKasTerkait) {
        try { hapusData_('ArusKas', idKasTerkait); } catch(eKasHapus){}
      }
      try {
        const semuaKas = bacaSheet_('ArusKas') || [];
        const tagBelanja = `[BELANJA:${idBelanja}]`;
        semuaKas.forEach(k => {
          if ((k.Keterangan || '').includes(tagBelanja)) {
            hapusData_('ArusKas', k.ID);
          }
        });
      } catch(eKasBersih){}
    } else {
      try {
        const semuaKas = bacaSheet_('ArusKas') || [];
        const tagBelanja = `[BELANJA:${idBelanja}]`;
        const tagProyek = `[PROYEK:${data.IDProyek}]`;

        let kasTerkait = null;
        if (idKasTerkait) {
          kasTerkait = semuaKas.find(k => k.ID === idKasTerkait);
        }
        if (!kasTerkait) {
          kasTerkait = semuaKas.find(k => (k.Keterangan || '').includes(tagBelanja));
        }

        const uraianKas = `${ketVal || katVal} ${tagProyek} ${tagBelanja}`.trim();

        if (kasTerkait) {
          ubahData_('ArusKas', kasTerkait.ID, {
            Tanggal: tglVal,
            JenisArusKas: 'Pengeluaran (Belanja)',
            KategoriTransaksi: 'Biaya Proyek & Operasional',
            KategoriItem: katVal,
            IDProyek: data.IDProyek,
            Nominal: nomVal,
            Jumlah: jmlVal,
            HargaSatuan: hargaSatuanVal,
            Keterangan: uraianKas
          });
          idKasTerkait = kasTerkait.ID;
        } else {
          const kasBaru = tambahData_('ArusKas', {
            Tanggal: tglVal,
            JenisArusKas: 'Pengeluaran (Belanja)',
            KategoriTransaksi: 'Biaya Proyek & Operasional',
            KategoriItem: katVal,
            IDProyek: data.IDProyek,
            Nominal: nomVal,
            Jumlah: jmlVal,
            HargaSatuan: hargaSatuanVal,
            Keterangan: uraianKas
          });
          idKasTerkait = kasBaru.ID;
        }

        // Pastikan DataBelanjaProyek memiliki tag [KAS:idKasTerkait]
        if (idKasTerkait) {
          const uraianBelanjaFinal = `${ketVal || katVal} [KAS:${idKasTerkait}]`.trim();
          ubahData_('DataBelanjaProyek', idBelanja, {
            Keterangan: uraianBelanjaFinal,
            Uraian: uraianBelanjaFinal
          });
        }
      } catch(errKas) {
        console.error('Gagal sinkron belanja proyek ke ArusKas:', errKas);
      }
    }

    try { sinkronPajakProyekLunas_(); } catch(e){}
    try { sinkronisasiDividenProyekLunas_(); } catch(e){}
    try { sinkronInvoiceProyekSelesai_(); } catch(e){}
    bersihkanCacheSheet_('DataBelanjaProyek');
    bersihkanCacheSheet_('ArusKas');
    bersihkanCacheSheet_('DataProyek');
    bersihkanCacheSheet_('DataPersediaan');
    bersihkanCacheSheet_('DataPajak');
    bersihkanCacheSheet_('DataInvoice');
    bersihkanCacheSheet_('PembagianKeuntungan');
    return resBelanja;
  });
}

function hapusBelanjaProyekBackend(token, id) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);

    // 1. Jika belanja berasal dari persediaan, kembalikan stok persediaan
    try {
      const belanjaList = bacaSheet_('DataBelanjaProyek') || [];
      const targetB = (belanjaList || []).find(b => b.ID === id);
      if (targetB) {
        const rawKet = (targetB.Uraian || '') + ' ' + (targetB.Keterangan || '');
        const idPrd = (targetB.IDPersediaan) ? targetB.IDPersediaan : (rawKet.match(/\[PERSEDIAAN:([^\]]+)\]/) || [])[1];
        const jmlB = Number(targetB.Jumlah) || 0;
        if (idPrd && jmlB > 0) {
          const prdList = bacaSheet_('DataPersediaan') || [];
          const prdTarget = prdList.find(p => p.ID === idPrd);
          if (prdTarget) {
            const stokBalik = (Number(prdTarget.Jumlah) || 0) + jmlB;
            const hrg = Number(prdTarget.HargaSatuan) || 0;
            const statusStok = stokBalik <= 0 ? 'Habis' : (stokBalik <= 3 ? 'Menipis' : 'Tersedia');
            ubahData_('DataPersediaan', prdTarget.ID, {
              Jumlah: stokBalik,
              TotalNilai: stokBalik * hrg,
              StatusStok: statusStok
            });
          }
        }
      }
    } catch(eStok){}

    // 2. Hapus juga transaksi kas terkait (baik via tag [KAS:ID] maupun [BELANJA:ID])
    try {
      const belanjaList = bacaSheet_('DataBelanjaProyek') || [];
      const targetB = (belanjaList || []).find(b => b.ID === id);
      const tagBelanja = `[BELANJA:${id}]`;

      const semuaKas = bacaSheet_('ArusKas') || [];
      semuaKas.forEach(k => {
        if ((k.Keterangan || '').includes(tagBelanja)) {
          hapusData_('ArusKas', k.ID);
        }
      });

      if (targetB) {
        const ket = (targetB.Uraian || '') + ' ' + (targetB.Keterangan || '');
        const matchKas = ket.match(/\[KAS:([^\]]+)\]/);
        if (matchKas) {
          hapusData_('ArusKas', matchKas[1]);
        }
      }
    } catch(e){}

    const res = hapusData_('DataBelanjaProyek', id);
    try { sinkronPajakProyekLunas_(); } catch(e){}
    try { sinkronisasiDividenProyekLunas_(); } catch(e){}
    try { sinkronInvoiceProyekSelesai_(); } catch(e){}
    bersihkanCacheSheet_('DataBelanjaProyek');
    bersihkanCacheSheet_('ArusKas');
    bersihkanCacheSheet_('DataProyek');
    bersihkanCacheSheet_('DataPersediaan');
    bersihkanCacheSheet_('DataPajak');
    bersihkanCacheSheet_('DataInvoice');
    bersihkanCacheSheet_('PembagianKeuntungan');
    return res;
  });
}
// ===== AKHIR BLOK: M6_PROYEK =====