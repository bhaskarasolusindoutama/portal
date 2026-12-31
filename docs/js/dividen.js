// ===== BLOK: M5_DIVIDEN =====
// dataDividenCache, rekapDividenCache, ringkasanDividenCache declared in ScriptCore

let lastDividenFetchTime = 0;
async function muatDividen(force = false) {
    const tbody = document.getElementById('tbody-dividen');
    const tbodyRekap = document.getElementById('tbody-rekap-dividen');
    const now = Date.now();
    if (!force && dataDividenCache && dataDividenCache.length > 0) {
        renderTabelDividen(dataDividenCache, rekapDividenCache, ringkasanDividenCache);
        if (now - lastDividenFetchTime < 30000) return;
    } else {
        if (tbody) tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4">Memuat data pembagian keuntungan...</td></tr>';
        if (tbodyRekap) tbodyRekap.innerHTML = '<tr><td colspan="6" class="text-center py-4">Memuat data rekapitulasi penerima &amp; operasional...</td></tr>';
    }
    try {
        // Ambil getDividen secara langsung (sudah berisi daftar lengkap, rekapPenerima, & ringkasan)
        const res = await panggil('getDividen', state.token);
        lastDividenFetchTime = Date.now();
        let items = [];
        let metaRekap = null;
        let metaRingkasan = null;
        if (Array.isArray(res)) {
            items = res;
        } else if (res && typeof res === 'object') {
            items = res.daftar || [];
            metaRekap = res.rekapPenerima || null;
            metaRingkasan = res.ringkasan || null;
        }
        dataDividenCache = urutkanDataTerbaru(items, 'Dibuat');
        rekapDividenCache = metaRekap || [];
        ringkasanDividenCache = metaRingkasan;
        renderTabelDividen(dataDividenCache, metaRekap, metaRingkasan);
        if (typeof perbaruiOpsiFilterBulan === 'function') {
            const listTglDividen = (dataDividenCache || []).map(d => {
                if (d.PeriodeTahun && d.PeriodeBulan) {
                    const idxBln = typeof DAFTAR_NAMA_BULAN !== 'undefined' ? DAFTAR_NAMA_BULAN.indexOf(d.PeriodeBulan) : -1;
                    if (idxBln !== -1) return `${d.PeriodeTahun}-${String(idxBln + 1).padStart(2, '0')}-01`;
                }
                return d.Dibuat || d.Tanggal || '';
            });
            perbaruiOpsiFilterBulan('filter-bulan-dividen', listTglDividen);
        }
    } catch (e) {
        if (!dataDividenCache || dataDividenCache.length === 0) {
            if (tbody) tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-bahaya">Gagal memuat data</td></tr>';
            if (tbodyRekap) tbodyRekap.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-bahaya">Gagal memuat rekapitulasi</td></tr>';
        }
    }
}

