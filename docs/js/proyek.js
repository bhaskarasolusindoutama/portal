// ===== BLOK: M1_PUBLIK_DASHBOARD =====
async function muatDataPublik() {
    try {
        const res = await panggil('muatDataPublik');
        if (res.pengaturan) {
            document.getElementById('brand-name-landing').textContent = res.pengaturan.NamaPerusahaan || 'CV Bhaskara';
            document.getElementById('hero-title-landing').textContent = res.pengaturan.NamaPerusahaan || 'CV Bhaskara';
            document.getElementById('hero-desc-landing').textContent = res.pengaturan.DeskripsiProfil || '';
            const alamat = res.pengaturan.AlamatLengkap || 'Jl. Raya Soekarno-Hatta No. 428, Bandung';
            document.getElementById('kontak-alamat').textContent = alamat;
            const telp = res.pengaturan.Telepon || '-';
            document.getElementById('kontak-telepon').textContent = telp;
            const telpClean = telp.replace(/[^0-9]/g, '');
            const telpLink = document.getElementById('kontak-telepon-link');
            if (telpLink) telpLink.href = 'tel:' + telpClean;
            const waBtn = document.getElementById('kontak-wa-btn');
            if (waBtn) {
                let waNum = telpClean;
                if (waNum.startsWith('0')) waNum = '62' + waNum.slice(1);
                waBtn.href = 'https:' + '/' + '/wa.me/' + waNum;
            }

            const email = res.pengaturan.Email || '-';
            document.getElementById('kontak-email').textContent = email;
            const emailLink = document.getElementById('kontak-email-link');
            if (emailLink) emailLink.href = 'mailto:' + email;

            // Konfigurasi Link dan Tampilan Iframe Peta Google Maps
            const linkRaw = String(res.pengaturan.LinkGoogleMaps || '').trim();
            let urlEmbed = '';
            let urlDirect = '';

            if (linkRaw.includes('<iframe')) {
                const matchSrc = linkRaw.match(/src=["']([^"']+)["']/i);
                if (matchSrc && matchSrc[1]) {
                    urlEmbed = matchSrc[1];
                }
            } else if (linkRaw.includes('google.com/maps/embed') || linkRaw.includes('output=embed')) {
                urlEmbed = linkRaw;
            }

            if (!urlEmbed) {
                const lokasiCari = alamat !== '-' ? alamat : 'Bandung, Jawa Barat';
                urlEmbed = 'https:' + '/' + '/maps.google.com/maps?q=' + encodeURIComponent(lokasiCari) + '&t=m&z=15&output=embed';
            }

            if (linkRaw.startsWith('http') && !linkRaw.includes('<iframe')) {
                urlDirect = linkRaw;
            } else {
                urlDirect = 'https:' + '/' + '/maps.google.com/?q=' + encodeURIComponent(alamat !== '-' ? alamat : 'Bandung');
            }

            const mapIframe = document.getElementById('kontak-map-iframe');
            if (mapIframe && urlEmbed) {
                mapIframe.src = urlEmbed;
            }

            const mapLink = document.getElementById('kontak-map-link');
            if (mapLink && urlDirect) {
                mapLink.href = urlDirect;
            }
        }
        
        const grid = document.getElementById('grid-portofolio');
        if (grid) {
            if (!res.portofolio || res.portofolio.length === 0) {
                grid.innerHTML = '<div class="text-redup" style="grid-column: 1 / -1; text-align: center; padding: 32px; background: #F8FAFC; border-radius: 12px; border: 1px dashed #CBD5E1;">Belum ada proyek unggulan yang dipilih untuk ditampilkan di Landing Page.</div>';
                return;
            }
            
            grid.innerHTML = res.portofolio.map((p, idx) => {
                const hasFoto = p.FotoProyek && String(p.FotoProyek).trim().length > 0;
                const delayClass = 'reveal-delay-' + ((idx % 4) + 1);
                return `
                <div class="portofolio-kartu reveal-on-scroll ${delayClass}">
                    <div style="position: relative; width: 100%; height: 210px; background: #F8FAFC; overflow: hidden; display: flex; align-items: center; justify-content: center; border-bottom: 1px solid #F1F5F9;">
                        ${hasFoto ? `
                            <img src="${escUrl(p.FotoProyek)}" alt="${esc(p.NamaProyek)}" style="width: 100%; height: 100%; object-fit: cover; transition: transform 0.3s ease;">
                        ` : `
                            <div class="text-center text-redup p-4 flex-center" style="flex-direction: column; gap: 8px;">
                                <div style="width: 52px; height: 52px; border-radius: 50%; background: #EFF6FF; color: #2563EB; display: flex; align-items: center; justify-content: center;">
                                    <svg style="width: 26px; height: 26px;"><use href="#icon-briefcase"></use></svg>
                                </div>
                                <span class="text-xs font-semibold" style="color: #64748B;">Dokumentasi Proyek</span>
                            </div>
                        `}
                    </div>
                    <div style="padding: 20px; flex: 1; display: flex; flex-direction: column; justify-content: space-between;">
                        <div>
                            <h4 class="font-bold text-base mb-2" style="color: #0F172A; line-height: 1.4;">${esc(p.NamaProyek)}</h4>
                            <div class="flex-center gap-1 text-sm text-redup" style="justify-content: flex-start; color: #475569;">
                                <svg style="width: 16px; height: 16px; color: #2563EB; flex-shrink: 0;"><use href="#icon-user"></use></svg>
                                <span>Klien: <strong class="text-hitam" style="color: #1E293B;">${esc(p.Klien || '-')}</strong></span>
                            </div>
                        </div>
                    </div>
                </div>
                `;
            }).join('');
            if (typeof inisialisasiScrollReveal === 'function') {
                inisialisasiScrollReveal();
            }
        }
    } catch (e) { console.error(e); }
}

let lastDashboardFetchTime = 0;
let cacheResDashboard = null;

async function muatDashboard(force = false) {
    const now = Date.now();
    if (!force && cacheResDashboard && (now - lastDashboardFetchTime < 30000)) {
        terapkanDataDashboard_(cacheResDashboard);
        return;
    }
    try {
        const res = await panggil('muatAwal', state.token);
        lastDashboardFetchTime = Date.now();
        cacheResDashboard = res;
        terapkanDataDashboard_(res);
    } catch (e) { console.error(e); }
}

function terapkanDataDashboard_(res) {
    if (!res) return;
    state.role = res.role;
    state.nama = res.nama;
    localStorage.setItem('cv_role', res.role);
    localStorage.setItem('cv_nama', res.nama);
    
    // Identitas Pengguna Terverifikasi
    const namaUser = res.nama || 'Administrator';
    const roleUser = res.role || 'Sistem Internal';
    setUserInfoUI(namaUser, roleUser);
    aturRoleTampilan();
    
    // Kartu Metrik Operasional Utama
    const r = res.ringkasan || {};
    const setTeksDash = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
    };

    setTeksDash('dash-tot-masuk-card', formatRp(r.totalKasMasuk || 0));
    setTeksDash('dash-tot-masuk', formatRp(r.totalPemasukanNonModal !== undefined ? r.totalPemasukanNonModal : (r.totalKasMasuk || 0)));

    setTeksDash('dash-tot-keluar', formatRp(r.totalKasKeluar || 0));
    setTeksDash('dash-tot-keluar-sub', formatRp(r.totalBebanOperasional || 0));

    setTeksDash('dash-kas', formatRp(r.saldoKas || 0));
    const elSaldoStrip = document.getElementById('dash-saldo-strip');
    if (elSaldoStrip) {
        const kasBebasVal = r.kasBebas !== undefined ? Number(r.kasBebas) : (Number(r.saldoKas) || 0);
        elSaldoStrip.textContent = formatRp(kasBebasVal);
        elSaldoStrip.style.color = kasBebasVal >= 0 ? '#FFFFFF' : '#FEE2E2';
    }

    const labaBersihVal = r.labaBersihSetelahPajak !== undefined
        ? r.labaBersihSetelahPajak
        : Math.max(0, (r.totalLabaProyekLunas !== undefined ? r.totalLabaProyekLunas : (r.totalLabaProyek || 0)) - (r.totalPajak || 0));
    setTeksDash('dash-modal', formatRp(labaBersihVal));

    const elLabaSub = document.getElementById('dash-laba-sub');
    if (elLabaSub) {
        const jmlLunas = r.countProyekLunas || 0;
        if (labaBersihVal >= 0) {
            elLabaSub.className = 'stat-trend up';
            elLabaSub.textContent = jmlLunas > 0 ? `Laba Bersih (${jmlLunas} Proyek Lunas)` : 'Proyek Lunas Setelah Pajak';
        } else {
            elLabaSub.className = 'stat-trend down';
            elLabaSub.textContent = 'Defisit Proyek Lunas';
        }
    }

    const elPajakStrip = document.getElementById('dash-daily-comments');
    if (elPajakStrip) {
        const totPjk = Number(r.totalPajak || 0);
        const blmByr = Number(r.totalPajakBelumBayar || 0);
        elPajakStrip.textContent = blmByr > 0
            ? `${formatRp(totPjk)} (${formatRp(blmByr)} belum bayar)`
            : `${formatRp(totPjk)} (Lunas)`;
    }

    const totCadOps = Number(r.totalCadanganOperasional20 || 0);
    const sisaCadOps = r.sisaCadanganOperasional !== undefined
        ? Number(r.sisaCadanganOperasional)
        : (totCadOps - Number(r.totalBebanOperasional || 0));
    const totalDanaEkuitas = r.totalDanaEkuitasCV !== undefined
        ? Number(r.totalDanaEkuitasCV)
        : ((Number(r.totalModal) || 0) + sisaCadOps);
    const sisaDanaKerja = r.sisaDanaKerjaCV !== undefined
        ? Number(r.sisaDanaKerjaCV)
        : (totalDanaEkuitas - (Number(r.totalKekayaanAsetStok) || 0));

    setTeksDash('dash-aset-stok', formatRp(r.totalKekayaanAsetStok || 0));
    const elAsetSub = document.getElementById('dash-aset-stok-sub');
    if (elAsetSub) {
        elAsetSub.className = sisaDanaKerja >= 0 ? 'stat-trend up' : 'stat-trend down';
        elAsetSub.textContent = `${r.countAset || 0} Aset • ${r.countPersediaan || 0} Stok | Cadangan 20%: ${formatRp(sisaCadOps)}`;
    }
    setTeksDash('dash-laba', formatRp(sisaDanaKerja));

    setTeksDash('dash-piutang', formatRp(r.totalPiutangInvoice || 0));
    const elPiutangSub = document.getElementById('dash-piutang-sub');
    if (elPiutangSub) {
        const cntInv = r.countInvoiceBelumLunas || 0;
        elPiutangSub.className = cntInv > 0 ? 'stat-trend down' : 'stat-trend up';
        elPiutangSub.textContent = cntInv > 0 ? `${cntInv} Invoice Belum Lunas` : 'Semua Invoice Lunas';
    }
    setTeksDash('dash-dividen-belum-tarik', formatRp(r.sisaDividenBelumDitarik || 0));

    setTeksDash('dash-proyek', (r.proyekBerjalan || 0) + ' Proyek Aktif');

    // Target & Kinerja Keuangan CV
    const kMasuk = Number(r.totalKasMasuk) || 0;
    const kKeluar = Number(r.totalKasKeluar) || 0;
    const totalKasAll = kMasuk + kKeluar;
    const pctMasuk = totalKasAll > 0 ? Math.min(100, Math.round((kMasuk / totalKasAll) * 100)) : 0;
    const pctKeluar = kMasuk > 0 ? Math.min(100, Math.round((kKeluar / kMasuk) * 100)) : (kKeluar > 0 ? 100 : 0);
    const jmlJalan = Number(r.proyekBerjalan || 0);
    const jmlSelesai = Number(r.proyekSelesai || 0);
    const jmlPerencanaan = Number(r.countProyekPerencanaan || 0);
    const totalP = jmlJalan + jmlSelesai + jmlPerencanaan;
    const pctProyek = totalP > 0 ? Math.round((jmlSelesai / totalP) * 100) : 0;

    setTeksDash('goal-val-1', `${pctMasuk}% (${formatRp(kMasuk)})`);
    setTeksDash('goal-val-2', `${pctKeluar}% (${formatRp(kKeluar)})`);
    setTeksDash('goal-val-3', `${pctProyek}% (${jmlSelesai} Selesai / ${totalP} Total)`);

    if (document.getElementById('goal-bar-1')) document.getElementById('goal-bar-1').style.width = pctMasuk + '%';
    if (document.getElementById('goal-bar-2')) document.getElementById('goal-bar-2').style.width = pctKeluar + '%';
    if (document.getElementById('goal-bar-3')) document.getElementById('goal-bar-3').style.width = pctProyek + '%';

    // Simpan data kas & saldo untuk filter rentang grafik dinamis
    cacheDashboardKas = res.dataKasDashboard || [];
    cacheSaldoKas = Number(r.saldoKas) || 0;

    // Pre-hydrasi cache Proposal Penawaran dari muatAwal agar buka menu langsung instan
    if (Array.isArray(res.daftarProposal)) {
        dataProposalCache = urutkanDataTerbaru(res.daftarProposal, 'Tanggal');
        if (typeof lastProposalFetchTime !== 'undefined') lastProposalFetchTime = Date.now();
        if (typeof proposalPernahDimuat !== 'undefined') proposalPernahDimuat = true;
        if (typeof simpanCacheProposalLokal === 'function') simpanCacheProposalLokal(dataProposalCache);
    }

    // Render Grafik Tren Arus Kas Dinamis
    renderGrafikTrendKas();
    
    // Tabel Proyek Terkini & Estimasi Laba
    const tProyek = document.getElementById('dash-tabel-proyek');
    if (tProyek) {
        if (!res.proyekTerkini || res.proyekTerkini.length === 0) {
            tProyek.innerHTML = '<tr><td colspan="5" class="text-center py-4">Belum ada catatan proyek.</td></tr>';
        } else {
            tProyek.innerHTML = res.proyekTerkini.map(p => {
                const labaVal = p.Laba !== undefined ? Number(p.Laba) : ((Number(p.NilaiKontrak) || 0) - (Number(p.TotalBelanja) || 0));
                const badgeCls = p.Status === 'Berjalan' ? 'badge-biru' : (p.Status === 'Lunas' ? 'badge-sukses' : (p.Status === 'Selesai' ? 'badge-peringatan' : 'bg-abu text-redup'));
                return `
                <tr>
                    <td data-label="Proyek & Klien">
                        <div class="font-bold cursor-pointer hover-underline text-utama" onclick="bukaDetailProyek('${p.ID}')">${esc(p.NamaProyek)}</div>
                        <div class="flex-center gap-1 mt-1" style="justify-content: flex-start; flex-wrap: wrap;">
                            <span class="text-xs text-redup">${esc(p.Klien || '-')}</span>
                            <span class="badge ${badgeCls}" style="font-size: 10px; padding: 1px 6px;">${esc(p.Status || '-')}</span>
                        </div>
                    </td>
                    <td data-label="Nilai Kontrak" class="text-right font-bold">${formatRp(p.NilaiKontrak)}</td>
                    <td data-label="Belanja" class="text-right text-bahaya font-bold">${formatRp(p.TotalBelanja)}</td>
                    <td data-label="Est. Laba" class="text-right font-bold" style="color: ${labaVal >= 0 ? '#059669' : '#DC2626'};">${formatRp(labaVal)}</td>
                    <td data-label="Aksi" class="text-center">
                        <button type="button" class="btn-aksi-tabel btn-aksi-lihat" onclick="bukaDetailProyek('${p.ID}')" title="${isAdmin() ? 'Buka Detail & Belanja Harian' : 'Lihat Detail Proyek'}" aria-label="Detail Proyek">
                            <svg><use href="#icon-eye"></use></svg>
                        </button>
                    </td>
                </tr>`;
            }).join('');
            perbaruiPagingTabel('tabel-dash-proyek');
        }
    }

    // Tabel Pajak Terkini
    const tPajak = document.getElementById('dash-tabel-pajak');
    if (tPajak) {
        if (!res.pajakTerkini || res.pajakTerkini.length === 0) {
            tPajak.innerHTML = '<tr><td colspan="4" class="text-center py-4">Belum ada catatan pajak.</td></tr>';
        } else {
            tPajak.innerHTML = res.pajakTerkini.map(p => `
                <tr>
                    <td data-label="Jenis Pajak"><div class="font-bold">${esc(p.JenisPajak)}</div></td>
                    <td data-label="Masa Pajak">${esc(p.MasaPajakBulan)} ${esc(p.MasaPajakTahun)}</td>
                    <td data-label="Nominal" class="text-right font-bold">${formatRp(p.Nominal)}</td>
                    <td data-label="Status Pembayaran"><span class="badge ${p.StatusPembayaran === 'Lunas' ? 'badge-biru' : 'badge-light'} text-hitam">${esc(p.StatusPembayaran)}</span></td>
                </tr>
            `).join('');
            perbaruiPagingTabel('tabel-dash-pajak');
        }
    }
}

