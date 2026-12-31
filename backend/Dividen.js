// ===== BLOK: M5_DIVIDEN =====
function sinkronisasiDividenProyekLunas_() {
  try {
    const proyekList = bacaSheet_('DataProyek');
    const belanjaList = bacaSheet_('DataBelanjaProyek');
    const sekutuPasif = bacaSheet_('DataSekutuPasif');
    const sekutuAktif = bacaSheet_('DataSekutuAktif');
    const divList = bacaSheet_('PembagianKeuntungan');

    // 1. Hitung total belanja khusus per proyek
    const belanjaPerProyek = {};
    (belanjaList || []).forEach(b => {
      const idP = b.IDProyek;
      if (idP) {
        belanjaPerProyek[idP] = (belanjaPerProyek[idP] || 0) + (Number(b.Nominal) || 0);
      }
    });

    const bulanList = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
    const now = new Date();
    const bulanIni = bulanList[now.getMonth()];
    const tahunIni = now.getFullYear();

    // 2. Pembersihan dividen otomatis untuk proyek yang SUDAH TIDAK ADA atau TIDAK LAGI BERSTATUS LUNAS
    (divList || []).forEach(d => {
      const ket = d.Keterangan || '';
      const match = ket.match(/\[PROYEK:([^\]]+)\]/);
      if (match) {
        const idP = match[1];
        const adaProyekLunas = (proyekList || []).some(p => p.ID === idP && p.Status === 'Lunas');
        if (!adaProyekLunas) {
          hapusData_('PembagianKeuntungan', d.ID);
        }
      }
    });

    // 3. Ambil data dividen terbaru setelah pembersihan
    const divListSegar = bacaSheet_('PembagianKeuntungan');

    // Filter sekutu aktif saja (bukan status Nonaktif)
    const pasifAktif = (sekutuPasif || []).filter(s => String(s.Status || '').toLowerCase() !== 'nonaktif');
    const aktifAktif = (sekutuAktif || []).filter(s => String(s.Status || '').toLowerCase() !== 'nonaktif');

    (proyekList || []).forEach(p => {
      if (p.Status === 'Lunas') {
        const nilaiKontrak = Number(p.NilaiKontrak) || 0;
        const totalBelanja = belanjaPerProyek[p.ID] || 0;
        const labaKotor = Math.max(0, nilaiKontrak - totalBelanja);
        const pajak11 = Math.round(labaKotor * 0.11);
        const labaBersih = Math.max(0, labaKotor - pajak11);

        const tagProyek = `[PROYEK:${p.ID}]`;

        if (labaBersih <= 0) {
          // Jika tidak ada laba bersih, hapus dividen otomatis untuk proyek ini
          (divListSegar || []).forEach(d => {
            if ((d.Keterangan || '').includes(tagProyek)) {
              hapusData_('PembagianKeuntungan', d.ID);
            }
          });
          return;
        }

        // A. Sekutu Pasif (Pool 30% dari laba bersih)
        pasifAktif.forEach(sp => {
          const persenInternal = Number(sp.PersentaseBagiHasil) || 0;
          const porsiCalc = hitungPorsiDividen_(labaBersih);
          const porsiPersenEfektif = porsiCalc.efektifPasif(persenInternal);
          const nominalBagian = porsiCalc.bagianPasif(persenInternal);
          const tagPenerima = `[PENERIMA:${sp.ID}]`;

          if (nominalBagian > 0) {
            const existing = (divListSegar || []).find(d => 
              (d.Keterangan || '').includes(tagProyek) && ((d.Keterangan || '').includes(tagPenerima) || d.IDSekutu === sp.ID)
            );
            const ketBaru = `Dividen Proyek: ${p.NamaProyek} (Porsi ${porsiPersenEfektif}% dari Laba Bersih Rp ${labaBersih.toLocaleString('id-ID')}) ${tagProyek} ${tagPenerima}`;
            if (!existing) {
              tambahData_('PembagianKeuntungan', {
                IDSekutu: sp.ID,
                JenisKeuntungan: 'Dividen Proyek (Sekutu Pasif 30%)',
                IDProyek: p.ID,
                PeriodeBulan: bulanIni,
                PeriodeTahun: tahunIni,
                NominalBagian: nominalBagian,
                StatusPembayaran: 'Lunas',
                Keterangan: ketBaru
              });
            } else if (Number(existing.NominalBagian) !== nominalBagian || existing.JenisKeuntungan !== 'Dividen Proyek (Sekutu Pasif 30%)' || existing.Keterangan !== ketBaru) {
              ubahData_('PembagianKeuntungan', existing.ID, {
                NominalBagian: nominalBagian,
                JenisKeuntungan: 'Dividen Proyek (Sekutu Pasif 30%)',
                StatusPembayaran: 'Lunas',
                Keterangan: ketBaru
              });
            }
          }
        });

        // B. Operasional CV (Alokasi Tetap 20% dari laba bersih)
        const nominalOperasional = hitungPorsiDividen_(labaBersih).operasional;
        const tagOperasional = `[PENERIMA:OPERASIONAL_CV]`;
        if (nominalOperasional > 0) {
          const existingOp = (divListSegar || []).find(d => 
            (d.Keterangan || '').includes(tagProyek) && ((d.Keterangan || '').includes(tagOperasional) || d.IDSekutu === 'OPERASIONAL_CV')
          );
          const ketOp = `Alokasi 20% Cadangan Kas & Operasional Proyek: ${p.NamaProyek} (Laba Bersih Rp ${labaBersih.toLocaleString('id-ID')}) ${tagProyek} ${tagOperasional}`;
          if (!existingOp) {
            tambahData_('PembagianKeuntungan', {
              IDSekutu: 'OPERASIONAL_CV',
              JenisKeuntungan: 'Cadangan Operasional CV (20%)',
              IDProyek: p.ID,
              PeriodeBulan: bulanIni,
              PeriodeTahun: tahunIni,
              NominalBagian: nominalOperasional,
              StatusPembayaran: 'Lunas',
              Keterangan: ketOp
            });
          } else if (Number(existingOp.NominalBagian) !== nominalOperasional || existingOp.JenisKeuntungan !== 'Cadangan Operasional CV (20%)' || existingOp.Keterangan !== ketOp) {
            ubahData_('PembagianKeuntungan', existingOp.ID, {
              NominalBagian: nominalOperasional,
              JenisKeuntungan: 'Cadangan Operasional CV (20%)',
              StatusPembayaran: 'Lunas',
              Keterangan: ketOp
            });
          }
        }

        // C. Sekutu Aktif (Pool 50% dari laba bersih)
        aktifAktif.forEach(sa => {
          const persenInternal = Number(sa.PersentaseBagiHasil) || 0;
          const porsiCalc = hitungPorsiDividen_(labaBersih);
          const porsiPersenEfektif = porsiCalc.efektifAktif(persenInternal);
          const nominalBagian = porsiCalc.bagianAktif(persenInternal);
          const tagPenerima = `[PENERIMA:${sa.ID}]`;

          if (nominalBagian > 0) {
            const existing = (divListSegar || []).find(d => 
              (d.Keterangan || '').includes(tagProyek) && ((d.Keterangan || '').includes(tagPenerima) || d.IDSekutu === sa.ID)
            );
            const ketBaru = `Dividen Proyek: ${p.NamaProyek} (Porsi ${porsiPersenEfektif}% dari Laba Bersih Rp ${labaBersih.toLocaleString('id-ID')}) ${tagProyek} ${tagPenerima}`;
            if (!existing) {
              tambahData_('PembagianKeuntungan', {
                IDSekutu: sa.ID,
                JenisKeuntungan: 'Dividen Proyek (Sekutu Aktif 50%)',
                IDProyek: p.ID,
                PeriodeBulan: bulanIni,
                PeriodeTahun: tahunIni,
                NominalBagian: nominalBagian,
                StatusPembayaran: 'Lunas',
                Keterangan: ketBaru
              });
            } else if (Number(existing.NominalBagian) !== nominalBagian || existing.JenisKeuntungan !== 'Dividen Proyek (Sekutu Aktif 50%)' || existing.Keterangan !== ketBaru) {
              ubahData_('PembagianKeuntungan', existing.ID, {
                NominalBagian: nominalBagian,
                JenisKeuntungan: 'Dividen Proyek (Sekutu Aktif 50%)',
                StatusPembayaran: 'Lunas',
                Keterangan: ketBaru
              });
            }
          }
        });

      }
    });

  } catch (errDiv) {
    console.error('Gagal sinkron dividen proyek lunas:', errDiv);
  }
}

