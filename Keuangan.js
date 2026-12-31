// ===== BLOK: M16_PENGELUARAN_OPERASIONAL =====
function getPengeluaranOperasional(token) {
  return respon(() => {
    const user = cekSesi(token);

    const arusKas = bacaSheet_('ArusKas') || [];
    const daftarOps = [];

    let totalPengeluaran = 0;
    let totalKantor = 0;
    let countKantor = 0;
    let totalAdmin = 0;
    let countAdmin = 0;
    let totalBulanIni = 0;

    const now = new Date();
    const bulanSekarang = now.getMonth();
    const tahunSekarang = now.getFullYear();
    const bulanUnikSet = new Set();

    (arusKas || []).forEach(k => {
      const nom = Number(k.Nominal) || 0;
      if (nom <= 0) return;

      const j = String(k.JenisArusKas || '').toLowerCase();
      const kt = String(k.KategoriTransaksi || '').toLowerCase();
      const item = String(k.KategoriItem || '').toLowerCase();
      const ket = String(k.Keterangan || '').toLowerCase();

      // Abaikan pemasukan
      const isMasuk = j.includes('masuk') || kt.includes('pendapatan') || kt.includes('penerimaan');
      if (isMasuk) return;

      // Filter pengeluaran khusus operasional CV / non-proyek:
      // Yaitu transaksi pengeluaran yang masuk kategori Operasional CV, Administrasi & Kantor, atau Lain-lain
      // Serta BUKAN belanja proyek murni, BUKAN persediaan, BUKAN aset, BUKAN pajak (karena pajak punya menu sendiri), dan BUKAN penarikan dividen/modal sekutu
      const isBelanjaProyek = k.IDProyek || kt.includes('belanja proyek') || ket.includes('[belanja:') || ket.includes('[proyek:');
      const isPersediaan = kt.includes('persediaan') || item.includes('persediaan') || ket.includes('[persediaan:');
      const isAset = kt.includes('aset') || item.includes('aset') || ket.includes('[aset:');
      const isPajak = kt.includes('pajak') || kt.includes('legalitas') || item.includes('pajak') || ket.includes('[pajak:');
      const isDividenModal = kt.includes('modal') || kt.includes('dividen') || item.includes('dividen') || ket.includes('[penarikan_dividen:');

      if (isBelanjaProyek || isPersediaan || isAset || isPajak || isDividenModal) return;

      const isOps = kt.includes('operasional') || kt.includes('administrasi') || kt.includes('kantor') ||
        kt.includes('lain-lain') || j.includes('keluar') || j.includes('biaya');

      if (!isOps) return;

      daftarOps.push(k);
      totalPengeluaran += nom;

      if (kt.includes('operasional')) {
        totalKantor += nom;
        countKantor++;
      } else if (kt.includes('administrasi') || kt.includes('kantor')) {
        totalAdmin += nom;
        countAdmin++;
      }

      // Cek tanggal untuk bulan ini & hitung bulan unik
      let dt = null;
      if (k.Tanggal) {
        const s = String(k.Tanggal).trim();
        const m1 = s.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
        if (m1) dt = new Date(parseInt(m1[1], 10), parseInt(m1[2], 10) - 1, parseInt(m1[3], 10));
        else {
          const dObj = new Date(s);
          if (!isNaN(dObj.getTime())) dt = dObj;
        }
      }
      if (dt) {
        if (dt.getMonth() === bulanSekarang && dt.getFullYear() === tahunSekarang) {
          totalBulanIni += nom;
        }
        bulanUnikSet.add(`${dt.getFullYear()}-${dt.getMonth()}`);
      }
    });

    const jumlahBulan = Math.max(1, bulanUnikSet.size);
    const rataBulanan = Math.round(totalPengeluaran / jumlahBulan);

    return {
      daftar: urutkanTerbaru_(daftarOps, 'Tanggal'),
      ringkasan: {
        totalPengeluaran: totalPengeluaran,
        totalKantor: totalKantor,
        countKantor: countKantor,
        totalAdmin: totalAdmin,
        countAdmin: countAdmin,
        totalBulanIni: totalBulanIni,
        rataBulanan: rataBulanan,
        totalTransaksi: daftarOps.length
      }
    };
  });
}
// ===== AKHIR BLOK: M16_PENGELUARAN_OPERASIONAL =====

// ===== BLOK: M4_ARUS_KAS =====
function getArusKas(token) {
  return respon(() => {
    const user = cekSesi(token);
    return urutkanTerbaru_(bacaSheet_('ArusKas'), 'Tanggal');
  });
}
function simpanArusKas(token, data) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);
    data.Nominal = parseNominal_(data.Nominal);
    if (data.Jumlah) data.Jumlah = parseNominal_(data.Jumlah);
    if (data.HargaSatuan) data.HargaSatuan = parseNominal_(data.HargaSatuan);
    if (isNaN(data.Nominal) || data.Nominal <= 0 || !data.Tanggal) throw new Error("Data transaksi belum lengkap");

    if (data.IDSekutu) {
      const tagSekutu = `[SEKUTU:${data.IDSekutu}]`;
      if (!data.Keterangan || !data.Keterangan.includes(tagSekutu)) {
        data.Keterangan = (data.Keterangan ? data.Keterangan + ' ' : '') + tagSekutu;
      }
    }

    const res = data.ID ? ubahData_('ArusKas', data.ID, data) : tambahData_('ArusKas', data);

    // Sinkronisasi otomatis ke modul yang relevan (Aset, Proyek Lunas, Pajak, Belanja Proyek, Modal, Dividen)
    try {
      prosesSinkronisasiOtomatisArusKas_(res, data);
    } catch (errProses) {
      console.error('Gagal proses sinkronisasi otomatis arus kas:', errProses);
    }

    if (data.IDProyek) {
      try { sinkronPajakProyekLunas_(); } catch (e) {}
      try { sinkronisasiDividenProyekLunas_(); } catch (e) {}
    }
    bersihkanCacheSheet_('ArusKas');
    bersihkanCacheSheet_('DataAset');
    bersihkanCacheSheet_('DataPersediaan');
    bersihkanCacheSheet_('DataPajak');
    bersihkanCacheSheet_('DataBelanjaProyek');
    bersihkanCacheSheet_('PencatatanModal');
    bersihkanCacheSheet_('PembagianKeuntungan');
    bersihkanCacheSheet_('DataInvoice');
    bersihkanCacheSheet_('DataProyek');
    return res;
  });
}