async function bukaInfoKartuDashboard(tipe) {
    let r = (cacheResDashboard && cacheResDashboard.ringkasan) ? cacheResDashboard.ringkasan : null;
    if (!r) {
        try {
            const res = await panggil('muatAwal', state.token);
            if (res) {
                cacheResDashboard = res;
                lastDashboardFetchTime = Date.now();
                r = res.ringkasan || {};
            }
        } catch (e) {
            r = {};
        }
    }
    if (!r) r = {};

    const num = v => Number(v) || 0;
    const totalMasuk = num(r.totalKasMasuk);
    const nonModal = num(r.totalPemasukanNonModal);
    const porsiModalMasuk = Math.max(0, totalMasuk - nonModal);

    const totalKeluar = num(r.totalKasKeluar);
    const bebanOps = num(r.totalBebanOperasional);
    const keluarLainnya = Math.max(0, totalKeluar - bebanOps);

    const saldoKas = num(r.saldoKas);
    const pajakBelum = num(r.totalPajakBelumBayar);
    const dividenBelum = num(r.sisaDividenBelumDitarik);
    const kewajibanKas = pajakBelum + dividenBelum;
    const kasBebas = r.kasBebas !== undefined ? num(r.kasBebas) : (saldoKas - kewajibanKas);

    const labaBersih = num(r.labaBersihSetelahPajak);
    const labaLunasSebelumPajak = num(r.totalLabaProyekLunas);
    const totalPajak = num(r.totalPajak);
    const pajakSudah = num(r.totalPajakSudahBayar);
    const countLunas = num(r.countProyekLunas);

    const nilaiAset = num(r.totalNilaiAset);
    const countAset = num(r.countAset);
    const nilaiStok = num(r.totalNilaiPersediaan);
    const countStok = num(r.countPersediaan);
    const totalAsetStok = num(r.totalKekayaanAsetStok);
    const totalModal = num(r.totalModal);
    const sisaModalTunai = r.sisaModalKerjaTunai !== undefined ? num(r.sisaModalKerjaTunai) : (totalModal - totalAsetStok);

    const piutangInv = num(r.totalPiutangInvoice);
    const countInvBelum = num(r.countInvoiceBelumLunas);
    const totalHakDividen = num(r.totalHakDividenSekutu);
    const dividenCair = num(r.totalDividenDicairkan);

    let cfg = null;
    if (tipe === 'pemasukan') {
        cfg = {
            judul: 'Penjelasan: Total Pemasukan Kas',
            warna: '#2563EB',
            bgSoft: '#EFF6FF',
            nilaiUtama: formatRp(totalMasuk),
            subUtama: 'Akumulasi seluruh kas masuk di Buku Arus Kas',
            rumus: 'Total Pemasukan Kas = Pendapatan Non-Modal (Proyek / Lainnya) + Setoran Modal Kas',
            rincian: [
                { label: 'Total Pemasukan Kas', val: formatRp(totalMasuk), bold: true, color: '#2563EB' },
                { label: 'Pendapatan Non-Modal (Pelunasan Proyek & Penerimaan Lain)', val: formatRp(nonModal) },
                { label: 'Setoran Modal Sekutu & Transaksi Modal Masuk', val: formatRp(porsiModalMasuk) }
            ],
            penjelasan: 'Angka utama mencakup seluruh uang yang masuk ke kas/rekening perusahaan. Untuk melihat omset/pendapatan usaha murni tanpa tercampur setoran modal dari sekutu, lihat baris <strong>Pendapatan Non-Modal</strong>.',
            links: [
                { label: 'Buka Buku Arus Kas →', menu: 'm4-aruskas' },
                { label: 'Cek Pencatatan Modal →', menu: 'm3-modal' }
            ]
        };
    } else if (tipe === 'pengeluaran') {
        cfg = {
            judul: 'Penjelasan: Total Pengeluaran Kas',
            warna: '#DC2626',
            bgSoft: '#FEF2F2',
            nilaiUtama: formatRp(totalKeluar),
            subUtama: 'Akumulasi seluruh kas keluar perusahaan',
            rumus: 'Total Pengeluaran Kas = Beban Operasional CV + Belanja Proyek, Aset, Stok, Pajak & Penarikan',
            rincian: [
                { label: 'Total Pengeluaran Kas', val: formatRp(totalKeluar), bold: true, color: '#DC2626' },
                { label: 'Beban Operasional CV (Kantor, Gaji, Admin, Non-Proyek)', val: formatRp(bebanOps) },
                { label: 'Belanja Proyek, Pembelian Aset/Stok, Pajak & Penarikan', val: formatRp(keluarLainnya) }
            ],
            penjelasan: 'Tidak semua pengeluaran kas adalah biaya habis pakai. Pengeluaran untuk membeli <strong>Aset</strong> dan <strong>Persediaan Barang</strong> berubah menjadi kekayaan perusahaan (terpantau di kartu Kekayaan Aset & Persediaan), sedangkan <strong>Beban Operasional CV</strong> adalah biaya rutin operasional non-proyek.',
            links: [
                { label: 'Lihat Pengeluaran Operasional →', menu: 'm16-operasional' },
                { label: 'Buka Buku Arus Kas →', menu: 'm4-aruskas' }
            ]
        };
    } else if (tipe === 'saldo_kas') {
        cfg = {
            judul: 'Penjelasan: Saldo Kas Bersih & Kas Bebas',
            warna: '#059669',
            bgSoft: '#ECFDF5',
            nilaiUtama: formatRp(saldoKas),
            subUtama: `Estimasi Kas Bebas: ${formatRp(kasBebas)}`,
            rumus: 'Estimasi Kas Bebas = Saldo Kas Bersih − Pajak 11% Belum Bayar − Dividen Belum Ditarik',
            rincian: [
                { label: '1. Saldo Kas Bersih (Pemasukan − Pengeluaran)', val: formatRp(saldoKas), bold: true, color: '#059669' },
                { label: '2. Dikurangi: Pajak 11% Belum Bayar', val: '− ' + formatRp(pajakBelum), color: '#DC2626' },
                { label: '3. Dikurangi: Hak Dividen Sekutu Belum Ditarik', val: '− ' + formatRp(dividenBelum), color: '#DC2626' },
                { label: 'Total Kewajiban Mengikat di Kas (2 + 3)', val: formatRp(kewajibanKas) },
                { label: 'Estimasi Kas Bebas (Dana Aman Siap Pakai)', val: formatRp(kasBebas), bold: true, color: kasBebas >= 0 ? '#059669' : '#DC2626' }
            ],
            penjelasan: `<strong>Saldo Kas Bersih</strong> adalah total uang tunai riil yang ada di kas/rekening saat ini. Namun sebesar <strong>${formatRp(kewajibanKas)}</strong> sudah menjadi kewajiban pajak & hak dividen sekutu yang belum diambil, sehingga dana yang benar-benar bebas dipakai untuk operasional/proyek baru adalah <strong>${formatRp(kasBebas)}</strong>.`,
            links: [
                { label: 'Buka Buku Arus Kas →', menu: 'm4-aruskas' },
                { label: 'Kelola Pajak →', menu: 'm7-pajak' },
                { label: 'Pembagian Dividen →', menu: 'm5-dividen' }
            ]
        };
    } else if (tipe === 'laba_bersih') {
        cfg = {
            judul: 'Penjelasan: Laba Bersih Proyek Lunas & Pajak 11%',
            warna: '#D97706',
            bgSoft: '#FFFBEB',
            nilaiUtama: formatRp(labaBersih),
            subUtama: `${countLunas} Proyek Berstatus Lunas`,
            rumus: 'Laba Bersih Proyek Lunas = Laba Kotor Proyek Lunas − Total Beban Pajak (11%)',
            rincian: [
                { label: `Laba Kotor Proyek Lunas (${countLunas} Proyek)`, val: formatRp(labaLunasSebelumPajak), bold: true },
                { label: 'Total Beban Pajak (11%)', val: '− ' + formatRp(totalPajak), color: '#DC2626' },
                { label: '• Pajak Sudah Dibayar', val: formatRp(pajakSudah), color: '#059669' },
                { label: '• Pajak Belum Dibayar', val: formatRp(pajakBelum), color: pajakBelum > 0 ? '#DC2626' : '#059669' },
                { label: 'Laba Bersih Setelah Pajak (Dasar Bagi Hasil)', val: formatRp(labaBersih), bold: true, color: '#D97706' }
            ],
            penjelasan: 'Laba Bersih ini dihitung <strong>khusus dari proyek yang sudah berstatus Lunas</strong> (Nilai Kontrak − Belanja Proyek) dikurangi Pajak 11%, agar angkanya 100% sinkron dengan dasar perhitungan pembagian Dividen Sekutu (30% Pasif, 50% Aktif, 20% Cadangan Operasional CV).',
            links: [
                { label: 'Lihat Data Proyek →', menu: 'm6-proyek' },
                { label: 'Kelola Pajak →', menu: 'm7-pajak' },
                { label: 'Pembagian Dividen →', menu: 'm5-dividen' }
            ]
        };
    } else if (tipe === 'aset_stok' || tipe === 'cadangan_operasional') {
        const totCadOps = num(r.totalCadanganOperasional20);
        const sisaCadOps = r.sisaCadanganOperasional !== undefined ? num(r.sisaCadanganOperasional) : (totCadOps - bebanOps);
        const totalDanaEkuitas = r.totalDanaEkuitasCV !== undefined ? num(r.totalDanaEkuitasCV) : (totalModal + sisaCadOps);
        const sisaDanaKerja = r.sisaDanaKerjaCV !== undefined ? num(r.sisaDanaKerjaCV) : (totalDanaEkuitas - totalAsetStok);

        cfg = {
            judul: 'Penjelasan: Aset, Persediaan & Cadangan (20%)',
            warna: '#2563EB',
            bgSoft: '#EFF6FF',
            nilaiUtama: formatRp(totalAsetStok),
            subUtama: `${countAset} Aset & ${countStok} Item Persediaan | Sisa Dana Kerja: ${formatRp(sisaDanaKerja)}`,
            rumus: '(Modal Bersih + Sisa Cadangan 20%) − (Aset + Persediaan) = Sisa Dana Kerja Tunai',
            rincian: [
                {
                    label: '1. Modal Bersih Sekutu',
                    sub: 'Setoran Modal − Penarikan Modal',
                    val: formatRp(totalModal),
                    color: '#2563EB'
                },
                {
                    label: '2. Sisa Cadangan 20% (Laba Ditahan)',
                    sub: `Alokasi 20% (${formatRp(totCadOps)}) − Beban Operasional (${formatRp(bebanOps)})`,
                    val: (sisaCadOps >= 0 ? '+ ' : '− ') + formatRp(Math.abs(sisaCadOps)),
                    color: sisaCadOps >= 0 ? '#059669' : '#DC2626'
                },
                {
                    label: 'Total Dana Perusahaan (1 + 2)',
                    val: formatRp(totalDanaEkuitas),
                    bold: true,
                    highlight: true
                },
                {
                    label: '3. Terikat di Aset & Persediaan',
                    sub: `${countAset} Aset (${formatRp(nilaiAset)}) + ${countStok} Stok (${formatRp(nilaiStok)})`,
                    val: '− ' + formatRp(totalAsetStok),
                    color: '#DC2626'
                },
                {
                    label: 'Sisa Dana Kerja Tunai CV',
                    sub: 'Sudah termasuk di Estimasi Kas Bebas (kas siap dipakai)',
                    val: formatRp(sisaDanaKerja),
                    bold: true,
                    highlight: true,
                    color: sisaDanaKerja >= 0 ? '#059669' : '#DC2626'
                }
            ],
            penjelasan: `• <strong>Modal &amp; Cadangan 20%</strong> boleh dipakai untuk operasional, aset/inventaris, dan persediaan (uang persediaan otomatis kembali ke kas saat proyek lunas).<br>• <strong>Sudah Termasuk di Kas Siap Pakai:</strong> Nilai Sisa Cadangan 20% (<strong>${formatRp(sisaCadOps)}</strong>) dan Sisa Dana Kerja Tunai (<strong>${formatRp(sisaDanaKerja)}</strong>) sudah berada di dalam <strong>Saldo Kas Bersih / Estimasi Kas Bebas</strong>, bukan dana terpisah.`,
            links: [
                { label: 'Daftar Aset →', menu: 'm10-aset' },
                { label: 'Persediaan Barang →', menu: 'm14-persediaan' },
                { label: 'Pengeluaran Operasional →', menu: 'm16-operasional' },
                { label: 'Pencatatan Modal →', menu: 'm3-modal' }
            ]
        };
    } else if (tipe === 'piutang_dividen') {
        cfg = {
            judul: 'Penjelasan: Piutang Invoice & Dividen Belum Ditarik',
            warna: '#DC2626',
            bgSoft: '#FEF2F2',
            nilaiUtama: formatRp(piutangInv),
            subUtama: countInvBelum > 0 ? `${countInvBelum} Invoice Belum Lunas` : 'Semua Invoice Lunas',
            rumus: 'Dividen Belum Ditarik = Total Hak Dividen Sekutu − Total Penarikan Dividen Dicairkan',
            rincian: [
                { label: `Piutang Invoice Belum Lunas (${countInvBelum} Tagihan)`, val: formatRp(piutangInv), bold: true, color: piutangInv > 0 ? '#DC2626' : '#059669' },
                { label: 'Total Hak Dividen Sekutu (Pasif 30% + Aktif 50%)', val: formatRp(totalHakDividen) },
                { label: 'Dividen Sudah Dicairkan / Ditarik', val: '− ' + formatRp(dividenCair), color: '#059669' },
                { label: 'Sisa Dividen Belum Ditarik (Kewajiban ke Sekutu)', val: formatRp(dividenBelum), bold: true, color: '#DC2626' }
            ],
            penjelasan: '<strong>Piutang Invoice</strong> adalah tagihan ke klien yang belum dibayar (potensi kas masuk di masa depan). Sementara <strong>Dividen Belum Ditarik</strong> adalah hak bagian laba sekutu dari proyek lunas yang masih mengendap di kas CV dan belum dicairkan (tidak termasuk Cadangan Operasional 20%).',
            links: [
                { label: 'Kelola Invoice Tagihan →', menu: 'm9-invoice' },
                { label: 'Riwayat Penarikan Dividen →', menu: 'm13-penarikandividen' }
            ]
        };
    }

    if (!cfg) return;
    tampilkanModalInfoKartu_(cfg);
}

function tampilkanModalInfoKartu_(cfg) {
    if (!cfg) return;

    const elJudul = document.getElementById('info-kartu-judul');
    const elBody = document.getElementById('info-kartu-body');
    const elFooter = document.getElementById('info-kartu-footer');

    if (elJudul) elJudul.textContent = cfg.judul;
    if (elBody) {
        const rowsHtml = (cfg.rincian || []).map(item => `
            <div class="info-kartu-rincian-row" style="${item.highlight ? 'background: #F8FAFC;' : ''}">
              <div>
                <div style="color: ${item.bold ? '#0F172A' : '#475569'}; font-weight: ${item.bold ? '700' : '500'};">${item.label}</div>
                ${item.sub ? `<div style="font-size: 11.5px; color: #64748B; margin-top: 2px;">${item.sub}</div>` : ''}
              </div>
              <span style="font-weight: ${item.bold ? '700' : '600'}; color: ${item.color || '#0F172A'}; white-space: nowrap;">${item.val}</span>
            </div>
        `).join('');

        elBody.innerHTML = `
            <div class="p-3 mb-3 radius-md" style="background: ${cfg.bgSoft || '#EFF6FF'}; border: 1px solid #E2E8F0;">
              <div class="text-xs font-bold uppercase" style="color: ${cfg.warna || '#2563EB'};">${cfg.subUtama || ''}</div>
              <div class="text-2xl font-bold mt-1" style="color: ${cfg.warna || '#2563EB'};">${cfg.nilaiUtama || '-'}</div>
            </div>

            <div class="p-3 mb-3 radius-md" style="background: #F8FAFC; border: 1px solid #E2E8F0; font-size: 12.5px; color: #334155;">
              <strong>Rumus / Sumber:</strong> ${cfg.rumus || '-'}
            </div>

            <div class="mb-3">
              <div class="text-xs font-bold text-redup uppercase mb-2">Rincian Angka Riil Saat Ini</div>
              <div class="info-kartu-box">${rowsHtml}</div>
            </div>

            <div class="p-3 radius-md" style="background: #FFFBEB; border: 1px solid #FDE68A; font-size: 13px; color: #78350F; line-height: 1.55;">
              <strong>💡 Penjelasan:</strong><br>${cfg.penjelasan || '-'}
            </div>
        `;
    }

    if (elFooter) {
        const navBtns = (cfg.links || []).map(l =>
            `<button type="button" class="btn btn-outline btn-sm" onclick="tutupModal('modal-info-kartu-dash'); bukaMenu('${l.menu}')">${l.label}</button>`
        ).join('');
        elFooter.innerHTML = `
            <div class="flex-center gap-2" style="flex-wrap: wrap; justify-content: flex-start;">${navBtns}</div>
            <button type="button" class="btn btn-utama btn-sm" onclick="tutupModal('modal-info-kartu-dash')">Tutup</button>
        `;
    }

    bukaModal('modal-info-kartu-dash');
}

function bacaTeksElem(id, fallback = '-') {
    const el = document.getElementById(id);
    return el ? (el.textContent || fallback).trim() : fallback;
}