function getDividen(token) { 
  return respon(() => { 
    const user = cekSesi(token); 
    
    const divList = urutkanTerbaru_(bacaSheet_('PembagianKeuntungan'), 'Dibuat');
    const sekutuPasif = bacaSheet_('DataSekutuPasif') || [];
    const sekutuAktif = bacaSheet_('DataSekutuAktif') || [];
    const userList = bacaSheet_('Pengguna') || [];

    // Map Rekapitulasi per Orang (1 User = 1 Baris) & Operasional CV 20%
    const mapRekap = {};

    // 1. Inisialisasi Cadangan Operasional CV (20%)
    mapRekap['OPERASIONAL_CV'] = {
      id: 'OPERASIONAL_CV',
      nama: 'Cadangan Operasional CV',
      kelompok: 'Cadangan Kas & Operasional (20%)',
      isOperasional: true,
      isGanda: false,
      isPasif: false,
      isAktif: false,
      badges: ['Operasional CV (20%)'],
      porsiEfektif: '20.0%',
      porsiInternal: '20% (Alokasi Tetap)',
      totalLaba: 0,
      totalLabaPasif: 0,
      totalLabaAktif: 0,
      proyekSet: {},
      status: 'Aktif Berkelanjutan'
    };

    // 2. Petakan Pengguna dan Kemitraannya (1 orang = 1 entri rekapitulasi)
    const pasifById = {};
    const pasifByName = {};
    sekutuPasif.forEach(p => { 
      if (p.ID) pasifById[p.ID] = p;
      if (p.NamaSekutu) pasifByName[String(p.NamaSekutu).toLowerCase().trim()] = p;
    });

    const aktifById = {};
    const aktifByName = {};
    sekutuAktif.forEach(a => { 
      if (a.ID) aktifById[a.ID] = a;
      if (a.NamaSekutu) aktifByName[String(a.NamaSekutu).toLowerCase().trim()] = a;
    });

    // Kumpulan seluruh orang yang merupakan sekutu
    const personMap = {}; // key: normalized name

    userList.forEach(u => {
      const nameKey = String(u.NamaLengkap || '').toLowerCase().trim();
      if (!nameKey) return;

      const sp = (u.IDSekutuPasif && pasifById[u.IDSekutuPasif]) || pasifByName[nameKey] || (u.IDSekutu && pasifById[u.IDSekutu]) || null;
      const sa = (u.IDSekutuAktif && aktifById[u.IDSekutuAktif]) || aktifByName[nameKey] || (u.IDSekutu && aktifById[u.IDSekutu]) || null;

      if (sp || sa) {
        personMap[nameKey] = {
          userId: u.ID,
          nama: u.NamaLengkap,
          status: u.Status || 'Aktif',
          sp: sp,
          sa: sa
        };
      }
    });

    // Tambahkan juga sekutu di sheet jika belum ada di userList (fallback)
    sekutuPasif.forEach(p => {
      const nameKey = String(p.NamaSekutu || '').toLowerCase().trim();
      if (nameKey && !personMap[nameKey]) {
        personMap[nameKey] = {
          userId: p.ID,
          nama: p.NamaSekutu,
          status: p.Status || 'Aktif',
          sp: p,
          sa: aktifByName[nameKey] || null
        };
      }
    });

    sekutuAktif.forEach(a => {
      const nameKey = String(a.NamaSekutu || '').toLowerCase().trim();
      if (nameKey && !personMap[nameKey]) {
        personMap[nameKey] = {
          userId: a.ID,
          nama: a.NamaSekutu,
          status: a.Status || 'Aktif',
          sp: pasifByName[nameKey] || null,
          sa: a
        };
      }
    });

    // Buat entri mapRekap untuk setiap orang (1 user tercatat 1 baris)
    for (let nameKey in personMap) {
      const pData = personMap[nameKey];
      const sp = pData.sp;
      const sa = pData.sa;

      const persenPasif = sp ? (Number(sp.PersentaseBagiHasil) || 0) : 0;
      const persenAktif = sa ? (Number(sa.PersentaseBagiHasil) || 0) : 0;
      const efektifPasif = sp ? (persenPasif * 0.30) : 0;
      const efektifAktif = sa ? (persenAktif * 0.50) : 0;
      const totalEfektif = efektifPasif + efektifAktif;

      const badges = [];
      if (sp) badges.push('Sekutu Pasif (30%)');
      if (sa) badges.push('Sekutu Aktif (50%)');

      let kelompokStr = '';
      if (sp && sa) kelompokStr = 'Sekutu Pasif (30%) & Sekutu Aktif (50%)';
      else if (sp) kelompokStr = 'Sekutu Pasif (30%)';
      else if (sa) kelompokStr = 'Sekutu Aktif (50%)';

      let porsiInternalStr = '';
      if (sp && sa) porsiInternalStr = `Pasif: ${persenPasif}% | Aktif: ${persenAktif}%`;
      else if (sp) porsiInternalStr = `${persenPasif}% (Pool Pasif)`;
      else if (sa) porsiInternalStr = `${persenAktif}% (Pool Aktif)`;

      let porsiEfektifStr = '';
      if (sp && sa) porsiEfektifStr = `${totalEfektif.toFixed(1)}% (${efektifPasif.toFixed(1)}% + ${efektifAktif.toFixed(1)}%)`;
      else if (sp) porsiEfektifStr = `${efektifPasif.toFixed(1)}%`;
      else if (sa) porsiEfektifStr = `${efektifAktif.toFixed(1)}%`;

      const idSekutuList = [];
      if (sp && sp.ID) idSekutuList.push(sp.ID);
      if (sa && sa.ID) idSekutuList.push(sa.ID);

      mapRekap[nameKey] = {
        id: pData.userId || (sp ? sp.ID : sa.ID),
        nameKey: nameKey,
        nama: pData.nama,
        kelompok: kelompokStr,
        badges: badges,
        isGanda: !!(sp && sa),
        isPasif: !!sp,
        isAktif: !!sa,
        isOperasional: false,
        persenPasif: persenPasif,
        persenAktif: persenAktif,
        efektifPasif: efektifPasif,
        efektifAktif: efektifAktif,
        totalEfektif: totalEfektif,
        porsiEfektif: porsiEfektifStr,
        porsiInternal: porsiInternalStr,
        idSekutuList: idSekutuList,
        totalLaba: 0,
        totalLabaPasif: 0,
        totalLabaAktif: 0,
        proyekSet: {},
        status: pData.status
      };
    }

    // 3. Distribusikan dividen dari divList ke rekapitulasi 1 orang per baris
    let totalLabaDidistribusikan = 0;
    let totalOperasional = 0;
    let totalPasif = 0;
    let totalAktif = 0;

    divList.forEach(d => {
      const nom = Number(d.NominalBagian) || 0;
      totalLabaDidistribusikan += nom;
      const idS = d.IDSekutu || '';
      const jenis = d.JenisKeuntungan || '';

      if (idS === 'OPERASIONAL_CV' || jenis.includes('Operasional')) {
        totalOperasional += nom;
        mapRekap['OPERASIONAL_CV'].totalLaba += nom;
        if (d.IDProyek) mapRekap['OPERASIONAL_CV'].proyekSet[d.IDProyek] = true;
      } else {
        const isPasif = jenis.includes('Pasif');
        const isAktif = jenis.includes('Aktif');
        if (isPasif) totalPasif += nom;
        if (isAktif) totalAktif += nom;

        // Cari orang pemilik IDSekutu ini
        let targetOrang = null;
        for (let k in mapRekap) {
          if (mapRekap[k].isOperasional) continue;
          if (mapRekap[k].idSekutuList && mapRekap[k].idSekutuList.includes(idS)) {
            targetOrang = mapRekap[k];
            break;
          }
        }

        if (!targetOrang) {
          // Cari berdasarkan nama di master sekutu
          const spFind = pasifById[idS];
          const saFind = aktifById[idS];
          const namaFind = (spFind && spFind.NamaSekutu) || (saFind && saFind.NamaSekutu);
          if (namaFind) {
            targetOrang = mapRekap[String(namaFind).toLowerCase().trim()];
          }
        }

        if (targetOrang) {
          targetOrang.totalLaba += nom;
          if (isPasif) targetOrang.totalLabaPasif += nom;
          if (isAktif) targetOrang.totalLabaAktif += nom;
          if (d.IDProyek) targetOrang.proyekSet[d.IDProyek] = true;
          else {
            const matchP = (d.Keterangan || '').match(/\[PROYEK:([^\]]+)\]/);
            if (matchP) targetOrang.proyekSet[matchP[1]] = true;
          }
        }
      }
    });

    const penarikanAll = bacaSheet_('PenarikanDividen') || [];
    const penarikanBySekutu = {};
    penarikanAll.forEach(p => {
      const idS = p.IDSekutu || '';
      const nomP = Number(p.Nominal) || 0;
      if (idS) penarikanBySekutu[idS] = (penarikanBySekutu[idS] || 0) + nomP;
      const nm = String(p.NamaSekutu || '').toLowerCase().trim();
      if (nm) penarikanBySekutu[nm] = (penarikanBySekutu[nm] || 0) + nomP;
    });

    const rekapPenerima = Object.values(mapRekap).map(r => {
      r.jumlahProyek = Object.keys(r.proyekSet || {}).length;
      delete r.proyekSet;

      if (r.isOperasional) {
        r.totalDitarik = 0;
        r.sisaSaldo = r.totalLaba;
      } else {
        let ditarik = 0;
        if (r.idSekutuList) {
          r.idSekutuList.forEach(sid => {
            if (penarikanBySekutu[sid]) ditarik += penarikanBySekutu[sid];
          });
        }
        if (ditarik === 0 && r.nameKey && penarikanBySekutu[r.nameKey]) {
          ditarik = penarikanBySekutu[r.nameKey];
        }
        r.totalDitarik = ditarik;
        r.sisaSaldo = Math.max(0, r.totalLaba - ditarik);
      }
      return r;
    });

    rekapPenerima.sort((a, b) => {
      // Urutan: 1. Sekutu Ganda (Pasif & Aktif), 2. Sekutu Pasif, 3. Sekutu Aktif, 4. Operasional CV
      const getOrder = (item) => {
        if (item.isGanda) return 1;
        if (item.isPasif) return 2;
        if (item.isAktif) return 3;
        if (item.isOperasional) return 4;
        return 99;
      };
      return getOrder(a) - getOrder(b);
    });

    return {
      daftar: divList,
      rekapPenerima: rekapPenerima,
      ringkasan: {
        totalLabaDidistribusikan,
        totalOperasional,
        totalPasif,
        totalAktif
      }
    };
  });
}

