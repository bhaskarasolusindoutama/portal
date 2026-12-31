// ===== BLOK: DATA_PUBLIK =====
function muatDataPublik() {
  return respon(() => {
    const web = bacaSheet_('PengaturanWeb');
    const semuaProyek = bacaSheet_('DataProyek');
    const proyek = (semuaProyek || []).filter(p => {
      return p.TampilLandingPage === true || p.TampilLandingPage === 'true' || p.TampilLandingPage === 'Ya' || p.Bintang === true || p.Bintang === 'Ya';
    });
    return {
      pengaturan: web.length > 0 ? web[0] : null,
      portofolio: proyek
    };
  });
}
// ===== AKHIR BLOK: DATA_PUBLIK =====

// ===== BLOK: DASHBOARD =====
function muatAwal(token) {
  return respon(() => {
    const user = cekSesi(token);
    const isAdmin = (user.role === 'Admin Utama' || user.role === 'User Admin');

    // Membaca data kas & pembukuan dengan performa tinggi (sinkronisasi berat dijalankan saat mutasi simpan/hapus)
    const arusKas = bacaSheet_('ArusKas');
    const proyek = bacaSheet_('DataProyek');
    const modal = bacaSheet_('PencatatanModal');
    const pajak = bacaSheet_('DataPajak');
    const sekutuPasif = bacaSheet_('DataSekutuPasif');
    const sekutuAktif = bacaSheet_('DataSekutuAktif');
    const dividen = bacaSheet_('PembagianKeuntungan');
    const belanjaProyek = bacaSheet_('DataBelanjaProyek');
    const invoice = bacaSheet_('DataInvoice');
    const aset = bacaSheet_('DataAset');
    const persediaan = bacaSheet_('DataPersediaan');
    const penarikanDividen = bacaSheet_('PenarikanDividen');

    // Hitung total belanja khusus per proyek dari sheet mandiri DataBelanjaProyek
    const belanjaPerProyek = {};
    (belanjaProyek || []).forEach(b => {
      const idP = b.IDProyek;
      if (idP) {
        belanjaPerProyek[idP] = (belanjaPerProyek[idP] || 0) + (Number(b.Nominal) || 0);
      }
    });

    let totalKasMasuk = 0;
    let totalPemasukanNonModal = 0;
    let totalKasKeluar = 0;
    let totalBebanOperasional = 0;
    const syncedKasBelanjaSet = new Set();

    (arusKas || []).forEach(t => {
      const nom = Number(t.Nominal) || 0;
      const j = String(t.JenisArusKas || '').toLowerCase();
      const kt = String(t.KategoriTransaksi || '').toLowerCase();
      const item = String(t.KategoriItem || '').toLowerCase();
      const ket = String(t.Keterangan || '');
      const ketLow = ket.toLowerCase();

      const mBelanja = ket.match(/\[BELANJA:([^\]]+)\]/);
      if (mBelanja) syncedKasBelanjaSet.add(mBelanja[1]);

      const isMasuk = j.includes('masuk') || kt.includes('pendapatan') || kt.includes('penerimaan');
      const isKeluar = j.includes('keluar') || j.includes('belanja') || j.includes('biaya') || kt.includes('pengeluaran') || kt.includes('biaya') || kt.includes('beban');

      if (isMasuk) {
        totalKasMasuk += nom;
        const isModalMasuk = kt.includes('modal') || ketLow.includes('setoran modal') || ketLow.includes('[modal:');
        if (!isModalMasuk) {
          totalPemasukanNonModal += nom;
        }
      } else if (isKeluar || !isMasuk) {
        totalKasKeluar += nom;
        const isBelanjaProyek = t.IDProyek || kt.includes('belanja proyek') || ketLow.includes('[belanja:') || ketLow.includes('[proyek:');
        const isPersediaan = kt.includes('persediaan') || item.includes('persediaan') || ketLow.includes('[persediaan:');
        const isAset = kt.includes('aset') || item.includes('aset') || ketLow.includes('[aset:');
        const isPajak = kt.includes('pajak') || kt.includes('legalitas') || item.includes('pajak') || ketLow.includes('[pajak:');
        const isDividenModal = kt.includes('modal') || kt.includes('dividen') || item.includes('dividen') || ketLow.includes('[penarikan_dividen:');

        if (!(isBelanjaProyek || isPersediaan || isAset || isPajak || isDividenModal)) {
          const isOps = kt.includes('operasional') || kt.includes('administrasi') || kt.includes('kantor') ||
            kt.includes('lain-lain') || j.includes('keluar') || j.includes('biaya');
          if (isOps) totalBebanOperasional += nom;
        }
      }
    });

    // Safety net: Pastikan jika ada Belanja Proyek (non-persediaan) yang belum tersinkron ke ArusKas,
    // tetap terhitung ke totalKasKeluar dan grafik kas dashboard agar angka riil selalu sinkron.
    const belanjaTambahanDashboard = [];
    (belanjaProyek || []).forEach(b => {
      const nom = Number(b.Nominal) || 0;
      if (nom <= 0) return;
      const rawKet = (b.Keterangan || '') + ' ' + (b.Uraian || '');
      if (b.SumberBarang === 'persediaan' || rawKet.includes('[SUMBER:PERSEDIAAN]') || rawKet.includes('[PERSEDIAAN:')) {
        return;
      }
      const matchKas = rawKet.match(/\[KAS:([^\]]+)\]/);
      const idKas = matchKas ? matchKas[1] : null;
      const adaDiKas = (idKas && (arusKas || []).some(k => k.ID === idKas)) || (b.ID && syncedKasBelanjaSet.has(b.ID));

      if (!adaDiKas) {
        totalKasKeluar += nom;
        belanjaTambahanDashboard.push({
          Tanggal: formatTglISO_(b.Tanggal || b.Dibuat),
          JenisArusKas: 'Pengeluaran (Belanja)',
          Nominal: nom
        });
      }
    });

    let totalSetoran = 0;
    let totalPenarikan = 0;
    modal.forEach(m => {
      if (m.JenisTransaksi === 'Setoran Modal') totalSetoran += Number(m.Nominal);
      else totalPenarikan += Number(m.Nominal);
    });

    let totalPajak = 0;
    let totalPajakBelumBayar = 0;
    let totalPajakSudahBayar = 0;
    let countPajakBelumBayar = 0;
    let countPajakSudahBayar = 0;

    (pajak || []).forEach(pj => {
      const nom = Number(pj.Nominal) || 0;
      totalPajak += nom;
      const st = String(pj.StatusPembayaran || '').toLowerCase();
      if (st.includes('lunas') || st.includes('sudah')) {
        totalPajakSudahBayar += nom;
        countPajakSudahBayar++;
      } else {
        totalPajakBelumBayar += nom;
        countPajakBelumBayar++;
      }
    });

    // Hitung akumulasi Laba murni dari Proyek (bukan dari modal sekutu)
    let totalNilaiKontrakProyek = 0;
    let totalNilaiKontrakAktif = 0;
    let totalBelanjaSemuaProyek = 0;
    let totalLabaProyek = 0;
    let totalLabaProyekLunas = 0;
    let countProyekLunas = 0;
    let countProyekPerencanaan = 0;

    (proyek || []).forEach(p => {
      if (p.Status !== 'Dibatalkan') {
        const k = Number(p.NilaiKontrak) || 0;
        const b = Number(belanjaPerProyek[p.ID]) || 0;
        const labaP = k - b;
        totalNilaiKontrakProyek += k;
        totalBelanjaSemuaProyek += b;
        totalLabaProyek += labaP;
        if (p.Status === 'Perencanaan') countProyekPerencanaan++;
        if (p.Status === 'Lunas') {
          totalLabaProyekLunas += Math.max(0, labaP);
          countProyekLunas++;
        } else {
          totalNilaiKontrakAktif += k;
        }
      }
    });

    // Hitung Piutang Invoice belum lunas
    let totalPiutangInvoice = 0;
    let countInvoiceBelumLunas = 0;
    (invoice || []).forEach(inv => {
      const st = String(inv.Status || '').toLowerCase();
      if (st !== 'lunas' && st !== 'dibatalkan') {
        totalPiutangInvoice += Number(inv.TotalTagihan) || 0;
        countInvoiceBelumLunas++;
      }
    });

    // Hitung Kekayaan Aset & Persediaan Barang
    sinkronStokHabisPersediaan_(persediaan);
    let totalNilaiAset = 0;
    (aset || []).forEach(a => { totalNilaiAset += Number(a.HargaPerolehan) || 0; });
    const countAset = (aset || []).length;

    let totalNilaiPersediaan = 0;
    (persediaan || []).forEach(pr => { totalNilaiPersediaan += Number(pr.TotalNilai) || 0; });
    const countPersediaan = (persediaan || []).length;
    const totalKekayaanAsetStok = totalNilaiAset + totalNilaiPersediaan;

    // Hitung Dividen Sekutu Belum Ditarik & Akumulasi Cadangan Operasional CV 20%
    let totalHakDividenSekutu = 0;
    let totalCadanganOperasional20 = 0;
    (dividen || []).forEach(d => {
      const jenis = String(d.JenisKeuntungan || '').toLowerCase();
      const nomDiv = Number(d.NominalBagian) || 0;
      if (d.IDSekutu === 'OPERASIONAL_CV' || jenis.includes('operasional')) {
        totalCadanganOperasional20 += nomDiv;
      } else {
        totalHakDividenSekutu += nomDiv;
      }
    });
    const sisaCadanganOperasional = totalCadanganOperasional20 - totalBebanOperasional;

    let totalDividenDicairkan = 0;
    (penarikanDividen || []).forEach(pd => {
      const st = String(pd.Status || '');
      if (st !== 'Ditolak' && st !== 'Menunggu Persetujuan') {
        totalDividenDicairkan += Number(pd.Nominal) || 0;
      }
    });
    const sisaDividenBelumDitarik = Math.max(0, totalHakDividenSekutu - totalDividenDicairkan);

    const saldoKas = totalKasMasuk - totalKasKeluar;
    const kasBebas = saldoKas - totalPajakBelumBayar - sisaDividenBelumDitarik;
    const totalModal = totalSetoran - totalPenarikan;
    const sisaModalKerjaTunai = totalModal - totalKekayaanAsetStok;
    const totalDanaEkuitasCV = totalModal + sisaCadanganOperasional;
    const sisaDanaKerjaCV = totalDanaEkuitasCV - totalKekayaanAsetStok;

    // Laba bersih proyek dihitung murni dari proyek berstatus Lunas setelah dikurangi beban pajak
    // agar sinkron 100% antara Laba Bersih, Pajak (11%), dan Dividen
    const labaRugi = totalLabaProyek;
    const labaBersihSetelahPajak = Math.max(0, totalLabaProyekLunas - totalPajak);

    const proyekBerjalan = proyek.filter(p => p.Status === 'Berjalan').length;
    const proyekSelesai = proyek.filter(p => p.Status === 'Selesai' || p.Status === 'Lunas').length;

    // 5 Proyek terkini untuk ringkasan di dashboard (data terbaru di atas)
    const proyekTerkini = urutkanTerbaru_(proyek).slice(0, 5).map(p => {
      const nilaiK = Number(p.NilaiKontrak) || 0;
      const totalB = belanjaPerProyek[p.ID] || 0;
      return {
        ID: p.ID,
        NamaProyek: p.NamaProyek,
        Klien: p.Klien,
        NilaiKontrak: nilaiK,
        Status: p.Status,
        TotalBelanja: totalB,
        Laba: nilaiK - totalB
      };
    });

    // Hanya hitung sekutu pasif dan sekutu aktif resmi
    const jmlSekutu = (sekutuPasif || []).length + (sekutuAktif || []).length;

    // Ringkasan data arus kas untuk grafik tren rentang dinamis di dashboard
    // Menormalkan klasifikasi arus kas agar selaras 100% dengan totalKasMasuk & totalKasKeluar
    const dataKasDashboard = (arusKas || []).map(k => {
      const j = String(k.JenisArusKas || '').toLowerCase();
      const kt = String(k.KategoriTransaksi || '').toLowerCase();
      const isM = j.includes('masuk') || kt.includes('pendapatan') || kt.includes('penerimaan');
      return {
        Tanggal: formatTglISO_(k.Tanggal || k.Dibuat),
        JenisArusKas: isM ? 'Pemasukan' : 'Pengeluaran',
        KategoriTransaksi: k.KategoriTransaksi,
        Nominal: Number(k.Nominal) || 0
      };
    }).concat(belanjaTambahanDashboard);

    let daftarProposal = [];
    try {
      if (typeof ambilDaftarProposalTersortir_ === 'function') {
        daftarProposal = ambilDaftarProposalTersortir_(isAdmin);
      }
    } catch (eProp) {}

    return {
      role: user.role,
      nama: user.nama,
      ringkasan: {
        saldoKas, kasBebas, totalModal, sisaModalKerjaTunai, totalLabaProyek, totalLabaProyekLunas, countProyekLunas, countProyekPerencanaan,
        totalNilaiKontrakProyek, totalNilaiKontrakAktif, totalBelanjaSemuaProyek,
        labaRugi, totalPajak, labaBersihSetelahPajak, proyekBerjalan, proyekSelesai,
        totalKasMasuk, totalPemasukanNonModal, totalKasKeluar, totalBebanOperasional,
        totalPajakBelumBayar, totalPajakSudahBayar, countPajakBelumBayar, countPajakSudahBayar,
        totalPiutangInvoice, countInvoiceBelumLunas,
        totalNilaiAset, countAset, totalNilaiPersediaan, countPersediaan, totalKekayaanAsetStok,
        totalHakDividenSekutu, totalDividenDicairkan, sisaDividenBelumDitarik,
        totalCadanganOperasional20, sisaCadanganOperasional, totalDanaEkuitasCV, sisaDanaKerjaCV
      },
      counts: {
        sekutu: jmlSekutu,
        modal: (modal || []).length,
        dividen: (dividen || []).length,
        pajak: (pajak || []).length,
        proyek: (proyek || []).length,
        pengguna: (bacaSheet_('Pengguna') || []).length
      },
      proyekTerkini,
      pajakTerkini: urutkanTerbaru_(pajak, 'TanggalBayar').slice(0, 5),
      dataKasDashboard,
      daftarProposal
    };
  });
}
// ===== AKHIR BLOK: DASHBOARD =====