function hapusArusKas(token, id) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);
    const tagKas = `[KAS:${id}]`;
    const targetKas = (bacaSheet_('ArusKas') || []).find(k => k.ID === id);
    const matchInvoice = targetKas && targetKas.Keterangan ? targetKas.Keterangan.match(/\[INVOICE:([^\]]+)\]/) : null;
    const idInvoiceTerkait = matchInvoice ? matchInvoice[1] : null;
    if (idInvoiceTerkait) {
      try {
        const invList = bacaSheet_('DataInvoice') || [];
        const targetInv = invList.find(inv => inv.ID === idInvoiceTerkait);
        if (targetInv && targetInv.Status === 'Lunas') {
          ubahData_('DataInvoice', targetInv.ID, { Status: 'Terkirim' });
        }
      } catch (eInv) { }
    }
    const matchBelanja = targetKas && targetKas.Keterangan ? targetKas.Keterangan.match(/\[BELANJA:([^\]]+)\]/) : null;
    const idBelanjaTerkait = matchBelanja ? matchBelanja[1] : null;

    // 1. Bersihkan aset otomatis terkait (baik via [KAS:ID] maupun [ASET:ID])
    try {
      const asetList = bacaSheet_('DataAset');
      (asetList || []).forEach(a => {
        if ((a.Keterangan || '').includes(tagKas) || (targetKas && (targetKas.Keterangan || '').includes(`[ASET:${a.ID}]`))) {
          hapusData_('DataAset', a.ID);
        }
      });
    } catch (e) { }

    // 1.5. Bersihkan persediaan otomatis terkait
    try {
      const persediaanList = bacaSheet_('DataPersediaan');
      (persediaanList || []).forEach(p => {
        if ((p.Keterangan || '').includes(tagKas) || (targetKas && (targetKas.Keterangan || '').includes(`[PERSEDIAAN:${p.ID}]`))) {
          hapusData_('DataPersediaan', p.ID);
        }
      });
    } catch (ePersediaan) { }

    // 2. Bersihkan catatan pajak otomatis terkait
    try {
      const pajakList = bacaSheet_('DataPajak');
      (pajakList || []).forEach(pj => {
        if ((pj.Keterangan || '').includes(tagKas)) {
          if ((pj.Keterangan || '').includes('Pembayaran pajak via Arus Kas')) {
            hapusData_('DataPajak', pj.ID);
          } else {
            ubahData_('DataPajak', pj.ID, {
              StatusPembayaran: 'Belum Bayar',
              TanggalBayar: '',
              Keterangan: (pj.Keterangan || '').replace(tagKas, '').trim()
            });
          }
        }
      });
    } catch (e) { }

    // 3. Bersihkan belanja proyek otomatis terkait (baik via tag [KAS:ID] maupun [BELANJA:ID])
    try {
      const belanjaList = bacaSheet_('DataBelanjaProyek') || [];
      (belanjaList || []).forEach(b => {
        if ((b.Uraian || '').includes(tagKas) || (b.Keterangan || '').includes(tagKas) || (idBelanjaTerkait && b.ID === idBelanjaTerkait)) {
          hapusData_('DataBelanjaProyek', b.ID);
        }
      });
    } catch (e) { }

    // 4. Bersihkan modal / dividen otomatis terkait
    try {
      const modalList = bacaSheet_('PencatatanModal');
      (modalList || []).forEach(m => {
        if ((m.Keterangan || '').includes(tagKas)) hapusData_('PencatatanModal', m.ID);
      });
      const divList = bacaSheet_('PembagianKeuntungan');
      (divList || []).forEach(d => {
        if ((d.Keterangan || '').includes(tagKas)) hapusData_('PembagianKeuntungan', d.ID);
      });
    } catch (e) { }

    // 5. Penanganan khusus jika kas yang dihapus terkait Proyek / Invoice (Pelunasan / Pendapatan Proyek)
    try {
      const targetKas = (bacaSheet_('ArusKas') || []).find(k => k.ID === id);
      if (targetKas) {
        const ketKas = targetKas.Keterangan || '';
        const matchInv = ketKas.match(/\[INVOICE:([^\]]+)\]/);
        const idInv = matchInv ? matchInv[1] : null;
        let idP = targetKas.IDProyek;

        // Jika tidak ada IDProyek di baris kas, cari dari invoice
        if (!idP && idInv) {
          const invObj = (bacaSheet_('DataInvoice') || []).find(x => x.ID === idInv);
          if (invObj) {
            const mP = (invObj.Keterangan || '').match(/\[PROYEK:([^\]]+)\]/);
            if (mP) idP = mP[1];
          }
        }

        // Cek apakah masih ada pemasukan kas lain untuk proyek ini
        const kasMasukLain = idP ? (bacaSheet_('ArusKas') || []).filter(k =>
          k.ID !== id &&
          k.IDProyek === idP &&
          k.JenisArusKas === 'Pemasukan'
        ) : [];

        if (kasMasukLain.length > 0) {
          // Jika masih ada pemasukan proyek lain (misal user hapus baris duplikat invoice):
          // Pindahkan tag invoice ke pemasukan yang tersisa agar invoice tetap Lunas dan tidak di-regenerate duplikat!
          if (idInv && !kasMasukLain.some(k => (k.Keterangan || '').includes(`[INVOICE:${idInv}]`))) {
            const kasTersisa = kasMasukLain[0];
            const ketTersisa = (kasTersisa.Keterangan ? kasTersisa.Keterangan + ' ' : '') + `[INVOICE:${idInv}]`;
            ubahData_('ArusKas', kasTersisa.ID, { Keterangan: ketTersisa });
          }
        } else {
          // Tidak ada lagi pemasukan untuk proyek ini:
          // Kembalikan status invoice terkait ke 'Terkirim' (bukan Lunas lagi!)
          const invList = bacaSheet_('DataInvoice') || [];
          invList.forEach(inv => {
            const terkaitInv = (idInv && inv.ID === idInv) ||
              (idP && (inv.Keterangan || '').includes(`[PROYEK:${idP}]`));
            if (terkaitInv && inv.Status === 'Lunas') {
              ubahData_('DataInvoice', inv.ID, { Status: 'Terkirim' });
            }
          });

          // Kembalikan status proyek ke 'Selesai' (bukan Lunas lagi)
          if (idP) {
            ubahData_('DataProyek', idP, { Status: 'Selesai' });

            // Bersihkan catatan pajak otomatis proyek ini
            const pajakList = bacaSheet_('DataPajak') || [];
            pajakList.forEach(pj => {
              if ((pj.Keterangan || '').includes(`[PROYEK:${idP}]`)) {
                hapusData_('DataPajak', pj.ID);
              }
            });

            // Bersihkan dividen otomatis proyek ini
            const divList = bacaSheet_('PembagianKeuntungan') || [];
            divList.forEach(d => {
              if ((d.Keterangan || '').includes(`[PROYEK:${idP}]`) || d.IDProyek === idP) {
                hapusData_('PembagianKeuntungan', d.ID);
              }
            });
          }
        }
      }
    } catch (eProyek) {
      console.error('Error saat rollback status invoice/proyek pada hapusArusKas:', eProyek);
    }

    const res = hapusData_('ArusKas', id);
    try { sinkronSemuaInvoiceLunasKeArusKas_(); } catch (e) { }
    try { sinkronPajakProyekLunas_(); } catch (e) { }
    try { sinkronInvoiceProyekSelesai_(); } catch (e) { }
    try { sinkronisasiDividenProyekLunas_(); } catch (e) { }
    try { sinkronisasiPenggunaSekutu_(); } catch (e) { }
    bersihkanCacheSheet_('ArusKas');
    bersihkanCacheSheet_('DataAset');
    bersihkanCacheSheet_('DataPersediaan');
    bersihkanCacheSheet_('DataPajak');
    bersihkanCacheSheet_('DataBelanjaProyek');
    bersihkanCacheSheet_('PencatatanModal');
    bersihkanCacheSheet_('PembagianKeuntungan');
    bersihkanCacheSheet_('DataInvoice');
    bersihkanCacheSheet_('DataProyek');
    return res;
  });
}