function hapusDividen(token, id) { 
  return respon(() => { 
    const user = cekSesi(token); 
    wajibAdmin(user.role); 
    try {
      const divList = bacaSheet_('PembagianKeuntungan');
      const targetD = (divList || []).find(d => d.ID === id);
      if (targetD && targetD.Keterangan) {
        const matchKas = targetD.Keterangan.match(/\[KAS:([^\]]+)\]/);
        if (matchKas) hapusData_('ArusKas', matchKas[1]);
      }
    } catch(e){}
    const res = hapusData_('PembagianKeuntungan', id); 
    bersihkanCacheSheet_('PembagianKeuntungan');
    bersihkanCacheSheet_('ArusKas');
    return res;
  }); 
}
// ===== AKHIR BLOK: M5_DIVIDEN =====

// ===== BLOK: M5B_PENARIKAN_DIVIDEN =====
function getPenarikanDividen(token) {
  return respon(() => {
    const user = cekSesi(token);
    dapatkanAtauBuatSheet_('PenarikanDividen');
    const daftar = urutkanTerbaru_(bacaSheet_('PenarikanDividen'), 'Tanggal');
    
    // Hitung ringkasan
    let totalDitarik = 0;
    let totalPending = 0;
    let jumlahDicairkan = 0;
    let jumlahPending = 0;

    daftar.forEach(d => {
      const nom = Number(d.Nominal) || 0;
      if (d.Status === 'Dicairkan' || d.Status === 'Disetujui' || (!d.Status && d.IDArusKas)) {
        totalDitarik += nom;
        jumlahDicairkan++;
      } else if (d.Status === 'Menunggu Persetujuan') {
        totalPending += nom;
        jumlahPending++;
      }
    });

    // Hitung total hak dividen seluruh sekutu dari PembagianKeuntungan (di luar Operasional CV)
    const divList = bacaSheet_('PembagianKeuntungan') || [];
    let totalHakDividenSemua = 0;
    divList.forEach(d => {
      const idS = d.IDSekutu || '';
      const jenis = d.JenisKeuntungan || '';
      if (idS !== 'OPERASIONAL_CV' && !jenis.includes('Operasional')) {
        totalHakDividenSemua += (Number(d.NominalBagian) || 0);
      }
    });

    const sisaBelumDitarik = Math.max(0, totalHakDividenSemua - totalDitarik - totalPending);

    return {
      daftar: daftar,
      ringkasan: {
        totalDitarik: totalDitarik,
        totalPending: totalPending,
        jumlahTransaksi: daftar.length,
        jumlahDicairkan: jumlahDicairkan,
        jumlahPending: jumlahPending,
        totalHakDividenSemua: totalHakDividenSemua,
        sisaBelumDitarik: sisaBelumDitarik
      }
    };
  });
}

// Helper lengkap dan akurat untuk menghitung saldo dividen sekutu secara terintegrasi (Pasif, Aktif, & Proyek)
function hitungSaldoDividenSekutuLengkap_(idSekutu, idProyekFilter, idEditExclude) {
  const pasif = bacaSheet_('DataSekutuPasif') || [];
  const aktif = bacaSheet_('DataSekutuAktif') || [];
  const userList = bacaSheet_('Pengguna') || [];

  // 1. Cari data sekutu / pengguna dari idSekutu (bisa ID Pasif, ID Aktif, ID User, atau Nama)
  let sekutu = [...pasif, ...aktif].find(s => s.ID === idSekutu);
  let matchedUser = userList.find(u => u.ID === idSekutu || String(u.Username).toLowerCase() === String(idSekutu).toLowerCase());

  let namaSekutu = '';
  if (sekutu) {
    namaSekutu = sekutu.NamaSekutu || '';
  } else if (matchedUser) {
    namaSekutu = matchedUser.NamaLengkap || '';
  } else {
    const cleanId = String(idSekutu || '').toLowerCase().trim();
    sekutu = [...pasif, ...aktif].find(s => String(s.NamaSekutu || '').toLowerCase().trim() === cleanId);
    if (sekutu) namaSekutu = sekutu.NamaSekutu || '';
  }

  if (!sekutu && !matchedUser) {
    throw new Error("Data Sekutu tidak ditemukan");
  }

  const namaSekutuNorm = String(namaSekutu).toLowerCase().trim();

  // 2. Kumpulkan seluruh ID Sekutu yang terhubung dengan orang ini (Pasif, Aktif, Pengguna)
  const idSekutuSet = new Set();
  if (idSekutu) idSekutuSet.add(idSekutu);
  if (sekutu && sekutu.ID) idSekutuSet.add(sekutu.ID);

  pasif.forEach(p => {
    if (p.ID && String(p.NamaSekutu || '').toLowerCase().trim() === namaSekutuNorm) {
      idSekutuSet.add(p.ID);
    }
  });

  aktif.forEach(a => {
    if (a.ID && String(a.NamaSekutu || '').toLowerCase().trim() === namaSekutuNorm) {
      idSekutuSet.add(a.ID);
    }
  });

  userList.forEach(u => {
    if (String(u.NamaLengkap || '').toLowerCase().trim() === namaSekutuNorm || (matchedUser && u.ID === matchedUser.ID)) {
      if (u.IDSekutuPasif) idSekutuSet.add(u.IDSekutuPasif);
      if (u.IDSekutuAktif) idSekutuSet.add(u.IDSekutuAktif);
      if (u.IDSekutu) idSekutuSet.add(u.IDSekutu);
    }
  });

  const allPartnerIds = Array.from(idSekutuSet).filter(Boolean);

  // 3. Hitung Total Hak Dividen dari PembagianKeuntungan
  const divList = bacaSheet_('PembagianKeuntungan') || [];
  let totalHak = 0;
  let totalHakProyek = 0;

  divList.forEach(d => {
    const idS = d.IDSekutu || '';
    const ket = String(d.Keterangan || '');
    const matchId = allPartnerIds.includes(idS);
    const matchTag = allPartnerIds.some(sid => ket.includes(`[PENERIMA:${sid}]`));
    const matchNama = namaSekutuNorm && ket.toLowerCase().includes(namaSekutuNorm);

    if (matchId || matchTag || matchNama) {
      const nom = Number(d.NominalBagian) || 0;
      totalHak += nom;
      if (idProyekFilter && d.IDProyek === idProyekFilter) {
        totalHakProyek += nom;
      }
    }
  });

  // 4. Hitung Total Penarikan dari PenarikanDividen
  const penarikanList = bacaSheet_('PenarikanDividen') || [];
  let totalDitarik = 0;
  let totalPending = 0;
  let totalDitarikProyek = 0;
  let totalPendingProyek = 0;

  penarikanList.forEach(p => {
    if (idEditExclude && p.ID === idEditExclude) return;
    if (p.Status === 'Ditolak') return;

    const idS = p.IDSekutu || '';
    const namaP = String(p.NamaSekutu || '').toLowerCase().trim();
    const matchId = allPartnerIds.includes(idS);
    const matchNama = namaSekutuNorm && namaP === namaSekutuNorm;

    if (matchId || matchNama) {
      const nomP = Number(p.Nominal) || 0;
      const isPending = (p.Status === 'Menunggu Persetujuan');
      if (isPending) {
        totalPending += nomP;
      } else {
        totalDitarik += nomP;
      }

      if (idProyekFilter && p.IDProyek === idProyekFilter) {
        if (isPending) {
          totalPendingProyek += nomP;
        } else {
          totalDitarikProyek += nomP;
        }
      }
    }
  });

  const saldoTersediaGlobal = Math.max(0, totalHak - totalDitarik - totalPending);
  let saldoTersedia = saldoTersediaGlobal;
  let saldoTersediaProyek = saldoTersediaGlobal;

  if (idProyekFilter) {
    const sisaHakProyek = Math.max(0, totalHakProyek - totalDitarikProyek - totalPendingProyek);
    saldoTersediaProyek = Math.min(sisaHakProyek, saldoTersediaGlobal);
    saldoTersedia = saldoTersediaProyek;
  }

  // Tentukan label kelompok
  let kelompok = sekutu ? (sekutu.JenisSekutu || sekutu.Kelompok || '') : '';
  if (!kelompok) {
    const isP = pasif.some(p => allPartnerIds.includes(p.ID));
    const isA = aktif.some(a => allPartnerIds.includes(a.ID));
    if (isP && isA) kelompok = 'Sekutu Pasif (30%) & Sekutu Aktif (50%)';
    else if (isP) kelompok = 'Sekutu Pasif (30%)';
    else if (isA) kelompok = 'Sekutu Aktif (50%)';
    else kelompok = 'Sekutu';
  }

  return {
    idSekutu: idSekutu,
    allPartnerIds: allPartnerIds,
    namaSekutu: namaSekutu,
    kelompok: kelompok,
    totalHak: totalHak,
    totalDitarik: totalDitarik,
    totalPending: totalPending,
    saldoTersedia: saldoTersedia,
    saldoTersediaGlobal: saldoTersediaGlobal,
    saldoTersediaProyek: saldoTersediaProyek,
    totalHakProyek: totalHakProyek,
    totalDitarikProyek: totalDitarikProyek
  };
}