function bukaInfoKartuMenu(cardId) {
    const num = v => Number(v) || 0;
    const nilaiTampil = bacaTeksElem(cardId, '0');
    let cfg = null;

    // 1. MENU PENGELUARAN OPERASIONAL (m16-operasional)
    if (['ops-tot-pengeluaran', 'ops-tot-kantor', 'ops-tot-admin', 'ops-rata-bulanan'].includes(cardId)) {
        const totSemua = bacaTeksElem('ops-tot-pengeluaran');
        const totKantor = bacaTeksElem('ops-tot-kantor');
        const totAdmin = bacaTeksElem('ops-tot-admin');
        const rataBln = bacaTeksElem('ops-rata-bulanan');
        const cntOps = bacaTeksElem('ops-count-transaksi');
        const listOps = (dataOperasionalCache && Array.isArray(dataOperasionalCache.daftar)) ? dataOperasionalCache.daftar : [];
        const lainnyaOps = Math.max(0, parseNominal(totSemua) - parseNominal(totKantor) - parseNominal(totAdmin));

        const mapMeta = {
            'ops-tot-pengeluaran': {
                judul: 'Penjelasan: Total Biaya Operasional CV',
                warna: '#DC2626', bgSoft: '#FEF2F2',
                rumus: 'Total Biaya Operasional = Operasional CV + Administrasi & Kantor + Biaya Non-Proyek Lainnya',
                ket: 'Merupakan akumulasi seluruh biaya rutin operasional perusahaan di luar belanja proyek, pembelian aset, pengadaan persediaan stok, setoran pajak, maupun penarikan dividen/modal. Biaya ini secara konseptual ditutup oleh porsi <strong>Cadangan Operasional (20%)</strong>.'
            },
            'ops-tot-kantor': {
                judul: 'Penjelasan: Operasional CV (Gaji, Utilitas & Sewa)',
                warna: '#2563EB', bgSoft: '#EFF6FF',
                rumus: 'Jumlah transaksi Arus Kas keluar berkategori "Operasional CV"',
                ket: 'Mencakup biaya operasional harian kantor seperti gaji pokok/tunjangan karyawan non-proyek, listrik, air, internet, sewa tempat usaha, konsumsi, BBM kantor, dan pemeliharaan gedung.'
            },
            'ops-tot-admin': {
                judul: 'Penjelasan: Administrasi & Kantor',
                warna: '#6D28D9', bgSoft: '#F5F3FF',
                rumus: 'Jumlah transaksi Arus Kas keluar berkategori "Administrasi & Kantor"',
                ket: 'Mencakup pengeluaran administrasi seperti ATK, percetakan, notaris/perizinan, biaya admin bank, serta langganan software, domain, dan server.'
            },
            'ops-rata-bulanan': {
                judul: 'Penjelasan: Rata-rata Biaya Operasional / Bulan',
                warna: '#D97706', bgSoft: '#FFFBEB',
                rumus: 'Rata-rata Bulanan = Total Biaya Operasional ÷ Jumlah Bulan Unik yang Memiliki Transaksi',
                ket: 'Menunjukkan perkiraan beban tetap (<em>burn rate</em>) operasional kantor setiap bulan agar manajemen dapat memastikan kas cadangan cukup untuk membiayai rutin kantor.'
            }
        };
        const m = mapMeta[cardId];
        cfg = {
            judul: m.judul, warna: m.warna, bgSoft: m.bgSoft,
            nilaiUtama: nilaiTampil,
            subUtama: `${cntOps} (${listOps.length} total tercatat di sistem)`,
            rumus: m.rumus,
            rincian: [
                { label: 'Total Biaya Operasional', val: totSemua, bold: true, color: '#DC2626', highlight: cardId === 'ops-tot-pengeluaran' },
                { label: 'Kategori Operasional CV (Gaji, Utilitas, Sewa)', val: totKantor, color: '#2563EB', highlight: cardId === 'ops-tot-kantor' },
                { label: 'Kategori Administrasi & Kantor (ATK, Bank, IT)', val: totAdmin, color: '#6D28D9', highlight: cardId === 'ops-tot-admin' },
                { label: 'Kategori Non-Proyek Lain-lain', val: formatRp(lainnyaOps) },
                { label: 'Estimasi Rata-rata / Bulan', val: rataBln, bold: true, color: '#D97706', highlight: cardId === 'ops-rata-bulanan' }
            ],
            penjelasan: m.ket,
            links: [{ label: 'Buka Buku Arus Kas →', menu: 'm4-aruskas' }]
        };
    }

    // 2. MENU DATA PROYEK (m6-proyek)
    else if (['proyek-tot-penerimaan', 'proyek-tot-pengeluaran', 'proyek-sisa-kas'].includes(cardId)) {
        const listP = Array.isArray(dataProyekCache) ? dataProyekCache : [];
        let totKontrak = 0, totBelanja = 0, totMasuk = 0, cntLunas = 0, cntJalan = 0, cntSelesai = 0;
        listP.forEach(p => {
            if (p.Status === 'Dibatalkan') return;
            totKontrak += num(p.NilaiKontrak);
            totBelanja += num(p.TotalBelanja);
            totMasuk += num(p.KasMasuk);
            if (p.Status === 'Lunas') cntLunas++;
            else if (p.Status === 'Berjalan') cntJalan++;
            else if (p.Status === 'Selesai') cntSelesai++;
        });
        const selisihTampil = bacaTeksElem('proyek-sisa-kas');
        const piutangKontrak = Math.max(0, totKontrak - totMasuk);

        const mapMeta = {
            'proyek-tot-penerimaan': {
                judul: 'Penjelasan: Kas Masuk Riil Proyek',
                warna: '#2563EB', bgSoft: '#EFF6FF',
                rumus: 'Kas Masuk Riil = Total Uang Pembayaran Proyek (DP/Termin/Pelunasan) yang sudah masuk ke Buku Arus Kas',
                ket: 'Angka ini menunjukkan uang tunai yang <strong>benar-benar sudah diterima</strong> dari klien (berbeda dengan Total Nilai Kontrak yang mungkin sebagian masih berupa termin/piutang yang belum dibayar).'
            },
            'proyek-tot-pengeluaran': {
                judul: 'Penjelasan: Total Belanja Proyek',
                warna: '#DC2626', bgSoft: '#FEF2F2',
                rumus: 'Total Belanja Proyek = Akumulasi seluruh item pengeluaran di modal Detail Proyek (Kas Perusahaan + Pemakaian Persediaan Gudang)',
                ket: 'Mencakup seluruh biaya modal kerja langsung untuk mengerjakan proyek: material, upah, peralatan, transportasi, serta barang yang diambil dari stok gudang persediaan.'
            },
            'proyek-sisa-kas': {
                judul: 'Penjelasan: Sisa Anggaran / Surplus Kas Proyek',
                warna: '#059669', bgSoft: '#ECFDF5',
                rumus: 'Sisa Kas Riil Proyek = Kas Masuk Riil Proyek − Total Belanja Proyek',
                ket: 'Menunjukkan selisih bersih antara uang proyek yang sudah diterima di kas dengan biaya belanja yang sudah dikeluarkan. Jika klien belum melunasi pembayaran sementara belanja proyek sudah berjalan, angka ini bisa negatif sementara hingga pelunasan masuk.'
            }
        };
        const m = mapMeta[cardId];
        cfg = {
            judul: m.judul, warna: m.warna, bgSoft: m.bgSoft,
            nilaiUtama: nilaiTampil,
            subUtama: `${cntLunas} Lunas • ${cntSelesai} Selesai • ${cntJalan} Berjalan`,
            rumus: m.rumus,
            rincian: [
                { label: 'Total Nilai Kontrak Proyek (Keseluruhan)', val: formatRp(totKontrak) },
                { label: 'Kas Masuk Riil Diterima dari Klien', val: bacaTeksElem('proyek-tot-penerimaan'), bold: true, color: '#2563EB', highlight: cardId === 'proyek-tot-penerimaan' },
                { label: 'Sisa Kontrak Belum Tertagih / Masuk Kas', val: formatRp(piutangKontrak) },
                { label: 'Total Belanja Proyek (HPP Langsung)', val: '− ' + bacaTeksElem('proyek-tot-pengeluaran'), bold: true, color: '#DC2626', highlight: cardId === 'proyek-tot-pengeluaran' },
                { label: 'Sisa Kas Riil Proyek (Masuk − Belanja)', val: selisihTampil, bold: true, color: parseNominal(selisihTampil) >= 0 ? '#059669' : '#DC2626', highlight: cardId === 'proyek-sisa-kas' }
            ],
            penjelasan: m.ket,
            links: [
                { label: 'Buka Buku Arus Kas →', menu: 'm4-aruskas' },
                { label: 'Cek Invoice Tagihan →', menu: 'm9-invoice' }
            ]
        };
    }

    // 3. MENU BUKU ARUS KAS (m4-aruskas)
    else if (['kas-tot-masuk', 'kas-tot-keluar', 'kas-tot-proyek', 'kas-saldo-bersih'].includes(cardId)) {
        const masukT = bacaTeksElem('kas-tot-masuk');
        const keluarT = bacaTeksElem('kas-tot-keluar');
        const proyekT = bacaTeksElem('kas-tot-proyek');
        const saldoT = bacaTeksElem('kas-saldo-bersih');
        const lainnyaKeluar = Math.max(0, parseNominal(keluarT) - parseNominal(proyekT));

        const mapMeta = {
            'kas-tot-masuk': {
                judul: 'Penjelasan: Total Pemasukan Buku Kas',
                warna: '#2563EB', bgSoft: '#EFF6FF',
                rumus: 'Total Pemasukan = Akumulasi seluruh transaksi Arus Kas bertipe Pemasukan (sesuai filter aktif)',
                ket: 'Mencakup seluruh kas masuk dari pelunasan/termin proyek, setoran modal sekutu, maupun penerimaan kas lainnya sesuai filter pencarian/bulan yang sedang aktif.'
            },
            'kas-tot-keluar': {
                judul: 'Penjelasan: Total Pengeluaran Buku Kas',
                warna: '#DC2626', bgSoft: '#FEF2F2',
                rumus: 'Total Pengeluaran = Belanja Proyek + Operasional CV + Pengadaan Aset/Stok + Setoran Pajak + Penarikan Dividen/Modal',
                ket: 'Menunjukkan seluruh arus kas keluar yang tercatat di Buku Arus Kas sesuai filter aktif, termasuk belanja proyek yang otomatis tersinkron maupun pembelian aset & stok.'
            },
            'kas-tot-proyek': {
                judul: 'Penjelasan: Pengeluaran Khusus Proyek di Arus Kas',
                warna: '#6D28D9', bgSoft: '#F5F3FF',
                rumus: 'Jumlah transaksi keluar di Buku Arus Kas yang terkait langsung dengan Proyek (IDProyek / kategori Proyek)',
                ket: 'Menunjukkan porsi kas keluar yang murni dialokasikan untuk belanja proyek di luar pengeluaran operasional rutin kantor, pembelian aset, atau penarikan dividen.'
            },
            'kas-saldo-bersih': {
                judul: 'Penjelasan: Saldo Kas Bersih (Buku Arus Kas)',
                warna: '#059669', bgSoft: '#ECFDF5',
                rumus: 'Saldo Kas Bersih = Total Pemasukan Kas − Total Pengeluaran Kas',
                ket: 'Selisih bersih antara uang masuk dan keluar sesuai filter di Buku Arus Kas. Saat tanpa filter (Semua Bulan), angka ini sama dengan Saldo Kas Bersih pada Dashboard utama.'
            }
        };
        const m = mapMeta[cardId];
        cfg = {
            judul: m.judul, warna: m.warna, bgSoft: m.bgSoft,
            nilaiUtama: nilaiTampil,
            subUtama: `${bacaTeksElem('kas-count-masuk')} • ${bacaTeksElem('kas-count-keluar')}`,
            rumus: m.rumus,
            rincian: [
                { label: 'Total Pemasukan Kas', val: masukT, bold: true, color: '#2563EB', highlight: cardId === 'kas-tot-masuk' },
                { label: 'Total Pengeluaran Kas', val: '− ' + keluarT, bold: true, color: '#DC2626', highlight: cardId === 'kas-tot-keluar' },
                { label: '• Porsi Belanja Khusus Proyek', val: proyekT, color: '#6D28D9', highlight: cardId === 'kas-tot-proyek' },
                { label: '• Operasional, Aset, Stok, Pajak & Dividen', val: formatRp(lainnyaKeluar) },
                { label: 'Saldo Kas Bersih (Masuk − Keluar)', val: saldoT, bold: true, color: parseNominal(saldoT) >= 0 ? '#059669' : '#DC2626', highlight: cardId === 'kas-saldo-bersih' }
            ],
            penjelasan: m.ket,
            links: [
                { label: 'Lihat Pengeluaran Operasional →', menu: 'm16-operasional' },
                { label: 'Lihat Data Proyek →', menu: 'm6-proyek' }
            ]
        };
    }

    // 4. MENU INVOICE TAGIHAN (m9-invoice)
    else if (['invoice-tot-tagihan', 'invoice-tot-lunas', 'invoice-tot-piutang'].includes(cardId)) {
        const listInv = Array.isArray(dataInvoiceCache) ? dataInvoiceCache : [];
        const cntBatal = listInv.filter(x => String(x.Status || '').toLowerCase() === 'dibatalkan').length;
        const mapMeta = {
            'invoice-tot-tagihan': {
                judul: 'Penjelasan: Total Nilai Invoice Tagihan',
                warna: '#2563EB', bgSoft: '#EFF6FF',
                rumus: 'Total Nilai Tagihan = Jumlah TotalTagihan seluruh Invoice aktif (sudah termasuk PPN jika ada, tidak menghitung yang Dibatalkan)',
                ket: 'Merupakan akumulasi seluruh tagihan resmi yang telah diterbitkan kepada klien (baik yang sudah lunas maupun yang masih menunggu pembayaran).'
            },
            'invoice-tot-lunas': {
                judul: 'Penjelasan: Invoice Sudah Dibayar (Lunas)',
                warna: '#059669', bgSoft: '#ECFDF5',
                rumus: 'Jumlah TotalTagihan dari seluruh Invoice berstatus "Lunas"',
                ket: 'Menunjukkan nilai tagihan yang sudah berhasil dilunasi klien. Saat invoice diubah ke status Lunas, sistem otomatis mensinkronkan pemasukan ke Buku Arus Kas dan status proyek terkait.'
            },
            'invoice-tot-piutang': {
                judul: 'Penjelasan: Piutang / Belum Lunas (Invoice)',
                warna: '#D97706', bgSoft: '#FFFBEB',
                rumus: 'Piutang Invoice = Total Nilai Tagihan Aktif − Total Invoice Lunas',
                ket: 'Menunjukkan total uang perusahaan yang masih berada di klien (invoice berstatus Draft atau Terkirim yang belum dibayar) dan menjadi potensi pemasukan kas berikutnya.'
            }
        };
        const m = mapMeta[cardId];
        cfg = {
            judul: m.judul, warna: m.warna, bgSoft: m.bgSoft,
            nilaiUtama: nilaiTampil,
            subUtama: `${bacaTeksElem('invoice-count-semua')} • ${bacaTeksElem('invoice-count-piutang')}`,
            rumus: m.rumus,
            rincian: [
                { label: `Total Nilai Tagihan Aktif (${bacaTeksElem('invoice-count-semua')})`, val: bacaTeksElem('invoice-tot-tagihan'), bold: true, color: '#2563EB', highlight: cardId === 'invoice-tot-tagihan' },
                { label: `Sudah Dibayar (${bacaTeksElem('invoice-count-lunas')})`, val: bacaTeksElem('invoice-tot-lunas'), color: '#059669', highlight: cardId === 'invoice-tot-lunas' },
                { label: `Piutang / Belum Lunas (${bacaTeksElem('invoice-count-piutang')})`, val: bacaTeksElem('invoice-tot-piutang'), bold: true, color: '#D97706', highlight: cardId === 'invoice-tot-piutang' },
                { label: 'Invoice Dibatalkan (Tidak Dihitung)', val: `${cntBatal} Invoice` }
            ],
            penjelasan: m.ket,
            links: [
                { label: 'Buka Data Proyek →', menu: 'm6-proyek' },
                { label: 'Buka Buku Arus Kas →', menu: 'm4-aruskas' }
            ]
        };
    }

    // 5. MENU DAFTAR ASET (m10-aset)
    else if (['aset-tot-unit', 'aset-tot-nilai', 'aset-tot-baik', 'aset-tot-rusak'].includes(cardId)) {
        const listA = Array.isArray(dataAsetCache) ? dataAsetCache : [];
        const katMap = {};
        listA.forEach(a => {
            const k = a.KategoriAset || 'Lain-lain';
            katMap[k] = (katMap[k] || 0) + (num(a.HargaPerolehan));
        });
        const katRows = Object.keys(katMap).slice(0, 4).map(k => ({ label: `• Kategori ${esc(k)}`, val: formatRp(katMap[k]) }));

        const mapMeta = {
            'aset-tot-unit': {
                judul: 'Penjelasan: Total Unit Aset Perusahaan',
                warna: '#1E293B', bgSoft: '#F8FAFC',
                rumus: 'Jumlah seluruh item aset tetap & inventaris kerja yang tercatat di database DataAset',
                ket: 'Menghitung total unit aset/inventaris milik CV (perangkat IT, peralatan kerja, kendaraan, furnitur, dll) sesuai filter aktif.'
            },
            'aset-tot-nilai': {
                judul: 'Penjelasan: Total Nilai Perolehan Aset',
                warna: '#6D28D9', bgSoft: '#F5F3FF',
                rumus: 'Total Nilai Perolehan = Akumulasi HargaPerolehan seluruh unit aset',
                ket: 'Menunjukkan nilai modal/kas yang diinvestasikan menjadi aset perusahaan. Pencatatan aset sudah tersinkron 2 arah dengan Buku Arus Kas (Pengadaan Aset & Inventaris).'
            },
            'aset-tot-baik': {
                judul: 'Penjelasan: Aset Kondisi Baik',
                warna: '#059669', bgSoft: '#ECFDF5',
                rumus: 'Jumlah unit aset dengan kondisi "Baik"',
                ket: 'Menunjukkan jumlah aset yang berada dalam kondisi prima dan siap digunakan untuk mendukung operasional maupun pekerjaan proyek.'
            },
            'aset-tot-rusak': {
                judul: 'Penjelasan: Aset Perlu Perbaikan / Rusak',
                warna: '#DC2626', bgSoft: '#FEF2F2',
                rumus: 'Jumlah unit aset selain kondisi "Baik" (Perlu Perbaikan / Rusak Ringan / Rusak Berat)',
                ket: 'Menjadi indikator pemeliharaan agar tim segera melakukan servis atau peremajaan alat sebelum menghambat jadwal proyek.'
            }
        };
        const m = mapMeta[cardId];
        cfg = {
            judul: m.judul, warna: m.warna, bgSoft: m.bgSoft,
            nilaiUtama: nilaiTampil,
            subUtama: `${bacaTeksElem('aset-tot-unit')} • Nilai ${bacaTeksElem('aset-tot-nilai')}`,
            rumus: m.rumus,
            rincian: [
                { label: 'Total Unit Aset', val: bacaTeksElem('aset-tot-unit'), highlight: cardId === 'aset-tot-unit' },
                { label: 'Total Nilai Perolehan Aset', val: bacaTeksElem('aset-tot-nilai'), bold: true, color: '#6D28D9', highlight: cardId === 'aset-tot-nilai' },
                { label: 'Kondisi Baik', val: bacaTeksElem('aset-tot-baik'), color: '#059669', highlight: cardId === 'aset-tot-baik' },
                { label: 'Perlu Perbaikan / Rusak', val: bacaTeksElem('aset-tot-rusak'), color: '#DC2626', highlight: cardId === 'aset-tot-rusak' }
            ].concat(katRows),
            penjelasan: m.ket,
            links: [
                { label: 'Persediaan Barang →', menu: 'm14-persediaan' },
                { label: 'Buku Arus Kas →', menu: 'm4-aruskas' }
            ]
        };
    }

    // 6. MENU PERSEDIAAN BARANG (m14-persediaan)
    else if (['persediaan-tot-jenis', 'persediaan-tot-nilai', 'persediaan-tot-tersedia', 'persediaan-tot-kritis'].includes(cardId)) {
        const listS = Array.isArray(dataPersediaanCache) ? dataPersediaanCache : [];
        let totalQty = 0;
        listS.forEach(s => { totalQty += num(s.Jumlah); });
        const mapMeta = {
            'persediaan-tot-jenis': {
                judul: 'Penjelasan: Total Jenis Barang Persediaan',
                warna: '#1E293B', bgSoft: '#F8FAFC',
                rumus: 'Jumlah baris item material & stok gudang di sheet DataPersediaan',
                ket: 'Menunjukkan keragaman jenis barang/material proyek yang saat ini terdata di gudang CV (total fisik saat ini ' + totalQty + ' unit gabungan).'
            },
            'persediaan-tot-nilai': {
                judul: 'Penjelasan: Total Nilai Persediaan Barang',
                warna: '#6D28D9', bgSoft: '#F5F3FF',
                rumus: 'Total Nilai Persediaan = Akumulasi (Jumlah Stok × Harga Satuan) seluruh barang di gudang',
                ket: 'Merupakan nilai dana/modal kerja yang saat ini mengendap berbentuk stok material. Ketika barang diambil dari gudang untuk proyek, nilai persediaan ini berkurang dan pindah menjadi Belanja Proyek tanpa memotong kas lagi, lalu kembali menjadi uang kas saat proyek lunas.'
            },
            'persediaan-tot-tersedia': {
                judul: 'Penjelasan: Stok Tersedia / Aman',
                warna: '#059669', bgSoft: '#ECFDF5',
                rumus: 'Jumlah jenis barang dengan StatusStok "Tersedia"',
                ket: 'Menunjukkan item stok yang jumlahnya masih mencukupi dan siap langsung dialokasikan ke Belanja Proyek.'
            },
            'persediaan-tot-kritis': {
                judul: 'Penjelasan: Stok Menipis / Kritis / Habis',
                warna: '#DC2626', bgSoft: '#FEF2F2',
                rumus: 'Jumlah jenis barang dengan StatusStok "Menipis" atau "Habis" (atau Jumlah ≤ 2)',
                ket: 'Peringatan dini untuk item material yang stoknya menipis/habis agar segera dilakukan restok jika masih dibutuhkan proyek berjalan.'
            }
        };
        const m = mapMeta[cardId];
        cfg = {
            judul: m.judul, warna: m.warna, bgSoft: m.bgSoft,
            nilaiUtama: nilaiTampil,
            subUtama: `${bacaTeksElem('persediaan-tot-jenis')} (${totalQty} Total Qty)`,
            rumus: m.rumus,
            rincian: [
                { label: 'Total Jenis Barang Tercatat', val: bacaTeksElem('persediaan-tot-jenis'), highlight: cardId === 'persediaan-tot-jenis' },
                { label: 'Total Nilai Persediaan Gudang', val: bacaTeksElem('persediaan-tot-nilai'), bold: true, color: '#6D28D9', highlight: cardId === 'persediaan-tot-nilai' },
                { label: 'Stok Tersedia / Aman', val: bacaTeksElem('persediaan-tot-tersedia'), color: '#059669', highlight: cardId === 'persediaan-tot-tersedia' },
                { label: 'Stok Menipis / Kritis', val: bacaTeksElem('persediaan-tot-kritis'), color: '#DC2626', highlight: cardId === 'persediaan-tot-kritis' }
            ],
            penjelasan: m.ket,
            links: [
                { label: 'Daftar Aset →', menu: 'm10-aset' },
                { label: 'Data Proyek →', menu: 'm6-proyek' }
            ]
        };
    }

    // 7. MENU PENCATATAN MODAL (m3-modal)
    else if (['modal-tot-setor', 'modal-tot-tarik', 'modal-saldo-bersih'].includes(cardId)) {
        const setorT = bacaTeksElem('modal-tot-setor');
        const tarikT = bacaTeksElem('modal-tot-tarik');
        const bersihT = bacaTeksElem('modal-saldo-bersih');
        const kerjaT = bacaTeksElem('modal-kerja-tunai');

        const mapMeta = {
            'modal-tot-setor': {
                judul: 'Penjelasan: Total Setoran Modal Sekutu',
                warna: '#059669', bgSoft: '#ECFDF5',
                rumus: 'Akumulasi seluruh transaksi "Setoran Modal" dari sekutu (tersinkron ke Arus Kas masuk)',
                ket: 'Mencatat total modal yang disetorkan oleh para sekutu ke rekening perusahaan sebagai modal kerja awal atau tambahan modal.'
            },
            'modal-tot-tarik': {
                judul: 'Penjelasan: Total Penarikan Modal / Prive',
                warna: '#DC2626', bgSoft: '#FEF2F2',
                rumus: 'Akumulasi seluruh transaksi "Penarikan Modal" oleh sekutu (tersinkron ke Arus Kas keluar)',
                ket: 'Mencatat pengembalian modal pokok atau penarikan prive modal oleh sekutu (berbeda dengan Penarikan Dividen yang berasal dari bagi hasil laba proyek).'
            },
            'modal-saldo-bersih': {
                judul: 'Penjelasan: Modal Bersih Aktif Sekutu',
                warna: '#2563EB', bgSoft: '#EFF6FF',
                rumus: 'Modal Bersih Aktif = Total Setoran Modal − Total Penarikan Modal / Prive',
                ket: 'Menunjukkan nilai modal pokok sekutu yang masih aktif berada di perusahaan. Angka ini tidak dikurangi saat membeli Aset atau Persediaan karena aset/stok hanyalah perubahan wujud dari modal tersebut.'
            }
        };
        const m = mapMeta[cardId];
        cfg = {
            judul: m.judul, warna: m.warna, bgSoft: m.bgSoft,
            nilaiUtama: nilaiTampil,
            subUtama: `${bacaTeksElem('modal-count-setor')} • ${bacaTeksElem('modal-count-tarik')}`,
            rumus: m.rumus,
            rincian: [
                { label: `Total Setoran Modal (${bacaTeksElem('modal-count-setor')})`, val: setorT, color: '#059669', highlight: cardId === 'modal-tot-setor' },
                { label: `Total Penarikan Modal (${bacaTeksElem('modal-count-tarik')})`, val: '− ' + tarikT, color: '#DC2626', highlight: cardId === 'modal-tot-tarik' },
                { label: 'Modal Bersih Aktif (Setoran − Penarikan)', val: bersihT, bold: true, color: '#2563EB', highlight: cardId === 'modal-saldo-bersih' },
                { label: 'Sisa Modal Kerja Tunai (Dikurangi Aset & Stok)', val: kerjaT, bold: true, color: '#D97706' }
            ],
            penjelasan: m.ket,
            links: [
                { label: 'Daftar Aset →', menu: 'm10-aset' },
                { label: 'Persediaan Barang →', menu: 'm14-persediaan' }
            ]
        };
    }

    // 8. MENU PEMBAGIAN DIVIDEN (m5-dividen)
    else if (['dividen-tot-semua', 'dividen-tot-operasional', 'dividen-tot-pasif', 'dividen-tot-aktif'].includes(cardId)) {
        const totSemua = bacaTeksElem('dividen-tot-semua');
        const totOp = bacaTeksElem('dividen-tot-operasional');
        const totPasif = bacaTeksElem('dividen-tot-pasif');
        const totAktif = bacaTeksElem('dividen-tot-aktif');

        const mapMeta = {
            'dividen-tot-semua': {
                judul: 'Penjelasan: Total Laba Bersih Proyek Didistribusikan (100%)',
                warna: '#2563EB', bgSoft: '#EFF6FF',
                rumus: 'Total Laba Dibagikan (100%) = Operasional CV (20%) + Sekutu Pasif (30%) + Sekutu Aktif (50%)',
                ket: 'Berasal dari akumulasi laba bersih proyek berstatus <strong>Lunas</strong> setelah dipotong kewajiban Pajak 11%. Angka 100% ini langsung terbagi otomatis menjadi tiga kelompok alokasi.'
            },
            'dividen-tot-operasional': {
                judul: 'Penjelasan: Alokasi Cadangan Operasional CV (20%)',
                warna: '#059669', bgSoft: '#ECFDF5',
                rumus: 'Cadangan Operasional = 20% × Laba Bersih Proyek Lunas (Setelah Pajak 11%)',
                ket: 'Dana ditahan perusahaan sebesar 20% yang tidak ditarik individu sekutu, melainkan tetap tinggal di kas CV untuk membiayai operasional rutin kantor, pembelian aset/inventaris, persediaan, dan dana darurat perusahaan.'
            },
            'dividen-tot-pasif': {
                judul: 'Penjelasan: Total Alokasi Dividen Sekutu Pasif (30%)',
                warna: '#0284C7', bgSoft: '#EFF6FF',
                rumus: 'Pool Sekutu Pasif = 30% × Laba Bersih Proyek Lunas (dibagi lagi sesuai % internal tiap sekutu pasif)',
                ket: 'Hak bagi hasil untuk pemegang saham/investor pasif (30% dari laba bersih proyek lunas). Porsi per orang ditentukan oleh persentase internal di master data Sekutu Pasif (total wajib 100%).'
            },
            'dividen-tot-aktif': {
                judul: 'Penjelasan: Total Alokasi Dividen Sekutu Aktif (50%)',
                warna: '#7C3AED', bgSoft: '#F5F3FF',
                rumus: 'Pool Sekutu Aktif = 50% × Laba Bersih Proyek Lunas (dibagi lagi sesuai % internal tiap sekutu aktif)',
                ket: 'Hak bagi hasil untuk pengelola/pelaksana operasional CV (50% dari laba bersih proyek lunas). Jika satu orang terdaftar sebagai Pasif dan Aktif sekaligus, haknya otomatis digabung di Rekapitulasi.'
            }
        };
        const m = mapMeta[cardId];
        cfg = {
            judul: m.judul, warna: m.warna, bgSoft: m.bgSoft,
            nilaiUtama: nilaiTampil,
            subUtama: bacaTeksElem('dividen-count-proyek'),
            rumus: m.rumus,
            rincian: [
                { label: 'Total Laba Bersih Didistribusikan (100%)', val: totSemua, bold: true, color: '#2563EB', highlight: cardId === 'dividen-tot-semua' },
                { label: '• Cadangan Operasional CV (20%)', val: totOp, color: '#059669', highlight: cardId === 'dividen-tot-operasional' },
                { label: `• Sekutu Pasif (30%) — ${bacaTeksElem('dividen-count-pasif')}`, val: totPasif, color: '#0284C7', highlight: cardId === 'dividen-tot-pasif' },
                { label: `• Sekutu Aktif (50%) — ${bacaTeksElem('dividen-count-aktif')}`, val: totAktif, color: '#7C3AED', highlight: cardId === 'dividen-tot-aktif' }
            ],
            penjelasan: m.ket,
            links: [
                { label: 'Riwayat Penarikan Dividen →', menu: 'm13-penarikandividen' },
                { label: 'Master Sekutu Pasif →', menu: 'm2-sekutupasif' },
                { label: 'Master Sekutu Aktif →', menu: 'm2-sekutuaktif' }
            ]
        };
    }

    // 9. MENU RIWAYAT PENARIKAN DIVIDEN (m13-penarikandividen)
    else if (['penarikan-tot-ditarik', 'penarikan-tot-hak', 'penarikan-sisa-saldo'].includes(cardId)) {
        const ditarikT = bacaTeksElem('penarikan-tot-ditarik');
        const hakT = bacaTeksElem('penarikan-tot-hak');
        const sisaT = bacaTeksElem('penarikan-sisa-saldo');
        const pendingVal = (dataPenarikanRingkasanCache && dataPenarikanRingkasanCache.totalPending) ? num(dataPenarikanRingkasanCache.totalPending) : 0;

        const mapMeta = {
            'penarikan-tot-ditarik': {
                judul: 'Penjelasan: Total Dividen Sudah Dicairkan',
                warna: '#059669', bgSoft: '#ECFDF5',
                rumus: 'Jumlah seluruh pengajuan Penarikan Dividen berstatus "Dicairkan"',
                ket: 'Total hak laba yang sudah benar-benar ditransfer/disalurkan kepada para sekutu dan otomatis tercatat sebagai kas keluar di Buku Arus Kas.'
            },
            'penarikan-tot-hak': {
                judul: 'Penjelasan: Total Hak Dividen Sekutu (80% Pool)',
                warna: '#2563EB', bgSoft: '#EFF6FF',
                rumus: 'Total Hak Dividen Sekutu = Akumulasi bagi hasil Sekutu Pasif (30%) + Sekutu Aktif (50%)',
                ket: 'Merupakan seluruh hak dividen milik individu sekutu yang diperoleh dari proyek-proyek lunas (tidak termasuk porsi 20% Cadangan Operasional CV).'
            },
            'penarikan-sisa-saldo': {
                judul: 'Penjelasan: Sisa Hak Dividen Belum Ditarik',
                warna: '#D97706', bgSoft: '#FFFBEB',
                rumus: 'Sisa Hak Belum Ditarik = Total Hak Dividen Sekutu − Sudah Dicairkan − Menunggu Persetujuan',
                ket: 'Menunjukkan saldo hak keuntungan sekutu yang masih tersimpan di kas perusahaan dan siap diajukan/dicairkan sewaktu-waktu.'
            }
        };
        const m = mapMeta[cardId];
        cfg = {
            judul: m.judul, warna: m.warna, bgSoft: m.bgSoft,
            nilaiUtama: nilaiTampil,
            subUtama: bacaTeksElem('penarikan-sub-transaksi'),
            rumus: m.rumus,
            rincian: [
                { label: 'Total Hak Dividen Sekutu (Pasif + Aktif)', val: hakT, bold: true, color: '#2563EB', highlight: cardId === 'penarikan-tot-hak' },
                { label: 'Sudah Dicairkan / Ditarik', val: '− ' + ditarikT, color: '#059669', highlight: cardId === 'penarikan-tot-ditarik' },
                { label: 'Pengajuan Menunggu Persetujuan', val: '− ' + formatRp(pendingVal) },
                { label: 'Sisa Saldo Hak Belum Ditarik', val: sisaT, bold: true, color: '#D97706', highlight: cardId === 'penarikan-sisa-saldo' }
            ],
            penjelasan: m.ket,
            links: [{ label: 'Buka Pembagian Dividen →', menu: 'm5-dividen' }]
        };
    }

    // 10. MENU KEWAJIBAN PAJAK (m7-pajak)
    else if (['pajak-tot-semua', 'pajak-tot-belum', 'pajak-tot-sudah'].includes(cardId)) {
        const semuaT = bacaTeksElem('pajak-tot-semua');
        const belumT = bacaTeksElem('pajak-tot-belum');
        const sudahT = bacaTeksElem('pajak-tot-sudah');

        const mapMeta = {
            'pajak-tot-semua': {
                judul: 'Penjelasan: Total Akumulasi Kewajiban Pajak',
                warna: '#2563EB', bgSoft: '#EFF6FF',
                rumus: 'Total Pajak = Pajak Belum Bayar + Pajak Sudah Dibayar (termasuk auto-pajak 11% dari laba proyek lunas)',
                ket: 'Setiap proyek berstatus Lunas yang menghasilkan laba otomatis menghitung pajak 11% dari laba proyek (Kontrak − Belanja) dan mencatatnya di daftar pajak agar sinkron dengan dasar perhitungan dividen.'
            },
            'pajak-tot-belum': {
                judul: 'Penjelasan: Pajak Belum Dibayar (Terutang)',
                warna: '#D97706', bgSoft: '#FFFBEB',
                rumus: 'Jumlah nominal catatan pajak yang belum berstatus "Lunas"',
                ket: 'Merupakan kewajiban pajak yang masih harus disetorkan ke kas negara. Nilai ini otomatis mengurangi <strong>Estimasi Kas Bebas</strong> di Dashboard karena dananya sudah terikat untuk setor pajak.'
            },
            'pajak-tot-sudah': {
                judul: 'Penjelasan: Pajak Sudah Dibayar (Lunas)',
                warna: '#059669', bgSoft: '#ECFDF5',
                rumus: 'Jumlah nominal catatan pajak berstatus "Lunas"',
                ket: 'Menunjukkan pajak yang telah disetor/dilunasi oleh perusahaan (sehingga mengurangi Saldo Kas Bersih saat pembayaran dicatat ke Arus Kas).'
            }
        };
        const m = mapMeta[cardId];
        cfg = {
            judul: m.judul, warna: m.warna, bgSoft: m.bgSoft,
            nilaiUtama: nilaiTampil,
            subUtama: `${bacaTeksElem('pajak-tot-count')} • ${bacaTeksElem('pajak-belum-count')}`,
            rumus: m.rumus,
            rincian: [
                { label: `Total Akumulasi Pajak (${bacaTeksElem('pajak-tot-count')})`, val: semuaT, bold: true, color: '#2563EB', highlight: cardId === 'pajak-tot-semua' },
                { label: `Belum Dibayar (${bacaTeksElem('pajak-belum-count')})`, val: belumT, color: '#D97706', highlight: cardId === 'pajak-tot-belum' },
                { label: `Sudah Dibayar (${bacaTeksElem('pajak-sudah-count')})`, val: sudahT, color: '#059669', highlight: cardId === 'pajak-tot-sudah' }
            ],
            penjelasan: m.ket,
            links: [
                { label: 'Buka Dashboard →', menu: 'm1-dashboard' },
                { label: 'Buka Buku Arus Kas →', menu: 'm4-aruskas' }
            ]
        };
    }

    // 11. MENU CONTROL USER (m11-user)
    else if (['user-tot-semua', 'user-tot-pasif', 'user-tot-aktif', 'user-tot-admin'].includes(cardId)) {
        const listU = Array.isArray(dataUserCache) ? dataUserCache : [];
        const cntNonaktif = listU.filter(u => u.Status && u.Status !== 'Aktif').length;
        const cntBiasa = listU.filter(u => u.Role !== 'Admin Utama' && u.Role !== 'User Admin').length;
        cfg = {
            judul: 'Penjelasan: Ringkasan Akun Pengguna & Mitra Sekutu',
            warna: '#2563EB', bgSoft: '#EFF6FF',
            nilaiUtama: nilaiTampil,
            subUtama: `${bacaTeksElem('user-tot-semua')} • ${bacaTeksElem('user-tot-aktif-count')}`,
            rumus: 'Data terintegrasi antara akun login (Pengguna) dengan Master Sekutu Pasif & Aktif',
            rincian: [
                { label: 'Total Akun Terdaftar', val: bacaTeksElem('user-tot-semua'), bold: true, highlight: cardId === 'user-tot-semua' },
                { label: 'Akun Aktif / Nonaktif', val: `${bacaTeksElem('user-tot-aktif-count')} / ${cntNonaktif} Nonaktif` },
                { label: 'User Admin (Akses Penuh)', val: bacaTeksElem('user-tot-admin'), color: '#059669', highlight: cardId === 'user-tot-admin' },
                { label: 'User Biasa (Lihat & Profil)', val: `${cntBiasa} User` },
                { label: 'Terdaftar sebagai Sekutu Pasif (30%)', val: bacaTeksElem('user-tot-pasif'), color: '#0284C7', highlight: cardId === 'user-tot-pasif' },
                { label: 'Terdaftar sebagai Sekutu Aktif (50%)', val: bacaTeksElem('user-tot-aktif'), color: '#7C3AED', highlight: cardId === 'user-tot-aktif' }
            ],
            penjelasan: 'Satu akun pengguna dapat memiliki peran kemitraan ganda (Sekutu Pasif sekaligus Sekutu Aktif), sehingga saat perhitungan dividen otomatis digabung dalam satu baris penerima.',
            links: [
                { label: 'Master Sekutu Pasif →', menu: 'm2-sekutupasif' },
                { label: 'Master Sekutu Aktif →', menu: 'm2-sekutuaktif' }
            ]
        };
    }

    // 12. MENU PROFIL SAYA (m12-profil)
    else if (['profil-saldo-dividen', 'profil-total-hak-dividen', 'profil-total-diambil-dividen'].includes(cardId)) {
        const saldoP = bacaTeksElem('profil-saldo-dividen');
        const hakP = bacaTeksElem('profil-total-hak-dividen');
        const diambilP = bacaTeksElem('profil-total-diambil-dividen');
        cfg = {
            judul: 'Penjelasan: Ringkasan Hak Dividen Pribadi Anda',
            warna: '#15803D', bgSoft: '#ECFDF5',
            nilaiUtama: nilaiTampil,
            subUtama: bacaTeksElem('profil-info-porsi-efektif'),
            rumus: 'Sisa Saldo Bisa Ditarik = Total Hak Dividen Diperoleh − Total Dividen Sudah Dicairkan − Pengajuan Pending',
            rincian: [
                { label: 'Total Hak Dividen Diperoleh', val: hakP, bold: true, color: '#1D4ED8', highlight: cardId === 'profil-total-hak-dividen' },
                { label: 'Total Dividen Sudah Dicairkan', val: '− ' + diambilP, color: '#334155', highlight: cardId === 'profil-total-diambil-dividen' },
                { label: 'Sisa Saldo Dividen Bisa Ditarik', val: saldoP, bold: true, color: '#15803D', highlight: cardId === 'profil-saldo-dividen' }
            ],
            penjelasan: 'Menampilkan hak bagi hasil pribadi Anda berdasarkan porsi efektif pada proyek-proyek CV yang sudah berstatus Lunas. Jika status Anda bukan sekutu (staf operasional), nilai saldo dividen adalah Rp 0.',
            links: [{ label: 'Riwayat Penarikan Dividen →', menu: 'm13-penarikandividen' }]
        };
    }

    // 13. MENU ANALISA AI (m17-ai)
    else if (['ai-kpi-saldo', 'ai-kpi-laba', 'ai-kpi-aset', 'ai-kpi-kewajiban'].includes(cardId)) {
        const rAi = (typeof aiLastReport !== 'undefined' && aiLastReport && aiLastReport.angkaRingkasan) ? aiLastReport.angkaRingkasan : {};
        cfg = {
            judul: 'Penjelasan: Ringkasan KPI Laporan Keuangan AI',
            warna: '#2563EB', bgSoft: '#EFF6FF',
            nilaiUtama: nilaiTampil,
            subUtama: (typeof aiLastReport !== 'undefined' && aiLastReport && aiLastReport.periodeLabel) ? aiLastReport.periodeLabel : 'Ringkasan Data Keuangan Riil',
            rumus: 'Angka dihitung langsung oleh server Google Apps Script dari database CV sebelum dianalisa oleh Gemini AI',
            rincian: [
                { label: 'Saldo Kas Keseluruhan', val: bacaTeksElem('ai-kpi-saldo'), color: '#2563EB', highlight: cardId === 'ai-kpi-saldo' },
                { label: 'Laba Bersih Proyek Lunas (Setelah Pajak)', val: bacaTeksElem('ai-kpi-laba'), color: '#059669', highlight: cardId === 'ai-kpi-laba' },
                { label: 'Total Aset & Persediaan', val: bacaTeksElem('ai-kpi-aset'), highlight: cardId === 'ai-kpi-aset' },
                { label: 'Piutang Invoice & Pajak Belum Bayar', val: bacaTeksElem('ai-kpi-kewajiban'), color: '#DC2626', highlight: cardId === 'ai-kpi-kewajiban' },
                { label: '• Detail Piutang Belum Lunas', val: formatRp(rAi.totalPiutangBelumLunas || 0) },
                { label: '• Detail Pajak Belum Bayar', val: formatRp(rAi.pajakBelumBayar || 0) }
            ],
            penjelasan: 'Keempat angka ini adalah angka riil dari spreadsheet yang menjadi sumber fakta utama bagi Gemini AI saat menyusun laporan, agar AI tidak mengarang angka di luar data perusahaan.',
            links: [{ label: 'Buka Dashboard →', menu: 'm1-dashboard' }]
        };
    }

    // 14. MENU LOG AKTIVITAS (m18-log)
    else if (['log-tot-semua', 'log-tot-hari-ini', 'log-tot-mutasi', 'log-tot-keamanan'].includes(cardId)) {
        const listL = Array.isArray(dataLogAktivitasCache) ? dataLogAktivitasCache : [];
        const cntGagal = listL.filter(x => String(x.Status || '') === 'Gagal').length;
        cfg = {
            judul: 'Penjelasan: Statistik Log Aktivitas Sistem',
            warna: '#2563EB', bgSoft: '#EFF6FF',
            nilaiUtama: nilaiTampil,
            subUtama: `Total ${bacaTeksElem('log-tot-semua')} Aktivitas Tercatat`,
            rumus: 'Direkam otomatis di sheet LogAktivitas setiap terjadi mutasi data, autentikasi, AI, navigasi, export & cetak',
            rincian: [
                { label: 'Total Log Tercatat', val: bacaTeksElem('log-tot-semua'), bold: true, color: '#2563EB', highlight: cardId === 'log-tot-semua' },
                { label: 'Aktivitas Hari Ini', val: bacaTeksElem('log-tot-hari-ini'), color: '#059669', highlight: cardId === 'log-tot-hari-ini' },
                { label: 'Mutasi Data (TAMBAH / UBAH / HAPUS)', val: bacaTeksElem('log-tot-mutasi'), color: '#D97706', highlight: cardId === 'log-tot-mutasi' },
                { label: 'Keamanan & Akses (LOGIN / LOGOUT)', val: bacaTeksElem('log-tot-keamanan'), color: '#7C3AED', highlight: cardId === 'log-tot-keamanan' },
                { label: 'Aktivitas Status Gagal / Ditolak', val: `${cntGagal} Kejadian`, color: cntGagal > 0 ? '#DC2626' : '#059669' }
            ],
            penjelasan: 'Anda dapat mengklik ikon mata (Detail) pada baris tabel mana saja di bawah untuk melihat kolom yang berubah (Sebelum vs Sesudah) beserta data lengkapnya.',
            links: []
        };
    }

    if (cfg) tampilkanModalInfoKartu_(cfg);
}