// ===== BLOK: M2_SEKUTU =====
// Sekutu Pasif (Kelompok Porsi 30%)
function getSekutuPasif(token) {
  return respon(() => {
    const user = cekSesi(token);
    return urutkanTerbaru_(bacaSheet_('DataSekutuPasif'));
  });
}
function simpanSekutuPasif(token, data) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);
    if (!data.NamaSekutu) throw new Error("Nama sekutu pasif wajib diisi");
    data.PersentaseBagiHasil = parseNominal_(data.PersentaseBagiHasil);
    const res = data.ID ? ubahData_('DataSekutuPasif', data.ID, data) : tambahData_('DataSekutuPasif', data);
    if (data.ID && data.NamaSekutu) {
      try {
        const penList = bacaSheet_('PenarikanDividen') || [];
        penList.forEach(pn => {
          if (pn.IDSekutu === data.ID && pn.NamaSekutu !== data.NamaSekutu) {
            ubahData_('PenarikanDividen', pn.ID, { NamaSekutu: data.NamaSekutu });
          }
        });
      } catch (ePen) {}
    }
    try { sinkronisasiPenggunaSekutu_(); } catch (e) { }
    try { sinkronisasiDividenProyekLunas_(); } catch (e) { }
    bersihkanCacheSheet_('DataSekutuPasif');
    bersihkanCacheSheet_('Pengguna');
    bersihkanCacheSheet_('PembagianKeuntungan');
    bersihkanCacheSheet_('PenarikanDividen');
    return res;
  });
}
function hapusSekutuPasif(token, id) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);

    // Hapus juga data modal dan dividen sekutu ini
    try {
      const modalList = bacaSheet_('PencatatanModal');
      (modalList || []).forEach(m => {
        if (m.IDSekutu === id) hapusData_('PencatatanModal', m.ID);
      });
      const divList = bacaSheet_('PembagianKeuntungan');
      (divList || []).forEach(d => {
        if (d.IDSekutu === id) hapusData_('PembagianKeuntungan', d.ID);
      });
      // Hapus akun pengguna yang terikat dengan sekutu ini
      const userList = bacaSheet_('Pengguna');
      (userList || []).forEach(u => {
        if (u.IDSekutu === id || u.IDSekutuPasif === id) hapusData_('Pengguna', u.ID);
      });
    } catch (e) { }

    const res = hapusData_('DataSekutuPasif', id);
    try { sinkronisasiDividenProyekLunas_(); } catch (e) { }
    return res;
  });
}