function getSaldoDividenSekutu(token, idSekutu, idProyek, idEditExclude) {
  return respon(() => {
    cekSesi(token);
    if (!idSekutu) throw new Error("ID Sekutu wajib dipilih");
    return hitungSaldoDividenSekutuLengkap_(idSekutu, idProyek, idEditExclude);
  });
}

function simpanPenarikanDividen(token, data) {
  return respon(() => {
    const user = cekSesi(token);
    const isAdmin = (user.role === 'Admin Utama' || user.role === 'User Admin');
    const penarikanList = bacaSheet_('PenarikanDividen') || [];
    let idSekutuFinal = data.IDSekutu;

    if (!isAdmin) {
      const userList = bacaSheet_('Pengguna') || [];
      const curUser = userList.find(u => u.ID === user.id || String(u.Username).toLowerCase() === String(user.username).toLowerCase());
      if (!curUser) throw new Error("Akses ditolak: Pengguna tidak valid");

      const pasifList = bacaSheet_('DataSekutuPasif') || [];
      const aktifList = bacaSheet_('DataSekutuAktif') || [];
      const sp = curUser.IDSekutuPasif ? pasifList.find(x => x.ID === curUser.IDSekutuPasif) : 
                 pasifList.find(x => String(x.NamaSekutu).toLowerCase().trim() === String(curUser.NamaLengkap).toLowerCase().trim());
      const sa = curUser.IDSekutuAktif ? aktifList.find(x => x.ID === curUser.IDSekutuAktif) : 
                 aktifList.find(x => String(x.NamaSekutu).toLowerCase().trim() === String(curUser.NamaLengkap).toLowerCase().trim());

      const userPartnerIds = [sp ? sp.ID : '', sa ? sa.ID : '', curUser.IDSekutu, curUser.IDSekutuPasif, curUser.IDSekutuAktif].filter(Boolean);
      if (data.IDSekutu && userPartnerIds.includes(data.IDSekutu)) {
        idSekutuFinal = data.IDSekutu;
      } else {
        idSekutuFinal = (sp ? sp.ID : (sa ? sa.ID : '')) || curUser.IDSekutu || curUser.IDSekutuPasif || curUser.IDSekutuAktif;
      }
      if (!idSekutuFinal) {
        throw new Error("Akses ditolak: Akun Anda tidak terhubung dengan data sekutu penerima dividen.");
      }
    }

    if (!idSekutuFinal) throw new Error("Sekutu penerima wajib dipilih");
    const nom = parseNominal_(data.Nominal);
    data.Nominal = nom;
    if (!nom || nom <= 0) throw new Error("Nominal penarikan wajib lebih dari 0");

    dapatkanAtauBuatSheet_('PenarikanDividen');

    // Validasi saldo akurat menggunakan helper terintegrasi
    const saldoInfo = hitungSaldoDividenSekutuLengkap_(idSekutuFinal, data.IDProyek, data.ID);
    const namaSekutu = saldoInfo.namaSekutu;
    const jenisSekutu = saldoInfo.kelompok || 'Sekutu';

    const batasSaldo = data.IDProyek ? saldoInfo.saldoTersediaProyek : saldoInfo.saldoTersediaGlobal;
    if (nom > batasSaldo) {
      const labelBatas = data.IDProyek ? `saldo dividen proyek yang tersedia (${formatRp_(batasSaldo)})` : `saldo dividen yang tersedia (${formatRp_(batasSaldo)})`;
      throw new Error(`Nominal penarikan (${formatRp_(nom)}) melebihi ${labelBatas}`);
    }

    const tgl = data.Tanggal || formatTglISO_(new Date());
    let statusPenarikan = isAdmin ? (data.Status || 'Dicairkan') : 'Menunggu Persetujuan';

    let namaLengkapPengaju = user.nama || user.username || namaSekutu || 'User';
    try {
      const userListAll = bacaSheet_('Pengguna') || [];
      const uMatch = userListAll.find(u => u.ID === user.id || String(u.Username).toLowerCase() === String(user.username).toLowerCase());
      if (uMatch && uMatch.NamaLengkap) namaLengkapPengaju = String(uMatch.NamaLengkap).trim();
    } catch (eUser) {}

    const payload = {
      Tanggal: tgl,
      IDSekutu: idSekutuFinal,
      NamaSekutu: namaSekutu,
      JenisSekutu: jenisSekutu,
      Nominal: nom,
      IDProyek: data.IDProyek || '',
      NamaProyek: data.NamaProyek || '',
      MetodePenyaluran: data.MetodePenyaluran || 'Transfer Bank',
      Keterangan: data.Keterangan || '',
      Status: statusPenarikan,
      DiajukanOleh: namaLengkapPengaju
    };

    let res = null;
    if (data.ID) {
      const existP = penarikanList.find(p => p.ID === data.ID);
      // Jika statusnya Dicairkan, sinkronkan atau buat ArusKas
      if (statusPenarikan === 'Dicairkan' || statusPenarikan === 'Disetujui') {
        const infoProyek = payload.NamaProyek ? ` (Proyek: ${payload.NamaProyek})` : '';
        const tagProyek = payload.IDProyek ? ` [PROYEK:${payload.IDProyek}]` : '';
        const tagSekutu = ` [SEKUTU:${idSekutuFinal}]`;
        const ketKas = `Penarikan Dividen: ${namaSekutu} (${payload.MetodePenyaluran})${infoProyek} - ${payload.Keterangan} [PENARIKAN_DIVIDEN:${data.ID}]${tagProyek}${tagSekutu}`.trim();
        
        if (existP && existP.IDArusKas) {
          try {
            ubahData_('ArusKas', existP.IDArusKas, {
              Tanggal: tgl,
              IDProyek: payload.IDProyek || '',
              IDSekutu: idSekutuFinal,
              Nominal: nom,
              Keterangan: ketKas
            });
            payload.IDArusKas = existP.IDArusKas;
          } catch(eKas){}
        } else {
          try {
            const kasRes = tambahData_('ArusKas', {
              Tanggal: tgl,
              JenisArusKas: 'Pengeluaran (Belanja)',
              KategoriTransaksi: 'Modal & Dividen',
              KategoriItem: 'Penarikan Dividen',
              IDProyek: payload.IDProyek || '',
              IDSekutu: idSekutuFinal,
              Jumlah: 1,
              Nominal: nom,
              Keterangan: ketKas
            });
            if (kasRes && kasRes.ID) payload.IDArusKas = kasRes.ID;
          } catch(eKas){}
        }
      } else {
        // Status bukan Dicairkan (misal Menunggu Persetujuan atau Ditolak)
        if (existP && existP.IDArusKas) {
          try { hapusData_('ArusKas', existP.IDArusKas); } catch(e){}
        }
        payload.IDArusKas = '';
      }
      res = ubahData_('PenarikanDividen', data.ID, payload);
    } else {
      // Data Baru
      if (statusPenarikan === 'Dicairkan' || statusPenarikan === 'Disetujui') {
        res = tambahData_('PenarikanDividen', payload);
        try {
          const infoProyek = payload.NamaProyek ? ` (Proyek: ${payload.NamaProyek})` : '';
          const tagProyek = payload.IDProyek ? ` [PROYEK:${payload.IDProyek}]` : '';
          const tagSekutu = ` [SEKUTU:${idSekutuFinal}]`;
          const ketKas = `Penarikan Dividen: ${namaSekutu} (${payload.MetodePenyaluran})${infoProyek} - ${payload.Keterangan} [PENARIKAN_DIVIDEN:${res.ID}]${tagProyek}${tagSekutu}`.trim();
          const kasRes = tambahData_('ArusKas', {
            Tanggal: tgl,
            JenisArusKas: 'Pengeluaran (Belanja)',
            KategoriTransaksi: 'Modal & Dividen',
            KategoriItem: 'Penarikan Dividen',
            IDProyek: payload.IDProyek || '',
            IDSekutu: idSekutuFinal,
            Jumlah: 1,
            Nominal: nom,
            Keterangan: ketKas
          });
          if (kasRes && kasRes.ID) {
            ubahData_('PenarikanDividen', res.ID, { IDArusKas: kasRes.ID });
          }
        } catch(eKas){}
      } else {
        // Menunggu Persetujuan (Diajukan User) -> TIDAK MASUK KE ARUS KAS
        payload.IDArusKas = '';
        res = tambahData_('PenarikanDividen', payload);
      }
    }

    if (!data.ID && res) {
      try {
        const namaPenerimaWA = namaSekutu || namaLengkapPengaju;
        const diprosesOlehAdmin = (isAdmin && namaLengkapPengaju && namaLengkapPengaju !== namaPenerimaWA) ? namaLengkapPengaju : '';
        res.waNotif = kirimNotifikasiPenarikanDividenWA_({
          namaLengkap: namaPenerimaWA,
          diprosesOleh: diprosesOlehAdmin,
          nominal: nom,
          tanggal: tgl,
          metode: payload.MetodePenyaluran,
          namaProyek: payload.NamaProyek,
          status: statusPenarikan,
          keterangan: payload.Keterangan
        });
      } catch (eWa) {
        res.waNotif = { terkirim: false, alasan: String((eWa && eWa.message) || eWa || 'Gagal mengirim WA') };
      }
    }

    bersihkanCacheSheet_('PenarikanDividen');
    bersihkanCacheSheet_('ArusKas');
    bersihkanCacheSheet_('PembagianKeuntungan');
    return res;
  });
}