function prosesSinkronisasiOtomatisArusKas_(kas, dataAsli) {
  if (!kas || !kas.ID) return;
  const tagKas = `[KAS:${kas.ID}]`;
  const nomKas = Number(kas.Nominal) || 0;
  const tglKas = kas.Tanggal || Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");
  const jenisKas = kas.JenisArusKas || '';
  const katKas = kas.KategoriTransaksi || '';
  const itemKas = kas.KategoriItem || '';
  const ketKas = kas.Keterangan || '';
  const gabungTeks = (katKas + ' ' + itemKas + ' ' + ketKas).toLowerCase();

  // 1. OTOMATIS KE DATA ASET (PENGELUARAN PENGADAAN / PEMBELIAN ASET)
  const isAset = jenisKas.includes('Pengeluaran') && (
    katKas === 'Pengadaan Aset & Inventaris' ||
    katKas === 'Pembelian Aset' ||
    ['Perangkat IT & Komputer', 'Peralatan & Perkakas Kerja', 'Kendaraan Operasional', 'Inventaris Kantor & Furnitur', 'Elektronik & Multimedia', 'Gedung & Properti'].includes(itemKas) ||
    /aset|komputer|laptop|pc|printer|kendaraan|motor|mobil|perkakas|inventaris|meja|kursi/i.test(gabungTeks)
  );

  if (isAset) {
    try {
      const dataAsetList = bacaSheet_('DataAset');
      const matchAsetTag = ketKas.match(/\[ASET:([^\]]+)\]/);
      const existingAset = (dataAsetList || []).find(a =>
        (a.Keterangan || '').includes(tagKas) ||
        (matchAsetTag && a.ID === matchAsetTag[1])
      );

      let targetKatAset = 'Lain-lain';
      if (['Perangkat IT & Komputer', 'Peralatan & Perkakas Kerja', 'Kendaraan Operasional', 'Inventaris Kantor & Furnitur', 'Elektronik & Multimedia', 'Gedung & Properti', 'Lain-lain'].includes(itemKas)) {
        targetKatAset = itemKas;
      } else if (/komputer|laptop|pc|printer|monitor|server|it|router|wifi/i.test(gabungTeks)) {
        targetKatAset = 'Perangkat IT & Komputer';
      } else if (/kendaraan|motor|mobil|truk|pickup/i.test(gabungTeks)) {
        targetKatAset = 'Kendaraan Operasional';
      } else if (/perkakas|alat|mesin|tangga|bor/i.test(gabungTeks)) {
        targetKatAset = 'Peralatan & Perkakas Kerja';
      } else if (/meja|kursi|lemari|furnitur/i.test(gabungTeks)) {
        targetKatAset = 'Inventaris Kantor & Furnitur';
      } else if (/tv|kamera|sound|speaker|proyektor|multimedia/i.test(gabungTeks)) {
        targetKatAset = 'Elektronik & Multimedia';
      } else if (/gedung|tanah|ruko|kantor|properti/i.test(gabungTeks)) {
        targetKatAset = 'Gedung & Properti';
      }

      let namaAset = ketKas.replace(/\[[^\]]+\]/g, '').replace(/^pengadaan aset:\s*/i, '').replace(/\s*\(AST-[^)]+\)\s*$/i, '').trim();
      if (!namaAset) {
        namaAset = itemKas !== 'Lain-lain' ? itemKas : katKas;
      }

      if (existingAset) {
        const ketAsetBaru = (existingAset.Keterangan || '').includes(tagKas)
          ? existingAset.Keterangan
          : `${(existingAset.Keterangan || '').trim()} ${tagKas}`.trim();
        ubahData_('DataAset', existingAset.ID, {
          NamaAset: namaAset,
          KategoriAset: targetKatAset,
          TanggalPerolehan: tglKas,
          HargaPerolehan: nomKas,
          Keterangan: ketAsetBaru || `Pembelian via Buku Arus Kas: ${namaAset} ${tagKas}`
        });
      } else {
        const thn = Utilities.formatDate(new Date(tglKas), Session.getScriptTimeZone(), "yyyy");
        let maxNo = 0;
        (dataAsetList || []).forEach(r => {
          const raw = String(r.KodeAset || '');
          const m = raw.match(/AST-\d{4}-(\d+)/i) || raw.match(/AST-(\d+)/i);
          if (m) {
            const num = parseInt(m[1], 10);
            if (!isNaN(num) && num > maxNo) maxNo = num;
          }
        });
        const kodeAsetBaru = "AST-" + thn + "-" + String(maxNo + 1).padStart(3, '0');

        const asetBaru = {
          KodeAset: kodeAsetBaru,
          NamaAset: namaAset,
          KategoriAset: targetKatAset,
          TanggalPerolehan: tglKas,
          HargaPerolehan: nomKas,
          Kondisi: 'Baik',
          StatusAset: 'Aktif Digunakan',
          Lokasi: 'Kantor CV',
          PenanggungJawab: 'Admin CV',
          NomorSeri: '-',
          Keterangan: `Pembelian via Buku Arus Kas: ${namaAset} ${tagKas}`
        };
        tambahData_('DataAset', asetBaru);
      }
    } catch (errAset) {
      console.error('Gagal sinkron aset otomatis dari arus kas:', errAset);
    }
  }

  // 1.5. OTOMATIS KE DATA PERSEDIAAN / STOK BARANG (PENGELUARAN PENGADAAN PERSEDIAAN)
  const isPersediaan = jenisKas.includes('Pengeluaran') && (
    katKas === 'Pengadaan Persediaan & Stok' ||
    katKas === 'Pembelian Persediaan' ||
    itemKas.includes('Persediaan') ||
    itemKas.includes('Stok') ||
    /persediaan|stok barang/i.test(gabungTeks)
  );

  if (isPersediaan) {
    try {
      dapatkanAtauBuatSheet_('DataPersediaan');
      const dataPrdList = bacaSheet_('DataPersediaan') || [];
      const matchPrdTag = ketKas.match(/\[PERSEDIAAN:([^\]]+)\]/);
      const existingPrd = (dataPrdList || []).find(p =>
        (p.Keterangan || '').includes(tagKas) ||
        (matchPrdTag && p.ID === matchPrdTag[1])
      );

      let targetKatPrd = itemKas || 'Material Proyek';
      let namaBarang = ketKas.replace(/\[[^\]]+\]/g, '').replace(/pengadaan persediaan:?/i, '').replace(/pembelian persediaan:?/i, '').trim();
      if (!namaBarang) namaBarang = itemKas !== 'Lain-lain' ? itemKas : 'Barang Persediaan';

      const jmlKas = Number(kas.Jumlah) || 0;
      const hargaSatuanKas = Number(kas.HargaSatuan) || 0;

      if (existingPrd) {
        const jmlBeli = jmlKas > 0 ? jmlKas : (Number(existingPrd.Jumlah) || 0);
        const hargaSatuanFinal = hargaSatuanKas > 0 ? hargaSatuanKas : (jmlBeli > 0 ? Math.round(nomKas / jmlBeli) : (Number(existingPrd.HargaSatuan) || 0));
        let totalKeluar = 0;
        try {
          const belanjaList = bacaSheet_('DataBelanjaProyek') || [];
          const tagPrdItem = `[PERSEDIAAN:${existingPrd.ID}]`;
          belanjaList.forEach(b => {
            const rKet = (b.Keterangan || '') + ' ' + (b.Uraian || '');
            if (b.IDPersediaan === existingPrd.ID || rKet.includes(tagPrdItem)) {
              totalKeluar += Number(b.Jumlah) || 0;
            }
          });
        } catch (eKeluar) {}
        const sisaBaru = Math.max(0, Number((jmlBeli - totalKeluar).toFixed(4)));
        const statusStokBaru = sisaBaru <= 0 ? 'Habis' : (sisaBaru <= 3 ? 'Menipis' : 'Tersedia');
        const totalNilaiBaru = sisaBaru <= 0 ? 0 : Number((sisaBaru * hargaSatuanFinal).toFixed(2));
        ubahData_('DataPersediaan', existingPrd.ID, {
          NamaBarang: namaBarang,
          KategoriPersediaan: targetKatPrd,
          TanggalMasuk: tglKas,
          Jumlah: sisaBaru,
          TotalNilai: totalNilaiBaru,
          HargaSatuan: hargaSatuanFinal,
          StatusStok: statusStokBaru,
          Keterangan: (existingPrd.Keterangan || '').includes(tagKas) ? existingPrd.Keterangan : `${existingPrd.Keterangan || ''} ${tagKas}`.trim()
        });
      } else {
        const thn = Utilities.formatDate(new Date(tglKas), Session.getScriptTimeZone(), "yyyy");
        let maxNo = 0;
        dataPrdList.forEach(r => {
          const raw = String(r.KodeBarang || '');
          const m = raw.match(/STK-\d{4}-(\d+)/i) || raw.match(/PRD-\d{4}-(\d+)/i) || raw.match(/STK-(\d+)/i);
          if (m) {
            const num = parseInt(m[1], 10);
            if (!isNaN(num) && num > maxNo) maxNo = num;
          }
        });
        const kodeBaru = "STK-" + thn + "-" + String(maxNo + 1).padStart(3, '0');
        const jml = jmlKas > 0 ? jmlKas : 1;
        const hargaSatuanFinal = hargaSatuanKas > 0 ? hargaSatuanKas : Math.round(nomKas / jml);

        const prdBaru = {
          KodeBarang: kodeBaru,
          NamaBarang: namaBarang,
          KategoriPersediaan: targetKatPrd,
          TanggalMasuk: tglKas,
          Jumlah: jml,
          Satuan: 'Unit',
          HargaSatuan: hargaSatuanFinal,
          TotalNilai: nomKas,
          StatusStok: 'Tersedia',
          Lokasi: 'Gudang Utama',
          PenanggungJawab: 'Admin Logistik',
          Keterangan: `Pengadaan via Arus Kas: ${namaBarang} ${tagKas}`
        };
        tambahData_('DataPersediaan', prdBaru);
      }
    } catch (errPrd) {
      console.error('Gagal sinkron persediaan otomatis dari arus kas:', errPrd);
    }
  }

  // 2. OTOMATIS KE DATA PROYEK & PAJAK (PEMASUKAN PENDAPATAN PROYEK)
  const isPemasukanProyek = jenisKas === 'Pemasukan' && (
    katKas === 'Pendapatan Proyek' ||
    Boolean(kas.IDProyek) ||
    /proyek/i.test(katKas)
  );

  if (isPemasukanProyek) {
    try {
      const proyekList = bacaSheet_('DataProyek');
      let targetProyek = null;
      if (kas.IDProyek) {
        targetProyek = (proyekList || []).find(p => p.ID === kas.IDProyek);
      }
      if (!targetProyek && ketKas) {
        targetProyek = (proyekList || []).find(p => ketKas.toLowerCase().includes(p.NamaProyek.toLowerCase()));
      }

      if (targetProyek) {
        // Otomatis ubah status proyek menjadi 'Lunas'
        ubahData_('DataProyek', targetProyek.ID, { Status: 'Lunas' });

        // Update invoice proyek jika ada menjadi 'Lunas' (prioritaskan tag [PROYEK:ID])
        const invoiceList = bacaSheet_('DataInvoice');
        const tagP = `[PROYEK:${targetProyek.ID}]`;
        let invTerkait = (invoiceList || []).find(inv => (inv.Keterangan || '').includes(tagP)) ||
          (invoiceList || []).find(inv => !/\[PROYEK:[^\]]+\]/i.test(inv.Keterangan || '') && inv.JudulPekerjaan === targetProyek.NamaProyek);
        if (invTerkait && invTerkait.Status !== 'Lunas') {
          ubahData_('DataInvoice', invTerkait.ID, { Status: 'Lunas' });
        } else if (!invTerkait) {
          sinkronInvoiceProyekSelesai_();
          const freshInvList = bacaSheet_('DataInvoice') || [];
          invTerkait = freshInvList.find(inv => (inv.Keterangan || '').includes(tagP)) ||
            freshInvList.find(inv => !/\[PROYEK:[^\]]+\]/i.test(inv.Keterangan || '') && inv.JudulPekerjaan === targetProyek.NamaProyek);
        }

        // Tautkan tag [INVOICE:ID] ke transaksi Arus Kas ini agar tidak terjadi duplikasi transaksi
        if (invTerkait) {
          const tagInv = `[INVOICE:${invTerkait.ID}]`;
          if (!(kas.Keterangan || '').includes(tagInv)) {
            const ketUpdated = (kas.Keterangan ? kas.Keterangan + ' ' : '') + tagInv;
            ubahData_('ArusKas', kas.ID, {
              Keterangan: ketUpdated,
              IDProyek: targetProyek.ID
            });
            kas.Keterangan = ketUpdated;
            kas.IDProyek = targetProyek.ID;
          }
        }

        // Pemicu pajak otomatis untuk proyek yang berstatus Lunas
        sinkronPajakProyekLunas_();
      }
    } catch (errProyek) {
      console.error('Gagal sinkron status proyek lunas dari arus kas:', errProyek);
    }
  }

  // 3. OTOMATIS KE KEWAJIBAN PAJAK (PENGELUARAN SETORAN PAJAK)
  const isBayarPajak = jenisKas.includes('Pengeluaran') && (
    katKas === 'Pajak & Legalitas' ||
    /setoran ppn|setoran pph|bayar pajak|kewajiban pajak/i.test(gabungTeks)
  );

  if (isBayarPajak) {
    try {
      const pajakList = bacaSheet_('DataPajak');
      const existingKasPajak = (pajakList || []).find(pj => (pj.Keterangan || '').includes(tagKas));

      if (existingKasPajak) {
        ubahData_('DataPajak', existingKasPajak.ID, {
          Nominal: nomKas,
          TanggalBayar: tglKas,
          StatusPembayaran: 'Lunas'
        });
      } else {
        const targetBelumBayar = (pajakList || []).find(pj =>
          pj.StatusPembayaran !== 'Lunas' &&
          (Number(pj.Nominal) === nomKas || (itemKas && pj.JenisPajak && pj.JenisPajak.toLowerCase().includes(itemKas.toLowerCase())))
        );

        if (targetBelumBayar) {
          ubahData_('DataPajak', targetBelumBayar.ID, {
            StatusPembayaran: 'Lunas',
            TanggalBayar: tglKas,
            Keterangan: (targetBelumBayar.Keterangan || '') + ` ${tagKas}`
          });
        } else {
          const bulanList = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
          const tglD = new Date(tglKas);
          const bln = !isNaN(tglD.getTime()) ? bulanList[tglD.getMonth()] : bulanList[new Date().getMonth()];
          const thn = !isNaN(tglD.getTime()) ? tglD.getFullYear() : new Date().getFullYear();

          tambahData_('DataPajak', {
            JenisPajak: itemKas && itemKas !== 'Lain-lain' ? itemKas : 'Setoran Pajak CV',
            MasaPajakBulan: bln,
            MasaPajakTahun: thn,
            Nominal: nomKas,
            TanggalBayar: tglKas,
            StatusPembayaran: 'Lunas',
            Keterangan: `Pembayaran pajak via Arus Kas: ${ketKas || itemKas} ${tagKas}`
          });
        }
      }
    } catch (errPajak) {
      console.error('Gagal sinkron pembayaran pajak dari arus kas:', errPajak);
    }
  }

  // 4. OTOMATIS KE BELANJA PROYEK (PENGELUARAN DENGAN IDPROYEK)
  if (jenisKas.includes('Pengeluaran') && kas.IDProyek) {
    try {
      const belanjaList = bacaSheet_('DataBelanjaProyek') || [];
      const matchBelanja = (kas.Keterangan || '').match(/\[BELANJA:([^\]]+)\]/);
      const idBelanjaTerkait = matchBelanja ? matchBelanja[1] : null;

      let existingBelanja = null;
      if (idBelanjaTerkait) {
        existingBelanja = belanjaList.find(b => b.ID === idBelanjaTerkait);
      }
      if (!existingBelanja) {
        existingBelanja = belanjaList.find(b =>
          (b.Keterangan || '').includes(tagKas) ||
          (b.Uraian || '').includes(tagKas) ||
          (b.IDProyek === kas.IDProyek && String(b.Tanggal).substring(0, 10) === String(tglKas).substring(0, 10) && Number(b.Nominal) === Number(nomKas) && (!b.Keterangan || b.Keterangan === '-' || b.Keterangan === ''))
        );
      }

      const deskripsiBersih = (ketKas || itemKas || 'Operasional Proyek')
        .replace(/\[KAS:[^\]]+\]/g, '')
        .replace(/\[BELANJA:[^\]]+\]/g, '')
        .replace(/\[PROYEK:[^\]]+\]/g, '')
        .trim() || 'Operasional Proyek';
      const uraianBelanja = `${deskripsiBersih} ${tagKas}`.trim();
      const katKebutuhan = itemKas || katKas || 'Material Proyek';

      if (existingBelanja) {
        ubahData_('DataBelanjaProyek', existingBelanja.ID, {
          IDProyek: kas.IDProyek,
          Tanggal: tglKas,
          Nominal: nomKas,
          KategoriKebutuhan: katKebutuhan,
          Keterangan: uraianBelanja,
          Kategori: katKebutuhan,
          Uraian: uraianBelanja
        });
        if (!idBelanjaTerkait) {
          const ketUpdated = (kas.Keterangan ? kas.Keterangan + ' ' : '') + `[BELANJA:${existingBelanja.ID}]`;
          ubahData_('ArusKas', kas.ID, { Keterangan: ketUpdated.trim() });
          kas.Keterangan = ketUpdated.trim();
        }
      } else {
        const bBaru = tambahData_('DataBelanjaProyek', {
          IDProyek: kas.IDProyek,
          Tanggal: tglKas,
          KategoriKebutuhan: katKebutuhan,
          Nominal: nomKas,
          Keterangan: uraianBelanja,
          Kategori: katKebutuhan,
          Uraian: uraianBelanja
        });
        const ketUpdated = (kas.Keterangan ? kas.Keterangan + ' ' : '') + `[BELANJA:${bBaru.ID}]`;
        ubahData_('ArusKas', kas.ID, { Keterangan: ketUpdated.trim() });
        kas.Keterangan = ketUpdated.trim();
      }
      sinkronPajakProyekLunas_();
    } catch (errBelanja) {
      console.error('Gagal sinkron belanja proyek dari arus kas:', errBelanja);
    }
  } else if (!jenisKas.includes('Pengeluaran') || !kas.IDProyek) {
    // Jika diubah menjadi bukan pengeluaran proyek, bersihkan belanja proyek lama dengan tagKas ini
    try {
      const belanjaList = bacaSheet_('DataBelanjaProyek') || [];
      const matchBelanja = (kas.Keterangan || '').match(/\[BELANJA:([^\]]+)\]/);
      const idBelanjaTerkait = matchBelanja ? matchBelanja[1] : null;

      belanjaList.forEach(b => {
        if ((b.Keterangan || '').includes(tagKas) || (b.Uraian || '').includes(tagKas) || (idBelanjaTerkait && b.ID === idBelanjaTerkait)) {
          hapusData_('DataBelanjaProyek', b.ID);
        }
      });
    } catch (e) { }
  }

  // 5. OTOMATIS KE MODAL & DIVIDEN
  if (jenisKas === 'Pemasukan' && (katKas === 'Modal Sekutu' || /setoran modal|penyetoran modal/i.test(gabungTeks))) {
    try {
      const modalList = bacaSheet_('PencatatanModal');
      const existModal = (modalList || []).find(m => (m.Keterangan || '').includes(tagKas));
      const idSekutuVal = (dataAsli && dataAsli.IDSekutu) || kas.IDSekutu || ((kas.Keterangan || '').match(/\[SEKUTU:([^\]]+)\]/) || [])[1] || '';

      const deskripsiBersih = (ketKas || itemKas || 'Setoran Modal Sekutu').replace(/\[SEKUTU:[^\]]+\]/g, '').replace(/\[KAS:[^\]]+\]/g, '').trim();
      const payloadModal = {
        Tanggal: tglKas,
        IDSekutu: idSekutuVal,
        JenisTransaksi: 'Setoran Modal',
        Nominal: nomKas,
        Keterangan: `${deskripsiBersih || 'Setoran Modal Sekutu'} ${tagKas}`
      };

      if (existModal) {
        ubahData_('PencatatanModal', existModal.ID, payloadModal);
      } else {
        tambahData_('PencatatanModal', payloadModal);
      }
    } catch (e) { }
  } else if (jenisKas.includes('Pengeluaran') && (/penarikan modal|prive/i.test(gabungTeks))) {
    try {
      const modalList = bacaSheet_('PencatatanModal');
      const existModal = (modalList || []).find(m => (m.Keterangan || '').includes(tagKas));
      if (!existModal) {
        tambahData_('PencatatanModal', {
          Tanggal: tglKas,
          JenisTransaksi: 'Penarikan Modal',
          Nominal: nomKas,
          Keterangan: `Penarikan modal via Arus Kas ${tagKas}`
        });
      }
    } catch (e) { }
  } else if (jenisKas.includes('Pengeluaran') && (katKas === 'Modal & Dividen' || /dividen|bagi hasil/i.test(gabungTeks))) {
    // Abaikan jika pengeluaran adalah transaksi penarikan dividen (agar tidak tercatat sebagai hak dividen baru)
    if (gabungTeks.includes('penarikan_dividen') || gabungTeks.includes('penarikan dividen')) {
      return;
    }
    try {
      const divList = bacaSheet_('PembagianKeuntungan');
      const existDiv = (divList || []).find(d => (d.Keterangan || '').includes(tagKas));
      if (!existDiv) {
        tambahData_('PembagianKeuntungan', {
          Tanggal: tglKas,
          Nominal: nomKas,
          Keterangan: `Bagi hasil via Arus Kas: ${ketKas || itemKas} ${tagKas}`
        });
      }
    } catch (e) { }
  }
}
// ===== AKHIR BLOK: M4_ARUS_KAS =====