// Sekutu Aktif (Kelompok Porsi 50%: Pengelola, Komisaris, Pengawas)
function getSekutuAktif(token) {
  return respon(() => {
    const user = cekSesi(token);
    return urutkanTerbaru_(bacaSheet_('DataSekutuAktif'));
  });
}
function simpanSekutuAktif(token, data) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);
    if (!data.NamaSekutu) throw new Error("Nama sekutu aktif wajib diisi");
    data.PersentaseBagiHasil = parseNominal_(data.PersentaseBagiHasil);
    const res = data.ID ? ubahData_('DataSekutuAktif', data.ID, data) : tambahData_('DataSekutuAktif', data);
    if (data.ID && data.NamaSekutu) {
      try {
        const penList = bacaSheet_('PenarikanDividen') || [];
        penList.forEach(pn => {
          if (pn.IDSekutu === data.ID && pn.NamaSekutu !== data.NamaSekutu) {
            ubahData_('PenarikanDividen', pn.ID, { NamaSekutu: data.NamaSekutu });
          }
        });
      } catch (ePen) {}
    }
    try { sinkronisasiPenggunaSekutu_(); } catch (e) { }
    try { sinkronisasiDividenProyekLunas_(); } catch (e) { }
    bersihkanCacheSheet_('DataSekutuAktif');
    bersihkanCacheSheet_('Pengguna');
    bersihkanCacheSheet_('PembagianKeuntungan');
    bersihkanCacheSheet_('PenarikanDividen');
    return res;
  });
}
function hapusSekutuAktif(token, id) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);

    // Hapus juga data modal dan dividen sekutu ini
    try {
      const modalList = bacaSheet_('PencatatanModal');
      (modalList || []).forEach(m => {
        if (m.IDSekutu === id) hapusData_('PencatatanModal', m.ID);
      });
      const divList = bacaSheet_('PembagianKeuntungan');
      (divList || []).forEach(d => {
        if (d.IDSekutu === id) hapusData_('PembagianKeuntungan', d.ID);
      });
      // Hapus akun pengguna yang terikat dengan sekutu ini
      const userList = bacaSheet_('Pengguna');
      (userList || []).forEach(u => {
        if (u.IDSekutu === id || u.IDSekutuAktif === id) hapusData_('Pengguna', u.ID);
      });
    } catch (e) { }

    const res = hapusData_('DataSekutuAktif', id);
    try { sinkronisasiDividenProyekLunas_(); } catch (e) { }
    return res;
  });
}

// Mengambil seluruh sekutu (Pasif + Aktif) untuk dropdown modal dan dividen
function getSemuaSekutu(token) {
  return respon(() => {
    const user = cekSesi(token);
    const isAdmin = (user.role === 'Admin Utama' || user.role === 'User Admin');
    const pasif = (bacaSheet_('DataSekutuPasif') || []).map(s => Object.assign({}, s, { Kelompok: 'Sekutu Pasif (30%)', PorsiGrup: 30 }));
    const aktif = (bacaSheet_('DataSekutuAktif') || []).map(s => Object.assign({}, s, { Kelompok: 'Sekutu Aktif (50%)', PorsiGrup: 50 }));

    // Gabungkan dan hindari duplikat ID
    const map = {};
    [...pasif, ...aktif].forEach(item => {
      if (item && item.ID && !map[item.ID]) {
        map[item.ID] = item;
      }
    });
    let list = Object.values(map);
    if (!isAdmin) {
      const idMilik = dapatkanIdSekutuUser_(user.id, user.username, user.nama);
      list = list.filter(s => s.ID === idMilik || String(s.NamaSekutu).toLowerCase().trim() === String(user.nama).toLowerCase().trim());
    }
    return urutkanTerbaru_(list);
  });
}

function getSekutu(token) { return getSemuaSekutu(token); }
// ===== AKHIR BLOK: M2_SEKUTU =====

// ===== BLOK: M8_WEB =====
function getPengaturanWeb(token) {
  return respon(() => {
    const user = cekSesi(token);
    return bacaSheet_('PengaturanWeb');
  });
}
function simpanPengaturanWeb(token, data) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);
    return data.ID ? ubahData_('PengaturanWeb', data.ID, data) : tambahData_('PengaturanWeb', data);
  });
}
// ===== AKHIR BLOK: M8_WEB =====

// ==========================================
// BLOK: M10_ASET (Manajemen Aset & Inventaris)
// ==========================================
function getAset(token) {
  return respon(() => {
    const user = cekSesi(token);
    return urutkanTerbaru_(bacaSheet_('DataAset'), 'TanggalPerolehan');
  });
}