function normalisasiNomorWA_(raw) {
  const parts = String(raw || '').split(/[,;\n]+/).map(s => {
    let digits = s.replace(/[^0-9]/g, '');
    if (!digits) return '';
    if (digits.startsWith('0')) digits = '62' + digits.slice(1);
    return digits;
  }).filter(Boolean);
  return parts.join(',');
}

function dapatkanKonfigurasiWA_() {
  const props = PropertiesService.getScriptProperties();
  const aktifRaw = String(props.getProperty('WA_NOTIF_AKTIF') || 'true').trim().toLowerCase();
  const aktif = aktifRaw !== 'false';
  let target = normalisasiNomorWA_(props.getProperty('WA_NOTIF_TARGET') || '');
  let sumberTarget = 'Pengaturan Notifikasi WA';

  if (!target) {
    try {
      const web = bacaSheet_('PengaturanWeb') || [];
      if (web.length > 0 && web[0].Telepon) {
        target = normalisasiNomorWA_(web[0].Telepon);
        sumberTarget = 'Telepon Web Profil';
      }
    } catch (e) {}
  }

  const provider = String(props.getProperty('WA_NOTIF_PROVIDER') || 'fonnte').trim().toLowerCase();
  const token = String(props.getProperty('WA_NOTIF_TOKEN') || '').trim();
  const webhookUrl = String(props.getProperty('WA_NOTIF_WEBHOOK_URL') || '').trim();
  return { aktif, target, provider, token, webhookUrl, sumberTarget };
}

function kirimPesanWhatsApp_(pesan, payloadExtra) {
  const cfg = dapatkanKonfigurasiWA_();
  const firstTarget = cfg.target ? cfg.target.split(',')[0] : '';
  const waUrl = firstTarget ? ('https://wa.me/' + firstTarget + '?text=' + encodeURIComponent(pesan)) : '';

  if (!cfg.aktif) {
    return { terkirim: false, mode: 'nonaktif', target: cfg.target, alasan: 'Notifikasi WhatsApp dinonaktifkan.', waUrl: waUrl };
  }
  if (!cfg.target) {
    return { terkirim: false, mode: 'no_target', target: '', alasan: 'Nomor WhatsApp tujuan belum diatur.', waUrl: '' };
  }
  if (!cfg.token && cfg.provider !== 'custom') {
    return { terkirim: false, mode: 'manual', target: cfg.target, alasan: 'API Token Gateway WhatsApp belum dikonfigurasi.', waUrl: waUrl };
  }

  let endpoint = cfg.webhookUrl;
  let fetchOpts = { method: 'post', muteHttpExceptions: true };

  if (cfg.provider === 'fonnte') {
    endpoint = 'https://api.fonnte.com/send';
    fetchOpts.headers = { Authorization: cfg.token };
    fetchOpts.payload = { target: cfg.target, message: pesan };
  } else if (cfg.provider === 'wablas') {
    endpoint = endpoint || 'https://solo.wablas.com/api/send-message';
    fetchOpts.headers = { Authorization: cfg.token };
    fetchOpts.payload = { phone: cfg.target, message: pesan };
  } else {
    if (!endpoint) {
      return { terkirim: false, mode: 'manual', target: cfg.target, alasan: 'URL Custom Webhook WhatsApp belum diisi.', waUrl: waUrl };
    }
    fetchOpts.contentType = 'application/json';
    if (cfg.token) fetchOpts.headers = { Authorization: cfg.token };
    fetchOpts.payload = JSON.stringify(Object.assign({
      target: cfg.target,
      phone: cfg.target,
      message: pesan
    }, payloadExtra || {}));
  }

  const resp = UrlFetchApp.fetch(endpoint, fetchOpts);
  const code = resp.getResponseCode();
  const body = String(resp.getContentText() || '');
  let ok = code >= 200 && code < 300;
  try {
    const parsed = JSON.parse(body);
    if (parsed && parsed.status === false) ok = false;
  } catch (e) {}

  return {
    terkirim: ok,
    mode: 'gateway',
    provider: cfg.provider,
    target: cfg.target,
    responseCode: code,
    detail: body.slice(0, 200),
    waUrl: waUrl
  };
}

function kirimNotifikasiPenarikanDividenWA_(info) {
  const baris = [
    '*NOTIFIKASI PENARIKAN DIVIDEN*',
    '',
    '*Nama Sekutu:* ' + (info.namaLengkap || '-'),
    '*Jumlah Penarikan:* ' + formatRp_(Number(info.nominal) || 0),
    '*Tanggal:* ' + (info.tanggal || '-'),
    '*Metode:* ' + (info.metode || 'Transfer Bank'),
    '*Proyek:* ' + (info.namaProyek || 'Saldo Global'),
    '*Status:* ' + (info.status || 'Menunggu Persetujuan'),
    '*Keterangan:* ' + (info.keterangan || '-')
  ];
  if (info.diprosesOleh) {
    baris.push('*Dibantu Oleh:* ' + info.diprosesOleh);
  }
  const pesan = baris.join('\n');

  return kirimPesanWhatsApp_(pesan, {
    event: 'penarikan_dividen',
    namaLengkap: info.namaLengkap || '',
    nominal: Number(info.nominal) || 0,
    tanggal: info.tanggal || '',
    status: info.status || ''
  });
}

function getKonfigurasiWA(token) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);
    const cfg = dapatkanKonfigurasiWA_();
    const maskedToken = cfg.token
      ? (cfg.token.length > 8 ? cfg.token.slice(0, 4) + '••••' + cfg.token.slice(-4) : '••••••••')
      : '';
    return {
      aktif: cfg.aktif,
      target: cfg.target,
      provider: cfg.provider,
      webhookUrl: cfg.webhookUrl,
      hasToken: Boolean(cfg.token),
      maskedToken: maskedToken,
      sumberTarget: cfg.sumberTarget
    };
  });
}

function simpanKonfigurasiWA(token, data) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);
    const d = data || {};
    const props = PropertiesService.getScriptProperties();

    props.setProperty('WA_NOTIF_AKTIF', d.aktif === false ? 'false' : 'true');
    const targetClean = normalisasiNomorWA_(d.target || '');
    if (targetClean) {
      props.setProperty('WA_NOTIF_TARGET', targetClean);
    } else {
      props.deleteProperty('WA_NOTIF_TARGET');
    }

    const provider = String(d.provider || 'fonnte').trim().toLowerCase();
    props.setProperty('WA_NOTIF_PROVIDER', ['fonnte', 'wablas', 'custom'].includes(provider) ? provider : 'fonnte');

    const urlClean = String(d.webhookUrl || '').trim();
    if (urlClean) {
      props.setProperty('WA_NOTIF_WEBHOOK_URL', urlClean);
    } else {
      props.deleteProperty('WA_NOTIF_WEBHOOK_URL');
    }

    const apiToken = String(d.apiToken || '').trim();
    if (apiToken) {
      props.setProperty('WA_NOTIF_TOKEN', apiToken);
    } else if (d.hapusToken === true) {
      props.deleteProperty('WA_NOTIF_TOKEN');
    }

    return { tersimpan: true };
  });
}

function tesKirimNotifikasiWA(token) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);
    return kirimNotifikasiPenarikanDividenWA_({
      namaLengkap: user.nama || 'Admin Tes',
      nominal: 1000000,
      tanggal: formatTglISO_(new Date()),
      metode: 'Transfer Bank',
      namaProyek: 'Tes Koneksi Notifikasi WA',
      status: 'Menunggu Persetujuan',
      keterangan: 'Pesan uji coba notifikasi penarikan dividen'
    });
  });
}