function renderTabelDividen(data, metaRekap, metaRingkasan) {
    const tbody = document.getElementById('tbody-dividen');
    const tbodyRekap = document.getElementById('tbody-rekap-dividen');
    if (!tbody) return;

    if (!Array.isArray(data)) data = [];

    // 1. Hitung agregasi metrik jika tidak ada metaRingkasan
    let totalLabaDidistribusikan = 0;
    let totalOperasional = 0;
    let totalPasif = 0;
    let totalAktif = 0;
    const proyekLunasSet = new Set();

    data.forEach(d => {
        const nom = Number(d.NominalBagian || 0);
        totalLabaDidistribusikan += nom;
        if (d.IDProyek) proyekLunasSet.add(d.IDProyek);
        else {
            const matchP = (d.Keterangan || '').match(/\[PROYEK:([^\]]+)\]/);
            if (matchP) proyekLunasSet.add(matchP[1]);
        }

        const idS = d.IDSekutu || '';
        const jenis = d.JenisKeuntungan || '';
        if (idS === 'OPERASIONAL_CV' || jenis.includes('Operasional')) {
            totalOperasional += nom;
        } else if (jenis.includes('Pasif')) {
            totalPasif += nom;
        } else if (jenis.includes('Aktif')) {
            totalAktif += nom;
        } else {
            const s = (dataSekutuCache || []).find(x => x.ID === idS);
            if (s && (s.Kelompok || s.JenisSekutu || '').includes('Pasif')) totalPasif += nom;
            else if (s && (s.Kelompok || s.JenisSekutu || '').includes('Aktif')) totalAktif += nom;
        }
    });

    if (metaRingkasan) {
        totalLabaDidistribusikan = Number(metaRingkasan.totalLabaDidistribusikan) || totalLabaDidistribusikan;
        totalOperasional = Number(metaRingkasan.totalOperasional) || totalOperasional;
        totalPasif = Number(metaRingkasan.totalPasif) || totalPasif;
        totalAktif = Number(metaRingkasan.totalAktif) || totalAktif;
    }

    // 2. Perbarui 4 Kartu Metrik
    const elTotSemua = document.getElementById('dividen-tot-semua');
    if (elTotSemua) elTotSemua.textContent = formatRp(totalLabaDidistribusikan);
    const elCountProyek = document.getElementById('dividen-count-proyek');
    if (elCountProyek) elCountProyek.textContent = proyekLunasSet.size + ' Proyek Lunas Berbagi Laba';

    const elTotOp = document.getElementById('dividen-tot-operasional');
    if (elTotOp) elTotOp.textContent = formatRp(totalOperasional);

    const elTotPasif = document.getElementById('dividen-tot-pasif');
    if (elTotPasif) elTotPasif.textContent = formatRp(totalPasif);

    const elTotAktif = document.getElementById('dividen-tot-aktif');
    if (elTotAktif) elTotAktif.textContent = formatRp(totalAktif);

    const elCountTrans = document.getElementById('dividen-count-transaksi');
    if (elCountTrans) elCountTrans.textContent = data.length + ' Transaksi';

    // 3. Render Tabel Rekapitulasi per Orang & Operasional CV 20% (1 User Tercatat 1 Baris)
    if (tbodyRekap) {
        let rekapList = [];
        if (Array.isArray(metaRekap) && metaRekap.length > 0) {
            rekapList = metaRekap;
        } else {
            const mapR = {};
            const personMapFallback = {};

            (dataSekutuPasifCache || []).forEach(s => {
                const k = String(s.NamaSekutu || '').toLowerCase().trim();
                if (!k) return;
                if (!personMapFallback[k]) personMapFallback[k] = { nama: s.NamaSekutu, sp: s, sa: null, status: s.Status || 'Aktif' };
                else personMapFallback[k].sp = s;
            });

            (dataSekutuAktifCache || []).forEach(a => {
                const k = String(a.NamaSekutu || '').toLowerCase().trim();
                if (!k) return;
                if (!personMapFallback[k]) personMapFallback[k] = { nama: a.NamaSekutu, sp: null, sa: a, status: a.Status || 'Aktif' };
                else personMapFallback[k].sa = a;
            });

            mapR['OPERASIONAL_CV'] = {
                id: 'OPERASIONAL_CV',
                nama: 'Cadangan Operasional CV',
                kelompok: 'Cadangan Kas & Operasional (20%)',
                isOperasional: true,
                isGanda: false,
                isPasif: false,
                isAktif: false,
                porsiEfektif: '20.0%',
                porsiInternal: '20% (Alokasi Tetap)',
                totalLaba: 0,
                totalLabaPasif: 0,
                totalLabaAktif: 0,
                proyekSet: new Set(),
                status: 'Aktif Berkelanjutan'
            };

            for (let k in personMapFallback) {
                const p = personMapFallback[k];
                const sp = p.sp;
                const sa = p.sa;
                const persenPasif = sp ? (Number(sp.PersentaseBagiHasil) || 0) : 0;
                const persenAktif = sa ? (Number(sa.PersentaseBagiHasil) || 0) : 0;
                const efektifPasif = sp ? (persenPasif * 0.30) : 0;
                const efektifAktif = sa ? (persenAktif * 0.50) : 0;
                const totalEfektif = efektifPasif + efektifAktif;

                let kelompokStr = '';
                if (sp && sa) kelompokStr = 'Sekutu Pasif (30%) & Sekutu Aktif (50%)';
                else if (sp) kelompokStr = 'Sekutu Pasif (30%)';
                else if (sa) kelompokStr = 'Sekutu Aktif (50%)';

                let pInternalStr = '';
                if (sp && sa) pInternalStr = `Pasif: ${persenPasif}% | Aktif: ${persenAktif}%`;
                else if (sp) pInternalStr = `${persenPasif}% (Pool Pasif)`;
                else if (sa) pInternalStr = `${persenAktif}% (Pool Aktif)`;

                let pEfektifStr = '';
                if (sp && sa) pEfektifStr = `${totalEfektif.toFixed(1)}% (${efektifPasif.toFixed(1)}% + ${efektifAktif.toFixed(1)}%)`;
                else if (sp) pEfektifStr = `${efektifPasif.toFixed(1)}%`;
                else if (sa) pEfektifStr = `${efektifAktif.toFixed(1)}%`;

                const idList = [];
                if (sp && sp.ID) idList.push(sp.ID);
                if (sa && sa.ID) idList.push(sa.ID);

                mapR[k] = {
                    id: (sp ? sp.ID : sa.ID),
                    nama: p.nama,
                    kelompok: kelompokStr,
                    isOperasional: false,
                    isGanda: !!(sp && sa),
                    isPasif: !!sp,
                    isAktif: !!sa,
                    porsiEfektif: pEfektifStr,
                    porsiInternal: pInternalStr,
                    idSekutuList: idList,
                    totalLaba: 0,
                    totalLabaPasif: 0,
                    totalLabaAktif: 0,
                    proyekSet: new Set(),
                    status: p.status
                };
            }

            data.forEach(d => {
                const idS = d.IDSekutu || '';
                const nom = Number(d.NominalBagian || 0);
                const jenis = d.JenisKeuntungan || '';
                const isPasif = jenis.includes('Pasif');
                const isAktif = jenis.includes('Aktif');

                if (idS === 'OPERASIONAL_CV' || jenis.includes('Operasional')) {
                    mapR['OPERASIONAL_CV'].totalLaba += nom;
                    const idP = d.IDProyek || ((d.Keterangan || '').match(/\[PROYEK:([^\]]+)\]/) || [])[1];
                    if (idP) mapR['OPERASIONAL_CV'].proyekSet.add(idP);
                } else {
                    let target = null;
                    for (let key in mapR) {
                        if (mapR[key].idSekutuList && mapR[key].idSekutuList.includes(idS)) {
                            target = mapR[key];
                            break;
                        }
                    }
                    if (target) {
                        target.totalLaba += nom;
                        if (isPasif) target.totalLabaPasif += nom;
                        if (isAktif) target.totalLabaAktif += nom;
                        const idP = d.IDProyek || ((d.Keterangan || '').match(/\[PROYEK:([^\]]+)\]/) || [])[1];
                        if (idP) target.proyekSet.add(idP);
                    }
                }
            });

            rekapList = Object.values(mapR).map(r => ({
                id: r.id,
                nama: r.nama,
                kelompok: r.kelompok,
                isOperasional: r.isOperasional,
                isGanda: r.isGanda,
                isPasif: r.isPasif,
                isAktif: r.isAktif,
                porsiEfektif: r.porsiEfektif,
                porsiInternal: r.porsiInternal,
                totalLaba: r.totalLaba,
                totalLabaPasif: r.totalLabaPasif,
                totalLabaAktif: r.totalLabaAktif,
                jumlahProyek: r.proyekSet.size,
                status: r.status
            }));

            rekapList.sort((a, b) => {
                const getOrder = (item) => {
                    if (item.isGanda) return 1;
                    if (item.isPasif) return 2;
                    if (item.isAktif) return 3;
                    if (item.isOperasional) return 4;
                    return 99;
                };
                return getOrder(a) - getOrder(b);
            });
        }

        if (rekapList.length === 0) {
            tbodyRekap.innerHTML = '<tr><td colspan="8" class="text-center py-4 text-redup">Belum ada penerima sekutu atau data pembagian.</td></tr>';
            perbaruiPagingTabel('tabel-rekap-dividen');
        } else {
            tbodyRekap.innerHTML = rekapList.map(r => {
                const isOp = r.isOperasional || r.id === 'OPERASIONAL_CV';
                
                let badgeKelompok = '';
                if (isOp) {
                    badgeKelompok = '<span class="badge badge-sukses font-bold">🏢 Operasional CV (20%)</span>';
                } else if (r.isGanda) {
                    badgeKelompok = `
                        <div class="flex-center gap-1 flex-wrap" style="justify-content: flex-start;">
                            <span class="badge badge-biru font-bold">👥 Sekutu Pasif (30%)</span>
                            <span class="badge font-bold" style="background:#EDE9FE; color:#7C3AED;">💼 Sekutu Aktif (50%)</span>
                        </div>
                    `;
                } else if (r.isPasif || (r.kelompok || '').includes('Pasif')) {
                    badgeKelompok = '<span class="badge badge-biru font-bold">👥 Sekutu Pasif (30%)</span>';
                } else {
                    badgeKelompok = '<span class="badge font-bold" style="background:#EDE9FE; color:#7C3AED;">💼 Sekutu Aktif (50%)</span>';
                }

                const barisHighlight = isOp ? 'style="background: #F0FDF4;"' : (r.isGanda ? 'style="background: #F8FAFC;"' : '');
                const ikonNama = isOp ? '🏢 ' : (r.isGanda ? '⭐ ' : '👤 ');
                const teksPorsi = isOp ? '20.0% (Alokasi Tetap)' : esc(r.porsiEfektif);

                let rincianLabaBreakdown = '';
                if (r.isGanda && (r.totalLabaPasif > 0 || r.totalLabaAktif > 0)) {
                    rincianLabaBreakdown = `<div class="text-xs text-redup mt-1">Pasif: ${formatRp(r.totalLabaPasif)} | Aktif: ${formatRp(r.totalLabaAktif)}</div>`;
                }

                const ditarikVal = Number(r.totalDitarik || 0);
                const sisaVal = r.sisaSaldo !== undefined ? Number(r.sisaSaldo) : Math.max(0, Number(r.totalLaba || 0) - ditarikVal);
                const idSekutuTarget = r.idSekutuList && r.idSekutuList.length > 0 ? r.idSekutuList[0] : r.id;

                let btnAksiTarik = '-';
                if (!isOp) {
                    btnAksiTarik = `
                        <div class="tabel-aksi">
                            <button type="button" class="btn-aksi-tabel btn-aksi-tarik" onclick="bukaFormPenarikanDividen('${esc(idSekutuTarget)}', '${esc(r.nama)}')" title="Tarik Dividen" aria-label="Tarik Dividen">
                                <svg><use href="#icon-coins"></use></svg>
                            </button>
                        </div>
                    `;
                }

                return `
                <tr ${barisHighlight}>
                    <td data-label="Penerima / Pemodal">
                        <div class="font-bold flex-center gap-1" style="justify-content: flex-start; ${isOp ? 'color:#15803D;' : ''}">
                            <span>${ikonNama}</span>
                            <span>${esc(r.nama)}</span>
                        </div>
                        ${r.isGanda ? '<div class="mt-1"><span class="badge bg-abu text-redup text-xs" style="font-size:10px;">Sekutu Pasif &amp; Aktif</span></div>' : ''}
                    </td>
                    <td data-label="Kelompok Alokasi">${badgeKelompok}</td>
                    <td data-label="Porsi Efektif" class="text-center font-bold">
                        <div>${teksPorsi}</div>
                        ${!isOp && r.porsiInternal ? `<div class="text-xs text-redup">${esc(r.porsiInternal)}</div>` : ''}
                    </td>
                    <td data-label="Total Hak Dividen" class="text-right font-bold" style="font-size: 14px; color: ${isOp ? '#059669' : '#2563EB'};">
                        <div>${formatRp(r.totalLaba)}</div>
                        ${rincianLabaBreakdown}
                    </td>
                    <td data-label="Sudah Ditarik" class="text-right font-bold" style="font-size: 14px; color: #475569;">
                        ${isOp ? '-' : formatRp(ditarikVal)}
                    </td>
                    <td data-label="Sisa Saldo" class="text-right font-bold" style="font-size: 14px; color: ${sisaVal > 0 ? '#15803D' : '#64748B'};">
                        ${isOp ? '-' : formatRp(sisaVal)}
                    </td>
                    <td data-label="Kontribusi Proyek" class="text-center">
                        <span class="badge ${r.jumlahProyek > 0 ? 'badge-biru' : 'bg-abu text-redup'}">${r.jumlahProyek} Proyek</span>
                    </td>
                    <td data-label="Aksi" class="admin-only text-right">
                        ${btnAksiTarik}
                    </td>
                </tr>`;
            }).join('');
            perbaruiPagingTabel('tabel-rekap-dividen');
        }
    }

    // 4. Render Riwayat Rincian Pembagian Keuntungan
    if (data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-redup">Belum ada catatan pembagian keuntungan.</td></tr>';
        perbaruiPagingTabel('tabel-dividen');
        return;
    }

    tbody.innerHTML = data.map(d => {
        const isOp = d.IDSekutu === 'OPERASIONAL_CV';
        let namaPenerima = '';
        let badgePenerima = '';

        if (isOp) {
            namaPenerima = 'Cadangan Operasional CV';
            badgePenerima = '<span class="badge badge-sukses">Operasional (20%)</span>';
        } else {
            const sekutu = (dataSekutuCache || []).find(s => s.ID === d.IDSekutu);
            if (sekutu) {
                namaPenerima = sekutu.NamaSekutu;
                const isP = (sekutu.Kelompok || sekutu.JenisSekutu || '').includes('Pasif');
                badgePenerima = `<span class="badge ${isP ? 'badge-biru' : 'badge-peringatan'}">${esc(sekutu.Kelompok || sekutu.JenisSekutu)}</span>`;
            } else {
                namaPenerima = d.IDSekutu || '-';
                badgePenerima = '';
            }
        }

        const proyek = (dataProyekCache || []).find(p => p.ID === d.IDProyek);
        let infoProyek = '';
        if (proyek) {
            infoProyek = `<br><small class="text-redup"><a href="javascript:void(0)" onclick="bukaDetailProyek('${proyek.ID}')" class="text-utama hover-underline">📁 Proyek: ${esc(proyek.NamaProyek)}</a></small>`;
        } else if (d.Keterangan) {
            const matchNamaP = d.Keterangan.match(/Proyek:\s*([^(\[]+)/i);
            if (matchNamaP) {
                infoProyek = `<br><small class="text-redup">📁 Proyek: ${esc(matchNamaP[1].trim())}</small>`;
            }
        }

        const isLunas = d.StatusPembayaran === 'Lunas';
        let tglStr = '';
        if (d.PeriodeTahun && d.PeriodeBulan) {
            const idxBln = typeof DAFTAR_NAMA_BULAN !== 'undefined' ? DAFTAR_NAMA_BULAN.indexOf(d.PeriodeBulan) : -1;
            if (idxBln !== -1) tglStr = `${d.PeriodeTahun}-${String(idxBln + 1).padStart(2, '0')}-01`;
        }
        if (!tglStr) tglStr = String(d.Dibuat || d.Tanggal || '');

        return `
        <tr data-tgl="${esc(tglStr)}">
            <td data-label="Sekutu / Penerima">
                <div class="font-bold">${isOp ? '🏢 ' : '👤 '}${esc(namaPenerima)}</div>
                <div class="mt-1">${badgePenerima}</div>
            </td>
            <td data-label="Jenis Keuntungan & Proyek">
                <span class="font-bold">${esc(d.JenisKeuntungan)}</span>
                ${infoProyek}
            </td>
            <td data-label="Periode">${esc(d.PeriodeBulan || '-')} ${esc(d.PeriodeTahun || '')}</td>
            <td data-label="Nominal Bagian" class="text-right font-bold text-utama">${formatRp(d.NominalBagian)}</td>
            <td data-label="Status"><span class="badge ${isLunas ? 'badge-sukses' : 'badge-biru'}">${esc(d.StatusPembayaran)}</span></td>
            <td data-label="Aksi" class="admin-only text-right">
                <div class="tabel-aksi">
                    <button type="button" class="btn-aksi-tabel btn-aksi-hapus" onclick="siapkanHapus('Dividen', '${d.ID}')" title="Hapus Riwayat Dividen" aria-label="Hapus Dividen">
                        <svg><use href="#icon-trash"></use></svg>
                    </button>
                </div>
            </td>
        </tr>`;
    }).join('');

    aturRoleTampilan();
    saringDividen();
}

function saringDividen() {
    const filterBulan = (document.getElementById('filter-bulan-dividen')?.value || '').trim();
    const tbody = document.getElementById('tbody-dividen');
    if (!tbody) return;
    const baris = tbody.querySelectorAll('tr');

    let totalLabaDidistribusikan = 0;
    let totalOperasional = 0;
    let totalPasif = 0;
    let totalAktif = 0;
    let countTrans = 0;
    const proyekLunasSet = new Set();

    (dataDividenCache || []).forEach(d => {
        let tglKey = '';
        if (d.PeriodeTahun && d.PeriodeBulan) {
            const idxBln = typeof DAFTAR_NAMA_BULAN !== 'undefined' ? DAFTAR_NAMA_BULAN.indexOf(d.PeriodeBulan) : -1;
            if (idxBln !== -1) tglKey = `${d.PeriodeTahun}-${String(idxBln + 1).padStart(2, '0')}`;
        }
        if (!tglKey && (d.Dibuat || d.Tanggal)) {
            tglKey = typeof ambilBulanTahunDariTanggal === 'function' ? ambilBulanTahunDariTanggal(d.Dibuat || d.Tanggal) : '';
        }

        const cocokBulan = !filterBulan || tglKey === filterBulan;

        if (cocokBulan) {
            const nom = Number(d.NominalBagian || 0);
            totalLabaDidistribusikan += nom;
            countTrans++;

            if (d.IDProyek) proyekLunasSet.add(d.IDProyek);
            else {
                const matchP = (d.Keterangan || '').match(/\[PROYEK:([^\]]+)\]/);
                if (matchP) proyekLunasSet.add(matchP[1]);
            }

            const idS = d.IDSekutu || '';
            const jenis = d.JenisKeuntungan || '';
            if (idS === 'OPERASIONAL_CV' || jenis.includes('Operasional')) {
                totalOperasional += nom;
            } else if (jenis.includes('Pasif')) {
                totalPasif += nom;
            } else if (jenis.includes('Aktif')) {
                totalAktif += nom;
            } else {
                const s = (dataSekutuCache || []).find(x => x.ID === idS);
                if (s && (s.Kelompok || s.JenisSekutu || '').includes('Pasif')) totalPasif += nom;
                else if (s && (s.Kelompok || s.JenisSekutu || '').includes('Aktif')) totalAktif += nom;
            }
        }
    });

    // Update 4 Kartu Metrik Dividen
    const elTotSemua = document.getElementById('dividen-tot-semua');
    if (elTotSemua) elTotSemua.textContent = formatRp(totalLabaDidistribusikan);

    const elCountProyek = document.getElementById('dividen-count-proyek');
    if (elCountProyek) elCountProyek.textContent = proyekLunasSet.size + ' Proyek Lunas Berbagi Laba';

    const elTotOp = document.getElementById('dividen-tot-operasional');
    if (elTotOp) elTotOp.textContent = formatRp(totalOperasional);

    const elTotPasif = document.getElementById('dividen-tot-pasif');
    if (elTotPasif) elTotPasif.textContent = formatRp(totalPasif);

    const elTotAktif = document.getElementById('dividen-tot-aktif');
    if (elTotAktif) elTotAktif.textContent = formatRp(totalAktif);

    const elCountTrans = document.getElementById('dividen-count-transaksi');
    if (elCountTrans) elCountTrans.textContent = countTrans + ' Transaksi';

    // Filter baris DOM tabel
    baris.forEach(tr => {
        if (tr.children.length === 1 && tr.firstElementChild && tr.firstElementChild.hasAttribute('colspan')) return;
        const rawTgl = tr.getAttribute('data-tgl') || '';
        const tglKey = typeof ambilBulanTahunDariTanggal === 'function' ? ambilBulanTahunDariTanggal(rawTgl) : '';

        const cocokBulan = !filterBulan || tglKey === filterBulan;

        if (cocokBulan) {
            tr.classList.remove('paging-filtered-out');
        } else {
            tr.classList.add('paging-filtered-out');
        }
    });

    if (typeof perbaruiPagingTabel === 'function') {
        perbaruiPagingTabel('tabel-dividen', true);
    }
}