// ===== BLOK: M3_MODAL =====
function getModal(token) {
  return respon(() => {
    const user = cekSesi(token);
    return urutkanTerbaru_(bacaSheet_('PencatatanModal'), 'Tanggal');
  });
}
function simpanModal(token, data) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);
    data.Nominal = parseNominal_(data.Nominal);
    if (isNaN(data.Nominal) || data.Nominal <= 0 || !data.Tanggal) throw new Error("Nominal dan tanggal wajib diisi");

    const res = data.ID ? ubahData_('PencatatanModal', data.ID, data) : tambahData_('PencatatanModal', data);

    // Sinkronisasi otomatis dua arah ke Buku Arus Kas
    try {
      const isSetoran = res.JenisTransaksi === 'Setoran Modal';
      const jenisKas = isSetoran ? 'Pemasukan' : 'Pengeluaran (Belanja)';
      const katKas = isSetoran ? 'Modal Sekutu' : 'Modal & Dividen';
      const itemKas = isSetoran ? 'Penyetoran Modal Sekutu' : 'Penarikan Modal / Prive';

      const sekutuList = [...(bacaSheet_('DataSekutuPasif') || []), ...(bacaSheet_('DataSekutuAktif') || [])];
      const sekutu = sekutuList.find(s => s.ID === res.IDSekutu);
      const namaSekutu = sekutu ? sekutu.NamaSekutu : (res.IDSekutu || 'Sekutu');
      const tagModal = `[MODAL:${res.ID}]`;
      const ketDesc = (res.Keterangan || '').replace(/\[KAS:[^\]]+\]/g, '').replace(/\[MODAL:[^\]]+\]/g, '').trim();
      const ketKas = `${res.JenisTransaksi}: ${namaSekutu}${ketDesc ? ' - ' + ketDesc : ''} ${tagModal}`.trim();

      const semuaKas = bacaSheet_('ArusKas') || [];
      const kasTerkait = semuaKas.find(k => (k.Keterangan || '').includes(tagModal));

      const payloadKas = {
        Tanggal: res.Tanggal,
        JenisArusKas: jenisKas,
        KategoriTransaksi: katKas,
        KategoriItem: itemKas,
        IDProyek: '',
        IDSekutu: res.IDSekutu || '',
        Nominal: Number(res.Nominal) || 0,
        Keterangan: ketKas
      };

      if (kasTerkait) {
        ubahData_('ArusKas', kasTerkait.ID, payloadKas);
      } else {
        const newKas = tambahData_('ArusKas', payloadKas);
        if (newKas && newKas.ID) {
          const ketUpdated = `${ketDesc} [KAS:${newKas.ID}]`.trim();
          ubahData_('PencatatanModal', res.ID, { Keterangan: ketUpdated });
        }
      }
    } catch (errSyncKas) {
      console.error('Gagal sinkron modal ke arus kas:', errSyncKas);
    }

    return res;
  });
}
function hapusModal(token, id) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);
    try {
      const modalList = bacaSheet_('PencatatanModal');
      const targetM = (modalList || []).find(m => m.ID === id);
      if (targetM && targetM.Keterangan) {
        const matchKas = targetM.Keterangan.match(/\[KAS:([^\]]+)\]/);
        if (matchKas) hapusData_('ArusKas', matchKas[1]);
      }
      // Hapus juga jika ada transaksi kas bertag [MODAL:ID]
      const tagModal = `[MODAL:${id}]`;
      const semuaKas = bacaSheet_('ArusKas') || [];
      semuaKas.forEach(k => {
        if ((k.Keterangan || '').includes(tagModal)) hapusData_('ArusKas', k.ID);
      });
    } catch (e) { }
    return hapusData_('PencatatanModal', id);
  });
}
// ===== AKHIR BLOK: M3_MODAL =====