const DAFTAR_ID_KARTU_MENU_KLIK = [
    'ops-tot-pengeluaran', 'ops-tot-kantor', 'ops-tot-admin', 'ops-rata-bulanan',
    'proyek-tot-penerimaan', 'proyek-tot-pengeluaran', 'proyek-sisa-kas',
    'kas-tot-masuk', 'kas-tot-keluar', 'kas-tot-proyek', 'kas-saldo-bersih',
    'invoice-tot-tagihan', 'invoice-tot-lunas', 'invoice-tot-piutang',
    'aset-tot-unit', 'aset-tot-nilai', 'aset-tot-baik', 'aset-tot-rusak',
    'persediaan-tot-jenis', 'persediaan-tot-nilai', 'persediaan-tot-tersedia', 'persediaan-tot-kritis',
    'modal-tot-setor', 'modal-tot-tarik', 'modal-saldo-bersih',
    'dividen-tot-semua', 'dividen-tot-operasional', 'dividen-tot-pasif', 'dividen-tot-aktif',
    'penarikan-tot-ditarik', 'penarikan-tot-hak', 'penarikan-sisa-saldo',
    'pajak-tot-semua', 'pajak-tot-belum', 'pajak-tot-sudah',
    'user-tot-semua', 'user-tot-pasif', 'user-tot-aktif', 'user-tot-admin',
    'profil-saldo-dividen', 'profil-total-hak-dividen', 'profil-total-diambil-dividen',
    'ai-kpi-saldo', 'ai-kpi-laba', 'ai-kpi-aset', 'ai-kpi-kewajiban',
    'log-tot-semua', 'log-tot-hari-ini', 'log-tot-mutasi', 'log-tot-keamanan'
];