function simpanAset(token, data) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);
    if (!data.NamaAset) throw new Error("Nama aset / inventaris wajib diisi");

    dapatkanAtauBuatSheet_('DataAset');
    dapatkanAtauBuatSheet_('ArusKas');

    const existingList = bacaSheet_('DataAset') || [];
    let kodeAset = data.KodeAset ? String(data.KodeAset).trim() : '';
    if (!kodeAset) {
      const thn = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy");
      let maxNo = 0;
      existingList.forEach(r => {
        const raw = String(r.KodeAset || '');
        const m = raw.match(/AST-\d{4}-(\d+)/i) || raw.match(/AST-(\d+)/i);
        if (m) {
          const num = parseInt(m[1], 10);
          if (!isNaN(num) && num > maxNo) maxNo = num;
        }
      });
      kodeAset = "AST-" + thn + "-" + String(maxNo + 1).padStart(3, '0');
    }

    const tglVal = data.TanggalPerolehan || Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");
    const hargaVal = parseNominal_(data.HargaPerolehan);
    const oldAset = data.ID ? existingList.find(a => a.ID === data.ID) : null;
    let ketAset = data.Keterangan || '';

    // Pertahankan tag [KAS:ID] jika sebelumnya sudah terhubung ke Arus Kas
    if (oldAset && oldAset.Keterangan) {
      const oldKasMatch = oldAset.Keterangan.match(/\[KAS:[^\]]+\]/);
      if (oldKasMatch && !ketAset.includes(oldKasMatch[0])) {
        ketAset = (ketAset ? ketAset + ' ' : '') + oldKasMatch[0];
      }
    }

    const payload = {
      KodeAset: kodeAset,
      NamaAset: data.NamaAset,
      KategoriAset: data.KategoriAset || 'Lain-lain',
      TanggalPerolehan: tglVal,
      HargaPerolehan: hargaVal,
      Kondisi: data.Kondisi || 'Baik',
      StatusAset: data.StatusAset || 'Aktif Digunakan',
      Lokasi: data.Lokasi || '',
      PenanggungJawab: data.PenanggungJawab || '',
      NomorSeri: data.NomorSeri || '',
      Keterangan: ketAset
    };

    let res = null;
    let asetID = data.ID;

    if (asetID) {
      // 1. Update data aset
      res = ubahData_('DataAset', asetID, payload);

      // 2. Sinkronisasi ke Arus Kas (2 arah)
      try {
        const arusKasList = bacaSheet_('ArusKas') || [];
        const tagAset = `[ASET:${asetID}]`;
        let matchKas = arusKasList.find(k => (k.Keterangan || '').includes(tagAset));

        if (!matchKas && payload.Keterangan) {
          const mKasId = payload.Keterangan.match(/\[KAS:([^\]]+)\]/);
          if (mKasId) {
            matchKas = arusKasList.find(k => k.ID === mKasId[1]);
          }
        }

        if (hargaVal > 0) {
          const ketKas = `Pengadaan Aset: ${payload.NamaAset} (${kodeAset}) ${tagAset}`;
          if (matchKas) {
            ubahData_('ArusKas', matchKas.ID, {
              Tanggal: tglVal,
              Nominal: hargaVal,
              Jumlah: 1,
              HargaSatuan: hargaVal,
              KategoriTransaksi: 'Pengadaan Aset & Inventaris',
              KategoriItem: payload.KategoriAset,
              Keterangan: (matchKas.Keterangan && matchKas.Keterangan.includes(tagAset)) ? ketKas : `${(matchKas.Keterangan || '').trim()} ${tagAset}`.trim()
            });
            if (!payload.Keterangan.includes(`[KAS:${matchKas.ID}]`)) {
              const newKet = (payload.Keterangan ? payload.Keterangan + ' ' : '') + `[KAS:${matchKas.ID}]`;
              ubahData_('DataAset', asetID, { Keterangan: newKet });
              res.Keterangan = newKet;
            }
          } else {
            const newKas = tambahData_('ArusKas', {
              Tanggal: tglVal,
              JenisArusKas: 'Pengeluaran (Belanja)',
              KategoriTransaksi: 'Pengadaan Aset & Inventaris',
              KategoriItem: payload.KategoriAset,
              Nominal: hargaVal,
              Jumlah: 1,
              HargaSatuan: hargaVal,
              Keterangan: ketKas
            });
            const newKet = (payload.Keterangan ? payload.Keterangan + ' ' : '') + `[KAS:${newKas.ID}]`;
            ubahData_('DataAset', asetID, { Keterangan: newKet });
            res.Keterangan = newKet;
          }
        } else if (matchKas && hargaVal <= 0) {
          hapusData_('ArusKas', matchKas.ID);
        }
      } catch (errKas) {
        console.error('Gagal sinkron kas pada edit aset:', errKas);
      }
    } else {
      // 1. Buat data aset baru
      res = tambahData_('DataAset', payload);
      asetID = res.ID;

      // 2. Buat transaksi pengeluaran di Arus Kas jika HargaPerolehan > 0
      if (hargaVal > 0) {
        try {
          const tagAset = `[ASET:${asetID}]`;
          const ketKas = `Pengadaan Aset: ${payload.NamaAset} (${kodeAset}) ${tagAset}`;
          const newKas = tambahData_('ArusKas', {
            Tanggal: tglVal,
            JenisArusKas: 'Pengeluaran (Belanja)',
            KategoriTransaksi: 'Pengadaan Aset & Inventaris',
            KategoriItem: payload.KategoriAset,
            Nominal: hargaVal,
            Jumlah: 1,
            HargaSatuan: hargaVal,
            Keterangan: ketKas
          });
          const newKet = (payload.Keterangan ? payload.Keterangan + ' ' : '') + `[KAS:${newKas.ID}]`;
          ubahData_('DataAset', asetID, { Keterangan: newKet });
          res.Keterangan = newKet;
        } catch (errKas) {
          console.error('Gagal catat arus kas pada aset baru:', errKas);
        }
      }
    }

    try { bersihkanCacheSheet_('ArusKas'); } catch (e) { }
    try { bersihkanCacheSheet_('DataAset'); } catch (e) { }

    return res;
  });
}

function hapusAset(token, id) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);

    // Hapus transaksi Arus Kas terkait jika ada (baik via [ASET:ID] maupun [KAS:ID])
    try {
      const dataAsetList = bacaSheet_('DataAset') || [];
      const targetAset = dataAsetList.find(a => a.ID === id);
      const tagAset = `[ASET:${id}]`;

      const arusKasList = bacaSheet_('ArusKas') || [];
      let matchKas = arusKasList.find(k => (k.Keterangan || '').includes(tagAset));

      if (!matchKas && targetAset && targetAset.Keterangan) {
        const matchKasId = targetAset.Keterangan.match(/\[KAS:([^\]]+)\]/);
        if (matchKasId) {
          matchKas = arusKasList.find(k => k.ID === matchKasId[1]);
        }
      }

      if (matchKas) {
        hapusData_('ArusKas', matchKas.ID);
      }
    } catch (e) { }

    const res = hapusData_('DataAset', id);
    try { bersihkanCacheSheet_('ArusKas'); } catch (e) { }
    try { bersihkanCacheSheet_('DataAset'); } catch (e) { }
    return res;
  });
}
// ===== AKHIR BLOK: M10_ASET =====

// ==========================================
// BLOK: M14_PERSEDIAAN (Manajemen Persediaan & Stok)
// ==========================================
function sinkronStokHabisPersediaan_(list) {
  let adaPerubahan = false;
  (list || []).forEach(item => {
    const st = String(item.StatusStok || '').trim();
    const jml = Number(item.Jumlah) || 0;
    const tot = Number(item.TotalNilai) || 0;
    if (st === 'Habis' && (jml !== 0 || tot !== 0)) {
      item.Jumlah = 0;
      item.TotalNilai = 0;
      try {
        ubahData_('DataPersediaan', item.ID, { Jumlah: 0, TotalNilai: 0, StatusStok: 'Habis' });
        adaPerubahan = true;
      } catch (e) {}
    } else if (jml <= 0 && (st === 'Tersedia' || st === 'Menipis' || tot !== 0)) {
      const statusBaru = (st === 'Rusak / Kedaluwarsa') ? st : 'Habis';
      item.Jumlah = 0;
      item.TotalNilai = 0;
      item.StatusStok = statusBaru;
      try {
        ubahData_('DataPersediaan', item.ID, { Jumlah: 0, TotalNilai: 0, StatusStok: statusBaru });
        adaPerubahan = true;
      } catch (e) {}
    }
  });
  return adaPerubahan;
}

function getPersediaan(token) {
  return respon(() => {
    const user = cekSesi(token);
    try { dapatkanAtauBuatSheet_('DataPersediaan'); } catch (e) { }
    const list = bacaSheet_('DataPersediaan') || [];
    sinkronStokHabisPersediaan_(list);
    return urutkanTerbaru_(list, 'TanggalMasuk');
  });
}