// ===== BLOK: M7_PAJAK =====

function sinkronPajakProyekLunas_() {
  try {
    const proyekList = bacaSheet_('DataProyek');
    const arusKas = bacaSheet_('ArusKas');
    const pajakList = bacaSheet_('DataPajak');

    const bulanList = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    const now = new Date();
    const bulanIni = bulanList[now.getMonth()];
    const tahunIni = now.getFullYear();

    // 1. Bersihkan pajak otomatis untuk proyek yang SUDAH TIDAK ADA atau TIDAK LAGI BERSTATUS LUNAS
    pajakList.forEach(pj => {
      const ket = pj.Keterangan || '';
      const match = ket.match(/\[PROYEK:([^\]]+)\]/);
      if (match) {
        const idP = match[1];
        const adaProyekLunas = proyekList.some(p => p.ID === idP && p.Status === 'Lunas');
        if (!adaProyekLunas) {
          hapusData_('DataPajak', pj.ID);
        }
      }
    });

    // 2. Hitung belanja per proyek dari sheet mandiri DataBelanjaProyek
    const belanjaPerProyek = {};
    const belanjaList = bacaSheet_('DataBelanjaProyek');
    (belanjaList || []).forEach(t => {
      const idP = t.IDProyek;
      if (idP) {
        belanjaPerProyek[idP] = (belanjaPerProyek[idP] || 0) + (Number(t.Nominal) || 0);
      }
    });

    // 3. Tambah atau perbarui pajak 11% dari laba proyek LUNAS
    const pajakListSegar = bacaSheet_('DataPajak');
    proyekList.forEach(p => {
      if (p.Status === 'Lunas') {
        const nilaiKontrak = Number(p.NilaiKontrak) || 0;
        const totalBelanja = belanjaPerProyek[p.ID] || 0;
        const labaProyek = Math.max(0, nilaiKontrak - totalBelanja);
        const nilaiPajak11 = Math.round(labaProyek * 0.11);

        const tagProyek = `[PROYEK:${p.ID}]`;
        const existingPajak = (pajakListSegar || []).find(pj => (pj.Keterangan || '').includes(tagProyek));

        if (nilaiPajak11 <= 0) {
          // Jika laba proyek 0 atau defisit, hapus kewajiban pajak otomatis jika ada
          if (existingPajak) {
            hapusData_('DataPajak', existingPajak.ID);
          }
          return;
        }

        if (!existingPajak) {
          const dataBaru = {
            JenisPajak: 'PPN (11% Laba Proyek)',
            MasaPajakBulan: bulanIni,
            MasaPajakTahun: tahunIni,
            Nominal: nilaiPajak11,
            TanggalBayar: '',
            StatusPembayaran: 'Belum Bayar',
            Keterangan: `Pajak 11% laba Proyek: ${p.NamaProyek} (Laba: Rp ${labaProyek.toLocaleString('id-ID')}) ${tagProyek}`
          };
          tambahData_('DataPajak', dataBaru);
        } else {
          if (Number(existingPajak.Nominal) !== nilaiPajak11 || existingPajak.JenisPajak !== 'PPN (11% Laba Proyek)') {
            ubahData_('DataPajak', existingPajak.ID, {
              JenisPajak: 'PPN (11% Laba Proyek)',
              Nominal: nilaiPajak11,
              Keterangan: `Pajak 11% laba Proyek: ${p.NamaProyek} (Laba: Rp ${labaProyek.toLocaleString('id-ID')}) ${tagProyek}`
            });
          }
        }
      }
    });
  } catch (errSinkron) {
    console.error('Gagal sinkron pajak proyek lunas:', errSinkron);
  }
  try {
    sinkronisasiDividenProyekLunas_();
  } catch (errDiv) {
    console.error('Gagal sinkron dividen dari pajak proyek lunas:', errDiv);
  }
}