function inisialisasiKartuKlikSemuaMenu() {
    DAFTAR_ID_KARTU_MENU_KLIK.forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        const card = el.closest('.radesign-card') || el.closest('.kartu:not(#profil-dividen-card)') || el.closest('.grid > div');
        if (!card || card.getAttribute('data-info-bound') === '1' || card.hasAttribute('onclick')) return;

        card.classList.add('radesign-card-clickable');
        card.setAttribute('data-info-bound', '1');
        if (!card.getAttribute('title')) {
            card.setAttribute('title', 'Klik untuk melihat rincian & penjelasan');
        }
        card.addEventListener('click', () => bukaInfoKartuMenu(id));
    });
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', inisialisasiKartuKlikSemuaMenu);
} else {
    inisialisasiKartuKlikSemuaMenu();
}

async function prosesSinkronDatabase() {
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Hanya User Admin yang berhak menyinkronkan database.', 'error');
        return;
    }
    const btn = document.getElementById('btn-sinkron-db');
    if (btn) {
        btn.disabled = true;
        btn.textContent = 'Menyinkronkan...';
    }
    try {
        const res = await panggil('sinkronDatabase', state.token);
        tampilToast(res.pesan || 'Database berhasil disinkronkan!', 'sukses');
        dataProyekCache = null;
        dataKasCache = null;
        dataModalCache = null;
        dataPajakCache = null;
        dataInvoiceCache = null;
        dataDividenCache = null;
        dataPenarikanDividenCache = null;
        dataSekutuPasifCache = null;
        dataSekutuAktifCache = null;
        dataSekutuCache = null;
        dataAsetCache = null;
        dataPersediaanCache = null;
        dataUserCache = null;
        cacheDataDashboard = null;
        try { localStorage.removeItem('cv_dash_cache'); } catch(e){}
        await muatDashboard(true);
        const lastMenu = localStorage.getItem('cv_last_menu') || 'm1-dashboard';
        bukaMenu(lastMenu);
    } catch (e) {
        // Error sudah ditangani panggil()
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = '<svg style="width:14px;height:14px;"><use href="#icon-refresh-cw"></use></svg> Sinkronkan Database';
        }
    }
}

function bukaModalArusKas() {
    bukaFormArusKas();
}

function cariGlobal(keyword) {
    const kw = (keyword || '').toLowerCase().trim();
    const activeSection = document.querySelector('.menu-section:not(.sembunyi)');
    if (!activeSection) return;
    
    // Sinkronkan input pencarian lokal jika ada di section aktif
    const localSearch = activeSection.querySelector('input[type="text"]');
    if (localSearch && localSearch.id !== 'global-search') {
        localSearch.value = keyword;
    }
    
    // Saring semua baris pada tabel di menu yang sedang aktif
    const tbody = activeSection.querySelector('tbody');
    if (tbody) {
        const baris = tbody.querySelectorAll('tr');
        baris.forEach(tr => {
            if (tr.children.length === 1 && (tr.textContent.includes('Belum ada') || tr.textContent.includes('Memuat'))) return;
            const teks = tr.textContent.toLowerCase();
            tr.style.display = teks.includes(kw) ? '' : 'none';
        });
    }
}
// ===== TREN ARUS KAS DASHBOARD (RENTANG DINAMIS) =====
let cacheDashboardKas = [];
let cacheSaldoKas = 0;
let rentangTrendKasAktif = '1T';

function parseTglKas(str) {
    if (!str) return null;
    if (str instanceof Date) return isNaN(str.getTime()) ? null : str;
    const s = String(str).trim();
    const m1 = s.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
    if (m1) return new Date(parseInt(m1[1], 10), parseInt(m1[2], 10) - 1, parseInt(m1[3], 10));
    const m2 = s.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/);
    if (m2) return new Date(parseInt(m2[3], 10), parseInt(m2[2], 10) - 1, parseInt(m2[1], 10));
    const d = new Date(s);
    return isNaN(d.getTime()) ? null : d;
}

function gantiRentangTrendKas(rentang, btnEl) {
    rentangTrendKasAktif = rentang;
    document.querySelectorAll('.btn-chart-rentang').forEach(b => {
        if (b.getAttribute('data-rentang') === rentang) {
            b.classList.add('aktif');
        } else {
            b.classList.remove('aktif');
        }
    });
    if (!cacheDashboardKas || cacheDashboardKas.length === 0) {
        muatDashboard();
    } else {
        renderGrafikTrendKas();
    }
}