// ===== AKHIR BLOK: M5_DIVIDEN =====

// ===== BLOK: M5B_PENARIKAN_DIVIDEN =====
// dataPenarikanDividenCache declared in ScriptCore

let lastPenarikanFetchTime = 0;
async function muatPenarikanDividen(force = false) {
    const tbody = document.getElementById('tbody-penarikan-dividen');
    const now = Date.now();
    if (!force && dataPenarikanDividenCache && dataPenarikanDividenCache.length > 0) {
        renderTabelPenarikanDividen(dataPenarikanDividenCache);
        if (now - lastPenarikanFetchTime < 30000) return;
    } else {
        if (tbody) tbody.innerHTML = '<tr><td colspan="8" class="text-center py-4">Memuat riwayat penarikan deviden...</td></tr>';
    }
    
    try {
        if (!dataSekutuCache || dataSekutuCache.length === 0) {
            panggil('getSemuaSekutu', state.token).then(s => {
                dataSekutuCache = Array.isArray(s) ? s : [];
                if (dataPenarikanDividenCache) renderTabelPenarikanDividen(dataPenarikanDividenCache);
            });
        }

        const res = await panggil('getPenarikanDividen', state.token);
        lastPenarikanFetchTime = Date.now();
        const daftar = (res && res.daftar) ? res.daftar : (Array.isArray(res) ? res : []);
        dataPenarikanDividenCache = urutkanDataTerbaru(daftar, 'Tanggal');

        if (res && res.ringkasan) {
            dataPenarikanRingkasanCache = res.ringkasan;
            const elDitarik = document.getElementById('penarikan-tot-ditarik');
            if (elDitarik) elDitarik.textContent = formatRp(res.ringkasan.totalDitarik);

            const elSubTrans = document.getElementById('penarikan-sub-transaksi');
            if (elSubTrans) elSubTrans.textContent = (res.ringkasan.jumlahTransaksi || 0) + ' Transaksi Pencairan';

            const elHak = document.getElementById('penarikan-tot-hak');
            if (elHak) elHak.textContent = formatRp(res.ringkasan.totalHakDividenSemua);

            const elSisa = document.getElementById('penarikan-sisa-saldo');
            if (elSisa) elSisa.textContent = formatRp(res.ringkasan.sisaBelumDitarik);

            const elCount = document.getElementById('penarikan-count-transaksi');
            if (elCount) elCount.textContent = daftar.length + ' Transaksi';
        }

        renderTabelPenarikanDividen(dataPenarikanDividenCache);
        if (typeof perbaruiOpsiFilterBulan === 'function') {
            perbaruiOpsiFilterBulan('filter-bulan-penarikan', (dataPenarikanDividenCache || []).map(x => x.Tanggal));
        }
    } catch (e) {
        if (tbody && (!dataPenarikanDividenCache || dataPenarikanDividenCache.length === 0)) {
            tbody.innerHTML = '<tr><td colspan="8" class="text-center py-4 text-bahaya">Gagal memuat riwayat penarikan deviden</td></tr>';
        }
    }
}