function getPajak(token) {
  return respon(() => {
    const user = cekSesi(token);
    return urutkanTerbaru_(bacaSheet_('DataPajak'), 'TanggalBayar');
  });
}
function simpanPajak(token, data) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);
    data.Nominal = parseNominal_(data.Nominal);
    if (isNaN(data.Nominal) || data.Nominal <= 0) throw new Error("Nominal pajak wajib diisi");

    const pajakList = bacaSheet_('DataPajak') || [];
    const existPajak = data.ID ? pajakList.find(p => p.ID === data.ID) : null;
    const isLunas = String(data.StatusPembayaran || '').toLowerCase() === 'lunas';

    const res = data.ID ? ubahData_('DataPajak', data.ID, data) : tambahData_('DataPajak', data);
    const idPajak = data.ID || (res && res.ID);

    // Sinkronkan ke Arus Kas jika status pembayaran Lunas
    if (isLunas) {
      const arusKasList = bacaSheet_('ArusKas') || [];
      const matchKas = arusKasList.find(k =>
        (k.Keterangan || '').includes(`[PAJAK:${idPajak}]`) ||
        ((data.Keterangan || '').includes(`[KAS:${k.ID}]`))
      );

      const nomPajak = Number(data.Nominal) || 0;
      const tglPajak = data.TanggalBayar || formatTglISO_(new Date());
      const tagPajak = `[PAJAK:${idPajak}]`;
      const ketKas = `Pembayaran Pajak: ${data.JenisPajak || 'Pajak CV'} (${data.MasaPajakBulan || ''} ${data.MasaPajakTahun || ''}) - ${data.Keterangan || ''} ${tagPajak}`.trim();

      if (matchKas) {
        ubahData_('ArusKas', matchKas.ID, {
          Tanggal: tglPajak,
          Nominal: nomPajak,
          Keterangan: ketKas
        });
      } else {
        const newKas = tambahData_('ArusKas', {
          Tanggal: tglPajak,
          JenisArusKas: 'Pengeluaran (Belanja)',
          KategoriTransaksi: 'Pajak & Legalitas',
          KategoriItem: data.JenisPajak || 'Setoran Pajak CV',
          Nominal: nomPajak,
          Jumlah: 1,
          HargaSatuan: nomPajak,
          Keterangan: ketKas
        });
        if (newKas && newKas.ID && !((data.Keterangan || '').includes(`[KAS:${newKas.ID}]`))) {
          const updatedKet = (data.Keterangan ? data.Keterangan + ' ' : '') + `[KAS:${newKas.ID}]`;
          ubahData_('DataPajak', idPajak, { Keterangan: updatedKet.trim() });
        }
      }
    } else if (existPajak && existPajak.StatusPembayaran === 'Lunas') {
      // Jika status diubah kembali menjadi Belum Bayar, bersihkan catatan pengeluaran kas terkait
      const arusKasList = bacaSheet_('ArusKas') || [];
      const matchKas = arusKasList.find(k =>
        (k.Keterangan || '').includes(`[PAJAK:${idPajak}]`) ||
        ((existPajak.Keterangan || '').includes(`[KAS:${k.ID}]`))
      );
      if (matchKas) {
        hapusData_('ArusKas', matchKas.ID);
      }
    }

    return res;
  });
}
function hapusPajak(token, id) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);

    // Jika pajak ini dibayar / dibuat via Arus Kas ([KAS:ID]), hapus juga transaksi kas-nya
    try {
      const pajakList = bacaSheet_('DataPajak');
      const targetP = (pajakList || []).find(p => p.ID === id);
      if (targetP && targetP.Keterangan) {
        const matchKas = targetP.Keterangan.match(/\[KAS:([^\]]+)\]/);
        if (matchKas) hapusData_('ArusKas', matchKas[1]);
      }
    } catch (e) { }

    const res = hapusData_('DataPajak', id);
    bersihkanCacheSheet_('DataPajak');
    bersihkanCacheSheet_('ArusKas');
    return res;
  });
}
// ===== AKHIR BLOK: M7_PAJAK =====

// ===== BLOK: M9_INVOICE =====
function susunItemsInvoiceDariProyek_(proyekObj, belanjaList) {
  const nilaiKontrak = Number(proyekObj.NilaiKontrak) || 0;
  const tagP = `[PROYEK:${proyekObj.ID}]`;
  const terkait = (belanjaList || []).filter(b =>
    b.IDProyek === proyekObj.ID ||
    (b.Keterangan || '').includes(tagP) ||
    (b.Uraian || '').includes(tagP)
  );

  if (terkait.length === 0) {
    return [{
      deskripsi: proyekObj.NamaProyek,
      qty: 1,
      harga: nilaiKontrak,
      total: nilaiKontrak
    }];
  }

  let totalBelanja = 0;
  const items = terkait.map(b => {
    const desk = String(b.Keterangan || b.Uraian || '')
      .replace(/\[KAS:[^\]]+\]/g, '')
      .replace(/\[BELANJA:[^\]]+\]/g, '')
      .replace(/\[PROYEK:[^\]]+\]/g, '')
      .replace(/\[SUMBER:[^\]]+\]/g, '')
      .replace(/\[PERSEDIAAN:[^\]]+\]/g, '')
      .trim() || b.KategoriKebutuhan || 'Belanja Proyek';
    const qty = Number(b.Jumlah) > 0 ? Number(b.Jumlah) : 1;
    const total = Number(b.Nominal) || 0;
    const harga = Number(b.HargaSatuan) > 0 ? Number(b.HargaSatuan) : (qty > 0 ? Number((total / qty).toFixed(2)) : total);
    totalBelanja += total;
    return { deskripsi: desk, qty: qty, harga: harga, total: total };
  });

  const selisih = Number((nilaiKontrak - totalBelanja).toFixed(2));
  if (selisih > 0) {
    items.push({
      deskripsi: `Jasa & Pelaksanaan Proyek: ${proyekObj.NamaProyek}`,
      qty: 1,
      harga: selisih,
      total: selisih
    });
  }

  return items;
}