function renderGrafikTrendKas() {
    const chartCanvas = document.getElementById('chart-aruskas');
    if (!chartCanvas || typeof Chart === 'undefined') return;

    const rentang = rentangTrendKasAktif || '1T';
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const namaBulanId = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const namaHariId = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

    let labels = [];
    let curveMasuk = [];
    let curveKeluar = [];
    let curveSaldo = [];
    let teksRentang = '';
    let startDtPeriode = null;

    const dataKas = Array.isArray(cacheDashboardKas) ? cacheDashboardKas : [];
    const pad2 = n => String(n).padStart(2, '0');

    // Helper penentu jenis arus kas masuk atau keluar yang toleran terhadap semua variasi label
    const cekJenisKas = (k) => {
        const j = String(k.JenisArusKas || '').toLowerCase();
        const kt = String(k.KategoriTransaksi || '').toLowerCase();
        const isMasuk = j.includes('masuk') || kt.includes('pendapatan') || kt.includes('penerimaan');
        const isKeluar = j.includes('keluar') || j.includes('belanja') || j.includes('biaya') || j.includes('beban') || kt.includes('pengeluaran') || kt.includes('biaya') || kt.includes('beban') || !isMasuk;
        return { isMasuk, isKeluar };
    };

    if (rentang === '1M') {
        teksRentang = '7 Hari Terakhir';
        startDtPeriode = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6);
        const buckets = [];
        for (let i = 6; i >= 0; i--) {
            const dt = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
            const y = dt.getFullYear();
            const m = pad2(dt.getMonth() + 1);
            const d = pad2(dt.getDate());
            const key = `${y}-${m}-${d}`;
            const label = `${namaHariId[dt.getDay()]}, ${d}/${m}`;
            buckets.push({ key, label, dt, masuk: 0, keluar: 0 });
        }

        dataKas.forEach(k => {
            const dt = parseTglKas(k.Tanggal);
            if (!dt) return;
            const key = `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
            const b = buckets.find(item => item.key === key);
            if (b) {
                const nom = Number(k.Nominal) || 0;
                const { isMasuk, isKeluar } = cekJenisKas(k);
                if (isMasuk) b.masuk += nom;
                else if (isKeluar) b.keluar += nom;
            }
        });

        labels = buckets.map(b => b.label);
        curveMasuk = buckets.map(b => b.masuk);
        curveKeluar = buckets.map(b => b.keluar);

    } else if (rentang === '1B') {
        teksRentang = '30 Hari Terakhir';
        const buckets = [];
        for (let i = 5; i >= 0; i--) {
            const startDt = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (i * 5 + 4));
            const endDt = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (i * 5));
            const label = `${pad2(endDt.getDate())} ${namaBulanId[endDt.getMonth()]}`;
            buckets.push({ startDt, endDt, label, masuk: 0, keluar: 0 });
        }
        startDtPeriode = buckets[0].startDt;

        dataKas.forEach(k => {
            const dt = parseTglKas(k.Tanggal);
            if (!dt) return;
            const t = dt.getTime();
            const b = buckets.find(item => t >= item.startDt.getTime() && t <= (item.endDt.getTime() + 86399999));
            if (b) {
                const nom = Number(k.Nominal) || 0;
                const { isMasuk, isKeluar } = cekJenisKas(k);
                if (isMasuk) b.masuk += nom;
                else if (isKeluar) b.keluar += nom;
            }
        });

        labels = buckets.map(b => b.label);
        curveMasuk = buckets.map(b => b.masuk);
        curveKeluar = buckets.map(b => b.keluar);

    } else if (rentang === '3B') {
        teksRentang = '3 Bulan Terakhir';
        const buckets = [];
        for (let i = 5; i >= 0; i--) {
            const startDt = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (i * 15 + 14));
            const endDt = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (i * 15));
            const label = `${pad2(endDt.getDate())} ${namaBulanId[endDt.getMonth()]}`;
            buckets.push({ startDt, endDt, label, masuk: 0, keluar: 0 });
        }
        startDtPeriode = buckets[0].startDt;

        dataKas.forEach(k => {
            const dt = parseTglKas(k.Tanggal);
            if (!dt) return;
            const t = dt.getTime();
            const b = buckets.find(item => t >= item.startDt.getTime() && t <= (item.endDt.getTime() + 86399999));
            if (b) {
                const nom = Number(k.Nominal) || 0;
                const { isMasuk, isKeluar } = cekJenisKas(k);
                if (isMasuk) b.masuk += nom;
                else if (isKeluar) b.keluar += nom;
            }
        });

        labels = buckets.map(b => b.label);
        curveMasuk = buckets.map(b => b.masuk);
        curveKeluar = buckets.map(b => b.keluar);

    } else {
        let tahunTarget = today.getFullYear();
        const adaDataTahunIni = dataKas.some(k => {
            const dt = parseTglKas(k.Tanggal);
            return dt && dt.getFullYear() === tahunTarget;
        });
        if (!adaDataTahunIni && dataKas.length > 0) {
            const tahunList = dataKas.map(k => {
                const dt = parseTglKas(k.Tanggal);
                return dt ? dt.getFullYear() : 0;
            }).filter(y => y > 2000);
            if (tahunList.length > 0) {
                tahunTarget = Math.max(...tahunList);
            }
        }

        teksRentang = `Tahun ${tahunTarget}`;
        startDtPeriode = new Date(tahunTarget, 0, 1);
        labels = namaBulanId;
        const masukPerBulan = new Array(12).fill(0);
        const keluarPerBulan = new Array(12).fill(0);

        dataKas.forEach(k => {
            const dt = parseTglKas(k.Tanggal);
            if (!dt) return;
            if (dt.getFullYear() === tahunTarget) {
                const m = dt.getMonth();
                if (m >= 0 && m < 12) {
                    const nom = Number(k.Nominal) || 0;
                    const { isMasuk, isKeluar } = cekJenisKas(k);
                    if (isMasuk) masukPerBulan[m] += nom;
                    else if (isKeluar) keluarPerBulan[m] += nom;
                }
            }
        });

        curveMasuk = masukPerBulan;
        curveKeluar = keluarPerBulan;
    }

    // Hitung saldo awal kas riil sebelum rentang periode terpilih
    let saldoAwalPeriode = 0;
    if (startDtPeriode) {
        dataKas.forEach(k => {
            const dt = parseTglKas(k.Tanggal);
            if (!dt) return;
            if (dt.getTime() < startDtPeriode.getTime()) {
                const nom = Number(k.Nominal) || 0;
                const { isMasuk, isKeluar } = cekJenisKas(k);
                if (isMasuk) saldoAwalPeriode += nom;
                else if (isKeluar) saldoAwalPeriode -= nom;
            }
        });
    }
    // Saldo kas riil awal tidak boleh bernilai negatif secara artifisial
    saldoAwalPeriode = Math.max(0, saldoAwalPeriode);

    const totalMasukPeriode = curveMasuk.reduce((a, b) => a + b, 0);
    const totalKeluarPeriode = curveKeluar.reduce((a, b) => a + b, 0);

    const countPoints = labels.length;
    let runningSaldo = saldoAwalPeriode;
    curveSaldo = [];
    for (let i = 0; i < countPoints; i++) {
        runningSaldo += (curveMasuk[i] - curveKeluar[i]);
        curveSaldo.push(Math.max(0, runningSaldo));
    }

    const saldoAkhirPeriode = curveSaldo.length > 0 ? curveSaldo[curveSaldo.length - 1] : saldoAwalPeriode;

    const pin = document.getElementById('curve-pin');
    if (pin) {
        pin.innerHTML = `
            <div class="pin-title">Saldo Kas: ${formatRp(saldoAkhirPeriode)}</div>
            <div class="pin-date">${teksRentang} &bull; Masuk: ${formatRp(totalMasukPeriode)} &bull; Keluar: ${formatRp(totalKeluarPeriode)}</div>
        `;
    }

    try {
        if (state.chartKas) {
            state.chartKas.destroy();
            state.chartKas = null;
        }
        const ctx = chartCanvas.getContext('2d');
        state.chartKas = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [
                    {
                        label: 'Kas Keluar',
                        data: curveKeluar,
                        borderColor: '#EF4444',
                        backgroundColor: 'rgba(239, 68, 68, 0.04)',
                        tension: 0.25,
                        cubicInterpolationMode: 'monotone',
                        borderWidth: 3,
                        pointBackgroundColor: '#EF4444',
                        pointBorderColor: '#FFFFFF',
                        pointBorderWidth: 2,
                        pointRadius: 4,
                        pointHoverRadius: 7
                    },
                    {
                        label: 'Kas Masuk',
                        data: curveMasuk,
                        borderColor: '#2563EB',
                        backgroundColor: 'rgba(37, 99, 235, 0.04)',
                        tension: 0.25,
                        cubicInterpolationMode: 'monotone',
                        borderWidth: 3,
                        pointBackgroundColor: '#2563EB',
                        pointBorderColor: '#FFFFFF',
                        pointBorderWidth: 2,
                        pointRadius: 4,
                        pointHoverRadius: 7
                    },
                    {
                        label: 'Saldo Kas',
                        data: curveSaldo,
                        borderColor: '#F59E0B',
                        backgroundColor: 'rgba(245, 158, 11, 0.04)',
                        tension: 0.25,
                        cubicInterpolationMode: 'monotone',
                        borderWidth: 3,
                        pointBackgroundColor: '#F59E0B',
                        pointBorderColor: '#FFFFFF',
                        pointBorderWidth: 2,
                        pointRadius: 4,
                        pointHoverRadius: 7
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: {
                    mode: 'index',
                    intersect: false
                },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: '#FFFFFF',
                        titleColor: '#0F172A',
                        bodyColor: '#64748B',
                        borderColor: '#E2E8F0',
                        borderWidth: 1,
                        padding: 10,
                        usePointStyle: true,
                        callbacks: {
                            label: function(c) {
                                return ' ' + c.dataset.label + ': ' + formatRp(c.parsed.y);
                            }
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        suggestedMin: 0,
                        display: false,
                        grid: { display: false }
                    },
                    x: {
                        grid: {
                            display: true,
                            color: '#F1F5F9',
                            borderDash: [3, 3]
                        },
                        ticks: {
                            color: '#94A3B8',
                            font: { family: "'Plus Jakarta Sans', sans-serif", size: 11, weight: 500 }
                        },
                        border: { display: false }
                    }
                }
            }
        });
    } catch (errChart) {
        console.warn('Gagal merender grafik arus kas:', errChart);
    }
}

// ===== AKHIR BLOK: M1_PUBLIK_DASHBOARD =====

// ===== BLOK: M6_PROYEK =====
// dataProyekCache & proyekTerpilih declared in ScriptCore

let lastProyekFetchTime = 0;
async function muatProyek(force = false) {
    const tbody = document.getElementById('tbody-proyek');
    const now = Date.now();
    if (!force && dataProyekCache && dataProyekCache.length > 0) {
        renderTabelProyek(dataProyekCache);
        if (now - lastProyekFetchTime < 30000) return;
    } else {
        if (tbody) tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4">Memuat data...</td></tr>';
    }
    try {
        const res = await panggil('getProyek', state.token);
        lastProyekFetchTime = Date.now();
        dataProyekCache = urutkanDataTerbaru(Array.isArray(res) ? res : []);
        renderTabelProyek(dataProyekCache);
    } catch (e) {
        if (tbody && (!dataProyekCache || dataProyekCache.length === 0)) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-bahaya">Gagal memuat data</td></tr>';
        }
    }
}

function saringProyek() {
    const kataKunci = (document.getElementById('cari-proyek')?.value || '').toLowerCase().trim();
    const filterStatus = (document.getElementById('filter-status-proyek')?.value || '').toLowerCase().trim();
    const filterBulan = (document.getElementById('filter-bulan-proyek')?.value || '').trim();

    const tbody = document.getElementById('tbody-proyek');
    if (tbody) {
        const baris = tbody.querySelectorAll('tr');
        baris.forEach(tr => {
            if (tr.children.length === 1 && tr.firstElementChild && tr.firstElementChild.hasAttribute('colspan')) return;
            if (tr.classList.contains('baris-total') || tr.classList.contains('paging-summary-row')) return;
            
            const teksBaris = tr.textContent.toLowerCase();
            const statusTd = tr.children[4] ? tr.children[4].textContent.toLowerCase() : '';
            const tglProyek = tr.getAttribute('data-tgl') || '';
            const keyBulan = ambilBulanTahunDariTanggal(tglProyek);

            let cocokStatus = true;
            if (filterStatus === 'landing page' || filterStatus.includes('landing')) {
                cocokStatus = !!tr.querySelector('.btn-star-proyek.aktif') || teksBaris.includes('landing page');
            } else if (filterStatus) {
                cocokStatus = statusTd.includes(filterStatus);
            }

            const cocokCari = !kataKunci || teksBaris.includes(kataKunci);
            const cocokBulan = !filterBulan || keyBulan === filterBulan;

            if (cocokCari && cocokStatus && cocokBulan) {
                tr.classList.remove('paging-filtered-out');
            } else {
                tr.classList.add('paging-filtered-out');
            }
        });
        if (typeof perbaruiPagingTabel === 'function') {
            perbaruiPagingTabel('tabel-proyek', true);
        }
    }

    perbaruiKartuRingkasanProyek();
}

function perbaruiKartuRingkasanProyek() {
    const kataKunci = (document.getElementById('cari-proyek')?.value || '').toLowerCase().trim();
    const filterStatus = (document.getElementById('filter-status-proyek')?.value || '').toLowerCase().trim();
    const filterBulan = (document.getElementById('filter-bulan-proyek')?.value || '').trim();

    const list = (dataProyekCache || []).filter(p => {
        const isFeatured = p.TampilLandingPage === true || p.TampilLandingPage === 'true' || p.TampilLandingPage === 'Ya' || p.Bintang === true || p.Bintang === 'Ya';
        const st = (p.Status || '').toLowerCase();
        let cocokStatus = true;
        if (filterStatus === 'landing page' || filterStatus.includes('landing')) {
            cocokStatus = isFeatured;
        } else if (filterStatus) {
            cocokStatus = st.includes(filterStatus);
        }

        const teks = `${p.NamaProyek || ''} ${p.Klien || ''} ${p.Status || ''}`.toLowerCase();
        const cocokCari = !kataKunci || teks.includes(kataKunci);
        
        const tglKey = ambilBulanTahunDariTanggal(p.TanggalMulai || p.TanggalKontrak || p.TanggalSelesai || p.Dibuat);
        const cocokBulan = !filterBulan || tglKey === filterBulan;

        return cocokStatus && cocokCari && cocokBulan;
    });

    let totNilaiKontrak = 0;
    let totPengeluaran = 0;
    let totKasMasukRiil = 0;
    let countBelanja = 0;
    let countAktif = 0;

    list.forEach(p => {
        if (p.Status !== 'Dibatalkan') {
            totNilaiKontrak += Number(p.NilaiKontrak) || 0;
            totPengeluaran += Number(p.TotalBelanja) || 0;
            totKasMasukRiil += Number(p.KasMasuk) || 0;
            countBelanja += Number(p.JumlahTransaksiBelanja) || 0;
            countAktif++;
        }
    });

    // Sisa Kas Riil Proyek murni dihitung dari Kas Masuk Riil yang sudah diterima dikurangi Belanja Proyek
    const sisaKas = totKasMasukRiil - totPengeluaran;

    // Card 1: Menampilkan Kas Masuk Riil dari Proyek
    const elPenerimaan = document.getElementById('proyek-tot-penerimaan');
    if (elPenerimaan) elPenerimaan.textContent = formatRp(totKasMasukRiil);

    const elSubPenerimaan = document.getElementById('proyek-sub-penerimaan');
    if (elSubPenerimaan) {
        elSubPenerimaan.textContent = 'Kas Riil Diterima dari Proyek';
    }

    const elCountAktif = document.getElementById('proyek-count-aktif');
    if (elCountAktif) {
        const labelFilter = filterStatus ? ` (${filterStatus})` : '';
        elCountAktif.textContent = formatRp(totNilaiKontrak) + ' (' + countAktif + ' Proyek' + labelFilter + ')';
    }

    const elPengeluaran = document.getElementById('proyek-tot-pengeluaran');
    if (elPengeluaran) elPengeluaran.textContent = formatRp(totPengeluaran);

    const elCountBelanja = document.getElementById('proyek-count-belanja');
    if (elCountBelanja) elCountBelanja.textContent = countBelanja + ' Transaksi Belanja';

    const elSisaKas = document.getElementById('proyek-sisa-kas');
    if (elSisaKas) {
        elSisaKas.textContent = formatRp(sisaKas);
        elSisaKas.style.color = sisaKas >= 0 ? '#059669' : '#DC2626';
    }

    const elSubSisa = document.getElementById('proyek-sub-sisa');
    if (elSubSisa) {
        if (sisaKas >= 0) {
            elSubSisa.className = 'stat-trend up';
            elSubSisa.textContent = 'Surplus / Sisa Anggaran Kas';
        } else {
            elSubSisa.className = 'stat-trend down';
            elSubSisa.textContent = 'Defisit / Belanja Melebihi Kontrak';
        }
    }

    const elStripSisa = document.getElementById('proyek-strip-sisa');
    if (elStripSisa) {
        elStripSisa.textContent = sisaKas >= 0 ? 'Surplus Kas' : 'Defisit Kas';
        elStripSisa.style.color = sisaKas >= 0 ? '#059669' : '#DC2626';
    }
}

function renderTabelProyek(data) {
    const tbody = document.getElementById('tbody-proyek');
    if (!tbody) return;

    if (typeof perbaruiOpsiFilterBulan === 'function') {
        const tglList = (dataProyekCache || []).map(p => p.TanggalMulai || p.TanggalKontrak || p.TanggalSelesai || p.Dibuat);
        perbaruiOpsiFilterBulan('filter-bulan-proyek', tglList);
    }

    if (!data || data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-redup">Belum ada data proyek.</td></tr>';
        perbaruiKartuRingkasanProyek();
        perbaruiPagingTabel('tabel-proyek');
        return;
    }
    
    tbody.innerHTML = data.map(p => {
        const isFeatured = p.TampilLandingPage === true || p.TampilLandingPage === 'true' || p.TampilLandingPage === 'Ya' || p.Bintang === true || p.Bintang === 'Ya';
        const tglProyek = p.TanggalMulai || p.TanggalKontrak || p.TanggalSelesai || p.Dibuat || '';
        return `
        <tr data-tgl="${esc(tglProyek)}">
            <td data-label="Landing Page" class="text-center" style="vertical-align: middle;">
                <button type="button" class="btn-star-proyek ${isFeatured ? 'aktif' : ''}" onclick="toggleBintangLandingProyek('${p.ID}')" title="${isFeatured ? 'Ditampilkan di Landing Page (Klik untuk hapus bintang)' : 'Klik untuk tampilkan di Landing Page'}">
                    ${isFeatured ? '⭐' : '☆'}
                </button>
            </td>
            <td data-label="Nama Proyek">
                <div class="flex-center gap-2" style="justify-content: flex-start;">
                    ${p.FotoProyek ? `
                        <img src="${escUrl(p.FotoProyek)}" alt="Foto" style="width: 38px; height: 38px; border-radius: 8px; object-fit: cover; border: 1px solid #E2E8F0; flex-shrink: 0;" title="Foto Proyek">
                    ` : `
                        <div style="width: 38px; height: 38px; border-radius: 8px; background: #F1F5F9; color: #64748B; display: flex; align-items: center; justify-content: center; font-size: 16px; flex-shrink: 0;" title="Belum ada foto">
                            📁
                        </div>
                    `}
                    <div>
                        <a href="javascript:void(0)" onclick="bukaDetailProyek('${p.ID}')" class="font-bold text-utama hover-underline" style="cursor: pointer; display: inline-flex; align-items: center; gap: 4px;" title="Klik untuk melihat detail proyek & input belanja harian">
                            ${esc(p.NamaProyek)}
                            <svg style="width: 14px; height: 14px; stroke: currentColor;"><use href="#icon-more"></use></svg>
                        </a>
                        ${isFeatured ? '<span class="badge badge-kuning text-xs" style="margin-left: 6px; font-size: 10px; padding: 1px 6px;">⭐ Landing Page</span>' : ''}
                    </div>
                </div>
            </td>
            <td data-label="Klien">${esc(p.Klien)}</td>
            <td data-label="Nilai Kontrak" class="text-right font-bold text-utama">${formatRp(p.NilaiKontrak)}</td>
            <td data-label="Status">
                <span class="badge ${p.Status === 'Berjalan' ? 'badge-biru' : (p.Status === 'Lunas' ? 'badge-sukses' : (p.Status === 'Selesai' ? 'badge-peringatan' : 'bg-abu text-redup'))}">${esc(p.Status)}</span>
            </td>
            <td data-label="Aksi" class="text-right">
                <div class="tabel-aksi">
                    <button type="button" class="btn-aksi-tabel btn-aksi-lihat" onclick="bukaDetailProyek('${p.ID}')" title="Detail & Belanja Proyek" aria-label="Detail & Belanja">
                        <svg><use href="#icon-eye"></use></svg>
                    </button>
                    <button type="button" class="btn-aksi-tabel btn-aksi-edit admin-only" onclick='bukaFormProyek(${JSON.stringify(p).replace(/'/g, "&#39;")})' title="Ubah Proyek" aria-label="Ubah Proyek">
                        <svg><use href="#icon-edit"></use></svg>
                    </button>
                    <button type="button" class="btn-aksi-tabel btn-aksi-hapus admin-only" onclick="siapkanHapus('Proyek', '${p.ID}')" title="Hapus Proyek" aria-label="Hapus Proyek">
                        <svg><use href="#icon-trash"></use></svg>
                    </button>
                </div>
            </td>
        </tr>
        `;
    }).join('');
    aturRoleTampilan();
    perbaruiKartuRingkasanProyek();
    perbaruiPagingTabel('tabel-proyek');
}

async function toggleBintangLandingProyek(idProyek) {
    if (state.role !== 'User Admin' && state.role !== 'Admin Utama') {
        tampilToast('Hanya User Admin yang dapat mengatur proyek landing page', 'error');
        return;
    }
    const p = (dataProyekCache || []).find(x => x.ID === idProyek);
    if (!p) return;

    const cur = p.TampilLandingPage === true || p.TampilLandingPage === 'true' || p.TampilLandingPage === 'Ya' || p.Bintang === true || p.Bintang === 'Ya';
    const statusBaru = !cur;

    // Optimistic UI update
    p.TampilLandingPage = statusBaru ? 'Ya' : 'Tidak';
    renderTabelProyek(dataProyekCache);

    try {
        await panggil('toggleBintangLandingProyek', state.token, idProyek);
        if (statusBaru) {
            tampilToast(`Proyek "${p.NamaProyek}" sekarang ditampilkan di Landing Page ⭐`, 'sukses');
        } else {
            tampilToast(`Proyek "${p.NamaProyek}" dihapus dari Landing Page`, 'info');
        }
    } catch (err) {
        p.TampilLandingPage = cur ? 'Ya' : 'Tidak';
        renderTabelProyek(dataProyekCache);
        tampilToast('Gagal mengubah status landing page: ' + (err.message || err), 'error');
    }
}

async function toggleBintangDariDetail() {
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Hanya User Admin yang dapat mengatur proyek landing page.', 'error');
        return;
    }
    if (!proyekTerpilih) return;
    await toggleBintangLandingProyek(proyekTerpilih.ID);
    bukaDetailProyek(proyekTerpilih.ID);
}

// dataBelanjaProyekCache declared in ScriptCore

async function bukaDetailProyek(idProyek) {
    proyekTerpilih = (dataProyekCache || []).find(p => p.ID === idProyek);
    if (!proyekTerpilih) {
        try {
            const pList = await panggil('getProyek', state.token);
            if (Array.isArray(pList)) {
                dataProyekCache = urutkanDataTerbaru(pList, 'TanggalMulai');
                proyekTerpilih = (dataProyekCache || []).find(p => p.ID === idProyek);
            }
        } catch (e) {}
    }
    if (!proyekTerpilih) {
        tampilToast('Data proyek tidak ditemukan', 'error');
        return;
    }

    if (!dataSekutuPasifCache || dataSekutuPasifCache.length === 0) {
        panggil('getSekutuPasif', state.token).then(res => { if(Array.isArray(res)) dataSekutuPasifCache = res; }).catch(()=>{});
    }
    if (!dataSekutuAktifCache || dataSekutuAktifCache.length === 0) {
        panggil('getSekutuAktif', state.token).then(res => { if(Array.isArray(res)) dataSekutuAktifCache = res; }).catch(()=>{});
    }
    if (!dataSekutuCache || dataSekutuCache.length === 0) {
        panggil('getSemuaSekutu', state.token).then(res => { if(Array.isArray(res)) dataSekutuCache = res; }).catch(()=>{});
    }

    // Informasi Ringkasan Proyek
    document.getElementById('detail-proyek-nama').textContent = proyekTerpilih.NamaProyek;
    document.getElementById('detail-proyek-klien-sub').textContent = 'Klien: ' + (proyekTerpilih.Klien || '-');
    const badgeStatus = document.getElementById('detail-proyek-status-badge');
    badgeStatus.textContent = proyekTerpilih.Status;
    badgeStatus.className = 'badge ' + (proyekTerpilih.Status === 'Berjalan' ? 'badge-biru' : (proyekTerpilih.Status === 'Lunas' ? 'badge-sukses' : (proyekTerpilih.Status === 'Selesai' ? 'badge-peringatan' : 'bg-abu text-redup')));

    // Update status landing page di modal detail
    const isFeatured = proyekTerpilih && (proyekTerpilih.TampilLandingPage === true || proyekTerpilih.TampilLandingPage === 'true' || proyekTerpilih.TampilLandingPage === 'Ya' || proyekTerpilih.Bintang === true || proyekTerpilih.Bintang === 'Ya');
    const elLandingBadge = document.getElementById('detail-proyek-landing-badge');
    if (elLandingBadge) {
        if (isFeatured) elLandingBadge.classList.remove('sembunyi');
        else elLandingBadge.classList.add('sembunyi');
    }
    const starIcon = document.getElementById('detail-star-icon');
    const starText = document.getElementById('detail-star-text');
    if (starIcon) starIcon.textContent = isFeatured ? '⭐' : '☆';
    if (starText) starText.textContent = isFeatured ? 'Tampil di Landing' : 'Tampilkan di Landing';
    const elDetailBtn = document.getElementById('detail-btn-toggle-landing');
    if (elDetailBtn) {
        if (isFeatured) {
            elDetailBtn.style.borderColor = '#F59E0B';
            elDetailBtn.style.color = '#B45309';
            elDetailBtn.style.background = '#FFFBEB';
        } else {
            elDetailBtn.style.borderColor = '';
            elDetailBtn.style.color = '';
            elDetailBtn.style.background = '';
        }
    }
    
    // Tampilkan banner invoice otomatis jika proyek berstatus Selesai atau Lunas
    const elBanner = document.getElementById('detail-proyek-invoice-banner');
    if (elBanner) {
        if (proyekTerpilih.Status === 'Selesai' || proyekTerpilih.Status === 'Lunas') elBanner.classList.remove('sembunyi');
        else elBanner.classList.add('sembunyi');
    }

    // Tampilkan foto dokumentasi proyek di modal detail
    const elFotoBox = document.getElementById('detail-proyek-foto-box');
    const elFotoImg = document.getElementById('detail-proyek-foto-img');
    const elNoFoto = document.getElementById('detail-proyek-no-foto-box');
    if (proyekTerpilih && proyekTerpilih.FotoProyek && String(proyekTerpilih.FotoProyek).trim().length > 0) {
        if (elFotoImg) elFotoImg.src = proyekTerpilih.FotoProyek;
        if (elFotoBox) elFotoBox.classList.remove('sembunyi');
        if (elNoFoto) elNoFoto.classList.add('sembunyi');
    } else {
        if (elFotoBox) elFotoBox.classList.add('sembunyi');
        if (elNoFoto) elNoFoto.classList.remove('sembunyi');
    }

    document.getElementById('detail-proyek-nilai').textContent = formatRp(proyekTerpilih.NilaiKontrak);
    document.getElementById('belanja-proyek-id').value = proyekTerpilih.ID;

    // Reset Form Input Belanja
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('belanja-tgl').value = today;
    document.getElementById('belanja-nominal').value = '';
    document.getElementById('belanja-keterangan').value = '';
    document.getElementById('belanja-proyek-id').value = proyekTerpilih.ID;

    // Buka Modal seketika
    bukaModal('modal-detail-proyek');
    aturRoleTampilan();

    // Ambil daftar belanja khusus proyek dari server (tidak membaca Arus Kas)
    document.getElementById('tbody-belanja-proyek').innerHTML = '<tr><td colspan="5" class="text-center py-4">Memuat catatan belanja proyek...</td></tr>';
    try {
        const res = await panggil('getBelanjaProyek', state.token, proyekTerpilih.ID);
        dataBelanjaProyekCache = urutkanDataTerbaru(Array.isArray(res) ? res : [], 'Tanggal');
        
        // Muat opsi barang persediaan jika belum ada di cache
        muatOpsiPersediaanBelanja();

        renderBelanjaProyek(proyekTerpilih.ID);
    } catch (e) {
        document.getElementById('tbody-belanja-proyek').innerHTML = '<tr><td colspan="7" class="text-center py-4 text-bahaya">Gagal memuat catatan belanja</td></tr>';
    }
}

async function muatOpsiPersediaanBelanja(force = false) {
    const sel = document.getElementById('belanja-pilih-persediaan');
    if (!sel) return;
    try {
        const perluFetch = force || (typeof lastPersediaanFetchTime !== 'undefined' && lastPersediaanFetchTime === 0) || !dataPersediaanCache || dataPersediaanCache.length === 0;
        if (perluFetch) {
            const res = await panggil('getPersediaan', state.token);
            if (typeof lastPersediaanFetchTime !== 'undefined') lastPersediaanFetchTime = Date.now();
            dataPersediaanCache = urutkanDataTerbaru(Array.isArray(res) ? res : [], 'TanggalMasuk');
        }
        sel.innerHTML = '<option value="">-- Pilih Barang dari Gudang Persediaan --</option>';
        (dataPersediaanCache || []).forEach(p => {
            const jml = Number(p.Jumlah) || 0;
            const hrg = Number(p.HargaSatuan) || 0;
            const dis = jml <= 0 ? 'disabled' : '';
            sel.innerHTML += `<option value="${p.ID}" data-harga="${hrg}" data-stok="${jml}" data-satuan="${esc(p.Satuan || 'Unit')}" data-nama="${esc(p.NamaBarang || '')}" data-kategori="${esc(p.KategoriPersediaan || '')}" ${dis}>
                ${esc(p.NamaBarang)} (Sisa: ${jml} ${esc(p.Satuan || 'Unit')} | @${formatRp(hrg)})
            </option>`;
        });
    } catch(e) {
        console.warn("Gagal muat opsi persediaan belanja:", e);
    }
}

function ubahSumberBelanjaProyek() {
    const isPersediaan = document.getElementById('sumber-persediaan')?.checked;
    const box = document.getElementById('box-ambil-persediaan');
    const inputKat = document.getElementById('belanja-item');
    const inputKet = document.getElementById('belanja-keterangan');
    const inputHarga = document.getElementById('belanja-harga-satuan');

    if (box) {
        if (isPersediaan) {
            box.classList.remove('sembunyi');
            muatOpsiPersediaanBelanja();
        } else {
            box.classList.add('sembunyi');
            document.getElementById('belanja-pilih-persediaan').value = '';
            document.getElementById('info-stok-persediaan').textContent = '';
            if (inputHarga) inputHarga.readOnly = false;
        }
    }
}

function pilihBarangPersediaanBelanja() {
    const sel = document.getElementById('belanja-pilih-persediaan');
    const info = document.getElementById('info-stok-persediaan');
    const inputKat = document.getElementById('belanja-item');
    const inputKet = document.getElementById('belanja-keterangan');
    const inputHarga = document.getElementById('belanja-harga-satuan');
    const inputQty = document.getElementById('belanja-qty');

    if (!sel || !sel.value) {
        if (info) info.textContent = '';
        if (inputHarga) inputHarga.readOnly = false;
        return;
    }

    const opt = sel.options[sel.selectedIndex];
    const harga = Number(opt.getAttribute('data-harga')) || 0;
    const stok = Number(opt.getAttribute('data-stok')) || 0;
    const satuan = opt.getAttribute('data-satuan') || 'Unit';
    const nama = opt.getAttribute('data-nama') || '';
    const kat = opt.getAttribute('data-kategori') || 'Material Proyek';

    if (info) {
        info.textContent = `📦 Stok Tersedia: ${stok} ${satuan} | Harga Pokok: ${formatRp(harga)}/${satuan}`;
    }

    if (inputHarga) {
        inputHarga.value = typeof formatAngkaInput === 'function' ? formatAngkaInput(harga) : harga;
        inputHarga.readOnly = true;
    }
    if (inputKet && (!inputKet.value || inputKet.value.trim() === '')) {
        inputKet.value = `Pengambilan Persediaan: ${nama} (${satuan})`;
    }
    if (inputKat && kat) {
        // Cari option yang sesuai atau biarkan
        inputKat.value = kat;
    }
    if (inputQty && (!inputQty.value || Number(inputQty.value) < 1)) {
        inputQty.value = 1;
    }

    hitungTotalBelanjaProyek();
}

function hitungTotalBelanjaProyek() {
    const qty = parseNominal(document.getElementById('belanja-qty')?.value);
    const harga = parseNominal(document.getElementById('belanja-harga-satuan')?.value);
    const total = qty * harga;
    const elNom = document.getElementById('belanja-nominal');
    if (elNom) {
        if (total > 0) {
            elNom.value = typeof formatAngkaInput === 'function'
                ? formatAngkaInput(total)
                : (Number.isInteger(total) ? total : total.toFixed(2).replace(/\.?0+$/, ''));
        }
    }
}

function renderBelanjaProyek(idProyek) {
    const tbody = document.getElementById('tbody-belanja-proyek');
    if (!tbody) return;
    
    // Filter catatan belanja khusus proyek dari cache lokal DataBelanjaProyek
    const belanja = (dataBelanjaProyekCache || []).filter(b => b.IDProyek === idProyek);
    
    let totalBelanja = 0;
    belanja.forEach(b => {
        totalBelanja += Number(b.Nominal || 0);
    });

    const nilaiKontrak = Number(proyekTerpilih ? proyekTerpilih.NilaiKontrak : 0);
    const labaProyek = nilaiKontrak - totalBelanja;

    document.getElementById('detail-proyek-total-belanja').textContent = formatRp(totalBelanja);
    const elSisa = document.getElementById('detail-proyek-sisa-anggaran');
    elSisa.textContent = formatRp(labaProyek);
    elSisa.className = 'font-bold text-lg ' + (labaProyek >= 0 ? 'text-sukses' : 'text-bahaya');
    document.getElementById('detail-proyek-jumlah-transaksi').textContent = belanja.length + ' Transaksi';

    // Update Banner Dividen Proyek Otomatis jika berstatus Lunas
    const divBox = document.getElementById('detail-proyek-dividen-box');
    if (divBox) {
        if (proyekTerpilih && proyekTerpilih.Status === 'Lunas' && labaProyek > 0) {
            const pajak11 = Math.round(labaProyek * 0.11);
            const labaBersih = Math.max(0, labaProyek - pajak11);
            const pasif30 = Math.round(labaBersih * 0.30);
            const op20 = Math.round(labaBersih * 0.20);
            const aktif50 = Math.round(labaBersih * 0.50);

            divBox.classList.remove('sembunyi');
            const elLabaBersihBadge = document.getElementById('detail-proyek-laba-bersih-badge');
            if (elLabaBersihBadge) {
                elLabaBersihBadge.textContent = 'Pajak (11%): ' + formatRp(pajak11) + ' | Laba Bersih: ' + formatRp(labaBersih);
            }
            const elPasif = document.getElementById('detail-proyek-div-pasif');
            if (elPasif) elPasif.textContent = formatRp(pasif30);
            const elOp = document.getElementById('detail-proyek-div-operasional');
            if (elOp) elOp.textContent = formatRp(op20);
            const elAktif = document.getElementById('detail-proyek-div-aktif');
            if (elAktif) elAktif.textContent = formatRp(aktif50);

            let rincianArr = [];
            rincianArr.push('🏢 <strong>Cadangan Operasional CV (20%):</strong> ' + formatRp(op20));

            const listPasif = (dataSekutuPasifCache || []).length > 0 ? dataSekutuPasifCache : (dataSekutuCache || []).filter(s => (s.Kelompok || s.JenisSekutu || '').includes('Pasif'));
            if (listPasif.length > 0) {
                const pasifText = listPasif.map(s => {
                    const nom = Math.round(pasif30 * (Number(s.PersentaseBagiHasil || 0) / 100));
                    return `${s.NamaSekutu} (${(Number(s.PersentaseBagiHasil || 0) * 0.30).toFixed(1)}%): ${formatRp(nom)}`;
                }).join('; ');
                rincianArr.push('👥 <strong>Sekutu Pasif (30%):</strong> ' + pasifText);
            }

            const listAktif = (dataSekutuAktifCache || []).length > 0 ? dataSekutuAktifCache : (dataSekutuCache || []).filter(s => (s.Kelompok || s.JenisSekutu || '').includes('Aktif'));
            if (listAktif.length > 0) {
                const aktifText = listAktif.map(s => {
                    const nom = Math.round(aktif50 * (Number(s.PersentaseBagiHasil || 0) / 100));
                    return `${s.NamaSekutu} (${(Number(s.PersentaseBagiHasil || 0) * 0.50).toFixed(1)}%): ${formatRp(nom)}`;
                }).join('; ');
                rincianArr.push('💼 <strong>Sekutu Aktif (50%):</strong> ' + aktifText);
            }

            const elRincian = document.getElementById('detail-proyek-dividen-rincian');
            if (elRincian) elRincian.innerHTML = rincianArr.join('<br>');
        } else {
            divBox.classList.add('sembunyi');
        }
    }

    if (belanja.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center py-4 text-redup">Belum ada catatan belanja khusus untuk proyek ini.</td></tr>';
        perbaruiPagingTabel('tabel-belanja-proyek');
        return;
    }

    // Urutkan transaksi dari tanggal terbaru
    const urutBelanja = [...belanja].sort((a, b) => new Date(b.Tanggal) - new Date(a.Tanggal));

    tbody.innerHTML = urutBelanja.map(b => {
        const rawKet = b.Keterangan || b.Uraian || b.Deskripsi || '';
        const isFromPersediaan = b.SumberBarang === 'persediaan' || rawKet.includes('[SUMBER:PERSEDIAAN]') || rawKet.includes('[PERSEDIAAN:');
        let tampilanKet = rawKet
            .replace(/\[KAS:[^\]]+\]/g, '')
            .replace(/\[BELANJA:[^\]]+\]/g, '')
            .replace(/\[PROYEK:[^\]]+\]/g, '')
            .replace(/\[SUMBER:[^\]]+\]/g, '')
            .replace(/\[PERSEDIAAN:[^\]]+\]/g, '')
            .trim();
        if (!tampilanKet || tampilanKet === '-') tampilanKet = 'Operasional Proyek';
        let tampilanKat = b.KategoriKebutuhan || b.KategoriItem || b.Kategori || b.Kebutuhan || '';
        if (!tampilanKat || tampilanKat === '-') tampilanKat = 'Material Proyek';

        const badgeSumber = isFromPersediaan
            ? '<span class="badge" style="background: #FEF3C7; color: #92400E; font-size: 10px; font-weight: 700; border: 1px solid #FCD34D;">📦 Dari Persediaan</span>'
            : '<span class="badge" style="background: #ECFDF5; color: #065F46; font-size: 10px; font-weight: 700; border: 1px solid #A7F3D0;">💵 Belanja Kas</span>';

        const jml = Number(b.Jumlah) || (Number(b.Qty) || 1);
        const hargaSatuan = Number(b.HargaSatuan) || (jml > 0 ? Math.round(Number(b.Nominal || 0) / jml) : Number(b.Nominal || 0));

        return `
        <tr>
            <td data-label="Tanggal"><div class="font-bold">${esc(b.Tanggal)}</div></td>
            <td data-label="Kebutuhan">
                <span class="badge bg-abu text-hitam">${esc(tampilanKat)}</span>
                <div class="mt-1">${badgeSumber}</div>
            </td>
            <td data-label="Keterangan / Barang">
                <div class="font-bold">${esc(tampilanKet)}</div>
                ${isFromPersediaan ? '<small class="text-redup">Stok terpotong di gudang persediaan & bebas arus kas</small>' : ''}
            </td>
            <td data-label="Qty" class="text-center font-bold">${jml}</td>
            <td data-label="Harga Satuan" class="text-right">${formatRp(hargaSatuan)}</td>
            <td data-label="Total Nominal" class="text-right font-bold text-bahaya">${formatRp(b.Nominal)}</td>
            <td data-label="Aksi" class="tabel-aksi admin-only text-right">
                <div class="tabel-aksi">
                    <button type="button" class="btn-aksi-tabel btn-aksi-hapus" onclick="hapusBelanjaProyek('${b.ID}')" title="Hapus catatan belanja proyek" aria-label="Hapus Belanja">
                        <svg><use href="#icon-trash"></use></svg>
                    </button>
                </div>
            </td>
        </tr>
        `;
    }).join('');
    aturRoleTampilan();
    perbaruiPagingTabel('tabel-belanja-proyek');
}

async function simpanBelanjaHarianProyek(e) {
    e.preventDefault();
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Hanya User Admin yang berhak mencatat belanja proyek.', 'error');
        return;
    }
    const btn = document.getElementById('btn-simpan-belanja-proyek');
    btn.disabled = true;
    btn.textContent = 'Menyimpan Belanja...';

    const idProyek = document.getElementById('belanja-proyek-id').value;
    const tgl = document.getElementById('belanja-tgl').value;
    const item = document.getElementById('belanja-item').value;
    const nominal = parseNominal(document.getElementById('belanja-nominal').value);
    const keterangan = document.getElementById('belanja-keterangan').value;
    const isAmbilPersediaan = document.getElementById('sumber-persediaan')?.checked;
    const idPersediaan = isAmbilPersediaan ? document.getElementById('belanja-pilih-persediaan')?.value : '';
    const qty = parseNominal(document.getElementById('belanja-qty')?.value) || 1;
    const rawHargaSatuan = parseNominal(document.getElementById('belanja-harga-satuan')?.value);
    const hargaSatuan = rawHargaSatuan > 0 ? rawHargaSatuan : (qty > 0 ? Number((nominal / qty).toFixed(2)) : nominal);

    if (isAmbilPersediaan && !idPersediaan) {
        tampilToast('Silakan pilih barang yang diambil dari persediaan gudang', 'error');
        btn.disabled = false;
        btn.textContent = '+ Catat Belanja Proyek';
        return;
    }

    const data = {
        IDProyek: idProyek,
        Tanggal: tgl,
        KategoriKebutuhan: item,
        Nominal: nominal,
        Jumlah: qty,
        HargaSatuan: hargaSatuan,
        Keterangan: keterangan,
        SumberBarang: isAmbilPersediaan ? 'persediaan' : 'kas',
        IDPersediaan: idPersediaan
    };

    try {
        await panggil('simpanBelanjaProyek', state.token, data);
        
        const resBelanja = await panggil('getBelanjaProyek', state.token, idProyek);
        dataBelanjaProyekCache = urutkanDataTerbaru(Array.isArray(resBelanja) ? resBelanja : [], 'Tanggal');

        renderBelanjaProyek(idProyek);

        // Bersihkan form belanja
        document.getElementById('belanja-nominal').value = '';
        document.getElementById('belanja-keterangan').value = '';
        document.getElementById('belanja-qty').value = '1';
        document.getElementById('belanja-harga-satuan').value = '';
        if (document.getElementById('sumber-kas')) {
            document.getElementById('sumber-kas').checked = true;
            ubahSumberBelanjaProyek();
        }

        tampilToast(isAmbilPersediaan ? 'Barang berhasil diambil dari persediaan (stok terpotong, tanpa arus kas)' : 'Belanja khusus proyek berhasil dicatat', 'sukses');

        // Segarkan data proyek, persediaan, arus kas, dashboard, dan modul terkait
        await muatProyek(true);
        if (typeof segarkanSemuaCacheDanTampilan === 'function') {
            segarkanSemuaCacheDanTampilan('BelanjaProyek');
        }
        if (isAmbilPersediaan && typeof muatPersediaan === 'function') {
            muatPersediaan(true);
        }
    } catch (err) {
    } finally {
        btn.disabled = false;
        btn.textContent = '+ Catat Belanja Proyek';
    }
}

function hapusBelanjaProyek(idBelanja) {
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Hanya User Admin yang berhak menghapus belanja proyek.', 'error');
        return;
    }
    bukaKonfirmasiKustom({
        judul: 'Hapus Belanja Proyek',
        pesan: 'Apakah Anda yakin ingin menghapus catatan belanja khusus proyek ini? Data belanja akan dihapus dan laba proyek akan dihitung ulang.',
        tipe: 'bahaya',
        teksYa: 'Hapus Belanja',
        aksiYa: async () => {
            try {
                await panggil('hapusBelanjaProyekBackend', state.token, idBelanja);
                tampilToast('Catatan belanja proyek berhasil dihapus', 'sukses');
                
                if (proyekTerpilih) {
                    const resBelanja = await panggil('getBelanjaProyek', state.token, proyekTerpilih.ID);
                    dataBelanjaProyekCache = urutkanDataTerbaru(Array.isArray(resBelanja) ? resBelanja : [], 'Tanggal');
                    renderBelanjaProyek(proyekTerpilih.ID);
                }
                
                await muatProyek(true);
                if (typeof segarkanSemuaCacheDanTampilan === 'function') {
                    segarkanSemuaCacheDanTampilan('BelanjaProyek');
                }
            } catch (err) {
                console.error("Gagal hapus belanja proyek:", err);
                tampilToast('Gagal menghapus catatan belanja: ' + err.message, 'error');
            }
        }
    });
}

function lihatInvoiceProyek() {
    tutupModal('modal-detail-proyek');
    const navInv = document.querySelector('a[onclick*="m9-invoice"]');
    bukaMenu('m9-invoice', navInv);
}

function saringTabel(tabelId, inputCariId, selectFilterId, filterColIndex) {
    const inputCari = document.getElementById(inputCariId);
    const kataKunci = inputCari ? inputCari.value.toLowerCase().trim() : "";
    const filterSelect = selectFilterId ? document.getElementById(selectFilterId) : null;
    const filterStatus = filterSelect ? filterSelect.value.toLowerCase().trim() : "";
    const tbody = document.querySelector(`#${tabelId} tbody`);
    if (!tbody) return;
    const baris = tbody.querySelectorAll('tr');

    baris.forEach(tr => {
        if (tr.children.length === 1 && tr.firstElementChild && tr.firstElementChild.hasAttribute('colspan')) return; // Skip "Empty state" row
        if (tr.classList.contains('baris-total') || tr.classList.contains('paging-summary-row')) return;
        const teksBaris = tr.textContent.toLowerCase();
        
        let cocokFilter = false;
        if (filterStatus === "") {
            cocokFilter = true;
        } else if (filterStatus === 'landing page' || filterStatus.includes('landing')) {
            const hasStar = !!tr.querySelector('.btn-star-proyek.aktif') || teksBaris.includes('landing page');
            cocokFilter = hasStar;
        } else {
            const selStatus = (filterColIndex !== undefined && tr.children[filterColIndex]) ? tr.children[filterColIndex].textContent.toLowerCase() : "";
            cocokFilter = selStatus.includes(filterStatus);
        }
        
        const cocokCari = !kataKunci || teksBaris.includes(kataKunci);
        
        if (cocokCari && cocokFilter) {
            tr.classList.remove('paging-filtered-out');
        } else {
            tr.classList.add('paging-filtered-out');
        }
    });

    if (typeof perbaruiPagingTabel === 'function') {
        perbaruiPagingTabel(tabelId, true);
    }
    if (tabelId === 'tabel-proyek' && typeof perbaruiKartuRingkasanProyek === 'function') {
        perbaruiKartuRingkasanProyek();
    }
}