function setujuiPenarikanDividen(token, idPenarikan) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);

    if (!idPenarikan) throw new Error("ID Penarikan dividen tidak valid");
    dapatkanAtauBuatSheet_('PenarikanDividen');
    const penarikanList = bacaSheet_('PenarikanDividen') || [];
    const targetP = penarikanList.find(p => p.ID === idPenarikan);
    if (!targetP) throw new Error("Data penarikan dividen tidak ditemukan");

    if (targetP.Status === 'Dicairkan' || targetP.Status === 'Disetujui') {
      throw new Error("Penarikan dividen ini sudah disetujui sebelumnya");
    }

    const tgl = formatTglISO_(new Date());
    const namaSekutu = targetP.NamaSekutu || 'Sekutu';
    const infoProyek = targetP.NamaProyek ? ` (Proyek: ${targetP.NamaProyek})` : '';
    const tagProyek = targetP.IDProyek ? ` [PROYEK:${targetP.IDProyek}]` : '';
    const tagSekutu = ` [SEKUTU:${targetP.IDSekutu}]`;
    const ketKas = `Penarikan Dividen: ${namaSekutu} (${targetP.MetodePenyaluran || 'Transfer Bank'})${infoProyek} - ${targetP.Keterangan || ''} [PENARIKAN_DIVIDEN:${targetP.ID}]${tagProyek}${tagSekutu}`.trim();

    // Catat pengeluaran di ArusKas secara otomatis
    const kasRes = tambahData_('ArusKas', {
      Tanggal: targetP.Tanggal || tgl,
      JenisArusKas: 'Pengeluaran (Belanja)',
      KategoriTransaksi: 'Modal & Dividen',
      KategoriItem: 'Penarikan Dividen',
      IDProyek: targetP.IDProyek || '',
      IDSekutu: targetP.IDSekutu || '',
      Jumlah: 1,
      Nominal: Number(targetP.Nominal || 0),
      Keterangan: ketKas
    });

    // Update status penarikan dividen menjadi Dicairkan
    ubahData_('PenarikanDividen', idPenarikan, {
      Status: 'Dicairkan',
      IDArusKas: kasRes ? kasRes.ID : '',
      TanggalDisetujui: tgl,
      DisetujuiOleh: user.nama || user.username
    });

    bersihkanCacheSheet_('PenarikanDividen');
    bersihkanCacheSheet_('ArusKas');
    bersihkanCacheSheet_('PembagianKeuntungan');
    return {
      sukses: true,
      pesan: `Penarikan dividen untuk ${namaSekutu} sebesar ${formatRp_(targetP.Nominal)} berhasil disetujui dan otomatis terekam pada Buku Arus Kas.`,
      idArusKas: kasRes ? kasRes.ID : ''
    };
  });
}

function tolakPenarikanDividen(token, idPenarikan, alasan) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);

    if (!idPenarikan) throw new Error("ID Penarikan dividen tidak valid");
    dapatkanAtauBuatSheet_('PenarikanDividen');
    const penarikanList = bacaSheet_('PenarikanDividen') || [];
    const targetP = penarikanList.find(p => p.ID === idPenarikan);
    if (!targetP) throw new Error("Data penarikan dividen tidak ditemukan");

    // Jika sebelumnya sudah ada ArusKas, hapus arus kasnya
    if (targetP.IDArusKas) {
      try { hapusData_('ArusKas', targetP.IDArusKas); } catch(e){}
    }

    const ketLama = targetP.Keterangan || '';
    const ketBaru = alasan ? `${ketLama} (Ditolak Admin: ${alasan})`.trim() : `${ketLama} (Ditolak Admin)`.trim();

    ubahData_('PenarikanDividen', idPenarikan, {
      Status: 'Ditolak',
      IDArusKas: '',
      Keterangan: ketBaru,
      DisetujuiOleh: user.nama || user.username,
      TanggalDisetujui: formatTglISO_(new Date())
    });

    bersihkanCacheSheet_('PenarikanDividen');
    bersihkanCacheSheet_('ArusKas');
    bersihkanCacheSheet_('PembagianKeuntungan');
    return { sukses: true, pesan: "Pengajuan penarikan dividen berhasil ditolak." };
  });
}

function hapusPenarikanDividen(token, id) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);

    try {
      const penarikanList = bacaSheet_('PenarikanDividen') || [];
      const targetP = penarikanList.find(p => p.ID === id);
      if (targetP && targetP.IDArusKas) {
        hapusData_('ArusKas', targetP.IDArusKas);
      } else {
        const kasList = bacaSheet_('ArusKas') || [];
        const matchKas = kasList.find(k => (k.Keterangan || '').includes(`[PENARIKAN_DIVIDEN:${id}]`));
        if (matchKas) hapusData_('ArusKas', matchKas.ID);
      }
    } catch(e){}

    const res = hapusData_('PenarikanDividen', id);
    try {
      if (typeof _memCacheSheet !== 'undefined' && _memCacheSheet) {
        delete _memCacheSheet['PenarikanDividen'];
        delete _memCacheSheet['ArusKas'];
        delete _memCacheSheet['PembagianKeuntungan'];
      }
      sinkronisasiDividenProyekLunas_();
    } catch(e){}

    if (!data.ID && res) {
      try {
        const namaPenerimaWA = namaSekutu || namaLengkapPengaju;
        const diprosesOlehAdmin = (isAdmin && namaLengkapPengaju && namaLengkapPengaju !== namaPenerimaWA) ? namaLengkapPengaju : '';
        res.waNotif = kirimNotifikasiPenarikanDividenWA_({
          namaLengkap: namaPenerimaWA,
          diprosesOleh: diprosesOlehAdmin,
          nominal: nom,
          tanggal: tgl,
          metode: payload.MetodePenyaluran,
          namaProyek: payload.NamaProyek,
          status: statusPenarikan,
          keterangan: payload.Keterangan
        });
      } catch (eWa) {
        res.waNotif = { terkirim: false, alasan: String((eWa && eWa.message) || eWa || 'Gagal mengirim WA') };
      }
    }

    bersihkanCacheSheet_('PenarikanDividen');
    bersihkanCacheSheet_('ArusKas');
    bersihkanCacheSheet_('PembagianKeuntungan');
    return res;
  });
}

function normalisasiNomorWA_(raw) {
  const parts = String(raw || '').split(/[,;\n]+/).map(s => {
    let digits = s.replace(/[^0-9]/g, '');
    if (!digits) return '';
    if (digits.startsWith('0')) digits = '62' + digits.slice(1);
    return digits;
  }).filter(Boolean);
  return parts.join(',');
}

function dapatkanKonfigurasiWA_() {
  const props = PropertiesService.getScriptProperties();
  const aktifRaw = String(props.getProperty('WA_NOTIF_AKTIF') || 'true').trim().toLowerCase();
  const aktif = aktifRaw !== 'false';
  let target = normalisasiNomorWA_(props.getProperty('WA_NOTIF_TARGET') || '');
  let sumberTarget = 'Pengaturan Notifikasi WA';

  if (!target) {
    try {
      const web = bacaSheet_('PengaturanWeb') || [];
      if (web.length > 0 && web[0].Telepon) {
        target = normalisasiNomorWA_(web[0].Telepon);
        sumberTarget = 'Telepon Web Profil';
      }
    } catch (e) {}
  }

  const provider = String(props.getProperty('WA_NOTIF_PROVIDER') || 'fonnte').trim().toLowerCase();
  const token = String(props.getProperty('WA_NOTIF_TOKEN') || '').trim();
  const webhookUrl = String(props.getProperty('WA_NOTIF_WEBHOOK_URL') || '').trim();
  return { aktif, target, provider, token, webhookUrl, sumberTarget };
}

