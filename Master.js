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

    // Hitung total belanja khusus per proyek dari sheet mandiri DataBelanjaProyek
    const belanjaPerProyek = {};
    (belanjaProyek || []).forEach(b => {
      const idP = b.IDProyek;
      if (idP) {
        belanjaPerProyek[idP] = (belanjaPerProyek[idP] || 0) + (Number(b.Nominal) || 0);
      }
    });

    let totalKasMasuk = 0;
    let totalKasKeluar = 0;
    const syncedKasBelanjaSet = new Set();

    (arusKas || []).forEach(t => {
      const nom = Number(t.Nominal) || 0;
      const j = String(t.JenisArusKas || '').toLowerCase();
      const kt = String(t.KategoriTransaksi || '').toLowerCase();
      const ket = String(t.Keterangan || '');

      const mBelanja = ket.match(/\[BELANJA:([^\]]+)\]/);
      if (mBelanja) syncedKasBelanjaSet.add(mBelanja[1]);

      const isMasuk = j.includes('masuk') || kt.includes('pendapatan') || kt.includes('penerimaan');
      const isKeluar = j.includes('keluar') || j.includes('belanja') || j.includes('biaya') || kt.includes('pengeluaran') || kt.includes('biaya') || kt.includes('beban');

      if (isMasuk) {
        totalKasMasuk += nom;
      } else if (isKeluar || !isMasuk) {
        totalKasKeluar += nom;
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
    let totalBelanjaSemuaProyek = 0;
    let totalLabaProyek = 0;
    let totalLabaProyekLunas = 0;

    (proyek || []).forEach(p => {
      if (p.Status !== 'Dibatalkan') {
        const k = Number(p.NilaiKontrak) || 0;
        const b = Number(belanjaPerProyek[p.ID]) || 0;
        const labaP = k - b;
        totalNilaiKontrakProyek += k;
        totalBelanjaSemuaProyek += b;
        totalLabaProyek += labaP;
        if (p.Status === 'Lunas') {
          totalLabaProyekLunas += Math.max(0, labaP);
        }
      }
    });

    const saldoKas = totalKasMasuk - totalKasKeluar;
    const totalModal = totalSetoran - totalPenarikan;

    // Laba perusahaan berasal murni dari proyek dikurangi beban pajak (TIDAK menyertakan modal)
    const labaRugi = totalLabaProyek;
    const labaBersihSetelahPajak = totalLabaProyek - totalPajak;

    const proyekBerjalan = proyek.filter(p => p.Status === 'Berjalan').length;
    const proyekSelesai = proyek.filter(p => p.Status === 'Selesai' || p.Status === 'Lunas').length;

    // 5 Proyek terkini untuk ringkasan di dashboard (data terbaru di atas)
    const proyekTerkini = urutkanTerbaru_(proyek).slice(0, 5).map(p => ({
      ID: p.ID,
      NamaProyek: p.NamaProyek,
      Klien: p.Klien,
      NilaiKontrak: Number(p.NilaiKontrak) || 0,
      Status: p.Status,
      TotalBelanja: belanjaPerProyek[p.ID] || 0
    }));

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

    return {
      role: user.role,
      nama: user.nama,
      ringkasan: {
        saldoKas, totalModal, totalLabaProyek, totalLabaProyekLunas, totalNilaiKontrakProyek, totalBelanjaSemuaProyek,
        labaRugi, totalPajak, labaBersihSetelahPajak, proyekBerjalan, proyekSelesai,
        totalKasMasuk, totalKasKeluar,
        totalPajakBelumBayar, totalPajakSudahBayar, countPajakBelumBayar, countPajakSudahBayar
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
      dataKasDashboard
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
    try { sinkronisasiPenggunaSekutu_(); } catch(e) { console.error(e); }
    try { sinkronisasiDividenProyekLunas_(); } catch(e) { console.error(e); }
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
        if (u.IDSekutu === id) hapusData_('Pengguna', u.ID);
      });
    } catch(e) { console.error(e); }

    const res = hapusData_('DataSekutuPasif', id);
    try { sinkronisasiDividenProyekLunas_(); } catch(e) { console.error(e); }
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
    try { sinkronisasiPenggunaSekutu_(); } catch(e) { console.error(e); }
    try { sinkronisasiDividenProyekLunas_(); } catch(e) { console.error(e); }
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
        if (u.IDSekutu === id) hapusData_('Pengguna', u.ID);
      });
    } catch(e) { console.error(e); }

    const res = hapusData_('DataSekutuAktif', id);
    try { sinkronisasiDividenProyekLunas_(); } catch(e) { console.error(e); }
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

    let kodeAset = data.KodeAset ? String(data.KodeAset).trim() : '';
    if (!kodeAset) {
      const existing = bacaSheet_('DataAset');
      const thn = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy");
      let maxNo = 0;
      existing.forEach(r => {
        const raw = String(r.KodeAset || '');
        const m = raw.match(/AST-\d{4}-(\d+)/i) || raw.match(/AST-(\d+)/i);
        if (m) {
          const num = parseInt(m[1], 10);
          if (!isNaN(num) && num > maxNo) maxNo = num;
        }
      });
      kodeAset = "AST-" + thn + "-" + String(maxNo + 1).padStart(3, '0');
    }

    const payload = {
      KodeAset: kodeAset,
      NamaAset: data.NamaAset,
      KategoriAset: data.KategoriAset || 'Lain-lain',
      TanggalPerolehan: data.TanggalPerolehan || Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd"),
      HargaPerolehan: parseNominal_(data.HargaPerolehan),
      Kondisi: data.Kondisi || 'Baik',
      StatusAset: data.StatusAset || 'Aktif Digunakan',
      Lokasi: data.Lokasi || '',
      PenanggungJawab: data.PenanggungJawab || '',
      NomorSeri: data.NomorSeri || '',
      Keterangan: data.Keterangan || ''
    };

    return data.ID ? ubahData_('DataAset', data.ID, payload) : tambahData_('DataAset', payload);
  });
}