function aturFotoProyekForm(fotoData) {
    const hiddenInput = document.getElementById('proyek-foto-data');
    const urlInput = document.getElementById('proyek-foto-url');
    const previewBox = document.getElementById('proyek-foto-preview-box');
    const previewImg = document.getElementById('proyek-foto-preview-img');
    const uploadPrompt = document.getElementById('proyek-foto-upload-prompt');
    const fileInput = document.getElementById('proyek-foto-file');
    const kameraInput = document.getElementById('proyek-foto-kamera');

    if (fileInput) fileInput.value = '';
    if (kameraInput) kameraInput.value = '';
    if (hiddenInput) hiddenInput.value = fotoData || '';
    if (urlInput) urlInput.value = (fotoData && fotoData.startsWith('http')) ? fotoData : '';

    if (fotoData && String(fotoData).trim().length > 0) {
        if (previewImg) previewImg.src = fotoData;
        if (previewBox) previewBox.classList.remove('sembunyi');
        if (uploadPrompt) uploadPrompt.classList.add('sembunyi');
    } else {
        if (previewImg) previewImg.src = '';
        if (previewBox) previewBox.classList.add('sembunyi');
        if (uploadPrompt) uploadPrompt.classList.remove('sembunyi');
    }
}

function hapusFotoProyek() {
    aturFotoProyekForm('');
    tampilToast('Foto proyek telah dihapus dari formulir', 'info');
}