function renderTabelPenarikanDividen(data) {
    const tbody = document.getElementById('tbody-penarikan-dividen');
    if (!tbody) return;

    if (!Array.isArray(data) || data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" class="text-center py-4 text-redup">Belum ada riwayat penarikan deviden yang tercatat.</td></tr>';
        perbaruiPagingTabel('tabel-penarikan-dividen');
        return;
    }

    tbody.innerHTML = data.map(item => {
        const isAktif = (item.JenisSekutu || '').includes('Aktif');
        const badgeSekutu = isAktif 
            ? '<span class="badge font-bold" style="background:#EDE9FE; color:#7C3AED;">💼 Sekutu Aktif (50%)</span>'
            : '<span class="badge badge-biru font-bold">👥 Sekutu Pasif (30%)</span>';

        const st = item.Status || 'Dicairkan';
        let statusBadge = '<span class="badge badge-sukses font-bold">✅ Selesai Dicairkan</span>';
        if (st === 'Menunggu Persetujuan') {
            statusBadge = '<span class="badge font-bold" style="background:#FEF3C7; color:#B45309; border: 1px solid #FCD34D;">⏳ Menunggu Persetujuan</span>';
        } else if (st === 'Ditolak') {
            statusBadge = '<span class="badge font-bold" style="background:#FEE2E2; color:#DC2626; border: 1px solid #FCA5A5;">❌ Ditolak</span>';
        }

        let aksiHtml = '';
        if (st === 'Menunggu Persetujuan') {
            aksiHtml = `
                <div class="tabel-aksi">
                    <button type="button" class="btn-aksi-tabel btn-aksi-tarik" onclick="konfirmasiSetujuiPenarikan('${item.ID}', '${esc(item.NamaSekutu)}', ${item.Nominal})" title="Setujui penarikan dividen" aria-label="Setujui">
                        <svg><use href="#icon-check-circle"></use></svg>
                    </button>
                    <button type="button" class="btn-aksi-tabel btn-aksi-hapus" onclick="konfirmasiTolakPenarikan('${item.ID}', '${esc(item.NamaSekutu)}', ${item.Nominal})" title="Tolak pengajuan penarikan dividen" aria-label="Tolak">
                        <svg><use href="#icon-x"></use></svg>
                    </button>
                    <button type="button" class="btn-aksi-tabel btn-aksi-edit" onclick="bukaEditPenarikanDividen('${item.ID}')" title="Ubah Pengajuan" aria-label="Ubah Penarikan">
                        <svg><use href="#icon-edit"></use></svg>
                    </button>
                    <button type="button" class="btn-aksi-tabel btn-aksi-hapus" onclick="hapusDataPenarikanDividen('${item.ID}')" title="Hapus Pengajuan" aria-label="Hapus Penarikan">
                        <svg><use href="#icon-trash"></use></svg>
                    </button>
                </div>
            `;
        } else if (st === 'Ditolak') {
            aksiHtml = `
                <div class="tabel-aksi">
                    <button type="button" class="btn-aksi-tabel btn-aksi-hapus" onclick="hapusDataPenarikanDividen('${item.ID}')" title="Hapus Catatan Penarikan" aria-label="Hapus Penarikan">
                        <svg><use href="#icon-trash"></use></svg>
                    </button>
                </div>
            `;
        } else {
            aksiHtml = `
                <div class="tabel-aksi">
                    <button type="button" class="btn-aksi-tabel btn-aksi-edit" onclick="bukaEditPenarikanDividen('${item.ID}')" title="Ubah Catatan Penarikan" aria-label="Ubah Penarikan">
                        <svg><use href="#icon-edit"></use></svg>
                    </button>
                    <button type="button" class="btn-aksi-tabel btn-aksi-hapus" onclick="hapusDataPenarikanDividen('${item.ID}')" title="Hapus Catatan Penarikan" aria-label="Hapus Penarikan">
                        <svg><use href="#icon-trash"></use></svg>
                    </button>
                </div>
            `;
        }

        const infoPengaju = item.DiajukanOleh ? `<div class="text-xs text-redup mt-1" style="font-size: 11px;">Diajukan: ${esc(item.DiajukanOleh)}</div>` : '';
        const infoPersetujuan = (item.DisetujuiOleh && st === 'Dicairkan') ? `<div class="text-xs text-sukses mt-1" style="font-size: 11px;">Disetujui: ${esc(item.DisetujuiOleh)}</div>` : '';

        const tglStr = String(item.Tanggal || '');
        return `
        <tr data-tgl="${esc(tglStr)}">
            <td data-label="Tanggal">${item.Tanggal ? formatTglIndo(item.Tanggal) : '-'}</td>
            <td data-label="Sekutu Penerima">
                <div class="font-bold flex-center gap-1" style="justify-content: flex-start;">
                    <span>👤</span>
                    <span>${esc(item.NamaSekutu || '-')}</span>
                </div>
                ${infoPengaju}
                ${infoPersetujuan}
            </td>
            <td data-label="Kelompok Sekutu">${badgeSekutu}</td>
            <td data-label="Nominal Ditarik" class="text-right font-bold" style="color: #059669; font-size: 14.5px;">
                ${formatRp(item.Nominal)}
            </td>
            <td data-label="Metode Penyaluran">
                <span class="badge bg-abu text-hitam font-bold">${esc(item.MetodePenyaluran || 'Transfer Bank')}</span>
            </td>
            <td data-label="Keterangan">
                ${item.NamaProyek ? `<div class="badge badge-kuning text-xs font-bold mb-1" style="display:inline-block;">📁 ${esc(item.NamaProyek)}</div>` : ''}
                <div class="text-sm" style="max-width: 280px; word-break: break-word;">${esc(item.Keterangan || '-')}</div>
            </td>
            <td data-label="Status" class="text-center">
                ${statusBadge}
            </td>
            <td data-label="Aksi" class="tabel-aksi admin-only">
                ${aksiHtml}
            </td>
        </tr>`;
    }).join('');

    aturRoleTampilan();
    perbaruiPagingTabel('tabel-penarikan-dividen');
}

function filterTabelPenarikanDividen(keyword) {
    const kw = (keyword !== undefined ? keyword : (document.getElementById('cari-penarikan-dividen')?.value || '')).toLowerCase().trim();
    const filterBulan = (document.getElementById('filter-bulan-penarikan')?.value || '').trim();

    const filtered = (dataPenarikanDividenCache || []).filter(item => {
        const rawTgl = item.Tanggal || '';
        const tglKey = typeof ambilBulanTahunDariTanggal === 'function' ? ambilBulanTahunDariTanggal(rawTgl) : '';
        const cocokBulan = !filterBulan || tglKey === filterBulan;

        const cocokCari = !kw || 
               (item.NamaSekutu || '').toLowerCase().includes(kw) ||
               (item.JenisSekutu || '').toLowerCase().includes(kw) ||
               (item.NamaProyek || '').toLowerCase().includes(kw) ||
               (item.MetodePenyaluran || '').toLowerCase().includes(kw) ||
               (item.Keterangan || '').toLowerCase().includes(kw);

        return cocokBulan && cocokCari;
    });

    // Hitung ulang metrik penarikan sesuai hasil filter
    let totalDitarik = 0;
    let countTrans = filtered.length;
    filtered.forEach(it => {
        if (it.Status !== 'Ditolak') {
            totalDitarik += Number(it.Nominal) || 0;
        }
    });

    const elDitarik = document.getElementById('penarikan-tot-ditarik');
    if (elDitarik) elDitarik.textContent = formatRp(totalDitarik);

    const elSubTrans = document.getElementById('penarikan-sub-transaksi');
    if (elSubTrans) elSubTrans.textContent = countTrans + ' Transaksi Pencairan';

    const elCount = document.getElementById('penarikan-count-transaksi');
    if (elCount) elCount.textContent = countTrans + ' Transaksi';

    // Perbarui Hak dan Sisa jika filter aktif
    const elHak = document.getElementById('penarikan-tot-hak');
    const elSisa = document.getElementById('penarikan-sisa-saldo');
    if (!filterBulan && !kw && dataPenarikanRingkasanCache) {
        if (elHak) elHak.textContent = formatRp(dataPenarikanRingkasanCache.totalHakDividenSemua || 0);
        if (elSisa) elSisa.textContent = formatRp(dataPenarikanRingkasanCache.sisaBelumDitarik || 0);
    } else if (filterBulan) {
        let totalHakBulan = 0;
        (dataDividenCache || []).forEach(d => {
            let tglKey = '';
            if (d.PeriodeTahun && d.PeriodeBulan) {
                const idxBln = typeof DAFTAR_NAMA_BULAN !== 'undefined' ? DAFTAR_NAMA_BULAN.indexOf(d.PeriodeBulan) : -1;
                if (idxBln !== -1) tglKey = `${d.PeriodeTahun}-${String(idxBln + 1).padStart(2, '0')}`;
            }
            if (!tglKey && (d.Dibuat || d.Tanggal)) {
                tglKey = typeof ambilBulanTahunDariTanggal === 'function' ? ambilBulanTahunDariTanggal(d.Dibuat || d.Tanggal) : '';
            }
            if (tglKey === filterBulan) {
                const idS = d.IDSekutu || '';
                const jenis = d.JenisKeuntungan || '';
                if (idS !== 'OPERASIONAL_CV' && !jenis.includes('Operasional')) {
                    totalHakBulan += (Number(d.NominalBagian) || 0);
                }
            }
        });
        if (totalHakBulan > 0) {
            if (elHak) elHak.textContent = formatRp(totalHakBulan);
            if (elSisa) elSisa.textContent = formatRp(Math.max(0, totalHakBulan - totalDitarik));
        } else if (dataPenarikanRingkasanCache) {
            if (elHak) elHak.textContent = formatRp(dataPenarikanRingkasanCache.totalHakDividenSemua || 0);
            if (elSisa) elSisa.textContent = formatRp(Math.max(0, (dataPenarikanRingkasanCache.totalHakDividenSemua || 0) - totalDitarik));
        }
    } else if (kw && dataPenarikanRingkasanCache) {
        if (elSisa) elSisa.textContent = 'Ditarik: ' + formatRp(totalDitarik);
    }

    renderTabelPenarikanDividen(filtered);
}

// cacheSaldoSekutuDipilih declared in ScriptCore