function getMutasiPersediaan(token) {
  return respon(() => {
    const user = cekSesi(token);
    try { dapatkanAtauBuatSheet_('DataPersediaan'); } catch (e) { }
    const persediaanList = bacaSheet_('DataPersediaan') || [];
    sinkronStokHabisPersediaan_(persediaanList);
    const belanjaList = bacaSheet_('DataBelanjaProyek') || [];
    const proyekList = bacaSheet_('DataProyek') || [];

    const mapPersediaan = {};
    persediaanList.forEach(p => {
      mapPersediaan[String(p.ID)] = p;
    });

    const mapProyek = {};
    proyekList.forEach(pr => {
      mapProyek[String(pr.ID)] = pr;
    });

    const totalKeluarPerItem = {};
    const mutasiList = [];

    belanjaList.forEach(b => {
      const rawKet = (b.Keterangan || '') + ' ' + (b.Uraian || '');
      const matchTag = rawKet.match(/\[PERSEDIAAN:([^\]]+)\]/);
      const idPrd = String(b.IDPersediaan || (matchTag ? matchTag[1] : '') || '').trim();
      const isPersediaan = b.SumberBarang === 'persediaan' || Boolean(idPrd) || rawKet.includes('[SUMBER:PERSEDIAAN]');
      if (!isPersediaan) return;

      const prd = idPrd ? mapPersediaan[idPrd] : null;
      const prj = b.IDProyek ? mapProyek[String(b.IDProyek)] : null;
      const qty = Number(b.Jumlah) || 0;
      const nom = Number(b.Nominal) || 0;

      if (idPrd && qty > 0) {
        totalKeluarPerItem[idPrd] = (totalKeluarPerItem[idPrd] || 0) + qty;
      }

      const ketBersih = String(b.Keterangan || b.Uraian || '')
        .replace(/\[KAS:[^\]]+\]/g, '')
        .replace(/\[BELANJA:[^\]]+\]/g, '')
        .replace(/\[PROYEK:[^\]]+\]/g, '')
        .replace(/\[SUMBER:[^\]]+\]/g, '')
        .replace(/\[PERSEDIAAN:[^\]]+\]/g, '')
        .trim();

      const namaProyek = prj ? (prj.NamaProyek || prj.KodeProyek || '-') : '';
      const namaBarang = prd ? (prd.NamaBarang || '-') : (ketBersih || b.KategoriKebutuhan || 'Barang Persediaan');

      mutasiList.push({
        ID: 'OUT-' + b.ID,
        Tanggal: b.Tanggal || (b.Dibuat ? String(b.Dibuat).substring(0, 10) : ''),
        KodeBarang: prd ? (prd.KodeBarang || '-') : '-',
        NamaBarang: namaBarang,
        Satuan: prd ? (prd.Satuan || 'Unit') : 'Unit',
        Jumlah: qty,
        Nominal: nom,
        StatusMutasi: 'Keluar',
        IDProyek: b.IDProyek || '',
        NamaProyek: namaProyek,
        KodeProyek: prj ? (prj.KodeProyek || '') : '',
        Keterangan: ketBersih || (b.KategoriKebutuhan ? 'Pemakaian: ' + b.KategoriKebutuhan : 'Pemakaian proyek')
      });
    });

    persediaanList.forEach(p => {
      const idStr = String(p.ID || '');
      const sisa = Number(p.Jumlah) || 0;
      const keluar = totalKeluarPerItem[idStr] || 0;
      const jmlMasuk = Number((sisa + keluar).toFixed(4));
      const hrg = Number(p.HargaSatuan) || 0;
      const nomMasuk = jmlMasuk > 0 ? Number((jmlMasuk * hrg).toFixed(2)) : (Number(p.TotalNilai) || 0);

      const ketBersih = String(p.Keterangan || '')
        .replace(/\[KAS:[^\]]+\]/g, '')
        .replace(/\[PERSEDIAAN:[^\]]+\]/g, '')
        .trim();

      mutasiList.push({
        ID: 'IN-' + idStr,
        Tanggal: p.TanggalMasuk || (p.Dibuat ? String(p.Dibuat).substring(0, 10) : ''),
        KodeBarang: p.KodeBarang || '-',
        NamaBarang: p.NamaBarang || '-',
        Satuan: p.Satuan || 'Unit',
        Jumlah: jmlMasuk,
        Nominal: nomMasuk,
        StatusMutasi: 'Masuk',
        IDProyek: '',
        NamaProyek: '',
        KodeProyek: '',
        Keterangan: ketBersih || ('Stok masuk awal' + (p.Lokasi ? ' (' + p.Lokasi + ')' : ''))
      });
    });

    return urutkanTerbaru_(mutasiList, 'Tanggal');
  });
}

function simpanPersediaan(token, data) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);
    if (!data.NamaBarang) throw new Error("Nama barang persediaan wajib diisi");

    dapatkanAtauBuatSheet_('DataPersediaan');
    dapatkanAtauBuatSheet_('ArusKas');

    let kodeBarang = data.KodeBarang ? String(data.KodeBarang).trim() : '';
    if (!kodeBarang) {
      const existing = bacaSheet_('DataPersediaan') || [];
      const thn = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy");
      let maxNo = 0;
      existing.forEach(r => {
        const raw = String(r.KodeBarang || '');
        const m = raw.match(/STK-\d{4}-(\d+)/i) || raw.match(/PRD-\d{4}-(\d+)/i) || raw.match(/STK-(\d+)/i);
        if (m) {
          const num = parseInt(m[1], 10);
          if (!isNaN(num) && num > maxNo) maxNo = num;
        }
      });
      kodeBarang = "STK-" + thn + "-" + String(maxNo + 1).padStart(3, '0');
    }

    const rawJumlah = parseNominal_(data.Jumlah);
    let statusStok = String(data.StatusStok || 'Tersedia').trim() || 'Tersedia';
    let jumlahVal = isNaN(rawJumlah) ? 0 : Math.max(0, rawJumlah);
    if (statusStok === 'Habis') {
      jumlahVal = 0;
    } else if (jumlahVal <= 0) {
      jumlahVal = 0;
      statusStok = 'Habis';
    } else if (jumlahVal <= 3 && statusStok === 'Tersedia') {
      statusStok = 'Menipis';
    }
    const hargaSatuanVal = parseNominal_(data.HargaSatuan);
    const totalNilaiVal = jumlahVal <= 0 ? 0 : (parseNominal_(data.TotalNilai) || Number((jumlahVal * hargaSatuanVal).toFixed(2)));
    const tglVal = data.TanggalMasuk || Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");

    const payload = {
      KodeBarang: kodeBarang,
      NamaBarang: data.NamaBarang,
      KategoriPersediaan: data.KategoriPersediaan || 'Material Proyek',
      TanggalMasuk: tglVal,
      Jumlah: jumlahVal,
      Satuan: data.Satuan || 'Unit',
      HargaSatuan: hargaSatuanVal,
      TotalNilai: totalNilaiVal,
      StatusStok: statusStok,
      Lokasi: data.Lokasi || 'Gudang Utama',
      PenanggungJawab: data.PenanggungJawab || '',
      Keterangan: data.Keterangan || ''
    };

    let res = null;
    let persediaanID = data.ID;

    if (persediaanID) {
      // 1. Update data persediaan
      res = ubahData_('DataPersediaan', persediaanID, payload);

      // 2. Sinkronisasi ke Arus Kas
      try {
        const arusKasList = bacaSheet_('ArusKas') || [];
        const tagPrd = `[PERSEDIAAN:${persediaanID}]`;
        let matchKas = (arusKasList || []).find(k => (k.Keterangan || '').includes(tagPrd));

        if (!matchKas && payload.Keterangan) {
          const mKasId = payload.Keterangan.match(/\[KAS:([^\]]+)\]/);
          if (mKasId) {
            matchKas = arusKasList.find(k => k.ID === mKasId[1]);
          }
        }

        if (totalNilaiVal > 0) {
          const ketKas = `Pengadaan Persediaan: ${payload.NamaBarang} (${payload.Jumlah} ${payload.Satuan}) ${tagPrd}`;
          if (matchKas) {
            ubahData_('ArusKas', matchKas.ID, {
              Tanggal: tglVal,
              Nominal: totalNilaiVal,
              Jumlah: jumlahVal,
              HargaSatuan: hargaSatuanVal,
              KategoriTransaksi: 'Pengadaan Persediaan & Stok',
              KategoriItem: payload.KategoriPersediaan,
              Keterangan: (matchKas.Keterangan && matchKas.Keterangan.includes(tagPrd)) ? matchKas.Keterangan : ketKas
            });
          } else {
            const newKas = tambahData_('ArusKas', {
              Tanggal: tglVal,
              JenisArusKas: 'Pengeluaran (Belanja)',
              KategoriTransaksi: 'Pengadaan Persediaan & Stok',
              KategoriItem: payload.KategoriPersediaan,
              Nominal: totalNilaiVal,
              Jumlah: jumlahVal,
              HargaSatuan: hargaSatuanVal,
              Keterangan: ketKas
            });
            const newKet = (payload.Keterangan ? payload.Keterangan + ' ' : '') + `[KAS:${newKas.ID}]`;
            ubahData_('DataPersediaan', persediaanID, { Keterangan: newKet });
            res.Keterangan = newKet;
          }
        }
      } catch (errKas) {
        console.error('Gagal sinkron kas pada edit persediaan:', errKas);
      }
    } else {
      // 1. Buat data persediaan baru
      res = tambahData_('DataPersediaan', payload);
      persediaanID = res.ID;

      // 2. Buat transaksi pengeluaran di Arus Kas jika nominal > 0
      if (totalNilaiVal > 0) {
        try {
          const tagPrd = `[PERSEDIAAN:${persediaanID}]`;
          const ketKas = `Pengadaan Persediaan: ${payload.NamaBarang} (${payload.Jumlah} ${payload.Satuan}) ${tagPrd}`;
          const newKas = tambahData_('ArusKas', {
            Tanggal: tglVal,
            JenisArusKas: 'Pengeluaran (Belanja)',
            KategoriTransaksi: 'Pengadaan Persediaan & Stok',
            KategoriItem: payload.KategoriPersediaan,
            Nominal: totalNilaiVal,
            Jumlah: jumlahVal,
            HargaSatuan: hargaSatuanVal,
            Keterangan: ketKas
          });
          const newKet = (payload.Keterangan ? payload.Keterangan + ' ' : '') + `[KAS:${newKas.ID}]`;
          ubahData_('DataPersediaan', persediaanID, { Keterangan: newKet });
          res.Keterangan = newKet;
        } catch (errKas) {
          console.error('Gagal catat arus kas pada persediaan baru:', errKas);
        }
      }
    }

    return res;
  });
}