function kirimPesanWhatsApp_(pesan, payloadExtra) {
  const cfg = dapatkanKonfigurasiWA_();
  const firstTarget = cfg.target ? cfg.target.split(',')[0] : '';
  const waUrl = firstTarget ? ('https://wa.me/' + firstTarget + '?text=' + encodeURIComponent(pesan)) : '';

  if (!cfg.aktif) {
    return { terkirim: false, mode: 'nonaktif', target: cfg.target, alasan: 'Notifikasi WhatsApp dinonaktifkan.', waUrl: waUrl };
  }
  if (!cfg.target) {
    return { terkirim: false, mode: 'no_target', target: '', alasan: 'Nomor WhatsApp tujuan belum diatur.', waUrl: '' };
  }
  if (!cfg.token && cfg.provider !== 'custom') {
    return { terkirim: false, mode: 'manual', target: cfg.target, alasan: 'API Token Gateway WhatsApp belum dikonfigurasi.', waUrl: waUrl };
  }

  let endpoint = cfg.webhookUrl;
  let fetchOpts = { method: 'post', muteHttpExceptions: true };

  if (cfg.provider === 'fonnte') {
    endpoint = 'https://api.fonnte.com/send';
    fetchOpts.headers = { Authorization: cfg.token };
    fetchOpts.payload = { target: cfg.target, message: pesan };
  } else if (cfg.provider === 'wablas') {
    endpoint = endpoint || 'https://solo.wablas.com/api/send-message';
    fetchOpts.headers = { Authorization: cfg.token };
    fetchOpts.payload = { phone: cfg.target, message: pesan };
  } else {
    if (!endpoint) {
      return { terkirim: false, mode: 'manual', target: cfg.target, alasan: 'URL Custom Webhook WhatsApp belum diisi.', waUrl: waUrl };
    }
    fetchOpts.contentType = 'application/json';
    if (cfg.token) fetchOpts.headers = { Authorization: cfg.token };
    fetchOpts.payload = JSON.stringify(Object.assign({
      target: cfg.target,
      phone: cfg.target,
      message: pesan
    }, payloadExtra || {}));
  }

  const resp = UrlFetchApp.fetch(endpoint, fetchOpts);
  const code = resp.getResponseCode();
  const body = String(resp.getContentText() || '');
  let ok = code >= 200 && code < 300;
  try {
    const parsed = JSON.parse(body);
    if (parsed && parsed.status === false) ok = false;
  } catch (e) {}

  return {
    terkirim: ok,
    mode: 'gateway',
    provider: cfg.provider,
    target: cfg.target,
    responseCode: code,
    detail: body.slice(0, 200),
    waUrl: waUrl
  };
}

function kirimNotifikasiPenarikanDividenWA_(info) {
  const baris = [
    '*NOTIFIKASI PENARIKAN DIVIDEN*',
    '',
    '*Nama Sekutu:* ' + (info.namaLengkap || '-'),
    '*Jumlah Penarikan:* ' + formatRp_(Number(info.nominal) || 0),
    '*Tanggal:* ' + (info.tanggal || '-'),
    '*Metode:* ' + (info.metode || 'Transfer Bank'),
    '*Proyek:* ' + (info.namaProyek || 'Saldo Global'),
    '*Status:* ' + (info.status || 'Menunggu Persetujuan'),
    '*Keterangan:* ' + (info.keterangan || '-')
  ];
  if (info.diprosesOleh) {
    baris.push('*Dibantu Oleh:* ' + info.diprosesOleh);
  }
  const pesan = baris.join('\n');

  return kirimPesanWhatsApp_(pesan, {
    event: 'penarikan_dividen',
    namaLengkap: info.namaLengkap || '',
    nominal: Number(info.nominal) || 0,
    tanggal: info.tanggal || '',
    status: info.status || ''
  });
}

function getKonfigurasiWA(token) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);
    const cfg = dapatkanKonfigurasiWA_();
    const maskedToken = cfg.token
      ? (cfg.token.length > 8 ? cfg.token.slice(0, 4) + '••••' + cfg.token.slice(-4) : '••••••••')
      : '';
    return {
      aktif: cfg.aktif,
      target: cfg.target,
      provider: cfg.provider,
      webhookUrl: cfg.webhookUrl,
      hasToken: Boolean(cfg.token),
      maskedToken: maskedToken,
      sumberTarget: cfg.sumberTarget
    };
  });
}

function simpanKonfigurasiWA(token, data) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);
    const d = data || {};
    const props = PropertiesService.getScriptProperties();

    props.setProperty('WA_NOTIF_AKTIF', d.aktif === false ? 'false' : 'true');
    const targetClean = normalisasiNomorWA_(d.target || '');
    if (targetClean) {
      props.setProperty('WA_NOTIF_TARGET', targetClean);
    } else {
      props.deleteProperty('WA_NOTIF_TARGET');
    }

    const provider = String(d.provider || 'fonnte').trim().toLowerCase();
    props.setProperty('WA_NOTIF_PROVIDER', ['fonnte', 'wablas', 'custom'].includes(provider) ? provider : 'fonnte');

    const urlClean = String(d.webhookUrl || '').trim();
    if (urlClean) {
      props.setProperty('WA_NOTIF_WEBHOOK_URL', urlClean);
    } else {
      props.deleteProperty('WA_NOTIF_WEBHOOK_URL');
    }

    const apiToken = String(d.apiToken || '').trim();
    if (apiToken) {
      props.setProperty('WA_NOTIF_TOKEN', apiToken);
    } else if (d.hapusToken === true) {
      props.deleteProperty('WA_NOTIF_TOKEN');
    }

    return { tersimpan: true };
  });
}

function tesKirimNotifikasiWA(token) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);
    return kirimNotifikasiPenarikanDividenWA_({
      namaLengkap: user.nama || 'Admin Tes',
      nominal: 1000000,
      tanggal: formatTglISO_(new Date()),
      metode: 'Transfer Bank',
      namaProyek: 'Tes Koneksi Notifikasi WA',
      status: 'Menunggu Persetujuan',
      keterangan: 'Pesan uji coba notifikasi penarikan dividen'
    });
  });
}
// ===== AKHIR BLOK: M5B_PENARIKAN_DIVIDEN =====