function sinkronInvoiceProyekSelesai_(opts) {
  try {
    const proyekList = bacaSheet_('DataProyek');
    const invoiceList = bacaSheet_('DataInvoice');
    const belanjaList = bacaSheet_('DataBelanjaProyek') || [];

    const now = new Date();
    const tz = Session.getScriptTimeZone() || 'Asia/Jakarta';
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const todayStr = Utilities.formatDate(now, tz, "yyyy-MM-dd");

    // Hitung nomor invoice / no trans tertinggi yang sudah ada
    let maxTransNum = 0;
    (invoiceList || []).forEach(inv => {
      const nt = parseInt(inv.NoTrans, 10);
      if (!isNaN(nt) && nt > maxTransNum) maxTransNum = nt;
      const m = String(inv.NoInvoice || '').match(/INV\/\d{4}\/\d{2}\/(\d+)/i);
      if (m) {
        const num = parseInt(m[1], 10);
        if (!isNaN(num) && num > maxTransNum) maxTransNum = num;
      }
    });

    (proyekList || []).forEach(p => {
      if (p.Status === 'Selesai' || p.Status === 'Lunas') {
        const tagProyek = `[PROYEK:${p.ID}]`;
        // Prioritaskan pencocokan berdasarkan ID proyek ([PROYEK:ID]) agar proyek berbeda dengan nama sama tetap dibuatkan invoice masing-masing
        let existingInv = (invoiceList || []).find(inv => (inv.Keterangan || '').includes(tagProyek));
        if (!existingInv) {
          existingInv = (invoiceList || []).find(inv =>
            !/\[PROYEK:[^\]]+\]/i.test(inv.Keterangan || '') &&
            inv.JudulPekerjaan === p.NamaProyek &&
            inv.Kepada === p.Klien
          );
          if (existingInv) {
            const ketWithTag = ((existingInv.Keterangan || '') + ' ' + tagProyek).trim();
            ubahData_('DataInvoice', existingInv.ID, { Keterangan: ketWithTag });
            existingInv.Keterangan = ketWithTag;
          }
        }

        const nilaiKontrak = Number(p.NilaiKontrak) || 0;
        const targetStatus = p.Status === 'Lunas' ? 'Lunas' : 'Draft';
        const isBaruSelesai = Boolean(opts && opts.proyekBaruSelesaiId === p.ID);
        const tglInvoiceSelesai = (isBaruSelesai && opts.tanggalSelesai) ? opts.tanggalSelesai : todayStr;

        if (!existingInv) {
          maxTransNum++;
          const noTrans = String(maxTransNum).padStart(3, '0');
          const noInvoice = `INV/${year}/${month}/${noTrans}`;

          const itemDefault = susunItemsInvoiceDariProyek_(p, belanjaList);

          const invoiceBaru = {
            NoInvoice: noInvoice,
            NoTrans: noTrans,
            Kepada: p.Klien || 'Klien Proyek',
            Tanggal: tglInvoiceSelesai,
            JudulPekerjaan: p.NamaProyek,
            ItemsJSON: JSON.stringify(itemDefault),
            Subtotal: nilaiKontrak,
            PpnPersen: 0,
            PpnNominal: 0,
            TotalTagihan: nilaiKontrak,
            BankPembayaran: 'Bank Jatim',
            NoRekening: '004-110-3361',
            AtasNama: 'CV Bhaskara Solusindo Utama',
            NamaPenandatangan: 'Gusti Muhammad Bahrudin',
            Status: targetStatus,
            Keterangan: `Invoice otomatis proyek ${p.Status.toLowerCase()} ${tagProyek}`
          };

          const createdInv = tambahData_('DataInvoice', invoiceBaru);
          if (createdInv && Array.isArray(invoiceList)) invoiceList.push(createdInv);
        } else {
          // Jika status proyek Lunas dan status invoice masih Draft, perbarui status invoice ke Lunas
          if (p.Status === 'Lunas' && existingInv.Status !== 'Lunas') {
            ubahData_('DataInvoice', existingInv.ID, { Status: 'Lunas' });
          } else if (existingInv.Status === 'Draft') {
            const isEditedManual = String(existingInv.Keterangan || '').includes('[EDIT_MANUAL]');
            if (!isEditedManual) {
              const updatedItems = susunItemsInvoiceDariProyek_(p, belanjaList);
              const updatedItemsJson = JSON.stringify(updatedItems);
              const currentItemsJson = typeof existingInv.ItemsJSON === 'string' ? existingInv.ItemsJSON : JSON.stringify(existingInv.ItemsJSON || []);
              if (currentItemsJson !== updatedItemsJson || Number(existingInv.TotalTagihan) !== nilaiKontrak || isBaruSelesai) {
                const updPayload = {
                  Kepada: p.Klien || existingInv.Kepada,
                  JudulPekerjaan: p.NamaProyek,
                  ItemsJSON: updatedItemsJson,
                  Subtotal: nilaiKontrak,
                  TotalTagihan: nilaiKontrak
                };
                if (isBaruSelesai) updPayload.Tanggal = tglInvoiceSelesai;
                ubahData_('DataInvoice', existingInv.ID, updPayload);
              }
            } else if (isBaruSelesai && existingInv.Tanggal !== tglInvoiceSelesai) {
              ubahData_('DataInvoice', existingInv.ID, { Tanggal: tglInvoiceSelesai });
            }
          }
        }
      }
    });
  } catch (errInv) {
    console.error('Gagal sinkron invoice proyek selesai:', errInv);
  }
}

// Sinkronisasi otomatis: Invoice berstatus Lunas -> Dana masuk di Buku Arus Kas
function sinkronSemuaInvoiceLunasKeArusKas_() {
  try {
    const invoiceList = bacaSheet_('DataInvoice') || [];
    const arusKasList = bacaSheet_('ArusKas') || [];
    const proyekList = bacaSheet_('DataProyek') || [];

    // 1. Bersihkan transaksi kas dari invoice yang sudah tidak berstatus Lunas atau sudah dihapus
    (arusKasList || []).forEach(kas => {
      const ket = kas.Keterangan || '';
      const match = ket.match(/\[INVOICE:([^\]]+)\]/);
      if (match) {
        const idInv = match[1];
        const invoiceTerkait = (invoiceList || []).find(inv => inv.ID === idInv);
        if (!invoiceTerkait || invoiceTerkait.Status !== 'Lunas') {
          // Jika transaksi kas otomatis ("Pelunasan Invoice No."), hapus barisnya
          if (ket.includes('Pelunasan Invoice No.')) {
            hapusData_('ArusKas', kas.ID);
          } else {
            // Jika transaksi manual yang diinput user, cukup buang tag [INVOICE:...] agar data kas user tetap aman
            ubahData_('ArusKas', kas.ID, { Keterangan: ket.replace(match[0], '').trim() });
          }
        }
      }
    });

    // Ambil data kas terbaru setelah proses pembersihan
    let arusKasSegar = bacaSheet_('ArusKas') || [];

    // 2. DEDUKASI & TAUTKAN: Setiap invoice yang berstatus Lunas
    (invoiceList || []).forEach(inv => {
      if (inv.Status === 'Lunas') {
        const tagInv = `[INVOICE:${inv.ID}]`;
        const nominalInv = Number(inv.TotalTagihan) || 0;
        const tglKas = inv.Tanggal || Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");

        // Cari ID Proyek jika ada
        let idProyek = '';
        const mProyek = (inv.Keterangan || '').match(/\[PROYEK:([^\]]+)\]/);
        if (mProyek) {
          idProyek = mProyek[1];
        } else {
          const p = (proyekList || []).find(x => x.NamaProyek === inv.JudulPekerjaan);
          if (p) idProyek = p.ID;
        }

        if (idProyek) {
          const p = (proyekList || []).find(x => x.ID === idProyek);
          if (p && p.Status !== 'Lunas') {
            ubahData_('DataProyek', p.ID, { Status: 'Lunas' });
          }
        }

        // Cari transaksi kas terkait:
        // A. Transaksi kas yang punya tag [INVOICE:inv.ID]
        let kasPunyaTag = arusKasSegar.find(k => (k.Keterangan || '').includes(tagInv));

        // B. Transaksi kas manual user untuk proyek ini (tanpa awalan otomatis "Pelunasan Invoice No.")
        let kasManualUser = null;
        if (idProyek) {
          kasManualUser = arusKasSegar.find(k =>
            k.JenisArusKas === 'Pemasukan' &&
            k.IDProyek === idProyek &&
            !(k.Keterangan || '').includes('Pelunasan Invoice No.')
          );
        }

        // C. JIKA KEDUANYA ADA (DUPLIKAT):
        // Hapus yang otomatis ("Pelunasan Invoice No.") dan pertahankan yang manual user!
        if (kasPunyaTag && kasManualUser && kasPunyaTag.ID !== kasManualUser.ID) {
          hapusData_('ArusKas', kasPunyaTag.ID);
          if (!(kasManualUser.Keterangan || '').includes(tagInv)) {
            const ketTaut = (kasManualUser.Keterangan ? kasManualUser.Keterangan + ' ' : '') + tagInv;
            ubahData_('ArusKas', kasManualUser.ID, { Keterangan: ketTaut });
            kasManualUser.Keterangan = ketTaut;
          }
          // Refresh list
          arusKasSegar = bacaSheet_('ArusKas') || [];
          kasPunyaTag = kasManualUser;
        } else if (!kasPunyaTag && kasManualUser) {
          // Belum ada tag di manual user, tautkan!
          const ketTaut = (kasManualUser.Keterangan ? kasManualUser.Keterangan + ' ' : '') + tagInv;
          ubahData_('ArusKas', kasManualUser.ID, { Keterangan: ketTaut });
          kasManualUser.Keterangan = ketTaut;
          kasPunyaTag = kasManualUser;
        }

        // D. JIKA SAMA SEKALI BELUM ADA TRANSAKSI KAS untuk invoice / proyek ini:
        if (!kasPunyaTag) {
          const ketKas = `Pelunasan Invoice No. ${inv.NoInvoice} - Proyek: ${inv.JudulPekerjaan} ${tagInv}`;
          const dataKasBaru = {
            Tanggal: tglKas,
            JenisArusKas: 'Pemasukan',
            KategoriTransaksi: 'Pendapatan Proyek',
            KategoriItem: 'Pelunasan Kontrak Proyek',
            IDProyek: idProyek,
            Nominal: nominalInv,
            Keterangan: ketKas
          };
          const newK = tambahData_('ArusKas', dataKasBaru);
          arusKasSegar.push(newK);
        }
      }
    });

    try { sinkronPajakProyekLunas_(); } catch (e) { }
  } catch (errSinkronInv) {
    console.error('Gagal sinkron invoice lunas ke arus kas:', errSinkronInv);
  }
}