function hapusPersediaan(token, id) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);

    // Hapus transaksi Arus Kas terkait jika ada
    try {
      const dataPrdList = bacaSheet_('DataPersediaan') || [];
      const targetPrd = (dataPrdList || []).find(p => p.ID === id);
      const tagPrd = `[PERSEDIAAN:${id}]`;

      const arusKasList = bacaSheet_('ArusKas') || [];
      let matchKas = (arusKasList || []).find(k => (k.Keterangan || '').includes(tagPrd));

      if (!matchKas && targetPrd && targetPrd.Keterangan) {
        const mKasId = targetPrd.Keterangan.match(/\[KAS:([^\]]+)\]/);
        if (mKasId) {
          matchKas = arusKasList.find(k => k.ID === mKasId[1]);
        }
      }

      if (matchKas) {
        hapusData_('ArusKas', matchKas.ID);
      }
    } catch (e) {
      console.error('Gagal hapus arus kas terkait persediaan:', e);
    }

    return hapusData_('DataPersediaan', id);
  });
}
// ===== AKHIR BLOK: M14_PERSEDIAAN =====

// ===== BLOK: M11_USER_CONTROL =====
function sinkronisasiPenggunaSekutu_() {
  try {
    const userList = bacaSheet_('Pengguna') || [];
    const pasifList = bacaSheet_('DataSekutuPasif') || [];
    const aktifList = bacaSheet_('DataSekutuAktif') || [];

    const pasifById = {};
    const pasifByName = {};
    (pasifList || []).forEach(p => {
      if (p.ID) pasifById[p.ID] = p;
      if (p.NamaSekutu) pasifByName[String(p.NamaSekutu).toLowerCase().trim()] = p;
    });

    const aktifById = {};
    const aktifByName = {};
    (aktifList || []).forEach(a => {
      if (a.ID) aktifById[a.ID] = a;
      if (a.NamaSekutu) aktifByName[String(a.NamaSekutu).toLowerCase().trim()] = a;
    });

    // 1. Standarisasi role dan gabungkan user yang memiliki nama sama (1 orang = 1 user)
    const usersByName = {};
    const usersToDelete = [];

    userList.forEach(u => {
      const nameKey = String(u.NamaLengkap || '').toLowerCase().trim();
      const roleStandard = (u.Role === 'Admin Utama' || u.Role === 'User Admin') ? 'Admin Utama' : 'User Biasa';

      let idPasif = u.IDSekutuPasif || '';
      let idAktif = u.IDSekutuAktif || '';

      // Fallback dari legacy IDSekutu jika IDSekutuPasif/Aktif belum terisi
      if (u.IDSekutu) {
        if (pasifById[u.IDSekutu]) idPasif = u.IDSekutu;
        if (aktifById[u.IDSekutu]) idAktif = u.IDSekutu;
      }

      // Cocokkan nama ke sekutu jika ID belum terisi
      if (!idPasif && pasifByName[nameKey]) idPasif = pasifByName[nameKey].ID;
      if (!idAktif && aktifByName[nameKey]) idAktif = aktifByName[nameKey].ID;

      // Verifikasi IDSekutu masih sah di master
      if (idPasif && !pasifById[idPasif]) idPasif = '';
      if (idAktif && !aktifById[idAktif]) idAktif = '';

      if (nameKey && usersByName[nameKey]) {
        // Duplikat akun untuk orang yang sama! Gabungkan ke user utama
        const mainUser = usersByName[nameKey];
        if (idPasif && !mainUser.idPasif) mainUser.idPasif = idPasif;
        if (idAktif && !mainUser.idAktif) mainUser.idAktif = idAktif;
        if (roleStandard === 'Admin Utama') mainUser.role = 'Admin Utama';
        usersToDelete.push(u.ID);
      } else {
        const uObj = {
          id: u.ID,
          nama: u.NamaLengkap,
          role: roleStandard,
          status: u.Status || 'Aktif',
          idPasif: idPasif,
          idAktif: idAktif,
          rawUser: u
        };
        if (nameKey) usersByName[nameKey] = uObj;
      }
    });

    // Hapus akun duplikat jika ada
    usersToDelete.forEach(idDel => {
      try { hapusData_('Pengguna', idDel); } catch (e) { }
    });

    // Update data user utama yang sudah distandarisasi
    for (let nameKey in usersByName) {
      const uObj = usersByName[nameKey];
      const raw = uObj.rawUser;
      const needUpdate = raw.Role !== uObj.role ||
        raw.IDSekutuPasif !== uObj.idPasif ||
        raw.IDSekutuAktif !== uObj.idAktif;
      if (needUpdate) {
        ubahData_('Pengguna', uObj.id, {
          Role: uObj.role,
          IDSekutuPasif: uObj.idPasif,
          IDSekutuAktif: uObj.idAktif,
          IDSekutu: uObj.idPasif || uObj.idAktif || ''
        });
      }
    }

    // 2. Tautkan ID kemitraan sekutu ke akun pengguna yang sudah ada
    // (JANGAN membuat akun baru secara otomatis agar akun yang sengaja dihapus pengguna tidak pernah dibuat ulang)
    const userListSegar = bacaSheet_('Pengguna') || [];

    // Kumpulkan seluruh orang dari pasifList & aktifList
    const allPeople = {};
    (pasifList || []).forEach(p => {
      const k = String(p.NamaSekutu || '').toLowerCase().trim();
      if (!k) return;
      if (!allPeople[k]) allPeople[k] = { nama: p.NamaSekutu, idPasif: p.ID, idAktif: '', status: p.Status || 'Aktif' };
      else allPeople[k].idPasif = p.ID;
    });

    (aktifList || []).forEach(a => {
      const k = String(a.NamaSekutu || '').toLowerCase().trim();
      if (!k) return;
      if (!allPeople[k]) allPeople[k] = { nama: a.NamaSekutu, idPasif: '', idAktif: a.ID, status: a.Status || 'Aktif' };
      else allPeople[k].idAktif = a.ID;
    });

    for (let k in allPeople) {
      const person = allPeople[k];
      const exists = userListSegar.find(u =>
        String(u.NamaLengkap || '').toLowerCase().trim() === k ||
        (person.idPasif && u.IDSekutuPasif === person.idPasif) ||
        (person.idAktif && u.IDSekutuAktif === person.idAktif)
      );

      // Hanya tautkan ID jika akun pengguna memang sudah ada.
      if (exists) {
        const needLink = (person.idPasif && exists.IDSekutuPasif !== person.idPasif) ||
          (person.idAktif && exists.IDSekutuAktif !== person.idAktif);
        if (needLink) {
          ubahData_('Pengguna', exists.ID, {
            IDSekutuPasif: person.idPasif || exists.IDSekutuPasif || '',
            IDSekutuAktif: person.idAktif || exists.IDSekutuAktif || '',
            IDSekutu: person.idPasif || person.idAktif || exists.IDSekutu || ''
          });
        }
      }
    }
  } catch (errSyncUser) {
    console.error('Gagal sinkronisasi Pengguna dan Sekutu:', errSyncUser);
  }
}