// ===== BLOK: M12_PROFIL_SAYA =====
function getProfilSaya(token) {
  return respon(() => {
    const userSesi = cekSesi(token);
    const userList = bacaSheet_('Pengguna') || [];
    const targetUser = userList.find(u => u.ID === userSesi.id || String(u.Username).toLowerCase() === String(userSesi.username).toLowerCase());
    if (!targetUser) throw new Error("Data pengguna tidak ditemukan");

    const pasifList = bacaSheet_('DataSekutuPasif') || [];
    const aktifList = bacaSheet_('DataSekutuAktif') || [];

    const { sekutuPasif: sp, sekutuAktif: sa } = cariSekutuUser_(targetUser, pasifList, aktifList);

    const persenPasif = sp ? Number(sp.PersentaseBagiHasil || 0) : null;
    const persenAktif = sa ? Number(sa.PersentaseBagiHasil || 0) : null;
    const porsiUtil = hitungPorsiDividen_(0);
    const efektifPasif = sp ? porsiUtil.efektifPasif(persenPasif) : null;
    const efektifAktif = sa ? porsiUtil.efektifAktif(persenAktif) : null;

    let totalEfektif = 0;
    if (efektifPasif !== null) totalEfektif += Number(efektifPasif);
    if (efektifAktif !== null) totalEfektif += Number(efektifAktif);

    // Hitung Dividen & Bagi Hasil Pengguna
    const idSekutuList = [];
    if (sp && sp.ID) idSekutuList.push(sp.ID);
    if (sa && sa.ID) idSekutuList.push(sa.ID);
    if (targetUser.IDSekutuPasif) idSekutuList.push(targetUser.IDSekutuPasif);
    if (targetUser.IDSekutuAktif) idSekutuList.push(targetUser.IDSekutuAktif);
    if (targetUser.IDSekutu) idSekutuList.push(targetUser.IDSekutu);

    const namaUserNorm = String(targetUser.NamaLengkap || '').toLowerCase().trim();
    const divList = bacaSheet_('PembagianKeuntungan') || [];
    const proyekList = bacaSheet_('DataProyek') || bacaSheet_('Proyek') || [];
    const proyekMap = {};
    proyekList.forEach(p => { if (p && p.ID) proyekMap[p.ID] = p; });

    // Hitung penarikan dividen yang telah dilakukan oleh pengguna ini
    const penarikanList = bacaSheet_('PenarikanDividen') || [];
    const penarikanPerProyek = {};
    let totalSudahDiambil = 0;
    let totalMenungguPersetujuan = 0;

    penarikanList.forEach(p => {
      if (p.Status === 'Ditolak') return;
      const idS = p.IDSekutu || '';
      const matchId = idSekutuList.includes(idS);
      const matchNama = namaUserNorm && String(p.NamaSekutu || '').toLowerCase().trim() === namaUserNorm;
      if (matchId || matchNama) {
        const nomP = Number(p.Nominal) || 0;
        if (p.Status === 'Menunggu Persetujuan') {
          totalMenungguPersetujuan += nomP;
          if (p.IDProyek) {
            penarikanPerProyek[p.IDProyek] = (penarikanPerProyek[p.IDProyek] || 0) + nomP;
          }
        } else {
          totalSudahDiambil += nomP;
          if (p.IDProyek) {
            penarikanPerProyek[p.IDProyek] = (penarikanPerProyek[p.IDProyek] || 0) + nomP;
          }
        }
      }
    });

    // Cek juga penarikan di PencatatanModal (Penarikan Modal / Prive)
    const modalList = bacaSheet_('PencatatanModal') || [];
    modalList.forEach(m => {
      if (m.JenisTransaksi === 'Penarikan Modal' || /prive/i.test(m.Keterangan || '')) {
        const idS = m.IDSekutu || '';
        const matchId = idSekutuList.includes(idS);
        const matchNama = namaUserNorm && String(m.NamaSekutu || '').toLowerCase().trim() === namaUserNorm;
        if (matchId || matchNama) {
          totalSudahDiambil += (Number(m.Nominal) || 0);
        }
      }
    });

    let totalHakDividen = 0;
    const rincianDividen = [];

    divList.forEach(d => {
      const idS = d.IDSekutu || '';
      const ket = String(d.Keterangan || '');
      const matchId = idSekutuList.includes(idS);
      const matchTag = idSekutuList.some(sid => ket.includes(`[PENERIMA:${sid}]`));
      const matchNama = namaUserNorm && ket.toLowerCase().includes(namaUserNorm);

      if (matchId || matchTag || matchNama) {
        const nom = Number(d.NominalBagian) || 0;
        totalHakDividen += nom;

        const pr = proyekMap[d.IDProyek] || {};
        let namaPr = pr.NamaProyek;
        if (!namaPr && ket.includes('Dividen Proyek: ')) {
          namaPr = ket.split('Dividen Proyek: ')[1].split(' (')[0];
        }
        if (!namaPr) namaPr = 'Proyek Selesai';

        const ditarikProyekIni = penarikanPerProyek[d.IDProyek] || 0;
        const sisaHakProyek = Math.max(0, nom - ditarikProyekIni);

        let statusItem = 'Siap Diambil';
        if (ditarikProyekIni >= nom || d.StatusPembayaran === 'Sudah Diambil' || d.StatusPembayaran === 'Dicairkan') {
          statusItem = 'Sudah Diambil';
        } else if (ditarikProyekIni > 0) {
          statusItem = 'Ditarik Sebagian';
        }

        rincianDividen.push({
          id: d.ID,
          idProyek: d.IDProyek || '',
          namaProyek: namaPr,
          jenis: d.JenisKeuntungan || 'Dividen Proyek',
          nominal: nom,
          sudahDitarik: ditarikProyekIni,
          sisaHak: sisaHakProyek,
          periode: (d.PeriodeBulan || '') + ' ' + (d.PeriodeTahun || ''),
          status: statusItem,
          tanggal: d.Dibuat ? String(d.Dibuat).substring(0, 10) : '-',
          idSekutu: idS || (sp ? sp.ID : (sa ? sa.ID : '')),
          isPenarikan: false
        });
      }
    });

    // Catat histori penarikan dividen
    penarikanList.forEach(p => {
      const idS = p.IDSekutu || '';
      const matchId = idSekutuList.includes(idS);
      const matchNama = namaUserNorm && String(p.NamaSekutu || '').toLowerCase().trim() === namaUserNorm;
      if (matchId || matchNama) {
        const nomP = Number(p.Nominal) || 0;
        let namaPencairan = p.NamaProyek ? `${p.NamaProyek} (Pencairan)` : `Pencairan Dividen (${p.MetodePenyaluran || 'Transfer Bank'})`;
        rincianDividen.push({
          id: p.ID,
          idProyek: p.IDProyek || '',
          namaProyek: namaPencairan,
          jenis: 'Penarikan Dividen',
          nominal: -nomP,
          periode: p.Tanggal ? String(p.Tanggal).substring(0, 7) : '-',
          status: p.Status || 'Dicairkan',
          tanggal: p.Tanggal ? String(p.Tanggal).substring(0, 10) : '-',
          isPenarikan: true
        });
      }
    });

    // Urutkan rincian dividen terbaru di atas
    rincianDividen.sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)));

    const saldoBisaDiambil = Math.max(0, totalHakDividen - totalSudahDiambil - totalMenungguPersetujuan);

    const idSekutuPasifVal = sp ? sp.ID : (targetUser.IDSekutuPasif || '');
    const idSekutuAktifVal = sa ? sa.ID : (targetUser.IDSekutuAktif || '');
    const idSekutuVal = idSekutuPasifVal || idSekutuAktifVal || (targetUser.IDSekutu || '');
    const namaSekutuVal = sp ? sp.NamaSekutu : (sa ? sa.NamaSekutu : (targetUser.NamaLengkap || ''));

    return {
      ID: targetUser.ID,
      Dibuat: targetUser.Dibuat,
      Username: targetUser.Username,
      NamaLengkap: targetUser.NamaLengkap,
      Role: (targetUser.Role === 'Admin Utama' || targetUser.Role === 'User Admin') ? 'User Admin' : 'User Biasa',
      Status: targetUser.Status || 'Aktif',
      IDSekutuPasif: idSekutuPasifVal,
      IDSekutuAktif: idSekutuAktifVal,
      IDSekutu: idSekutuVal,
      NamaSekutu: namaSekutuVal,
      IsPasif: !!sp,
      PersentasePasif: persenPasif,
      PorsiEfektifPasif: efektifPasif,
      IsAktif: !!sa,
      PersentaseAktif: persenAktif,
      PorsiEfektifAktif: efektifAktif,
      TotalEfektif: totalEfektif > 0 ? totalEfektif.toFixed(1) : null,
      dividen: {
        isMitra: !!(sp || sa),
        totalHakDividen: totalHakDividen,
        totalSudahDiambil: totalSudahDiambil,
        totalMenungguPersetujuan: totalMenungguPersetujuan,
        saldoBisaDiambil: saldoBisaDiambil,
        rincian: rincianDividen
      }
    };
  });
}


function updateProfilSaya(token, data) {
  return respon(() => {
    const userSesi = cekSesi(token);
    const userList = bacaSheet_('Pengguna') || [];
    const targetUser = userList.find(u => u.ID === userSesi.id || String(u.Username).toLowerCase() === String(userSesi.username).toLowerCase());
    if (!targetUser) throw new Error("Data pengguna tidak ditemukan");

    let namaDiperbarui = targetUser.NamaLengkap;
    const perubahan = {};

    // 1. Ubah Nama Lengkap jika dikirimkan
    if (data.NamaLengkap && String(data.NamaLengkap).trim().length > 0) {
      const namaBaru = String(data.NamaLengkap).trim();
      const namaLama = targetUser.NamaLengkap;
      if (namaBaru !== namaLama) {
        perubahan.NamaLengkap = namaBaru;
        namaDiperbarui = namaBaru;

        // Sinkronisasi ke Sekutu Pasif jika ada
        if (targetUser.IDSekutuPasif) {
          ubahData_('DataSekutuPasif', targetUser.IDSekutuPasif, { NamaSekutu: namaBaru });
        } else {
          const pasifList = bacaSheet_('DataSekutuPasif') || [];
          const existPasif = pasifList.find(x => String(x.NamaSekutu).toLowerCase().trim() === String(namaLama).toLowerCase().trim());
          if (existPasif) {
            ubahData_('DataSekutuPasif', existPasif.ID, { NamaSekutu: namaBaru });
          }
        }

        // Sinkronisasi ke Sekutu Aktif jika ada
        if (targetUser.IDSekutuAktif) {
          ubahData_('DataSekutuAktif', targetUser.IDSekutuAktif, { NamaSekutu: namaBaru });
        } else {
          const aktifList = bacaSheet_('DataSekutuAktif') || [];
          const existAktif = aktifList.find(x => String(x.NamaSekutu).toLowerCase().trim() === String(namaLama).toLowerCase().trim());
          if (existAktif) {
            ubahData_('DataSekutuAktif', existAktif.ID, { NamaSekutu: namaBaru });
          }
        }
      }
    }

    // 2. Ganti Password jika dikirimkan
    if (data.PasswordBaru && String(data.PasswordBaru).trim().length > 0) {
      const pwdBaru = String(data.PasswordBaru).trim();
      const pwdLama = String(data.PasswordLama || '').trim();

      if (!pwdLama) throw new Error("Password saat ini (password lama) wajib diisi untuk verifikasi");
      if (pwdBaru.length < 4) throw new Error("Password baru minimal 4 karakter");

      const hashPwdLama = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, pwdLama)
        .map(b => (b < 0 ? b + 256 : b).toString(16).padStart(2, '0')).join('');

      const hashPwdLamaBaru = hashPassword_(pwdLama);
      if (targetUser.Password !== hashPwdLama && targetUser.Password !== hashPwdLamaBaru) {
        throw new Error("Password saat ini yang Anda masukkan salah");
      }

      const hashPwdBaru = hashPassword_(pwdBaru);

      perubahan.Password = hashPwdBaru;
    }

    if (Object.keys(perubahan).length > 0) {
      ubahData_('Pengguna', targetUser.ID, perubahan);
    }

    // Refresh session token dengan nama baru
    const sessionData = {
      id: targetUser.ID,
      username: targetUser.Username,
      role: targetUser.Role,
      nama: namaDiperbarui,
      exp: Date.now() + (30 * 24 * 60 * 60 * 1000)
    };
    const tokenBaru = buatSignedToken_(sessionData);
    try { CacheService.getScriptCache().put(tokenBaru, JSON.stringify(sessionData), 21600); } catch(e){}

    try { sinkronisasiPenggunaSekutu_(); } catch(e){}
    try { sinkronisasiDividenProyekLunas_(); } catch(e){}

    return {
      token: tokenBaru,
      nama: namaDiperbarui,
      pesan: "Profil berhasil diperbarui"
    };
  });
}
// ===== AKHIR BLOK: M12_PROFIL_SAYA =====