function hapusAset(token, id) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);

    // Jika aset ini dibuat dari Buku Arus Kas ([KAS:ID]), hapus juga transaksi kas-nya
    try {
      const dataAsetList = bacaSheet_('DataAset');
      const targetAset = (dataAsetList || []).find(a => a.ID === id);
      if (targetAset && targetAset.Keterangan) {
        const matchKas = targetAset.Keterangan.match(/\[KAS:([^\]]+)\]/);
        if (matchKas) {
          hapusData_('ArusKas', matchKas[1]);
        }
      }
    } catch(e) { console.error(e); }

    return hapusData_('DataAset', id);
  });
}
// ===== AKHIR BLOK: M10_ASET =====

// ==========================================
// BLOK: M14_PERSEDIAAN (Manajemen Persediaan & Stok)
// ==========================================
function getPersediaan(token) {
  return respon(() => {
    const user = cekSesi(token);
    try { dapatkanAtauBuatSheet_('DataPersediaan'); } catch(e) { console.error(e); }
    return urutkanTerbaru_(bacaSheet_('DataPersediaan'), 'TanggalMasuk');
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

    const jumlahVal = parseNominal_(data.Jumlah) || 1;
    const hargaSatuanVal = parseNominal_(data.HargaSatuan);
    const totalNilaiVal = parseNominal_(data.TotalNilai) || (jumlahVal * hargaSatuanVal);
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
      StatusStok: data.StatusStok || 'Tersedia',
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
        } else if (matchKas && totalNilaiVal <= 0) {
          hapusData_('ArusKas', matchKas.ID);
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
      try { hapusData_('Pengguna', idDel); } catch(e) { console.error(e); }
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
        TotalEfektif: totalEfektif > 0 ? totalEfektif.toFixed(1) : null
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
        try { hapusData_('DataSekutuPasif', data.IDSekutuPasif); } catch(e) { console.error(e); }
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
        try { hapusData_('DataSekutuAktif', data.IDSekutuAktif); } catch(e) { console.error(e); }
      }
      payloadUser.IDSekutuAktif = '';
    }

    payloadUser.IDSekutu = payloadUser.IDSekutuPasif || payloadUser.IDSekutuAktif || '';

    const res = data.ID ? ubahData_('Pengguna', data.ID, payloadUser) : tambahData_('Pengguna', payloadUser);

    // Hitung ulang dividen proyek lunas
    try { sinkronisasiDividenProyekLunas_(); } catch(e) { console.error(e); }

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
      } catch(e) { console.error(e); }
    }

    // Jika pengguna terikat dengan Sekutu Aktif, hapus sekutu aktif & datanya
    if (targetUser.IDSekutuAktif) {
      const idSa = targetUser.IDSekutuAktif;
      try {
        hapusData_('DataSekutuAktif', idSa);
        (bacaSheet_('PencatatanModal') || []).forEach(m => { if (m.IDSekutu === idSa) hapusData_('PencatatanModal', m.ID); });
        (bacaSheet_('PembagianKeuntungan') || []).forEach(d => { if (d.IDSekutu === idSa) hapusData_('PembagianKeuntungan', d.ID); });
      } catch(e) { console.error(e); }
    }

    // Jika legacy IDSekutu
    if (targetUser.IDSekutu && targetUser.IDSekutu !== targetUser.IDSekutuPasif && targetUser.IDSekutu !== targetUser.IDSekutuAktif) {
      const idS = targetUser.IDSekutu;
      try {
        hapusData_('DataSekutuPasif', idS);
        hapusData_('DataSekutuAktif', idS);
        (bacaSheet_('PencatatanModal') || []).forEach(m => { if (m.IDSekutu === idS) hapusData_('PencatatanModal', m.ID); });
        (bacaSheet_('PembagianKeuntungan') || []).forEach(d => { if (d.IDSekutu === idS) hapusData_('PembagianKeuntungan', d.ID); });
      } catch(e) { console.error(e); }
    }

    const res = hapusData_('Pengguna', id);
    try { sinkronisasiDividenProyekLunas_(); } catch(e) { console.error(e); }

    return res;
  });
}
// ===== AKHIR BLOK: M11_USER_CONTROL =====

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