function getPengguna(token) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);

    const userList = bacaSheet_('Pengguna') || [];
    const pasifList = bacaSheet_('DataSekutuPasif') || [];
    const aktifList = bacaSheet_('DataSekutuAktif') || [];

    const pasifById = {};
    pasifList.forEach(p => { if (p.ID) pasifById[p.ID] = p; });

    const aktifById = {};
    aktifList.forEach(a => { if (a.ID) aktifById[a.ID] = a; });

    const hasil = userList.map(u => {
      const sp = u.IDSekutuPasif ? pasifById[u.IDSekutuPasif] : null;
      const sa = u.IDSekutuAktif ? aktifById[u.IDSekutuAktif] : null;

      const persenPasif = sp ? Number(sp.PersentaseBagiHasil || 0) : null;
      const persenAktif = sa ? Number(sa.PersentaseBagiHasil || 0) : null;

      const efektifPasif = sp ? (persenPasif * 0.30).toFixed(1) : null;
      const efektifAktif = sa ? (persenAktif * 0.50).toFixed(1) : null;

      let totalEfektif = 0;
      if (efektifPasif !== null) totalEfektif += Number(efektifPasif);
      if (efektifAktif !== null) totalEfektif += Number(efektifAktif);

      return {
        ID: u.ID,
        Dibuat: u.Dibuat,
        Username: u.Username,
        NamaLengkap: u.NamaLengkap,
        Role: (u.Role === 'Admin Utama' || u.Role === 'User Admin') ? 'Admin Utama' : 'User Biasa',
        Status: u.Status || 'Aktif',
        IDSekutuPasif: u.IDSekutuPasif || '',
        IDSekutuAktif: u.IDSekutuAktif || '',
        IsPasif: !!sp,
        PersentasePasif: persenPasif,
        PorsiEfektifPasif: efektifPasif,
        IsAktif: !!sa,
        PersentaseAktif: persenAktif,
        PorsiEfektifAktif: efektifAktif,
        TotalEfektif: totalEfektif > 0 ? totalEfektif.toFixed(1) : null,
        IsOnline: isUserSedangLogin_(u.ID, u.Username)
      };
    });

    return urutkanTerbaru_(hasil, 'Dibuat');
  });
}

function simpanPengguna(token, data) {
  return respon(() => {
    const userSesi = cekSesi(token);
    wajibAdmin(userSesi.role);

    if (!data.Username) throw new Error("Username wajib diisi");
    if (!data.NamaLengkap) throw new Error("Nama lengkap wajib diisi");
    if (!data.Role) throw new Error("Role wajib dipilih");

    const roleNormal = (data.Role === 'Admin Utama' || data.Role === 'User Admin') ? 'Admin Utama' : 'User Biasa';
    const usernameBaru = String(data.Username).trim().toLowerCase();
    const allUsers = bacaSheet_('Pengguna') || [];

    // Cek duplikasi username
    const existUname = allUsers.find(u => String(u.Username).toLowerCase() === usernameBaru && u.ID !== data.ID);
    if (existUname) {
      throw new Error("Username '" + usernameBaru + "' sudah digunakan oleh akun lain");
    }

    let payloadUser = {
      Username: usernameBaru,
      NamaLengkap: data.NamaLengkap.trim(),
      Role: roleNormal,
      Status: data.Status || 'Aktif',
      IDSekutuPasif: data.IDSekutuPasif || '',
      IDSekutuAktif: data.IDSekutuAktif || ''
    };

    // Update password jika diinputkan
    if (data.Password && String(data.Password).trim().length > 0) {
      const pwdStr = String(data.Password).trim();
      if (pwdStr.length < 4) throw new Error("Password minimal 4 karakter");
      payloadUser.Password = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, pwdStr)
        .map(b => (b < 0 ? b + 256 : b).toString(16).padStart(2, '0')).join('');
    } else if (!data.ID) {
      // Default password jika user baru dibuat tanpa password
      payloadUser.Password = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'password123')
        .map(b => (b < 0 ? b + 256 : b).toString(16).padStart(2, '0')).join('');
    }

    // 1. Sinkronisasi Sekutu Pasif
    const isPasif = !!data.IsPasif;
    const persenPasif = parseNominal_(data.PersentasePasif);
    if (isPasif) {
      let idSp = data.IDSekutuPasif;
      const allPasif = bacaSheet_('DataSekutuPasif') || [];
      const matchSp = idSp ? allPasif.find(x => x.ID === idSp) : null;
      if (matchSp) {
        ubahData_('DataSekutuPasif', idSp, {
          NamaSekutu: payloadUser.NamaLengkap,
          JenisSekutu: 'Pasif',
          PersentaseBagiHasil: persenPasif,
          Status: payloadUser.Status
        });
      } else {
        const existByName = allPasif.find(x => String(x.NamaSekutu).toLowerCase().trim() === payloadUser.NamaLengkap.toLowerCase().trim());
        if (existByName) {
          ubahData_('DataSekutuPasif', existByName.ID, {
            NamaSekutu: payloadUser.NamaLengkap,
            JenisSekutu: 'Pasif',
            PersentaseBagiHasil: persenPasif,
            Status: payloadUser.Status
          });
          idSp = existByName.ID;
        } else {
          const newSp = tambahData_('DataSekutuPasif', {
            NamaSekutu: payloadUser.NamaLengkap,
            JenisSekutu: 'Pasif',
            PersentaseBagiHasil: persenPasif,
            Status: payloadUser.Status
          });
          idSp = newSp.ID;
        }
      }
      payloadUser.IDSekutuPasif = idSp;
    } else {
      if (data.IDSekutuPasif) {
        try { hapusData_('DataSekutuPasif', data.IDSekutuPasif); } catch (e) { }
      }
      payloadUser.IDSekutuPasif = '';
    }

    // 2. Sinkronisasi Sekutu Aktif
    const isAktif = !!data.IsAktif;
    const persenAktif = parseNominal_(data.PersentaseAktif);
    if (isAktif) {
      let idSa = data.IDSekutuAktif;
      const allAktif = bacaSheet_('DataSekutuAktif') || [];
      const matchSa = idSa ? allAktif.find(x => x.ID === idSa) : null;
      if (matchSa) {
        ubahData_('DataSekutuAktif', idSa, {
          NamaSekutu: payloadUser.NamaLengkap,
          JenisSekutu: 'Aktif',
          PersentaseBagiHasil: persenAktif,
          Status: payloadUser.Status
        });
      } else {
        const existByName = allAktif.find(x => String(x.NamaSekutu).toLowerCase().trim() === payloadUser.NamaLengkap.toLowerCase().trim());
        if (existByName) {
          ubahData_('DataSekutuAktif', existByName.ID, {
            NamaSekutu: payloadUser.NamaLengkap,
            JenisSekutu: 'Aktif',
            PersentaseBagiHasil: persenAktif,
            Status: payloadUser.Status
          });
          idSa = existByName.ID;
        } else {
          const newSa = tambahData_('DataSekutuAktif', {
            NamaSekutu: payloadUser.NamaLengkap,
            JenisSekutu: 'Aktif',
            PersentaseBagiHasil: persenAktif,
            Status: payloadUser.Status
          });
          idSa = newSa.ID;
        }
      }
      payloadUser.IDSekutuAktif = idSa;
    } else {
      if (data.IDSekutuAktif) {
        try { hapusData_('DataSekutuAktif', data.IDSekutuAktif); } catch (e) { }
      }
      payloadUser.IDSekutuAktif = '';
    }

    payloadUser.IDSekutu = payloadUser.IDSekutuPasif || payloadUser.IDSekutuAktif || '';

    const res = data.ID ? ubahData_('Pengguna', data.ID, payloadUser) : tambahData_('Pengguna', payloadUser);

    // Hitung ulang dividen proyek lunas
    try { sinkronisasiDividenProyekLunas_(); } catch (e) { }

    return res;
  });
}