async function bukaFormPenarikanDividen(idSekutuPilih, namaSekutuPilih, idEdit, idProyekPilih = '', namaProyekPilih = '', nominalPilih = null, isFromProfil = false) {
    const isUserAdmin = isAdmin();
    if (!isUserAdmin) {
        if (!dataProfilCache || !dataProfilCache.dividen || !dataProfilCache.dividen.isMitra) {
            tampilToast('Akses ditolak: Hanya mitra sekutu penerima dividen atau User Admin yang berhak menarik dividen.', 'error');
            return;
        }
    }

    const f = document.getElementById('form-penarikan-dividen');
    if (f) f.reset();
    document.getElementById('penarikan-dividen-id').value = idEdit || '';

    const isPengajuanUser = isFromProfil || !isUserAdmin;
    const judulModal = document.getElementById('judul-modal-penarikan-dividen');
    const btnSimpan = document.getElementById('btn-simpan-penarikan-dividen');
    const inNom = document.getElementById('penarikan-dividen-nominal');
    const sel = document.getElementById('penarikan-dividen-sekutu');

    // Reset tombol simpan dan input agar selalu aktif dan siap digunakan untuk penarikan ke-2
    if (btnSimpan) {
        btnSimpan.disabled = false;
        btnSimpan.textContent = idEdit 
            ? 'Simpan Perubahan' 
            : (isPengajuanUser ? 'Ajukan Penarikan' : 'Proses Penarikan');
    }
    if (sel) {
        sel.disabled = false;
    }
    if (inNom) {
        inNom.removeAttribute('max');
        inNom.value = '';
    }
    cacheSaldoSekutuDipilih = 0;

    if (judulModal) {
        judulModal.textContent = idEdit 
            ? 'Edit Riwayat Penarikan Dividen' 
            : (isPengajuanUser ? 'Ajukan Penarikan Dividen' : 'Tarik Dividen Sekutu');
    }

    document.getElementById('penarikan-dividen-tanggal').value = new Date().toISOString().split('T')[0];

    // Info alur pengajuan jika diajukan oleh user biasa / dari profil
    const boxAlur = document.getElementById('penarikan-info-alur-box');
    if (boxAlur) {
        if (isPengajuanUser && !idEdit) {
            boxAlur.classList.remove('sembunyi');
        } else {
            boxAlur.classList.add('sembunyi');
        }
    }

    // Simpan data proyek jika penarikan spesifik proyek
    const inIdProyek = document.getElementById('penarikan-dividen-id-proyek');
    const inNamaProyek = document.getElementById('penarikan-dividen-nama-proyek');
    const boxInfoProyek = document.getElementById('penarikan-info-proyek-box');
    const txtInfoProyekNama = document.getElementById('penarikan-info-proyek-nama');
    const txtInfoProyekHak = document.getElementById('penarikan-info-proyek-hak');

    if (inIdProyek) inIdProyek.value = idProyekPilih || '';
    if (inNamaProyek) inNamaProyek.value = namaProyekPilih || '';

    if (namaProyekPilih && boxInfoProyek) {
        boxInfoProyek.classList.remove('sembunyi');
        if (txtInfoProyekNama) txtInfoProyekNama.textContent = 'Proyek: ' + namaProyekPilih;
        if (txtInfoProyekHak) {
            txtInfoProyekHak.textContent = nominalPilih ? ('Hak dividen siap ditarik dari proyek ini: ' + formatRp(nominalPilih)) : '';
        }
        document.getElementById('penarikan-dividen-keterangan').value = `Penarikan dividen proyek: ${namaProyekPilih}`;
    } else if (boxInfoProyek) {
        boxInfoProyek.classList.add('sembunyi');
        document.getElementById('penarikan-dividen-keterangan').value = '';
    }

    /* Isi dropdown sekutu */
    const hiddenIdSekutu = document.getElementById('penarikan-dividen-id-sekutu-hidden');
    sel.innerHTML = '<option value="">-- Pilih Sekutu Pemodal/Pengurus --</option>';

    if (!dataSekutuCache || dataSekutuCache.length === 0) {
        try {
            dataSekutuCache = await panggil('getSemuaSekutu', state.token);
        } catch(e){}
    }

    (dataSekutuCache || []).forEach(s => {
        const opt = document.createElement('option');
        opt.value = s.ID;
        opt.textContent = s.NamaSekutu + ' (' + (s.Kelompok || s.JenisSekutu || 'Sekutu') + ')';
        sel.appendChild(opt);
    });

    const boxInfo = document.getElementById('box-info-saldo-dividen');
    if (boxInfo) boxInfo.classList.add('sembunyi');

    // Jika dari profil dan idSekutu belum ada, cari dari data profil atau rincian dividen
    if (isFromProfil && dataProfilCache) {
        if (!idSekutuPilih) {
            idSekutuPilih = dataProfilCache.IDSekutu || dataProfilCache.IDSekutuPasif || dataProfilCache.IDSekutuAktif;
            if (!idSekutuPilih && dataProfilCache.dividen && Array.isArray(dataProfilCache.dividen.rincian)) {
                const itemR = dataProfilCache.dividen.rincian.find(r => r.idSekutu);
                if (itemR) idSekutuPilih = itemR.idSekutu;
            }
        }
        if (!namaSekutuPilih) {
            namaSekutuPilih = dataProfilCache.NamaSekutu || dataProfilCache.NamaLengkap || '';
        }
    }

    if (idSekutuPilih || namaSekutuPilih) {
        let matchOption = null;
        if (idSekutuPilih) {
            matchOption = Array.from(sel.options).find(o => o.value === idSekutuPilih);
        }
        if (!matchOption && namaSekutuPilih) {
            const namaClean = namaSekutuPilih.toLowerCase().trim();
            matchOption = Array.from(sel.options).find(o => {
                const optText = o.textContent.toLowerCase();
                const optNama = optText.split(' (')[0].trim();
                return optText.includes(namaClean) || namaClean.includes(optNama) || optNama.includes(namaClean);
            });
        }
        if (matchOption) {
            sel.value = matchOption.value;
            idSekutuPilih = matchOption.value;
            if (hiddenIdSekutu) hiddenIdSekutu.value = matchOption.value;
        } else if (hiddenIdSekutu && idSekutuPilih) {
            hiddenIdSekutu.value = idSekutuPilih;
        }
    }

    // Selalu hitung dan perbarui saldo dividen jika ada sekutu yang dipilih
    if (sel.value || (hiddenIdSekutu && hiddenIdSekutu.value)) {
        await perbaruiInfoSaldoPenarikan();
    }

    // Jika bukan admin atau penarikan diajukan dari profil pengguna, kunci dropdown sekutu
    if (isPengajuanUser) {
        if (sel.value) {
            sel.disabled = true;
            if (hiddenIdSekutu) hiddenIdSekutu.value = sel.value;
        }
    } else {
        sel.disabled = false;
    }

    // Pre-fill nominal jika diberikan
    if (nominalPilih !== null && nominalPilih !== undefined && nominalPilih > 0) {
        document.getElementById('penarikan-dividen-nominal').value = nominalPilih;
        if (cacheSaldoSekutuDipilih <= 0) {
            cacheSaldoSekutuDipilih = Number(nominalPilih);
        }
    }

    bukaModal('modal-penarikan-dividen');
}

async function tarikDividenDariProfilProyek(idSekutu, idProyek, namaProyek, nominalMax) {
    if (!idSekutu && dataProfilCache) {
        idSekutu = dataProfilCache.IDSekutu || dataProfilCache.IDSekutuPasif || dataProfilCache.IDSekutuAktif;
        if (!idSekutu && dataProfilCache.dividen && Array.isArray(dataProfilCache.dividen.rincian)) {
            const itemR = dataProfilCache.dividen.rincian.find(r => r.idSekutu);
            if (itemR) idSekutu = itemR.idSekutu;
        }
    }
    const namaSekutu = dataProfilCache ? (dataProfilCache.NamaSekutu || dataProfilCache.NamaLengkap || '') : '';
    await bukaFormPenarikanDividen(idSekutu, namaSekutu, null, idProyek, namaProyek, nominalMax, true);
}

async function tarikSemuaDanaProfil() {
    if (!dataProfilCache) {
        try {
            dataProfilCache = await panggil('getProfilSaya', state.token);
        } catch(e) {}
    }
    const p = dataProfilCache || {};
    const divData = p.dividen || {};
    const saldoTersedia = Number(divData.saldoBisaDiambil || 0);

    if (saldoTersedia <= 0) {
        tampilToast('Tidak ada sisa saldo dividen yang bisa ditarik saat ini.', 'info');
        return;
    }

    let sid = p.IDSekutu || p.IDSekutuPasif || p.IDSekutuAktif || '';
    if (!sid && Array.isArray(divData.rincian)) {
        const itemR = divData.rincian.find(r => r.idSekutu);
        if (itemR) sid = itemR.idSekutu;
    }
    const namaSekutu = p.NamaSekutu || p.NamaLengkap || '';

    await bukaFormPenarikanDividen(
        sid,
        namaSekutu,
        null,
        '',
        'Semua Proyek (Akumulasi Dividen)',
        saldoTersedia,
        true
    );

    const judulModal = document.getElementById('judul-modal-penarikan-dividen');
    if (judulModal) judulModal.textContent = 'Tarik Semua Dana Dividen';

    const ketInput = document.getElementById('penarikan-dividen-keterangan');
    if (ketInput) {
        ketInput.value = `Penarikan seluruh sisa saldo hak dividen tersedia (${formatRp(saldoTersedia)})`;
    }

    const boxProyek = document.getElementById('penarikan-info-proyek-box');
    const txtNamaProyek = document.getElementById('penarikan-info-proyek-nama');
    const txtHakProyek = document.getElementById('penarikan-info-proyek-hak');
    if (boxProyek) {
        boxProyek.classList.remove('sembunyi');
        if (txtNamaProyek) txtNamaProyek.textContent = 'Alokasi: Penarikan Seluruh Saldo Hak Dividen';
        if (txtHakProyek) txtHakProyek.textContent = 'Total saldo siap ditarik saat ini: ' + formatRp(saldoTersedia);
    }
}