function getInvoice(token) {
  return respon(() => {
    const user = cekSesi(token);
    const data = bacaSheet_('DataInvoice');
    const mapped = (data || []).map(inv => {
      let items = [];
      try {
        items = typeof inv.ItemsJSON === 'string' ? JSON.parse(inv.ItemsJSON) : (inv.ItemsJSON || []);
      } catch (e) {
        items = [];
      }
      return Object.assign({}, inv, { items });
    });
    return urutkanTerbaru_(mapped, 'Tanggal');
  });
}

function simpanInvoice(token, data) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);
    if (!data.NoInvoice) throw new Error("Nomor invoice wajib diisi");
    if (!data.Kepada) throw new Error("Penerima tagihan (Kepada Yth.) wajib diisi");
    if (!data.JudulPekerjaan) throw new Error("Uraian / Judul pekerjaan invoice wajib diisi");

    let ketFinal = String(data.Keterangan || '').trim();
    if (data.ID) {
      const oldInv = (bacaSheet_('DataInvoice') || []).find(x => x.ID === data.ID);
      if (oldInv && oldInv.Keterangan) {
        const mProy = String(oldInv.Keterangan).match(/\[PROYEK:[^\]]+\]/);
        if (mProy && !ketFinal.includes(mProy[0])) {
          ketFinal = (ketFinal ? ketFinal + ' ' : '') + mProy[0];
        }
      }
      if (!ketFinal.includes('[EDIT_MANUAL]')) {
        ketFinal = (ketFinal ? ketFinal + ' ' : '') + '[EDIT_MANUAL]';
      }
    }

    const payload = {
      NoInvoice: data.NoInvoice,
      NoTrans: data.NoTrans || '',
      Kepada: data.Kepada,
      Tanggal: data.Tanggal || Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd"),
      JudulPekerjaan: data.JudulPekerjaan,
      ItemsJSON: typeof data.ItemsJSON === 'string' ? data.ItemsJSON : JSON.stringify(data.ItemsJSON || []),
      Subtotal: parseNominal_(data.Subtotal),
      PpnPersen: parseNominal_(data.PpnPersen),
      PpnNominal: parseNominal_(data.PpnNominal),
      TotalTagihan: parseNominal_(data.TotalTagihan),
      BankPembayaran: data.BankPembayaran || 'Bank Jatim',
      NoRekening: data.NoRekening || '004-110-3361',
      AtasNama: data.AtasNama || 'CV Bhaskara Solusindo Utama',
      NamaPenandatangan: data.NamaPenandatangan || 'Gusti Muhammad Bahrudin',
      Status: data.Status || 'Draft',
      Keterangan: ketFinal
    };

    const res = data.ID ? ubahData_('DataInvoice', data.ID, payload) : tambahData_('DataInvoice', payload);
    if (data.ID && payload.Status !== 'Lunas') {
      try {
        const tagInv = `[INVOICE:${data.ID}]`;
        const kasList = bacaSheet_('ArusKas') || [];
        kasList.forEach(k => {
          if ((k.Keterangan || '').includes(tagInv)) hapusData_('ArusKas', k.ID);
        });
      } catch (e) {}
    }
    try { sinkronSemuaInvoiceLunasKeArusKas_(); } catch (e) { }
    try { sinkronPajakProyekLunas_(); } catch (e) { }
    try { sinkronisasiDividenProyekLunas_(); } catch (e) { }
    bersihkanCacheSheet_('DataInvoice');
    bersihkanCacheSheet_('ArusKas');
    bersihkanCacheSheet_('DataProyek');
    bersihkanCacheSheet_('DataPajak');
    bersihkanCacheSheet_('PembagianKeuntungan');
    let items = [];
    try {
      items = typeof res.ItemsJSON === 'string' ? JSON.parse(res.ItemsJSON) : (res.ItemsJSON || []);
    } catch (e) { }
    return Object.assign({}, res, { items });
  });
}

function hapusInvoice(token, id) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);

    const tagInv = `[INVOICE:${id}]`;
    const invoiceList = bacaSheet_('DataInvoice');
    const targetInv = (invoiceList || []).find(x => x.ID === id);

    let idProyekTerkait = '';
    if (targetInv && targetInv.Keterangan) {
      const matchP = targetInv.Keterangan.match(/\[PROYEK:([^\]]+)\]/);
      if (matchP) idProyekTerkait = matchP[1];
    }

    // 1. Hapus transaksi Arus Kas yang tersinkron dari invoice ini
    try {
      const kasList = bacaSheet_('ArusKas');
      (kasList || []).forEach(kas => {
        if ((kas.Keterangan || '').includes(tagInv)) {
          hapusData_('ArusKas', kas.ID);
        }
      });
    } catch (e) { }

    // 2. Hapus data invoice utama
    const res = hapusData_('DataInvoice', id);

    // 3. Jika proyek terkait tadinya berstatus Lunas, cek apakah masih ada invoice lunas atau kas masuk lain
    if (idProyekTerkait) {
      try {
        const invSegar = bacaSheet_('DataInvoice');
        const kasSegar = bacaSheet_('ArusKas');
        const adaInvLunas = (invSegar || []).some(x => (x.Keterangan || '').includes(`[PROYEK:${idProyekTerkait}]`) && x.Status === 'Lunas');
        const adaKasMasuk = (kasSegar || []).some(x => x.IDProyek === idProyekTerkait && x.JenisArusKas === 'Pemasukan');
        if (!adaInvLunas && !adaKasMasuk) {
          ubahData_('DataProyek', idProyekTerkait, { Status: 'Selesai' });
        }
      } catch (eP) { }
    }

    // 4. Lakukan perhitungan ulang sinkronisasi pajak & kas
    try { sinkronPajakProyekLunas_(); } catch (e) { }
    try { sinkronSemuaInvoiceLunasKeArusKas_(); } catch (e) { }

    return res;
  });
}
// ===== AKHIR BLOK: M9_INVOICE =====