function hapusPengguna(token, id) {
  return respon(() => {
    const userSesi = cekSesi(token);
    wajibAdmin(userSesi.role);

    if (userSesi.id === id) {
      throw new Error("Tidak dapat menghapus akun Anda sendiri yang sedang aktif digunakan.");
    }

    const userList = bacaSheet_('Pengguna') || [];
    const targetUser = userList.find(u => u.ID === id);
    if (!targetUser) throw new Error("Data pengguna tidak ditemukan");

    // Jika pengguna terikat dengan Sekutu Pasif, hapus sekutu pasif & datanya
    if (targetUser.IDSekutuPasif) {
      const idSp = targetUser.IDSekutuPasif;
      try {
        hapusData_('DataSekutuPasif', idSp);
        (bacaSheet_('PencatatanModal') || []).forEach(m => { if (m.IDSekutu === idSp) hapusData_('PencatatanModal', m.ID); });
        (bacaSheet_('PembagianKeuntungan') || []).forEach(d => { if (d.IDSekutu === idSp) hapusData_('PembagianKeuntungan', d.ID); });
      } catch (e) { }
    }

    // Jika pengguna terikat dengan Sekutu Aktif, hapus sekutu aktif & datanya
    if (targetUser.IDSekutuAktif) {
      const idSa = targetUser.IDSekutuAktif;
      try {
        hapusData_('DataSekutuAktif', idSa);
        (bacaSheet_('PencatatanModal') || []).forEach(m => { if (m.IDSekutu === idSa) hapusData_('PencatatanModal', m.ID); });
        (bacaSheet_('PembagianKeuntungan') || []).forEach(d => { if (d.IDSekutu === idSa) hapusData_('PembagianKeuntungan', d.ID); });
      } catch (e) { }
    }

    // Jika legacy IDSekutu
    if (targetUser.IDSekutu && targetUser.IDSekutu !== targetUser.IDSekutuPasif && targetUser.IDSekutu !== targetUser.IDSekutuAktif) {
      const idS = targetUser.IDSekutu;
      try {
        hapusData_('DataSekutuPasif', idS);
        hapusData_('DataSekutuAktif', idS);
        (bacaSheet_('PencatatanModal') || []).forEach(m => { if (m.IDSekutu === idS) hapusData_('PencatatanModal', m.ID); });
        (bacaSheet_('PembagianKeuntungan') || []).forEach(d => { if (d.IDSekutu === idS) hapusData_('PembagianKeuntungan', d.ID); });
      } catch (e) { }
    }

    const res = hapusData_('Pengguna', id);
    try { sinkronisasiDividenProyekLunas_(); } catch (e) { }

    return res;
  });
}
// ===== AKHIR BLOK: M11_USER_CONTROL =====

// ==========================================
// BLOK: M18_LOG_AKTIVITAS (Audit Trail Lengkap)
// ==========================================
function getLogAktivitas(token, filter) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);

    dapatkanAtauBuatSheet_('LogAktivitas');
    const rawList = bacaSheet_('LogAktivitas') || [];
    const sorted = urutkanTerbaru_(rawList, 'Dibuat');

    const tz = Session.getScriptTimeZone() || 'Asia/Jakarta';
    const hariIniStr = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');

    let countHariIni = 0;
    let countMutasi = 0;
    let countKeamanan = 0;

    sorted.forEach(item => {
      const wkt = String(item.Waktu || item.Dibuat || '');
      if (wkt.startsWith(hariIniStr)) countHariIni++;
      const aksi = String(item.Aksi || '').toUpperCase();
      if (aksi === 'TAMBAH' || aksi === 'UBAH' || aksi === 'HAPUS') countMutasi++;
      if (aksi === 'LOGIN' || aksi === 'LOGIN_GAGAL' || aksi === 'LOGOUT') countKeamanan++;
    });

    return {
      daftar: sorted.slice(0, 1500),
      ringkasan: {
        total: sorted.length,
        hariIni: countHariIni,
        mutasiData: countMutasi,
        keamanan: countKeamanan
      }
    };
  });
}

function catatAktivitasFrontend(token, data) {
  return respon(() => {
    const user = cekSesi(token);
    const d = data || {};
    const allowedAksi = ['LOGOUT', 'EKSPOR_EXCEL', 'CETAK_PDF', 'BUKA_MENU', 'AKSI_UI', 'LIHAT_PROPOSAL', 'UNDUH_PROPOSAL'];
    const rawAksi = String(d.aksi || 'AKSI_UI').toUpperCase().trim();
    const aksiFinal = allowedAksi.includes(rawAksi) ? rawAksi : 'AKSI_UI';

    catatLogAktivitas_({
      aktor: { username: user.username, nama: user.nama, role: user.role },
      modul: String(d.modul || 'Navigasi').slice(0, 80),
      aksi: aksiFinal,
      targetId: String(d.targetId || '-').slice(0, 80),
      ringkasan: String(d.ringkasan || aksiFinal).slice(0, 500),
      detail: d.detail || null,
      sumber: 'Frontend',
      status: String(d.status || 'Berhasil').slice(0, 40)
    });
    return { ok: true };
  });
}
// ===== AKHIR BLOK: M18_LOG_AKTIVITAS =====

function doGet(e) {
  try {
    const ss = getSS_();
    // Otomatisasi pembentukan sheet jika pertama kali dibuka atau belum lengkap
    if (!ss.getSheetByName('DataSekutuPasif') || !ss.getSheetByName('DataSekutuAktif') || !ss.getSheetByName('Pengguna')) {
      bangunUlangDatabase_();
    }
  } catch (errInit) {
    console.error("Inisialisasi database otomatis:", errInit);
  }

  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle('Sistem Manajemen CV Bhaskara')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}