async function perbaruiInfoSaldoPenarikan() {
    const sel = document.getElementById('penarikan-dividen-sekutu');
    const hiddenIdSekutu = document.getElementById('penarikan-dividen-id-sekutu-hidden');
    const boxInfo = document.getElementById('box-info-saldo-dividen');
    const inIdProyek = document.getElementById('penarikan-dividen-id-proyek')?.value || '';
    const idEdit = document.getElementById('penarikan-dividen-id')?.value || '';
    const idSekutu = (sel && sel.value) ? sel.value : (hiddenIdSekutu ? hiddenIdSekutu.value : '');

    if (!idSekutu) {
        if (boxInfo) boxInfo.classList.add('sembunyi');
        cacheSaldoSekutuDipilih = 0;
        return;
    }

    try {
        const saldoData = await panggil('getSaldoDividenSekutu', state.token, idSekutu, inIdProyek, idEdit);
        if (saldoData) {
            const saldoBisa = Number((inIdProyek && saldoData.saldoTersediaProyek !== undefined) ? saldoData.saldoTersediaProyek : saldoData.saldoTersedia);
            cacheSaldoSekutuDipilih = saldoBisa;

            const elKel = document.getElementById('info-penarikan-kelompok');
            if (elKel) elKel.textContent = saldoData.kelompok || 'Sekutu';

            const elSaldo = document.getElementById('info-penarikan-saldo');
            if (elSaldo) {
                elSaldo.textContent = formatRp(saldoBisa);
                elSaldo.style.color = saldoBisa > 0 ? '#15803D' : '#DC2626';
            }

            const elDetail = document.getElementById('info-penarikan-detail');
            if (elDetail) {
                let detailText = 'Total Hak: ' + formatRp(saldoData.totalHak) + ' | Sudah Dicairkan: ' + formatRp(saldoData.totalDitarik);
                if (saldoData.totalPending && saldoData.totalPending > 0) {
                    detailText += ' | Menunggu Persetujuan: ' + formatRp(saldoData.totalPending);
                }
                if (idEdit) {
                    detailText += ' (Perhitungan ulang mengecualikan transaksi ini)';
                }
                elDetail.textContent = detailText;
            }

            const hint = document.getElementById('hint-maks-penarikan');
            if (hint) {
                if (saldoBisa > 0) {
                    hint.textContent = inIdProyek 
                        ? ('Maksimal penarikan untuk proyek ini: ' + formatRp(saldoBisa))
                        : (idEdit ? ('Maksimal nominal penarikan setelah perhitungan ulang: ' + formatRp(saldoBisa)) : ('Maksimal penarikan yang siap diajukan/dicairkan: ' + formatRp(saldoBisa)));
                    hint.style.color = '#64748B';
                } else {
                    hint.textContent = 'Sekutu ini belum memiliki sisa saldo dividen yang bisa ditarik.';
                    hint.style.color = '#DC2626';
                }
            }

            const inputNom = document.getElementById('penarikan-dividen-nominal');
            if (inputNom) {
                inputNom.removeAttribute('max');
            }

            if (boxInfo) boxInfo.classList.remove('sembunyi');
        }
    } catch(e) {
        console.warn('Gagal cek saldo sekutu:', e);
    }
}

async function simpanDataPenarikanDividen(e) {
    if (e && e.preventDefault) e.preventDefault();
    const btn = document.getElementById('btn-simpan-penarikan-dividen');
    const sel = document.getElementById('penarikan-dividen-sekutu');
    const hiddenIdSekutu = document.getElementById('penarikan-dividen-id-sekutu-hidden')?.value || '';
    const idSekutu = (sel && sel.value) ? sel.value : hiddenIdSekutu;
    const nominal = parseNominal(document.getElementById('penarikan-dividen-nominal').value);
    const tanggal = document.getElementById('penarikan-dividen-tanggal').value;
    const metode = document.getElementById('penarikan-dividen-metode').value;
    const keterangan = document.getElementById('penarikan-dividen-keterangan').value;
    const idEdit = document.getElementById('penarikan-dividen-id').value;
    const idProyek = document.getElementById('penarikan-dividen-id-proyek')?.value || '';
    const namaProyek = document.getElementById('penarikan-dividen-nama-proyek')?.value || '';
    const isUserAdmin = isAdmin();

    if (!idSekutu) {
        tampilToast('Silakan pilih sekutu penerima', 'error');
        if (btn) btn.disabled = false;
        return;
    }
    if (!tanggal) {
        tampilToast('Tanggal penarikan wajib diisi', 'error');
        if (btn) btn.disabled = false;
        return;
    }
    if (!nominal || nominal <= 0) {
        tampilToast('Nominal penarikan wajib lebih dari 0', 'error');
        if (btn) btn.disabled = false;
        return;
    }
    if (cacheSaldoSekutuDipilih > 0 && nominal > cacheSaldoSekutuDipilih) {
        tampilToast(`Nominal penarikan (${formatRp(nominal)}) melebihi sisa saldo dividen yang tersedia (${formatRp(cacheSaldoSekutuDipilih)}).`, 'error');
        if (btn) {
            btn.disabled = false;
            btn.textContent = idEdit ? 'Simpan Perubahan' : (isUserAdmin ? 'Proses Penarikan' : 'Ajukan Penarikan');
        }
        return;
    }

    if (btn) { btn.disabled = true; btn.textContent = 'Memproses...'; }

    try {
        const res = await panggil('simpanPenarikanDividen', state.token, {
            ID: idEdit,
            IDSekutu: idSekutu,
            IDProyek: idProyek,
            NamaProyek: namaProyek,
            Nominal: nominal,
            Tanggal: tanggal,
            MetodePenyaluran: metode,
            Keterangan: keterangan
        });

        let pesanSukses = idEdit
            ? 'Perubahan penarikan dividen berhasil disimpan dan perhitungan saldo diperbarui!'
            : ((!isUserAdmin || (res && res.status === 'Menunggu Persetujuan'))
                ? 'Pengajuan penarikan dividen berhasil dikirim! Menunggu persetujuan Admin.'
                : 'Penarikan dividen berhasil disimpan dan otomatis dicatat ke Arus Kas!');

        if (!idEdit && res && res.waNotif) {
            if (res.waNotif.terkirim) {
                pesanSukses += ' Notifikasi WhatsApp telah dikirim ke Admin.';
            } else if (res.waNotif.waUrl && res.waNotif.mode === 'manual') {
                try { window.open(res.waNotif.waUrl, '_blank', 'noopener'); } catch (eWaWin) {}
            }
        }

        tampilToast(pesanSukses, 'sukses');
        tutupModal('modal-penarikan-dividen');

        // Reset cache lokal agar selalu sinkron dengan database
        dataProfilCache = null;
        dataDividenCache = null;
        dataSekutuCache = [];

        // Buka kembali status tombol segera setelah modal ditutup agar penarikan ke-2 langsung siap
        if (btn) {
            btn.disabled = false;
            btn.textContent = isUserAdmin ? 'Proses Penarikan' : 'Ajukan Penarikan';
        }

        /* Segarkan data di semua modul terkait secara langsung dengan force=true */
        await muatPenarikanDividen(true);
        if (typeof segarkanSemuaCacheDanTampilan === 'function') {
            segarkanSemuaCacheDanTampilan('PenarikanDividen');
        }
    } catch(err) {
        tampilToast(err.message || 'Gagal menyimpan penarikan dividen', 'error');
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = isUserAdmin ? 'Proses Penarikan' : 'Ajukan Penarikan';
        }
    }
}

function konfirmasiSetujuiPenarikan(id, namaSekutu, nominal) {
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Hanya User Admin yang berhak menyetujui penarikan dividen.', 'error');
        return;
    }
    bukaKonfirmasiKustom({
        judul: 'Setujui Penarikan Dividen',
        pesan: `Konfirmasi bahwa dana dividen sebesar ${formatRp(nominal)} telah diserahkan/diterima oleh ${namaSekutu}. Setelah disetujui, catatan pengeluaran kas akan otomatis dicatat di Buku Arus Kas. Lanjutkan?`,
        tipe: 'utama',
        teksYa: 'Ya, Setujui & Catat Kas',
        aksiYa: async () => {
            try {
                const res = await panggil('setujuiPenarikanDividen', state.token, id);
                tampilToast(res.pesan || 'Penarikan dividen berhasil disetujui dan dicatat di Arus Kas!', 'sukses');
                await muatPenarikanDividen(true);
                if (typeof segarkanSemuaCacheDanTampilan === 'function') {
                    segarkanSemuaCacheDanTampilan('PenarikanDividen');
                }
            } catch(e) {
                tampilToast(e.message || 'Gagal menyetujui penarikan dividen', 'error');
            }
        }
    });
}

function konfirmasiTolakPenarikan(id, namaSekutu, nominal) {
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Hanya User Admin yang berhak menolak penarikan dividen.', 'error');
        return;
    }
    bukaKonfirmasiKustom({
        judul: 'Tolak Pengajuan Dividen',
        pesan: `Apakah Anda yakin ingin menolak pengajuan penarikan dividen sebesar ${formatRp(nominal)} untuk ${namaSekutu}? Saldo dividen yang belum ditarik akan dikembalikan ke saldo sekutu.`,
        tipe: 'bahaya',
        teksYa: 'Tolak Pengajuan',
        aksiYa: async () => {
            try {
                const res = await panggil('tolakPenarikanDividen', state.token, id, 'Ditolak oleh Admin');
                tampilToast(res.pesan || 'Pengajuan penarikan dividen berhasil ditolak.', 'sukses');
                await muatPenarikanDividen(true);
                if (typeof segarkanSemuaCacheDanTampilan === 'function') {
                    segarkanSemuaCacheDanTampilan('PenarikanDividen');
                }
            } catch(e) {
                tampilToast(e.message || 'Gagal menolak penarikan dividen', 'error');
            }
        }
    });
}