async function handlePilihFotoProyek(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
        tampilToast('Mohon pilih file gambar yang valid (JPG, PNG, WEBP)', 'error');
        return;
    }

    tampilToast('Memproses dan mengoptimalkan gambar...', 'info');
    try {
        const compressedBase64 = await kompresGambar(file, 800, 0.72);
        aturFotoProyekForm(compressedBase64);
        tampilToast('Foto proyek berhasil dimuat!', 'sukses');
    } catch (err) {
        console.error("Gagal kompres gambar:", err);
        tampilToast('Gagal memproses gambar: ' + (err.message || err), 'error');
    }
}

function handleInputUrlFotoProyek(url) {
    const val = String(url || '').trim();
    if (val) {
        aturFotoProyekForm(val);
    }
}

function bukaUploadFotoDariDetail() {
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Hanya User Admin yang dapat mengunggah foto proyek.', 'error');
        return;
    }
    if (!proyekTerpilih) return;
    tutupModal('modal-detail-proyek');
    bukaFormProyek(proyekTerpilih);
}

function bukaFormProyek(data = null) {
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Hanya User Admin yang berhak menambah atau mengubah data proyek.', 'error');
        return;
    }
    document.getElementById('form-proyek').reset();
    document.getElementById('proyek-id').value = '';
    document.getElementById('judul-modal-proyek').textContent = 'Tambah Proyek';
    const elCbLanding = document.getElementById('proyek-landingpage');
    if (elCbLanding) elCbLanding.checked = false;

    // Reset foto form
    aturFotoProyekForm('');
    
    if (data) {
        document.getElementById('judul-modal-proyek').textContent = 'Ubah Proyek';
        document.getElementById('proyek-id').value = data.ID;
        document.getElementById('proyek-nama').value = data.NamaProyek;
        document.getElementById('proyek-klien').value = data.Klien;
        document.getElementById('proyek-nilai').value = data.NilaiKontrak;
        document.getElementById('proyek-status').value = data.Status;
        const isFeatured = data.TampilLandingPage === true || data.TampilLandingPage === 'true' || data.TampilLandingPage === 'Ya' || data.Bintang === true || data.Bintang === 'Ya';
        if (elCbLanding) elCbLanding.checked = !!isFeatured;

        aturFotoProyekForm(data.FotoProyek || '');
    }
    bukaModal('modal-proyek');
}

async function simpanDataProyek(e) {
    e.preventDefault();
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Hanya User Admin yang berhak menyimpan data proyek.', 'error');
        return;
    }
    const btn = document.getElementById('btn-simpan-proyek');
    btn.disabled = true; btn.textContent = 'Menyimpan...';
    try {
        const elCbLanding = document.getElementById('proyek-landingpage');
        const fotoInput = document.getElementById('proyek-foto-data');
        const data = {
            ID: document.getElementById('proyek-id').value,
            NamaProyek: document.getElementById('proyek-nama').value,
            Klien: document.getElementById('proyek-klien').value,
            NilaiKontrak: parseNominal(document.getElementById('proyek-nilai').value),
            Status: document.getElementById('proyek-status').value,
            TampilLandingPage: (elCbLanding && elCbLanding.checked) ? 'Ya' : 'Tidak',
            FotoProyek: fotoInput ? fotoInput.value : ''
        };
        const res = await panggil('simpanProyek', state.token, data);
        if (data.Status === 'Lunas') {
            tampilToast('Proyek Lunas disimpan! Kewajiban pajak 11% & dividen otomatis tersinkron.', 'sukses');
        } else if (data.Status === 'Selesai') {
            tampilToast('Proyek Selesai disimpan! Invoice tagihan otomatis terbuat.', 'sukses');
        } else {
            tampilToast('Data proyek berhasil disimpan', 'sukses');
        }
        tutupModal('modal-proyek');

        await muatProyek(true);
        if (typeof segarkanSemuaCacheDanTampilan === 'function') {
            segarkanSemuaCacheDanTampilan('Proyek');
        }
    } catch (err) {} 
    finally { btn.disabled = false; btn.textContent = 'Simpan'; }
}
// ===== AKHIR BLOK: M6_PROYEK =====