async function bukaEditPenarikanDividen(id) {
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Hanya User Admin yang berhak mengedit penarikan dividen.', 'error');
        return;
    }
    const item = (dataPenarikanDividenCache || []).find(d => d.ID === id);
    if (!item) {
        tampilToast('Data tidak ditemukan', 'error');
        return;
    }

    await bukaFormPenarikanDividen(
        item.IDSekutu,
        item.NamaSekutu,
        item.ID,
        item.IDProyek || '',
        item.NamaProyek || '',
        Number(item.Nominal) || 0,
        false
    );

    document.getElementById('penarikan-dividen-id').value = item.ID;
    document.getElementById('judul-modal-penarikan-dividen').textContent = 'Edit Riwayat Penarikan Dividen';
    const btnSimpan = document.getElementById('btn-simpan-penarikan-dividen');
    if (btnSimpan) {
        btnSimpan.textContent = 'Simpan Perubahan';
    }
    document.getElementById('penarikan-dividen-tanggal').value = item.Tanggal ? item.Tanggal.substring(0, 10) : '';
    document.getElementById('penarikan-dividen-nominal').value = item.Nominal;
    document.getElementById('penarikan-dividen-metode').value = item.MetodePenyaluran || 'Transfer Bank';
    document.getElementById('penarikan-dividen-keterangan').value = item.Keterangan || '';

    // Hitung ulang saldo dividen yang tersedia dengan mengecualikan transaksi yang sedang diedit
    await perbaruiInfoSaldoPenarikan();
}

function hapusDataPenarikanDividen(id) {
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Hanya User Admin yang berhak menghapus penarikan dividen.', 'error');
        return;
    }
    bukaKonfirmasiKustom({
        judul: 'Hapus Penarikan Dividen',
        pesan: 'Apakah Anda yakin ingin menghapus catatan penarikan dividen ini? Transaksi pengeluaran arus kas terkait akan ikut dihapus secara otomatis.',
        tipe: 'bahaya',
        teksYa: 'Ya, Hapus',
        aksiYa: async () => {
            try {
                await panggil('hapusPenarikanDividen', state.token, id);
                tampilToast('Catatan penarikan dividen berhasil dihapus. Saldo dividen telah dikembalikan.', 'sukses');
                dataProfilCache = null;
                dataDividenCache = null;
                dataSekutuCache = [];
                await muatPenarikanDividen(true);
                if (typeof segarkanSemuaCacheDanTampilan === 'function') {
                    segarkanSemuaCacheDanTampilan('PenarikanDividen');
                }
            } catch(e) {
                tampilToast(e.message || 'Gagal menghapus penarikan dividen', 'error');
            }
        }
    });
}
// ===== AKHIR BLOK: M5B_PENARIKAN_DIVIDEN =====

// ===== BLOK: M12_PROFIL_SAYA =====
// dataProfilCache declared in ScriptCore
let lastProfilFetchTime = 0;
async function muatProfilSaya(force = false) {
    const now = Date.now();
    if (!force && dataProfilCache && (now - lastProfilFetchTime < 60000)) {
        renderProfilSaya(dataProfilCache);
        return;
    }
    try {
        const res = await panggil('getProfilSaya', state.token);
        lastProfilFetchTime = Date.now();
        dataProfilCache = res;
        renderProfilSaya(res);
    } catch (err) {
        console.error("Gagal memuat profil saya:", err);
        if (!dataProfilCache) {
            tampilToast('Gagal memuat profil: ' + err.message, 'error');
        }
    }
}

function renderProfilSaya(p) {
    if (!p) return;

    const initial = (p.NamaLengkap || 'U').trim().charAt(0).toUpperCase();
    const roleText = (p.Role === 'Admin Utama' || p.Role === 'User Admin') ? 'User Admin' : 'User Biasa';

    // Update Card 1: Ringkasan
    const elAv = document.getElementById('profil-avatar-char');
    if (elAv) elAv.textContent = initial;

    const elNama = document.getElementById('profil-nama-display');
    if (elNama) elNama.textContent = p.NamaLengkap || 'Pengguna';

    const elUname = document.getElementById('profil-username-display');
    if (elUname) elUname.textContent = '@' + (p.Username || '');

    const elRoleBadge = document.getElementById('profil-role-badge');
    if (elRoleBadge) {
        elRoleBadge.textContent = roleText;
        elRoleBadge.className = 'badge text-xs font-bold ' + (roleText === 'User Admin' ? 'badge-biru' : 'bg-abu text-hitam');
    }

    const elStatusBadge = document.getElementById('profil-status-badge');
    if (elStatusBadge) {
        elStatusBadge.textContent = p.Status || 'Aktif';
        elStatusBadge.className = 'badge text-xs font-bold ' + (p.Status === 'Aktif' ? 'badge-sukses' : 'badge-bahaya');
    }

    const elUnameVal = document.getElementById('profil-username-val');
    if (elUnameVal) elUnameVal.textContent = p.Username || '-';

    const elRoleVal = document.getElementById('profil-role-val');
    if (elRoleVal) elRoleVal.textContent = roleText;

    const elDibuatVal = document.getElementById('profil-dibuat-val');
    if (elDibuatVal) elDibuatVal.textContent = p.Dibuat ? String(p.Dibuat).substring(0, 10) : '-';

    // Rincian Kemitraan Sekutu
    const elSekutuBox = document.getElementById('profil-sekutu-info');
    if (elSekutuBox) {
        let items = [];
        if (p.IsPasif) {
            items.push(`
                <div class="p-2 mb-2 bg-putih radius-sm border" style="border-left: 3px solid #0284C7;">
                    <div class="font-bold text-xs" style="color: #0284C7;">👥 Sekutu Pasif</div>
                    <div class="text-xs text-redup">Porsi Grup: <strong>${p.PersentasePasif}%</strong> (Efektif: <strong>${p.PorsiEfektifPasif}%</strong> dari laba bersih proyek)</div>
                </div>
            `);
        }
        if (p.IsAktif) {
            items.push(`
                <div class="p-2 mb-2 bg-putih radius-sm border" style="border-left: 3px solid #7C3AED;">
                    <div class="font-bold text-xs" style="color: #7C3AED;">💼 Sekutu Aktif</div>
                    <div class="text-xs text-redup">Porsi Grup: <strong>${p.PersentaseAktif}%</strong> (Efektif: <strong>${p.PorsiEfektifAktif}%</strong> dari laba bersih proyek)</div>
                </div>
            `);
        }
        if (p.TotalEfektif) {
            items.push(`
                <div class="mt-1 pt-1 text-xs font-bold text-sukses" style="border-top: 1px dashed #E2E8F0;">
                    ⭐ Total Akumulasi Hak Dividen: ${p.TotalEfektif}% dari Laba Bersih Proyek
                </div>
            `);
        }
        if (items.length === 0) {
            elSekutuBox.innerHTML = '<span class="text-redup">Bukan Mitra Sekutu (Pengguna Operasional Standar)</span>';
        } else {
            elSekutuBox.innerHTML = items.join('');
        }
    }

    // Update Saldo Dividen Yang Bisa Diambil Pengguna
    const elSaldoDiv = document.getElementById('profil-saldo-dividen');
    const elTotalHak = document.getElementById('profil-total-hak-dividen');
    const elTotalDiambil = document.getElementById('profil-total-diambil-dividen');
    const elPorsiEfektif = document.getElementById('profil-info-porsi-efektif');
    const elBadgeDiv = document.getElementById('profil-dividen-status-badge');
    const elBukanSekutu = document.getElementById('profil-bukan-sekutu-info');
    const elAreaTabelDiv = document.getElementById('profil-area-tabel-dividen');
    const elJumlahPrDiv = document.getElementById('profil-jumlah-proyek-dividen');
    const elTbodyDiv = document.getElementById('profil-tabel-dividen-body');

    const divData = p.dividen || {};
    const isMitra = !!divData.isMitra || p.IsPasif || p.IsAktif;

    if (elSaldoDiv) elSaldoDiv.textContent = formatRp(divData.saldoBisaDiambil || 0);
    if (elTotalHak) elTotalHak.textContent = formatRp(divData.totalHakDividen || 0);
    if (elTotalDiambil) elTotalDiambil.textContent = formatRp(divData.totalSudahDiambil || 0);

    const elPendingDiv = document.getElementById('profil-info-pending-dividen');
    if (elPendingDiv) {
        if (divData.totalMenungguPersetujuan && divData.totalMenungguPersetujuan > 0) {
            elPendingDiv.textContent = `⏳ Menunggu Persetujuan: ${formatRp(divData.totalMenungguPersetujuan)}`;
            elPendingDiv.classList.remove('sembunyi');
        } else {
            elPendingDiv.textContent = '';
            elPendingDiv.classList.add('sembunyi');
        }
    }

    if (elPorsiEfektif) {
        elPorsiEfektif.textContent = p.TotalEfektif ? `Porsi Efektif: ${p.TotalEfektif}% Laba Bersih` : 'Bukan Mitra Sekutu';
    }

    const btnTarikSemua = document.getElementById('btn-tarik-semua-dana-profil');
    const saldoBisa = Number(divData.saldoBisaDiambil || 0);

    if (!isMitra) {
        if (elBadgeDiv) {
            elBadgeDiv.textContent = 'Non-Mitra';
            elBadgeDiv.className = 'badge bg-abu text-hitam text-xs font-bold';
        }
        if (btnTarikSemua) btnTarikSemua.classList.add('sembunyi');
        if (elBukanSekutu) elBukanSekutu.classList.remove('sembunyi');
        if (elAreaTabelDiv) elAreaTabelDiv.classList.add('sembunyi');
    } else {
        if (elBadgeDiv) {
            elBadgeDiv.textContent = 'Hak Mitra Aktif';
            elBadgeDiv.className = 'badge badge-sukses text-xs font-bold';
        }
        if (btnTarikSemua) {
            btnTarikSemua.classList.remove('sembunyi');
            if (saldoBisa > 0) {
                btnTarikSemua.disabled = false;
                btnTarikSemua.className = 'btn btn-utama btn-xs font-bold';
                btnTarikSemua.innerHTML = '💰 Tarik Semua Dana (' + formatRp(saldoBisa) + ')';
                btnTarikSemua.title = 'Tarik seluruh sisa saldo hak dividen yang masih bisa ditarik: ' + formatRp(saldoBisa);
            } else {
                btnTarikSemua.disabled = true;
                btnTarikSemua.className = 'btn bg-abu text-redup btn-xs font-bold';
                btnTarikSemua.innerHTML = '💰 Saldo Telah Ditarik Semua';
                btnTarikSemua.title = 'Seluruh saldo dividen telah ditarik atau sedang menunggu persetujuan.';
            }
        }
        if (elBukanSekutu) elBukanSekutu.classList.add('sembunyi');
        if (elAreaTabelDiv) elAreaTabelDiv.classList.remove('sembunyi');

        const rincian = Array.isArray(divData.rincian) ? divData.rincian : [];
        if (elJumlahPrDiv) elJumlahPrDiv.textContent = `${rincian.length} Catatan`;

        if (elTbodyDiv) {
            if (rincian.length === 0) {
                elTbodyDiv.innerHTML = '<tr><td colspan="6" class="text-center text-redup py-3">Belum ada catatan pembagian dividen proyek yang selesai.</td></tr>';
            } else {
                const saldoBisa = Number(divData.saldoBisaDiambil || 0);
                elTbodyDiv.innerHTML = rincian.map(r => {
                    if (r.isPenarikan) {
                        const st = r.status || 'Dicairkan';
                        let badgePenarikan = '<span class="badge badge-sukses text-xs font-semibold">✅ Selesai Dicairkan</span>';
                        let labelStatus = '<span class="badge font-bold" style="background:#FEE2E2; color:#DC2626;">Pencairan</span>';
                        let aksiCell = '<span class="text-center text-redup">-</span>';

                        if (st === 'Menunggu Persetujuan') {
                            badgePenarikan = '<span class="badge font-bold text-xs" style="background:#FEF3C7; color:#B45309; border: 1px solid #FCD34D;">⏳ Menunggu Persetujuan</span>';
                            labelStatus = '<span class="badge font-bold" style="background:#FEF3C7; color:#B45309;">Pengajuan</span>';
                            aksiCell = '<span class="text-xs text-kuning font-semibold">Verifikasi Admin</span>';
                        } else if (st === 'Ditolak') {
                            badgePenarikan = '<span class="badge font-bold text-xs" style="background:#FEE2E2; color:#DC2626; border: 1px solid #FCA5A5;">❌ Ditolak</span>';
                            aksiCell = '<span class="text-xs text-bahaya font-semibold">Ditolak</span>';
                        }

                        return `
                            <tr style="background: #FFFBFB;">
                                <td class="text-redup">${esc(r.tanggal || '-')}</td>
                                <td class="font-bold text-redup">
                                    <span style="color: #DC2626;">💸</span> ${esc(r.namaProyek || 'Penarikan Dividen')}
                                </td>
                                <td>${labelStatus}</td>
                                <td class="text-right font-bold text-bahaya">-${formatRp(Math.abs(r.nominal || 0))}</td>
                                <td class="text-center">${badgePenarikan}</td>
                                <td class="text-center">${aksiCell}</td>
                            </tr>
                        `;
                    }

                    const nominalTampil = Number(r.nominal || 0);
                    const sisaTarik = (r.sisaHak !== undefined) ? Number(r.sisaHak) : nominalTampil;
                    const canWithdraw = r.status !== 'Sudah Diambil' && r.status !== 'Sudah Ditarik' && saldoBisa > 0 && sisaTarik > 0;
                    const maxTarik = Math.min(sisaTarik, saldoBisa);
                    const sid = r.idSekutu || p.IDSekutuPasif || p.IDSekutuAktif || p.IDSekutu || '';
                    const pid = r.idProyek || '';
                    const pnama = r.namaProyek || '';

                    let badgeStatusClass = 'badge-sukses';
                    if (r.status === 'Sudah Diambil') badgeStatusClass = 'bg-abu text-hitam';
                    else if (r.status === 'Ditarik Sebagian') badgeStatusClass = 'badge-kuning';

                    const btnAksi = canWithdraw ? `
                        <button type="button" class="btn btn-xs btn-utama font-bold" onclick="tarikDividenDariProfilProyek(decodeURIComponent('${encodeURIComponent(sid)}'), decodeURIComponent('${encodeURIComponent(pid)}'), decodeURIComponent('${encodeURIComponent(pnama)}'), ${maxTarik})" title="Tarik Dividen dari Proyek Ini">
                            Tarik Dana
                        </button>
                    ` : `<span class="badge bg-abu text-redup text-xs font-semibold">Selesai</span>`;

                    const subInfo = (r.sudahDitarik && r.sudahDitarik > 0)
                        ? `<div class="text-xs text-redup" style="font-size: 10.5px;">Sisa: ${formatRp(sisaTarik)}</div>`
                        : '';

                    return `
                        <tr>
                            <td class="text-redup">${esc(r.tanggal || r.periode || '-')}</td>
                            <td class="font-bold">📁 ${esc(r.namaProyek || 'Proyek')}</td>
                            <td><span class="badge badge-biru text-xs">${esc(r.jenis || 'Dividen')}</span></td>
                            <td class="text-right">
                                <div class="font-bold text-sukses">${formatRp(nominalTampil)}</div>
                                ${subInfo}
                            </td>
                            <td class="text-center"><span class="badge ${badgeStatusClass} text-xs font-bold">${esc(r.status || 'Siap Diambil')}</span></td>
                            <td class="text-center">${btnAksi}</td>
                        </tr>
                    `;
                }).join('');
            }
        }
    }

    // Update Form Ganti Nama
    const inUname = document.getElementById('profil-input-username');
    if (inUname) inUname.value = p.Username || '';

    const inNama = document.getElementById('profil-input-nama');
    if (inNama) inNama.value = p.NamaLengkap || '';
}

async function simpanGantiNamaProfil(e) {
    e.preventDefault();
    const btn = document.getElementById('btn-simpan-nama');
    const namaBaru = document.getElementById('profil-input-nama').value.trim();

    if (!namaBaru) {
        tampilToast('Nama lengkap tidak boleh kosong', 'error');
        return;
    }

    btn.disabled = true;
    btn.textContent = 'Menyimpan...';

    try {
        const res = await panggil('updateProfilSaya', state.token, { NamaLengkap: namaBaru });
        tampilToast('Nama profil berhasil diperbarui', 'sukses');

        if (res && res.nama) {
            state.nama = res.nama;
            try { localStorage.setItem('cv_nama', res.nama); } catch(e){}
            setUserInfoUI(res.nama, state.role);
        }
        if (res && res.token) {
            state.token = res.token;
            try { localStorage.setItem('cv_token', res.token); } catch(e){}
        }

        await muatProfilSaya();
    } catch (err) {
        console.error("Gagal ubah nama profil:", err);
        tampilToast('Gagal mengubah nama: ' + err.message, 'error');
    } finally {
        btn.disabled = false;
        btn.textContent = 'Simpan Perubahan Nama';
    }
}

async function simpanGantiPasswordProfil(e) {
    e.preventDefault();
    const btn = document.getElementById('btn-simpan-password');
    const pwdLama = document.getElementById('profil-pwd-lama').value;
    const pwdBaru = document.getElementById('profil-pwd-baru').value;
    const pwdKonf = document.getElementById('profil-pwd-konfirmasi').value;

    if (!pwdLama) {
        tampilToast('Password saat ini wajib diisi', 'error');
        return;
    }
    if (!pwdBaru || pwdBaru.length < 4) {
        tampilToast('Password baru minimal 4 karakter', 'error');
        return;
    }
    if (pwdBaru !== pwdKonf) {
        tampilToast('Konfirmasi password baru tidak cocok', 'error');
        return;
    }

    btn.disabled = true;
    btn.textContent = 'Memperbarui...';

    try {
        await panggil('updateProfilSaya', state.token, {
            PasswordLama: pwdLama,
            PasswordBaru: pwdBaru
        });
        tampilToast('Password akun Anda berhasil diperbarui', 'sukses');

        // Kosongkan form password
        document.getElementById('profil-pwd-lama').value = '';
        document.getElementById('profil-pwd-baru').value = '';
        document.getElementById('profil-pwd-konfirmasi').value = '';
        ['profil-pwd-lama', 'profil-pwd-baru', 'profil-pwd-konfirmasi'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.type = 'password';
        });
        document.querySelectorAll('#form-ganti-password .btn-toggle-password').forEach(btn => {
            btn.style.color = '#64748B';
            const u = btn.querySelector('use');
            if (u) u.setAttribute('href', '#icon-eye');
        });
    } catch (err) {
        console.error("Gagal ubah password:", err);
        tampilToast('Gagal mengubah password: ' + err.message, 'error');
    } finally {
        btn.disabled = false;
        btn.textContent = 'Perbarui Password';
    }
}
// ===== AKHIR BLOK: M12_PROFIL_SAYA =====

// ==========================================
