// ===== BLOK: M4_ARUS_KAS =====
// dataKasCache declared in ScriptCore

const STRUKTUR_ARUS_KAS = {
    'Pengeluaran (Belanja)': {
        'Proyek': {
            butuhProyek: true,
            labelProyek: 'Proyek Terkait (Wajib)',
            items: [
                'Material Proyek',
                'Upah/Gaji Proyek',
                'Operasional Harian Proyek',
                'Peralatan Kerja',
                'Transportasi & Logistik Proyek',
                'Konsumsi Proyek',
                'Sewa Alat & Tempat Proyek',
                'Lain-lain'
            ]
        },
        'Pengadaan Aset & Inventaris': {
            butuhProyek: false,
            items: [
                'Perangkat IT & Komputer',
                'Peralatan & Perkakas Kerja',
                'Kendaraan Operasional',
                'Inventaris Kantor & Furnitur',
                'Elektronik & Multimedia',
                'Gedung & Properti',
                'Lain-lain'
            ]
        },
        'Pengadaan Persediaan & Stok': {
            butuhProyek: false,
            items: [
                'Material Proyek',
                'Perangkat & Komponen IT',
                'Kabel & Peralatan Jaringan',
                'Sparepart & Aksesoris',
                'Alat Tulis Kantor & Cetak (ATK)',
                'Barang Habis Pakai',
                'Lain-lain'
            ]
        },
        'Operasional CV': {
            butuhProyek: false,
            items: [
                'Gaji Pokok & Tunjangan Karyawan',
                'Listrik, Air & Internet Kantor',
                'Sewa Kantor / Tempat Usaha',
                'Konsumsi Kantor & Jamuan',
                'BBM & Transportasi Kantor',
                'Pemeliharaan Gedung & Inventaris',
                'Lain-lain'
            ]
        },
        'Administrasi & Kantor': {
            butuhProyek: false,
            items: [
                'ATK & Perlengkapan Kantor',
                'Legalitas, Notaris & Perizinan',
                'Biaya Administrasi Bank',
                'Langganan Software, Domain & Server',
                'Lain-lain'
            ]
        },
        'Pajak & Legalitas': {
            butuhProyek: false,
            items: [
                'Setoran PPN',
                'Setoran PPh',
                'Retribusi Daerah & Izin Usaha',
                'Lain-lain'
            ]
        },
        'Modal & Dividen': {
            butuhProyek: false,
            items: [
                'Pembagian Dividen Sekutu',
                'Penarikan Modal / Prive',
                'Lain-lain'
            ]
        },
        'Lain-lain': {
            butuhProyek: false,
            items: [
                'Biaya Tak Terduga',
                'Lain-lain'
            ]
        }
    },
    'Pemasukan': {
        'Pendapatan Proyek': {
            butuhProyek: true,
            labelProyek: 'Proyek Terkait (Otomatis Ubah Status Menjadi Lunas)',
            items: [
                'Pelunasan Kontrak Proyek',
                'Termin Proyek / Pembayaran Bertahap',
                'Uang Muka (DP) Proyek',
                'Pendapatan Tambahan / Addendum Proyek',
                'Lain-lain'
            ]
        },
        'Modal Sekutu': {
            butuhProyek: false,
            butuhPemodal: true,
            labelPemodal: 'Nama Pemodal / Sekutu (Wajib)',
            items: [
                'Penyetoran Modal Sekutu Aktif',
                'Penyetoran Modal Sekutu Pasif',
                'Tambahan Modal Disetor',
                'Lain-lain'
            ]
        },
        'Pendapatan Operasional / Usaha': {
            butuhProyek: false,
            items: [
                'Jasa Layanan IT / Pemeliharaan',
                'Penjualan Perangkat & Lisensi',
                'Jasa Konsultasi Teknis',
                'Pendapatan Jasa Umum',
                'Lain-lain'
            ]
        },
        'Pemasukan Lain-lain': {
            butuhProyek: false,
            items: [
                'Bunga Tabungan / Jasa Giro Bank',
                'Pengembalian Dana (Refund / Klaim)',
                'Pendapatan Non-Operasional',
                'Lain-lain'
            ]
        }
    }
};

function perbaruiPilihanKategoriKas(kategoriTerpilih = null, itemTerpilih = null, sekutuTerpilih = null, kategoriFilterList = null) {
    const jenis = document.getElementById('kas-jenis').value;
    const selectKat = document.getElementById('kas-kat');
    if (!selectKat) return;

    const kategoriObj = STRUKTUR_ARUS_KAS[jenis] || {};
    let daftarKategori = Object.keys(kategoriObj);

    if (Array.isArray(kategoriFilterList) && kategoriFilterList.length > 0) {
        daftarKategori = daftarKategori.filter(kat => kategoriFilterList.includes(kat));
    }

    selectKat.innerHTML = '';
    daftarKategori.forEach(kat => {
        const opt = document.createElement('option');
        opt.value = kat;
        opt.textContent = kat;
        selectKat.appendChild(opt);
    });

    // Menangani data legacy jika ada kategori lama yang belum terdaftar
    if (kategoriTerpilih && !daftarKategori.includes(kategoriTerpilih)) {
        const optLegacy = document.createElement('option');
        optLegacy.value = kategoriTerpilih;
        optLegacy.textContent = kategoriTerpilih;
        selectKat.appendChild(optLegacy);
    }

    if (kategoriTerpilih) {
        selectKat.value = kategoriTerpilih;
    } else if (daftarKategori.length > 0) {
        selectKat.value = daftarKategori[0];
    }

    perbaruiPilihanItemKas(itemTerpilih, sekutuTerpilih);
}

function perbaruiPilihanItemKas(itemTerpilih = null, sekutuTerpilih = null) {
    const jenis = document.getElementById('kas-jenis').value;
    const kategori = document.getElementById('kas-kat').value;
    const selectItem = document.getElementById('kas-item');
    const groupProyek = document.getElementById('form-group-kas-proyek');
    const labelProyek = document.getElementById('label-kas-proyek');
    const selectProyek = document.getElementById('kas-proyek');

    if (!selectItem) return;

    const katConfig = (STRUKTUR_ARUS_KAS[jenis] && STRUKTUR_ARUS_KAS[jenis][kategori]) ? STRUKTUR_ARUS_KAS[jenis][kategori] : null;
    const daftarItems = katConfig ? katConfig.items : ['Lain-lain'];

    selectItem.innerHTML = '';
    daftarItems.forEach(item => {
        const opt = document.createElement('option');
        opt.value = item;
        opt.textContent = item;
        selectItem.appendChild(opt);
    });

    // Menangani data legacy jika ada item lama yang belum terdaftar
    if (itemTerpilih && !daftarItems.includes(itemTerpilih)) {
        const optLegacy = document.createElement('option');
        optLegacy.value = itemTerpilih;
        optLegacy.textContent = itemTerpilih;
        selectItem.appendChild(optLegacy);
    }

    if (itemTerpilih) {
        selectItem.value = itemTerpilih;
    } else if (daftarItems.length > 0) {
        selectItem.value = daftarItems[0];
    }

    // Hanya tampilkan pilihan proyek jika kategori berkaitan dengan proyek
    const butuhProyek = katConfig ? katConfig.butuhProyek : (kategori.toLowerCase().includes('proyek'));
    if (groupProyek) {
        if (butuhProyek) {
            groupProyek.classList.remove('sembunyi');
            if (labelProyek && katConfig && katConfig.labelProyek) {
                labelProyek.textContent = katConfig.labelProyek;
            } else if (labelProyek) {
                labelProyek.textContent = 'Proyek Terkait';
            }
        } else {
            groupProyek.classList.add('sembunyi');
            if (selectProyek) selectProyek.value = '';
        }
    }

    // Tampilkan pilihan nama pemodal jika transaksi merupakan penyetoran modal
    periksaKategoriItemKas(sekutuTerpilih);
}

async function periksaKategoriItemKas(sekutuTerpilih = null) {
    const jenis = document.getElementById('kas-jenis').value;
    const kategori = document.getElementById('kas-kat').value;
    const item = document.getElementById('kas-item').value;
    const groupPemodal = document.getElementById('form-group-kas-pemodal');
    const selectPemodal = document.getElementById('kas-pemodal');

    if (!groupPemodal) return;

    const isModal = (kategori === 'Modal Sekutu') || 
                    (jenis === 'Pemasukan' && /modal/i.test(kategori)) || 
                    (/setoran modal|penyetoran modal/i.test(item));

    if (isModal) {
        groupPemodal.classList.remove('sembunyi');
        if (selectPemodal) selectPemodal.required = true;
        await muatOpsiPemodalKas(sekutuTerpilih);
    } else {
        groupPemodal.classList.add('sembunyi');
        if (selectPemodal) {
            selectPemodal.required = false;
            selectPemodal.value = '';
        }
    }
}

async function muatOpsiPemodalKas(idTerpilih = null) {
    const selectPemodal = document.getElementById('kas-pemodal');
    if (!selectPemodal) return;
    if (!dataSekutuCache || dataSekutuCache.length === 0) {
        try {
            dataSekutuCache = await panggil('getSemuaSekutu', state.token);
        } catch (e) {}
    }
    const currentVal = idTerpilih || selectPemodal.value;
    selectPemodal.innerHTML = '<option value="">-- Pilih Pemodal / Sekutu --</option>' + 
        (dataSekutuCache || []).map(s => `<option value="${s.ID}">${esc(s.NamaSekutu)} [${esc(s.Kelompok || s.JenisSekutu)}]</option>`).join('');
    if (currentVal) {
        selectPemodal.value = currentVal;
    }
}

let lastKasFetchTime = 0;
async function muatArusKas(force = false) {
    const tbody = document.getElementById('tbody-aruskas');
    const now = Date.now();
    if (!force && dataKasCache && dataKasCache.length > 0) {
        renderTabelArusKas(dataKasCache);
        if (now - lastKasFetchTime < 30000) return;
    } else {
        if (tbody) tbody.innerHTML = '<tr><td colspan="8" class="text-center py-4">Memuat data...</td></tr>';
    }
    try {
        const res = await panggil('getArusKas', state.token);
        lastKasFetchTime = Date.now();
        dataKasCache = urutkanDataTerbaru(Array.isArray(res) ? res : [], 'Tanggal');
        
        // Dropdown proyek diisi di latar belakang tanpa memblokir rendering tabel
        const opsiP = document.getElementById('kas-proyek');
        if (opsiP) {
            opsiP.innerHTML = '<option value="">-- Pilih Proyek --</option>';
            if (dataProyekCache && dataProyekCache.length > 0) {
                dataProyekCache.filter(p => p.Status !== 'Lunas').forEach(p => {
                    opsiP.innerHTML += `<option value="${p.ID}">${esc(p.NamaProyek)}</option>`;
                });
            } else {
                panggil('getProyek', state.token).then(pList => {
                    dataProyekCache = Array.isArray(pList) ? pList : [];
                    (dataProyekCache || []).filter(p => p.Status !== 'Lunas').forEach(p => {
                        opsiP.innerHTML += `<option value="${p.ID}">${esc(p.NamaProyek)}</option>`;
                    });
                });
            }
        }

        renderTabelArusKas(dataKasCache);
        if (typeof perbaruiOpsiFilterBulan === 'function') {
            perbaruiOpsiFilterBulan('filter-bulan-aruskas', (dataKasCache || []).map(x => x.Tanggal));
        }
    } catch (e) {
        if (tbody && (!dataKasCache || dataKasCache.length === 0)) {
            tbody.innerHTML = '<tr><td colspan="8" class="text-center py-4 text-bahaya">Gagal memuat data</td></tr>';
        }
    }
}

function renderTabelArusKas(data) {
    const tbody = document.getElementById('tbody-aruskas');
    if (!data || data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" class="text-center py-4 text-redup">Belum ada transaksi.</td></tr>';
        return;
    }
    
    tbody.innerHTML = data.map(k => {
        let labelProyek = '';
        if (k.IDProyek && dataProyekCache) {
            const pr = dataProyekCache.find(x => x.ID === k.IDProyek);
            if (pr) {
                labelProyek = `<div class="mt-1"><span class="badge badge-biru text-xs" style="cursor: pointer;" onclick="bukaDetailProyek('${pr.ID}')" title="Klik untuk lihat detail proyek">Proyek: ${esc(pr.NamaProyek)}</span></div>`;
            }
        }

        let labelSekutu = '';
        const idSkt = k.IDSekutu || ((k.Keterangan || '').match(/\[SEKUTU:([^\]]+)\]/) || [])[1];
        if (idSkt && dataSekutuCache) {
            const sk = dataSekutuCache.find(x => x.ID === idSkt);
            if (sk) {
                labelSekutu = `<div class="mt-1"><span class="badge badge-sukses text-xs font-bold">Pemodal: ${esc(sk.NamaSekutu)}</span></div>`;
            }
        }

        const ketBersih = (k.Keterangan || '')
            .replace(/\[SEKUTU:[^\]]+\]/g, '')
            .replace(/\[KAS:[^\]]+\]/g, '')
            .replace(/\[BELANJA:[^\]]+\]/g, '')
            .replace(/\[PROYEK:[^\]]+\]/g, '')
            .replace(/\[INVOICE:[^\]]+\]/g, '')
            .trim();

        const jml = Number(k.Jumlah) || (Number(k.Qty) || 1);
        const hargaSatuan = Number(k.HargaSatuan) || (jml > 0 ? Math.round(Number(k.Nominal || 0) / jml) : Number(k.Nominal || 0));

        const tglStr = String(k.Tanggal || '');
        return `
        <tr data-tgl="${esc(tglStr)}">
            <td data-label="Tanggal"><div class="font-bold">${esc(k.Tanggal)}</div></td>
            <td data-label="Jenis">
                <span class="badge ${k.JenisArusKas === 'Pemasukan' ? 'badge-biru text-hitam' : 'bg-abu text-redup'}">${esc(k.JenisArusKas)}</span>
            </td>
            <td data-label="Kategori">
                ${esc(k.KategoriTransaksi)}<br>
                <small class="text-redup">${esc(k.KategoriItem)}</small>
                ${labelProyek}
                ${labelSekutu}
            </td>
            <td data-label="Keterangan">${esc(ketBersih) || '-'}</td>
            <td data-label="Qty" class="text-center font-bold">${jml}</td>
            <td data-label="Harga Satuan" class="text-right">${formatRp(hargaSatuan)}</td>
            <td data-label="Total Nominal" class="text-right font-bold ${k.JenisArusKas === 'Pemasukan' ? 'text-utama' : 'text-bahaya'}">${formatRp(k.Nominal)}</td>
            <td data-label="Aksi" class="admin-only text-right">
                <div class="tabel-aksi">
                    <button type="button" class="btn-aksi-tabel btn-aksi-edit" onclick='bukaFormArusKas(${JSON.stringify(k).replace(/'/g, "&#39;")})' title="Ubah Transaksi" aria-label="Ubah Transaksi">
                        <svg><use href="#icon-edit"></use></svg>
                    </button>
                    <button type="button" class="btn-aksi-tabel btn-aksi-hapus" onclick="siapkanHapus('ArusKas', '${k.ID}')" title="Hapus Transaksi" aria-label="Hapus Transaksi">
                        <svg><use href="#icon-trash"></use></svg>
                    </button>
                </div>
            </td>
        </tr>
        `;
    }).join('');
    aturRoleTampilan();
    saringArusKas();
}

function saringArusKas() {
    const kataKunci = (document.getElementById('cari-aruskas')?.value || '').toLowerCase().trim();
    const filterBulan = (document.getElementById('filter-bulan-aruskas')?.value || '').trim();
    const filterJenis = (document.getElementById('filter-jenis-aruskas')?.value || '').toLowerCase().trim();
    const filterKat = (document.getElementById('filter-kategori-aruskas')?.value || '').toLowerCase().trim();

    const tbody = document.getElementById('tbody-aruskas');
    if (!tbody) return;
    const baris = tbody.querySelectorAll('tr');

    let totalMasuk = 0;
    let totalKeluar = 0;
    let totalProyek = 0;
    let totalOperasional = 0;
    let countMasuk = 0;
    let countKeluar = 0;
    let countProyek = 0;

    (dataKasCache || []).forEach(k => {
        const rawTgl = k.Tanggal || '';
        const tglKey = typeof ambilBulanTahunDariTanggal === 'function' ? ambilBulanTahunDariTanggal(rawTgl) : '';
        const teks = `${k.Keterangan || ''} ${k.KategoriTransaksi || ''} ${k.KategoriItem || ''}`.toLowerCase();
        const jenis = (k.JenisArusKas || '').toLowerCase();
        const kat = (k.KategoriTransaksi || '').toLowerCase();

        const cocokCari = !kataKunci || teks.includes(kataKunci);
        const cocokBulan = !filterBulan || tglKey === filterBulan;
        const cocokJenis = !filterJenis || jenis.includes(filterJenis);
        const cocokKat = !filterKat || kat.includes(filterKat);

        if (cocokCari && cocokBulan && cocokJenis && cocokKat) {
            const nom = parseNominal(k.Nominal);
            if (jenis.includes('pemasukan') || jenis === 'masuk') {
                totalMasuk += nom;
                countMasuk++;
            } else {
                totalKeluar += nom;
                countKeluar++;
                if (kat.includes('proyek') || k.IDProyek) {
                    totalProyek += nom;
                    countProyek++;
                } else if (kat.includes('operasional') || kat.includes('administrasi')) {
                    totalOperasional += nom;
                }
            }
        }
    });

    const saldoBersih = totalMasuk - totalKeluar;

    const elMasuk = document.getElementById('kas-tot-masuk');
    if (elMasuk) elMasuk.textContent = formatRp(totalMasuk);

    const elCountMasuk = document.getElementById('kas-count-masuk');
    if (elCountMasuk) elCountMasuk.textContent = countMasuk + ' Transaksi Penerimaan';

    const elKeluar = document.getElementById('kas-tot-keluar');
    if (elKeluar) elKeluar.textContent = formatRp(totalKeluar);

    const elCountKeluar = document.getElementById('kas-count-keluar');
    if (elCountKeluar) elCountKeluar.textContent = `Operasional: ${formatRp(totalOperasional)} (${countKeluar} Transaksi)`;

    const elProyek = document.getElementById('kas-tot-proyek');
    if (elProyek) elProyek.textContent = formatRp(totalProyek);

    const elCountProyek = document.getElementById('kas-count-proyek');
    if (elCountProyek) elCountProyek.textContent = countProyek + ' Belanja Proyek (Kas)';

    const elSaldo = document.getElementById('kas-saldo-bersih');
    if (elSaldo) {
        elSaldo.textContent = formatRp(saldoBersih);
        elSaldo.style.color = saldoBersih >= 0 ? '#059669' : '#DC2626';
    }

    const elSubSaldo = document.getElementById('kas-sub-saldo');
    if (elSubSaldo) {
        elSubSaldo.textContent = saldoBersih >= 0 ? 'Surplus Kas Periode Ini' : 'Defisit Kas Periode Ini';
    }

    baris.forEach(tr => {
        if (tr.children.length === 1 && tr.firstElementChild && tr.firstElementChild.hasAttribute('colspan')) return; // Lewati baris kosong / memuat
        const teksBaris = tr.textContent.toLowerCase();
        const jenisTd = tr.children[1] ? tr.children[1].textContent.toLowerCase() : '';
        const katTd = tr.children[2] ? tr.children[2].textContent.toLowerCase() : '';
        const rawTgl = tr.getAttribute('data-tgl') || (tr.children[0] ? tr.children[0].textContent.trim() : '');
        const tglKey = typeof ambilBulanTahunDariTanggal === 'function' ? ambilBulanTahunDariTanggal(rawTgl) : '';

        const cocokCari = !kataKunci || teksBaris.includes(kataKunci);
        const cocokBulan = !filterBulan || tglKey === filterBulan;
        const cocokJenis = !filterJenis || jenisTd.includes(filterJenis);
        const cocokKat = !filterKat || katTd.includes(filterKat);

        if (cocokCari && cocokBulan && cocokJenis && cocokKat) {
            tr.classList.remove('paging-filtered-out');
        } else {
            tr.classList.add('paging-filtered-out');
        }
    });

    if (typeof perbaruiPagingTabel === 'function') {
        perbaruiPagingTabel('tabel-aruskas', true);
    }
}

function onUbahFilterJenisKas() {
    const jenis = document.getElementById('filter-jenis-aruskas')?.value || '';
    const selectKat = document.getElementById('filter-kategori-aruskas');
    if (!selectKat) return;

    const katPengeluaran = ['Proyek', 'Pengadaan Aset & Inventaris', 'Operasional CV', 'Administrasi & Kantor', 'Pajak & Legalitas', 'Modal & Dividen', 'Lain-lain'];
    const katPemasukan = ['Pendapatan Proyek', 'Modal Sekutu', 'Pendapatan Operasional / Usaha', 'Pemasukan Lain-lain'];

    let daftar = [];
    if (jenis === 'Pemasukan') {
        daftar = katPemasukan;
    } else if (jenis === 'Pengeluaran (Belanja)') {
        daftar = katPengeluaran;
    } else {
        daftar = [...katPengeluaran, ...katPemasukan];
    }

    const valLama = selectKat.value;
    selectKat.innerHTML = '<option value="">Semua Kategori</option>';
    daftar.forEach(k => {
        const opt = document.createElement('option');
        opt.value = k;
        opt.textContent = k;
        selectKat.appendChild(opt);
    });

    if (valLama && daftar.includes(valLama)) {
        selectKat.value = valLama;
    } else {
        selectKat.value = '';
    }

    saringArusKas();
}

async function bukaFormArusKas(data = null) {
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Hanya User Admin yang berhak menambah atau mengubah transaksi kas.', 'error');
        return;
    }
    document.getElementById('form-aruskas').reset();
    document.getElementById('kas-id').value = '';
    document.getElementById('judul-modal-aruskas').textContent = 'Tambah Transaksi';
    
    const elJenis = document.getElementById('kas-jenis');
    if (elJenis) elJenis.disabled = false; // Aktifkan default jika sebelumnya dikunci

    const today = new Date().toISOString().split('T')[0];
    document.getElementById('kas-tgl').value = today;

    if (!dataProyekCache || dataProyekCache.length === 0) {
        try {
            dataProyekCache = await panggil('getProyek', state.token);
        } catch (e) {}
    }

    // Pastikan pilihan proyek terisi (hanya proyek yang belum lunas atau proyek transaksi ini)
    const opsiP = document.getElementById('kas-proyek');
    if (opsiP) {
        opsiP.innerHTML = '<option value="">-- Pilih Proyek --</option>';
        (dataProyekCache || [])
            .filter(p => p.Status !== 'Lunas' || (data && data.IDProyek === p.ID))
            .forEach(p => {
                opsiP.innerHTML += `<option value="${p.ID}">${esc(p.NamaProyek)} (${esc(p.Klien || '-')})</option>`;
            });
    }

    if (!dataSekutuCache || dataSekutuCache.length === 0) {
        try {
            dataSekutuCache = await panggil('getSemuaSekutu', state.token);
        } catch (e) {}
    }
    const opsiPemodal = document.getElementById('kas-pemodal');
    if (opsiPemodal) {
        opsiPemodal.innerHTML = '<option value="">-- Pilih Pemodal / Sekutu --</option>' + 
            (dataSekutuCache || []).map(s => `<option value="${s.ID}">${esc(s.NamaSekutu)} [${esc(s.Kelompok || s.JenisSekutu)}]</option>`).join('');
    }

    if (data) {
        document.getElementById('judul-modal-aruskas').textContent = 'Ubah Transaksi';
        document.getElementById('kas-id').value = data.ID;
        document.getElementById('kas-tgl').value = data.Tanggal || today;
        document.getElementById('kas-jenis').value = data.JenisArusKas || 'Pengeluaran (Belanja)';
        
        const idSkt = data.IDSekutu || ((data.Keterangan || '').match(/\[SEKUTU:([^\]]+)\]/) || [])[1] || '';
        perbaruiPilihanKategoriKas(data.KategoriTransaksi, data.KategoriItem, idSkt);
        
        if (data.IDProyek) {
            const groupProyek = document.getElementById('form-group-kas-proyek');
            if (groupProyek) groupProyek.classList.remove('sembunyi');
            document.getElementById('kas-proyek').value = data.IDProyek;
        }
        if (idSkt && opsiPemodal) {
            opsiPemodal.value = idSkt;
        }

        const ketBersih = (data.Keterangan || '')
            .replace(/\[SEKUTU:[^\]]+\]/g, '')
            .replace(/\[KAS:[^\]]+\]/g, '')
            .replace(/\[PROYEK:[^\]]+\]/g, '')
            .trim();
        const jml = Number(data.Jumlah) || (Number(data.Qty) || 1);
        const hargaSatuan = Number(data.HargaSatuan) || (jml > 0 ? Math.round(Number(data.Nominal || 0) / jml) : Number(data.Nominal || 0));

        document.getElementById('kas-qty').value = jml;
        document.getElementById('kas-harga-satuan').value = hargaSatuan || '';
        document.getElementById('kas-nom').value = data.Nominal || '';
        document.getElementById('kas-ket').value = ketBersih;
    } else {
        document.getElementById('kas-qty').value = '1';
        document.getElementById('kas-harga-satuan').value = '';
        document.getElementById('kas-nom').value = '';
        document.getElementById('kas-jenis').value = 'Pengeluaran (Belanja)';
        perbaruiPilihanKategoriKas();
    }
    bukaModal('modal-aruskas');
}

function hitungTotalKasDariSatuan() {
    const qty = parseNominal(document.getElementById('kas-qty')?.value);
    const harga = parseNominal(document.getElementById('kas-harga-satuan')?.value);
    const total = qty * harga;
    const elNom = document.getElementById('kas-nom');
    if (elNom && total > 0) {
        elNom.value = typeof formatAngkaInput === 'function'
            ? formatAngkaInput(total)
            : (Number.isInteger(total) ? total : total.toFixed(2).replace(/\.?0+$/, ''));
    }
}

async function simpanDataArusKas(e) {
    e.preventDefault();
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Hanya User Admin yang berhak menyimpan transaksi kas.', 'error');
        return;
    }
    const btn = document.getElementById('btn-simpan-aruskas');
    btn.disabled = true; btn.textContent = 'Menyimpan...';
    try {
        const groupProyek = document.getElementById('form-group-kas-proyek');
        const idProyekVal = (groupProyek && !groupProyek.classList.contains('sembunyi')) ? document.getElementById('kas-proyek').value : '';

        const groupPemodal = document.getElementById('form-group-kas-pemodal');
        const idSekutuVal = (groupPemodal && !groupPemodal.classList.contains('sembunyi')) ? document.getElementById('kas-pemodal').value : '';

        if (groupPemodal && !groupPemodal.classList.contains('sembunyi') && !idSekutuVal) {
            tampilToast('Silakan pilih nama pemodal / sekutu penyetor', 'error');
            btn.disabled = false; btn.textContent = 'Simpan';
            return;
        }

        const nomVal = parseNominal(document.getElementById('kas-nom').value);
        const qtyVal = parseNominal(document.getElementById('kas-qty').value) || 1;
        const rawHarga = parseNominal(document.getElementById('kas-harga-satuan').value);
        const hargaSatuanVal = rawHarga > 0 ? rawHarga : (qtyVal > 0 ? Number((nomVal / qtyVal).toFixed(2)) : nomVal);

        const data = {
            ID: document.getElementById('kas-id').value,
            Tanggal: document.getElementById('kas-tgl').value,
            JenisArusKas: document.getElementById('kas-jenis').value,
            KategoriTransaksi: document.getElementById('kas-kat').value,
            KategoriItem: document.getElementById('kas-item').value,
            IDProyek: idProyekVal,
            IDSekutu: idSekutuVal,
            Jumlah: qtyVal,
            HargaSatuan: hargaSatuanVal,
            Nominal: nomVal,
            Keterangan: document.getElementById('kas-ket').value
        };
        const res = await panggil('simpanArusKas', state.token, data);
        tampilToast('Transaksi berhasil disimpan & data otomatis tersinkronisasi!', 'sukses');
        tutupModal('modal-aruskas');
        
        await muatArusKas(true);
        if (typeof muatOperasional === 'function') {
            muatOperasional(true);
        }

        if (typeof segarkanSemuaCacheDanTampilan === 'function') {
            segarkanSemuaCacheDanTampilan('ArusKas');
        }
    } catch (err) {} 
    finally { btn.disabled = false; btn.textContent = 'Simpan'; }
}
// ===== AKHIR BLOK: M4_ARUS_KAS =====

// ===== BLOK: M2_SEKUTU =====
// dataSekutuCache declared in ScriptCore

// ===== BLOK: M3_MODAL =====
// dataModalCache declared in ScriptCore
let lastModalFetchTime = 0;
async function muatModal(force = false) {
    const tbody = document.getElementById('tbody-modal');
    if (!tbody) return;
    const now = Date.now();
    if (!force && dataModalCache && dataModalCache.length > 0) {
        renderTabelModal(dataModalCache);
        if (now - lastModalFetchTime < 30000) return;
    } else {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4">Memuat data modal...</td></tr>';
    }
    try {
        if (!dataSekutuCache || dataSekutuCache.length === 0) {
            panggil('getSemuaSekutu', state.token).then(s => {
                dataSekutuCache = Array.isArray(s) ? s : [];
                if (dataModalCache) renderTabelModal(dataModalCache);
            });
        }
        if (!Array.isArray(dataAsetCache) || dataAsetCache.length === 0) {
            panggil('getAset', state.token).then(a => {
                if (Array.isArray(a)) {
                    dataAsetCache = urutkanDataTerbaru(a, 'TanggalPerolehan');
                    perbaruiInfoModalKerjaTunai();
                }
            }).catch(() => {});
        }
        if (!Array.isArray(dataPersediaanCache) || dataPersediaanCache.length === 0) {
            panggil('getPersediaan', state.token).then(pr => {
                if (Array.isArray(pr)) {
                    dataPersediaanCache = urutkanDataTerbaru(pr, 'TanggalMasuk');
                    perbaruiInfoModalKerjaTunai();
                }
            }).catch(() => {});
        }
        const res = await panggil('getModal', state.token);
        lastModalFetchTime = Date.now();
        dataModalCache = urutkanDataTerbaru(Array.isArray(res) ? res : [], 'Tanggal');
        renderTabelModal(dataModalCache);
        if (typeof perbaruiOpsiFilterBulan === 'function') {
            perbaruiOpsiFilterBulan('filter-bulan-modal', (dataModalCache || []).map(x => x.Tanggal));
        }
    } catch (e) {
        if (!dataModalCache || dataModalCache.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-bahaya">Gagal memuat data modal</td></tr>';
        }
    }
}

function renderTabelModal(data) {
    const tbody = document.getElementById('tbody-modal');
    if (!tbody) return;
    if (!data || data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-redup">Belum ada transaksi modal.</td></tr>';
        perbaruiPagingTabel('tabel-modal');
        return;
    }
    tbody.innerHTML = data.map(m => {
        const sekutu = (dataSekutuCache || []).find(s => s.ID === m.IDSekutu);
        const namaSekutu = sekutu ? `${sekutu.NamaSekutu} (${sekutu.Kelompok || sekutu.JenisSekutu})` : (m.IDSekutu || '-');
        const isSetoran = m.JenisTransaksi === 'Setoran Modal';
        const tglStr = String(m.Tanggal || '');
        return `
        <tr data-tgl="${esc(tglStr)}">
            <td data-label="Tanggal"><div class="font-bold">${esc(m.Tanggal)}</div></td>
            <td data-label="Sekutu">${esc(namaSekutu)}</td>
            <td data-label="Jenis Transaksi">
                <span class="badge ${isSetoran ? 'badge-sukses' : 'badge-biru'}">${esc(m.JenisTransaksi)}</span>
            </td>
            <td data-label="Nominal" class="text-right font-bold ${isSetoran ? 'text-utama' : 'text-bahaya'}">${formatRp(m.Nominal)}</td>
            <td data-label="Keterangan">${esc(m.Keterangan) || '-'}</td>
            <td data-label="Aksi" class="admin-only text-right">
                <div class="tabel-aksi">
                    <button type="button" class="btn-aksi-tabel btn-aksi-edit" onclick='bukaFormModal(${JSON.stringify(m).replace(/'/g, "&#39;")})' title="Ubah Modal" aria-label="Ubah Modal">
                        <svg><use href="#icon-edit"></use></svg>
                    </button>
                    <button type="button" class="btn-aksi-tabel btn-aksi-hapus" onclick="siapkanHapus('Modal', '${m.ID}')" title="Hapus Modal" aria-label="Hapus Modal">
                        <svg><use href="#icon-trash"></use></svg>
                    </button>
                </div>
            </td>
        </tr>`;
    }).join('');
    aturRoleTampilan();
    saringModal();
}

function perbaruiInfoModalKerjaTunai(saldoModalBersihOverride) {
    const elVal = document.getElementById('modal-kerja-tunai');
    const elSub = document.getElementById('modal-kerja-tunai-sub');
    if (!elVal) return;

    let modalBersih = saldoModalBersihOverride;
    if (modalBersih === undefined || modalBersih === null) {
        let totS = 0;
        let totT = 0;
        (dataModalCache || []).forEach(m => {
            const nom = parseNominal(m.Nominal);
            if (String(m.JenisTransaksi || '').toLowerCase().includes('setoran')) totS += nom;
            else totT += nom;
        });
        modalBersih = totS - totT;
    }

    let totalAset = 0;
    (Array.isArray(dataAsetCache) ? dataAsetCache : []).forEach(a => {
        totalAset += Number(a.HargaPerolehan) || 0;
    });

    let totalStok = 0;
    (Array.isArray(dataPersediaanCache) ? dataPersediaanCache : []).forEach(pr => {
        totalStok += Number(pr.TotalNilai) || 0;
    });

    const totalTerikat = totalAset + totalStok;
    const sisaTunai = modalBersih - totalTerikat;

    elVal.textContent = formatRp(sisaTunai);
    elVal.style.color = sisaTunai >= 0 ? '#D97706' : '#DC2626';
    if (elSub) {
        elSub.textContent = `Terikat Aset & Stok: ${formatRp(totalTerikat)}`;
    }
}

function saringModal() {
    const kataKunci = (document.getElementById('cari-modal')?.value || '').toLowerCase().trim();
    const filterBulan = (document.getElementById('filter-bulan-modal')?.value || '').trim();
    const filterJenis = (document.getElementById('filter-jenis-modal')?.value || '').toLowerCase().trim();

    const tbody = document.getElementById('tbody-modal');
    if (!tbody) return;
    const baris = tbody.querySelectorAll('tr');

    let totalSetor = 0;
    let totalTarik = 0;
    let countSetor = 0;
    let countTarik = 0;

    (dataModalCache || []).forEach(m => {
        const rawTgl = m.Tanggal || '';
        const tglKey = typeof ambilBulanTahunDariTanggal === 'function' ? ambilBulanTahunDariTanggal(rawTgl) : '';
        const teks = `${m.Keterangan || ''} ${m.NamaSekutu || ''} ${m.JenisTransaksi || ''}`.toLowerCase();
        const jenis = (m.JenisTransaksi || '').toLowerCase();

        const cocokCari = !kataKunci || teks.includes(kataKunci);
        const cocokBulan = !filterBulan || tglKey === filterBulan;
        const cocokJenis = !filterJenis || jenis.includes(filterJenis);

        if (cocokCari && cocokBulan && cocokJenis) {
            const nom = parseNominal(m.Nominal);
            if (jenis.includes('setoran')) {
                totalSetor += nom;
                countSetor++;
            } else {
                totalTarik += nom;
                countTarik++;
            }
        }
    });

    const modalBersih = totalSetor - totalTarik;

    const elSetor = document.getElementById('modal-tot-setor');
    if (elSetor) elSetor.textContent = formatRp(totalSetor);

    const elCountSetor = document.getElementById('modal-count-setor');
    if (elCountSetor) elCountSetor.textContent = countSetor + ' Transaksi Setoran';

    const elTarik = document.getElementById('modal-tot-tarik');
    if (elTarik) elTarik.textContent = formatRp(totalTarik);

    const elCountTarik = document.getElementById('modal-count-tarik');
    if (elCountTarik) elCountTarik.textContent = countTarik + ' Transaksi Penarikan';

    const elBersih = document.getElementById('modal-saldo-bersih');
    if (elBersih) elBersih.textContent = formatRp(modalBersih);

    perbaruiInfoModalKerjaTunai(modalBersih);

    baris.forEach(tr => {
        if (tr.children.length === 1 && tr.firstElementChild && tr.firstElementChild.hasAttribute('colspan')) return;
        const teksBaris = tr.textContent.toLowerCase();
        const jenisTd = tr.children[2] ? tr.children[2].textContent.toLowerCase() : '';
        const rawTgl = tr.getAttribute('data-tgl') || (tr.children[0] ? tr.children[0].textContent.trim() : '');
        const tglKey = typeof ambilBulanTahunDariTanggal === 'function' ? ambilBulanTahunDariTanggal(rawTgl) : '';

        const cocokCari = !kataKunci || teksBaris.includes(kataKunci);
        const cocokBulan = !filterBulan || tglKey === filterBulan;
        const cocokJenis = !filterJenis || jenisTd.includes(filterJenis);

        if (cocokCari && cocokBulan && cocokJenis) {
            tr.classList.remove('paging-filtered-out');
        } else {
            tr.classList.add('paging-filtered-out');
        }
    });

    if (typeof perbaruiPagingTabel === 'function') {
        perbaruiPagingTabel('tabel-modal', true);
    }
}

async function bukaFormModal(data = null) {
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Hanya User Admin yang berhak mencatat transaksi modal.', 'error');
        return;
    }
    document.getElementById('form-modal').reset();
    document.getElementById('modal-id').value = '';
    document.getElementById('judul-modal-modal').textContent = 'Catat Transaksi Modal';

    dataSekutuCache = await panggil('getSemuaSekutu', state.token);
    const select = document.getElementById('modal-sekutu-pilih');
    select.innerHTML = '<option value="">-- Pilih Sekutu (Pasif / Aktif) --</option>' + 
        (dataSekutuCache || []).map(s => `<option value="${s.ID}">${esc(s.NamaSekutu)} [${esc(s.Kelompok || s.JenisSekutu)}]</option>`).join('');

    const today = new Date().toISOString().split('T')[0];
    document.getElementById('modal-tgl').value = today;

    if (data) {
        document.getElementById('judul-modal-modal').textContent = 'Ubah Transaksi Modal';
        document.getElementById('modal-id').value = data.ID;
        document.getElementById('modal-tgl').value = data.Tanggal;
        document.getElementById('modal-sekutu-pilih').value = data.IDSekutu;
        document.getElementById('modal-jenis').value = data.JenisTransaksi;
        document.getElementById('modal-nominal').value = data.Nominal;
        document.getElementById('modal-ket').value = data.Keterangan || '';
    }
    bukaModal('modal-modal');
}

async function simpanDataModal(e) {
    e.preventDefault();
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Hanya User Admin yang berhak menyimpan data modal.', 'error');
        return;
    }
    const btn = document.getElementById('btn-simpan-modal');
    btn.disabled = true; btn.textContent = 'Menyimpan...';
    try {
        const data = {
            ID: document.getElementById('modal-id').value,
            Tanggal: document.getElementById('modal-tgl').value,
            IDSekutu: document.getElementById('modal-sekutu-pilih').value,
            JenisTransaksi: document.getElementById('modal-jenis').value,
            Nominal: parseNominal(document.getElementById('modal-nominal').value),
            Keterangan: document.getElementById('modal-ket').value
        };
        const res = await panggil('simpanModal', state.token, data);
        tampilToast('Transaksi modal berhasil disimpan & saldo diperbarui', 'sukses');
        tutupModal('modal-modal');
        
        await muatModal(true);
        if (typeof segarkanSemuaCacheDanTampilan === 'function') {
            segarkanSemuaCacheDanTampilan('Modal');
        }
    } catch (err) {}
    finally { btn.disabled = false; btn.textContent = 'Simpan'; }
}
// ===== AKHIR BLOK: M3_MODAL =====

// ===== BLOK: M7_PAJAK =====
// dataPajakCache declared in ScriptCore
let lastPajakFetchTime = 0;
async function muatPajak(force = false) {
    const tbody = document.getElementById('tbody-pajak');
    if (!tbody) return;
    const now = Date.now();
    if (!force && dataPajakCache && dataPajakCache.length > 0) {
        renderTabelPajak(dataPajakCache);
        if (now - lastPajakFetchTime < 30000) return;
    } else {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center py-4">Memuat data pajak...</td></tr>';
    }
    try {
        const res = await panggil('getPajak', state.token);
        lastPajakFetchTime = Date.now();
        dataPajakCache = urutkanDataTerbaru(Array.isArray(res) ? res : [], 'TanggalBayar');
        renderTabelPajak(dataPajakCache);
        if (typeof perbaruiOpsiFilterBulan === 'function') {
            const listTglPajak = (dataPajakCache || []).map(p => {
                if (p.TanggalBayar) return p.TanggalBayar;
                if (p.MasaPajakTahun && p.MasaPajakBulan) {
                    const idxBln = typeof DAFTAR_NAMA_BULAN !== 'undefined' ? DAFTAR_NAMA_BULAN.indexOf(p.MasaPajakBulan) : -1;
                    if (idxBln !== -1) return `${p.MasaPajakTahun}-${String(idxBln + 1).padStart(2, '0')}-01`;
                }
                return p.Dibuat || '';
            });
            perbaruiOpsiFilterBulan('filter-bulan-pajak', listTglPajak);
        }
    } catch (e) {
        if (!dataPajakCache || dataPajakCache.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" class="text-center py-4 text-bahaya">Gagal memuat data pajak</td></tr>';
        }
    }
}

function renderTabelPajak(data) {
    const tbody = document.getElementById('tbody-pajak');
    if (!tbody) return;

    // Hitung 3 Kartu Metrik Kewajiban Pajak (Total Pajak, Belum Bayar, Sudah Bayar)
    let totalSemua = 0;
    let totalBelum = 0;
    let totalSudah = 0;
    let countBelum = 0;
    let countSudah = 0;

    (data || []).forEach(p => {
        const nom = Number(p.Nominal) || 0;
        totalSemua += nom;
        const st = String(p.StatusPembayaran || '').toLowerCase();
        if (st.includes('lunas') || st.includes('sudah')) {
            totalSudah += nom;
            countSudah++;
        } else {
            totalBelum += nom;
            countBelum++;
        }
    });

    if (document.getElementById('pajak-tot-semua')) {
        document.getElementById('pajak-tot-semua').textContent = formatRp(totalSemua);
    }
    if (document.getElementById('pajak-tot-count')) {
        document.getElementById('pajak-tot-count').textContent = `${(data || []).length} Catatan Pajak`;
    }
    if (document.getElementById('pajak-tot-belum')) {
        document.getElementById('pajak-tot-belum').textContent = formatRp(totalBelum);
    }
    if (document.getElementById('pajak-belum-count')) {
        document.getElementById('pajak-belum-count').textContent = `${countBelum} Transaksi Menunggu Pembayaran`;
    }
    if (document.getElementById('pajak-tot-sudah')) {
        document.getElementById('pajak-tot-sudah').textContent = formatRp(totalSudah);
    }
    if (document.getElementById('pajak-sudah-count')) {
        document.getElementById('pajak-sudah-count').textContent = `${countSudah} Transaksi Lunas / Setor Kas Negara`;
    }
    if (document.getElementById('pajak-lunas-persen')) {
        const pct = totalSemua > 0 ? Math.round((totalSudah / totalSemua) * 100) : 100;
        document.getElementById('pajak-lunas-persen').textContent = `${pct}% Tertib`;
    }

    if (!data || data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center py-4 text-redup">Belum ada catatan pajak.</td></tr>';
        perbaruiPagingTabel('tabel-pajak');
        return;
    }
    tbody.innerHTML = data.map(p => {
        const isLunas = p.StatusPembayaran === 'Lunas';
        const isOtomatis = (p.Keterangan || '').includes('[PROYEK:');
        const ketBersih = (p.Keterangan || '').replace(/\[PROYEK:[^\]]+\]/g, '').trim();
        const badgeOtomatis = isOtomatis ? `<span class="badge" style="background:#FEF3C7; color:#D97706; font-size:10px; margin-left:4px;">Auto 11%</span>` : '';
        
        let tglStr = String(p.TanggalBayar || '');
        if (!tglStr && p.MasaPajakTahun && p.MasaPajakBulan) {
            const idxBln = typeof DAFTAR_NAMA_BULAN !== 'undefined' ? DAFTAR_NAMA_BULAN.indexOf(p.MasaPajakBulan) : -1;
            if (idxBln !== -1) tglStr = `${p.MasaPajakTahun}-${String(idxBln + 1).padStart(2, '0')}-01`;
        }
        if (!tglStr) tglStr = String(p.Dibuat || '');

        return `
        <tr data-tgl="${esc(tglStr)}">
            <td data-label="Jenis Pajak"><div class="font-bold">${esc(p.JenisPajak)} ${badgeOtomatis}</div></td>
            <td data-label="Masa Pajak">${esc(p.MasaPajakBulan)} ${esc(p.MasaPajakTahun)}</td>
            <td data-label="Tgl Bayar">${esc(p.TanggalBayar) || '-'}</td>
            <td data-label="Nominal" class="text-right font-bold text-utama">${formatRp(p.Nominal)}</td>
            <td data-label="Status"><span class="badge ${isLunas ? 'badge-sukses' : 'bg-abu text-redup'}">${esc(p.StatusPembayaran)}</span></td>
            <td data-label="Keterangan">${esc(ketBersih) || '-'}</td>
            <td data-label="Aksi" class="admin-only text-right">
                <div class="tabel-aksi">
                    <button type="button" class="btn-aksi-tabel btn-aksi-edit" onclick='bukaFormPajak(${JSON.stringify(p).replace(/'/g, "&#39;")})' title="Ubah Pajak" aria-label="Ubah Pajak">
                        <svg><use href="#icon-edit"></use></svg>
                    </button>
                    <button type="button" class="btn-aksi-tabel btn-aksi-hapus" onclick="siapkanHapus('Pajak', '${p.ID}')" title="Hapus Pajak" aria-label="Hapus Pajak">
                        <svg><use href="#icon-trash"></use></svg>
                    </button>
                </div>
            </td>
        </tr>`;
    }).join('');
    aturRoleTampilan();
    saringPajak();
}

function saringPajak() {
    const kataKunci = (document.getElementById('cari-pajak')?.value || '').toLowerCase().trim();
    const filterBulan = (document.getElementById('filter-bulan-pajak')?.value || '').trim();
    const filterStatus = (document.getElementById('filter-status-pajak')?.value || '').toLowerCase().trim();

    const tbody = document.getElementById('tbody-pajak');
    if (!tbody) return;
    const baris = tbody.querySelectorAll('tr');

    let totalSemua = 0;
    let totalBelum = 0;
    let totalSudah = 0;
    let countBelum = 0;
    let countSudah = 0;
    let countTampil = 0;

    // Filter baris DOM dan hitung ulang metrik berdasarkan dataPajakCache
    (dataPajakCache || []).forEach(p => {
        let tglKey = '';
        if (p.TanggalBayar) {
            tglKey = typeof ambilBulanTahunDariTanggal === 'function' ? ambilBulanTahunDariTanggal(p.TanggalBayar) : '';
        } else if (p.MasaPajakTahun && p.MasaPajakBulan) {
            const idxBln = typeof DAFTAR_NAMA_BULAN !== 'undefined' ? DAFTAR_NAMA_BULAN.indexOf(p.MasaPajakBulan) : -1;
            if (idxBln !== -1) tglKey = `${p.MasaPajakTahun}-${String(idxBln + 1).padStart(2, '0')}`;
        }
        if (!tglKey && p.Dibuat) {
            tglKey = typeof ambilBulanTahunDariTanggal === 'function' ? ambilBulanTahunDariTanggal(p.Dibuat) : '';
        }

        const teks = `${p.JenisPajak || ''} ${p.MasaPajakBulan || ''} ${p.MasaPajakTahun || ''} ${p.Keterangan || ''}`.toLowerCase();
        const st = String(p.StatusPembayaran || '').toLowerCase();

        const cocokCari = !kataKunci || teks.includes(kataKunci);
        const cocokBulan = !filterBulan || tglKey === filterBulan;
        const cocokStatus = !filterStatus || st.includes(filterStatus);

        if (cocokCari && cocokBulan && cocokStatus) {
            const nom = Number(p.Nominal) || 0;
            totalSemua += nom;
            countTampil++;
            if (st.includes('lunas') || st.includes('sudah')) {
                totalSudah += nom;
                countSudah++;
            } else {
                totalBelum += nom;
                countBelum++;
            }
        }
    });

    // Update 3 Kartu Metrik Pajak
    if (document.getElementById('pajak-tot-semua')) {
        document.getElementById('pajak-tot-semua').textContent = formatRp(totalSemua);
    }
    if (document.getElementById('pajak-tot-count')) {
        document.getElementById('pajak-tot-count').textContent = `${countTampil} Catatan Pajak`;
    }
    if (document.getElementById('pajak-tot-belum')) {
        document.getElementById('pajak-tot-belum').textContent = formatRp(totalBelum);
    }
    if (document.getElementById('pajak-belum-count')) {
        document.getElementById('pajak-belum-count').textContent = `${countBelum} Transaksi Menunggu Pembayaran`;
    }
    if (document.getElementById('pajak-tot-sudah')) {
        document.getElementById('pajak-tot-sudah').textContent = formatRp(totalSudah);
    }
    if (document.getElementById('pajak-sudah-count')) {
        document.getElementById('pajak-sudah-count').textContent = `${countSudah} Transaksi Lunas / Setor Kas Negara`;
    }
    if (document.getElementById('pajak-lunas-persen')) {
        const pct = totalSemua > 0 ? Math.round((totalSudah / totalSemua) * 100) : 100;
        document.getElementById('pajak-lunas-persen').textContent = `${pct}% Tertib`;
    }

    // Filter tampilan baris pada tabel
    baris.forEach(tr => {
        if (tr.children.length === 1 && tr.firstElementChild && tr.firstElementChild.hasAttribute('colspan')) return;
        const teksBaris = tr.textContent.toLowerCase();
        const statusTd = tr.children[4] ? tr.children[4].textContent.toLowerCase() : '';
        const rawTgl = tr.getAttribute('data-tgl') || (tr.children[2] ? tr.children[2].textContent.trim() : '');
        const tglKey = typeof ambilBulanTahunDariTanggal === 'function' ? ambilBulanTahunDariTanggal(rawTgl) : '';

        const cocokCari = !kataKunci || teksBaris.includes(kataKunci);
        const cocokBulan = !filterBulan || tglKey === filterBulan;
        const cocokStatus = !filterStatus || statusTd.includes(filterStatus);

        if (cocokCari && cocokBulan && cocokStatus) {
            tr.classList.remove('paging-filtered-out');
        } else {
            tr.classList.add('paging-filtered-out');
        }
    });

    if (typeof perbaruiPagingTabel === 'function') {
        perbaruiPagingTabel('tabel-pajak', true);
    }
}

function bukaFormPajak(data = null) {
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Hanya User Admin yang berhak mencatat pajak.', 'error');
        return;
    }
    document.getElementById('form-pajak').reset();
    document.getElementById('pajak-id').value = '';
    document.getElementById('judul-modal-pajak').textContent = 'Catat Kewajiban Pajak';

    const now = new Date();
    const bulanList = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
    document.getElementById('pajak-bulan').value = bulanList[now.getMonth()];
    document.getElementById('pajak-tahun').value = now.getFullYear();
    document.getElementById('pajak-tgl').value = now.toISOString().split('T')[0];

    if (data) {
        document.getElementById('judul-modal-pajak').textContent = 'Ubah Catatan Pajak';
        document.getElementById('pajak-id').value = data.ID;
        document.getElementById('pajak-jenis').value = data.JenisPajak;
        document.getElementById('pajak-bulan').value = data.MasaPajakBulan;
        document.getElementById('pajak-tahun').value = data.MasaPajakTahun;
        document.getElementById('pajak-nominal').value = data.Nominal;
        document.getElementById('pajak-tgl').value = data.TanggalBayar || '';
        document.getElementById('pajak-status').value = data.StatusPembayaran;
        document.getElementById('pajak-ket').value = data.Keterangan || '';
    }
    bukaModal('modal-pajak');
}

async function simpanDataPajak(e) {
    e.preventDefault();
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Hanya User Admin yang berhak menyimpan data pajak.', 'error');
        return;
    }
    const btn = document.getElementById('btn-simpan-pajak');
    btn.disabled = true; btn.textContent = 'Menyimpan...';
    try {
        const data = {
            ID: document.getElementById('pajak-id').value,
            JenisPajak: document.getElementById('pajak-jenis').value,
            MasaPajakBulan: document.getElementById('pajak-bulan').value,
            MasaPajakTahun: document.getElementById('pajak-tahun').value,
            Nominal: parseNominal(document.getElementById('pajak-nominal').value),
            TanggalBayar: document.getElementById('pajak-tgl').value,
            StatusPembayaran: document.getElementById('pajak-status').value,
            Keterangan: document.getElementById('pajak-ket').value
        };
        const res = await panggil('simpanPajak', state.token, data);
        tampilToast('Data pajak berhasil disimpan & disinkronkan', 'sukses');
        tutupModal('modal-pajak');
        
        await muatPajak(true);
        if (typeof segarkanSemuaCacheDanTampilan === 'function') {
            segarkanSemuaCacheDanTampilan('Pajak');
        }
    } catch (err) {}
    finally { btn.disabled = false; btn.textContent = 'Simpan'; }
}
// ===== AKHIR BLOK: M7_PAJAK =====

// ===== BLOK: M9_INVOICE =====
// dataInvoiceCache declared in ScriptCore

let lastInvoiceFetchTime = 0;
async function muatInvoice(force = false) {
    const tbody = document.getElementById('tbody-invoice');
    if (!tbody) return;
    const now = Date.now();
    if (!force && dataInvoiceCache && dataInvoiceCache.length > 0) {
        renderTabelInvoice(dataInvoiceCache);
        if (now - lastInvoiceFetchTime < 30000) return;
    } else {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center py-4">Memuat data invoice...</td></tr>';
    }
    try {
        const res = await panggil('getInvoice', state.token);
        lastInvoiceFetchTime = Date.now();
        dataInvoiceCache = urutkanDataTerbaru(Array.isArray(res) ? res : [], 'Tanggal');
        renderTabelInvoice(dataInvoiceCache);
        if (typeof perbaruiOpsiFilterBulan === 'function') {
            perbaruiOpsiFilterBulan('filter-bulan-invoice', (dataInvoiceCache || []).map(x => x.Tanggal));
        }
    } catch (e) {
        if (!dataInvoiceCache || dataInvoiceCache.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" class="text-center py-4 text-bahaya">Gagal memuat data invoice</td></tr>';
        }
    }
}

function renderTabelInvoice(data) {
    const tbody = document.getElementById('tbody-invoice');
    if (!tbody) return;
    if (!data || data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center py-4 text-redup">Belum ada invoice yang dibuat. Klik tombol "+ Buat Invoice Baru" untuk membuat invoice pertama.</td></tr>';
        perbaruiPagingTabel('tabel-invoice');
        return;
    }

    tbody.innerHTML = data.map(inv => {
        let badgeStatus = 'bg-abu text-redup';
        if (inv.Status === 'Lunas') badgeStatus = 'badge-sukses';
        else if (inv.Status === 'Terkirim') badgeStatus = 'badge-biru';

        const tglStr = String(inv.Tanggal || '');
        return `
        <tr data-tgl="${esc(tglStr)}">
            <td data-label="No. Invoice">
                <a href="javascript:void(0)" onclick="bukaCetakInvoice('${inv.ID}')" class="font-bold text-utama hover-underline" title="Klik untuk pratinjau & cetak">
                    ${esc(inv.NoInvoice)}
                </a>
                <div class="text-xs text-redup">Trans: ${esc(inv.NoTrans || '-')}</div>
            </td>
            <td data-label="Tanggal">${esc(inv.Tanggal)}</td>
            <td data-label="Kepada Yth."><div class="font-bold">${esc(inv.Kepada)}</div></td>
            <td data-label="Pekerjaan">${esc(inv.JudulPekerjaan)}</td>
            <td data-label="Total Tagihan" class="text-right font-bold text-utama">${formatRp(inv.TotalTagihan)}</td>
            <td data-label="Status"><span class="badge ${badgeStatus}">${esc(inv.Status || 'Draft')}</span></td>
            <td data-label="Aksi" class="text-right">
                <div class="tabel-aksi">
                    <button type="button" class="btn-aksi-tabel btn-aksi-cetak" onclick="bukaCetakInvoice('${inv.ID}')" title="Pratinjau & Cetak Invoice" aria-label="Cetak Invoice">
                        <svg><use href="#icon-printer"></use></svg>
                    </button>
                    <button type="button" class="btn-aksi-tabel btn-aksi-edit admin-only" onclick='bukaFormInvoice(${JSON.stringify(inv).replace(/'/g, "&#39;")})' title="Ubah Invoice" aria-label="Ubah Invoice">
                        <svg><use href="#icon-edit"></use></svg>
                    </button>
                    <button type="button" class="btn-aksi-tabel btn-aksi-hapus admin-only" onclick="siapkanHapus('Invoice', '${inv.ID}')" title="Hapus Invoice" aria-label="Hapus Invoice">
                        <svg><use href="#icon-trash"></use></svg>
                    </button>
                </div>
            </td>
        </tr>
        `;
    }).join('');
    aturRoleTampilan();
    saringInvoice();
}

function saringInvoice() {
    const kataKunci = (document.getElementById('cari-invoice')?.value || '').toLowerCase().trim();
    const filterBulan = (document.getElementById('filter-bulan-invoice')?.value || '').trim();
    const filterStatus = (document.getElementById('filter-status-invoice')?.value || '').toLowerCase().trim();

    const tbody = document.getElementById('tbody-invoice');
    if (!tbody) return;
    const baris = tbody.querySelectorAll('tr');

    let totalTagihan = 0;
    let totalLunas = 0;
    let totalPiutang = 0;
    let countSemua = 0;
    let countLunas = 0;
    let countPiutang = 0;

    (dataInvoiceCache || []).forEach(inv => {
        const rawTgl = inv.Tanggal || '';
        const tglKey = typeof ambilBulanTahunDariTanggal === 'function' ? ambilBulanTahunDariTanggal(rawTgl) : '';
        const teks = `${inv.NoInvoice || ''} ${inv.Kepada || ''} ${inv.JudulPekerjaan || ''} ${inv.Status || ''}`.toLowerCase();
        const st = (inv.Status || '').toLowerCase();

        const cocokCari = !kataKunci || teks.includes(kataKunci);
        const cocokBulan = !filterBulan || tglKey === filterBulan;
        const cocokStatus = !filterStatus || st.includes(filterStatus);

        if (cocokCari && cocokBulan && cocokStatus) {
            const nom = parseNominal(inv.TotalTagihan);
            totalTagihan += nom;
            countSemua++;
            if (st.includes('lunas')) {
                totalLunas += nom;
                countLunas++;
            } else {
                totalPiutang += nom;
                countPiutang++;
            }
        }
    });

    const elTagihan = document.getElementById('invoice-tot-tagihan');
    if (elTagihan) elTagihan.textContent = formatRp(totalTagihan);

    const elCountSemua = document.getElementById('invoice-count-semua');
    if (elCountSemua) elCountSemua.textContent = countSemua + ' Invoice Tercatat';

    const elLunas = document.getElementById('invoice-tot-lunas');
    if (elLunas) elLunas.textContent = formatRp(totalLunas);

    const elCountLunas = document.getElementById('invoice-count-lunas');
    if (elCountLunas) elCountLunas.textContent = countLunas + ' Invoice Lunas';

    const elPiutang = document.getElementById('invoice-tot-piutang');
    if (elPiutang) elPiutang.textContent = formatRp(totalPiutang);

    const elCountPiutang = document.getElementById('invoice-count-piutang');
    if (elCountPiutang) elCountPiutang.textContent = countPiutang + ' Invoice Menunggu Bayar';

    baris.forEach(tr => {
        if (tr.children.length === 1 && tr.firstElementChild && tr.firstElementChild.hasAttribute('colspan')) return;
        const teksBaris = tr.textContent.toLowerCase();
        const statusTd = tr.children[5] ? tr.children[5].textContent.toLowerCase() : '';
        const rawTgl = tr.getAttribute('data-tgl') || (tr.children[1] ? tr.children[1].textContent.trim() : '');
        const tglKey = typeof ambilBulanTahunDariTanggal === 'function' ? ambilBulanTahunDariTanggal(rawTgl) : '';

        const cocokCari = !kataKunci || teksBaris.includes(kataKunci);
        const cocokBulan = !filterBulan || tglKey === filterBulan;
        const cocokStatus = !filterStatus || statusTd.includes(filterStatus);

        if (cocokCari && cocokBulan && cocokStatus) {
            tr.classList.remove('paging-filtered-out');
        } else {
            tr.classList.add('paging-filtered-out');
        }
    });

    if (typeof perbaruiPagingTabel === 'function') {
        perbaruiPagingTabel('tabel-invoice', true);
    }
}

async function bukaFormInvoice(data = null) {
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Hanya User Admin yang berhak membuat atau mengubah invoice.', 'error');
        return;
    }
    document.getElementById('form-invoice').reset();
    document.getElementById('invoice-id').value = '';
    document.getElementById('judul-modal-invoice').textContent = 'Buat Invoice Baru';
    document.getElementById('tbody-input-items-invoice').innerHTML = '';

    // Isi opsi proyek
    if (!dataProyekCache || dataProyekCache.length === 0) {
        try {
            dataProyekCache = await panggil('getProyek', state.token);
        } catch(e) {}
    }
    const selP = document.getElementById('invoice-proyek-pilih');
    if (selP) {
        selP.innerHTML = '<option value="">-- Tidak Terhubung / Manual --</option>' +
            (dataProyekCache || [])
            .filter(p => p.Status !== 'Lunas' || (data && (p.NamaProyek === data.JudulPekerjaan || (data.Keterangan && data.Keterangan.includes(p.ID)))))
            .map(p => `<option value="${p.ID}">${esc(p.NamaProyek)} (${esc(p.Klien || 'Klien')})</option>`).join('');
    }

    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    document.getElementById('invoice-tgl').value = todayStr;

    if (data) {
        document.getElementById('judul-modal-invoice').textContent = 'Ubah Invoice ' + (data.NoInvoice || '');
        document.getElementById('invoice-id').value = data.ID || '';
        document.getElementById('invoice-no').value = data.NoInvoice || '';
        document.getElementById('invoice-notrans').value = data.NoTrans || '';
        document.getElementById('invoice-tgl').value = data.Tanggal || todayStr;
        document.getElementById('invoice-kepada').value = data.Kepada || '';
        document.getElementById('invoice-pekerjaan').value = data.JudulPekerjaan || '';
        document.getElementById('invoice-ppn-persen').value = data.PpnPersen !== undefined ? data.PpnPersen : 0;
        document.getElementById('invoice-bank').value = data.BankPembayaran || 'Transfer Bank Jatim - A/N CV Bhaskara Solusindo Utama';
        document.getElementById('invoice-norek').value = data.NoRekening || '004-110-3361';
        document.getElementById('invoice-ttd').value = data.NamaPenandatangan || 'Gusti Muhammad Bahrudin';
        document.getElementById('invoice-status').value = data.Status || 'Draft';

        if (data.items && data.items.length > 0) {
            data.items.forEach(it => tambahBarisItemInvoice(it));
        } else {
            tambahBarisItemInvoice();
        }
    } else {
        // Generate No. Trans & No. Invoice default
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const nextNum = String(((dataInvoiceCache || []).length + 1)).padStart(3, '0');
        document.getElementById('invoice-notrans').value = nextNum;
        document.getElementById('invoice-no').value = `INV/${year}/${month}/${nextNum}`;
        document.getElementById('invoice-ppn-persen').value = 0;
        document.getElementById('invoice-bank').value = 'Transfer Bank Jatim - A/N CV Bhaskara Solusindo Utama';
        document.getElementById('invoice-norek').value = '004-110-3361';
        document.getElementById('invoice-ttd').value = 'Gusti Muhammad Bahrudin';
        document.getElementById('invoice-status').value = 'Draft';

        // Berikan contoh baris awal seperti template
        tambahBarisItemInvoice({ deskripsi: 'Lisensi Aplikasi Web-based Kurs Counter', qty: 1, harga: 3000000 });
        tambahBarisItemInvoice({ deskripsi: 'LED TV-32 Inch', qty: 1, harga: 2200000 });
        tambahBarisItemInvoice({ deskripsi: 'Android Box (Device Player)', qty: 1, harga: 2000000 });
        tambahBarisItemInvoice({ deskripsi: 'Jasa Instalasi', qty: 1, harga: 200000 });
    }

    hitungTotalInvoice();
    bukaModal('modal-invoice');
}

async function autoIsiProyekInvoice(idProyek) {
    if (!idProyek || !dataProyekCache) return;
    const p = dataProyekCache.find(x => x.ID === idProyek);
    if (p) {
        if (p.Klien) document.getElementById('invoice-kepada').value = p.Klien;
        if (p.NamaProyek) document.getElementById('invoice-pekerjaan').value = p.NamaProyek;

        try {
            const belanjaList = await panggil('getBelanjaProyek', state.token, idProyek);
            const tbody = document.getElementById('tbody-input-items-invoice');
            if (tbody && Array.isArray(belanjaList) && belanjaList.length > 0) {
                tbody.innerHTML = '';
                let totalBelanja = 0;
                belanjaList.forEach(b => {
                    const desk = String(b.Keterangan || b.Uraian || '')
                        .replace(/\[KAS:[^\]]+\]/g, '')
                        .replace(/\[BELANJA:[^\]]+\]/g, '')
                        .replace(/\[PROYEK:[^\]]+\]/g, '')
                        .replace(/\[SUMBER:[^\]]+\]/g, '')
                        .replace(/\[PERSEDIAAN:[^\]]+\]/g, '')
                        .trim() || b.KategoriKebutuhan || 'Belanja Proyek';
                    const qty = Number(b.Jumlah) > 0 ? Number(b.Jumlah) : 1;
                    const nom = Number(b.Nominal) || 0;
                    const harga = Number(b.HargaSatuan) > 0 ? Number(b.HargaSatuan) : (qty > 0 ? Number((nom / qty).toFixed(2)) : nom);
                    totalBelanja += nom;
                    tambahBarisItemInvoice({ deskripsi: desk, qty: qty, harga: harga });
                });
                const nilaiKontrak = Number(p.NilaiKontrak) || 0;
                const selisih = Number((nilaiKontrak - totalBelanja).toFixed(2));
                if (selisih > 0) {
                    tambahBarisItemInvoice({ deskripsi: `Jasa & Pelaksanaan Proyek: ${p.NamaProyek}`, qty: 1, harga: selisih });
                }
            }
        } catch (e) {}
    }
}

function tambahBarisItemInvoice(item = null) {
    const tbody = document.getElementById('tbody-input-items-invoice');
    const rowCount = tbody.children.length + 1;
    const tr = document.createElement('tr');

    const descVal = item ? esc(item.deskripsi || item.Deskripsi || '') : '';
    const qtyVal = item ? (Number(item.qty || item.Qty) || 1) : 1;
    const hargaVal = item ? (Number(item.harga || item.Harga || item.HargaSatuan) || 0) : 0;
    const hargaFormatted = typeof formatAngkaInput === 'function' ? formatAngkaInput(hargaVal) : hargaVal;
    const totalVal = qtyVal * hargaVal;

    tr.innerHTML = `
        <td class="text-center font-bold nomor-urut-item" style="vertical-align: middle;">${rowCount}</td>
        <td>
            <input type="text" class="input p-2 text-sm item-deskripsi" placeholder="Nama / deskripsi barang atau jasa" value="${descVal}" required>
        </td>
        <td>
            <input type="text" inputmode="decimal" class="input p-2 text-sm text-center item-qty" value="${qtyVal}" oninput="hitungTotalInvoice()" required>
        </td>
        <td>
            <input type="text" inputmode="decimal" class="input p-2 text-sm text-right item-harga" value="${hargaFormatted}" oninput="hitungTotalInvoice()" required>
        </td>
        <td class="text-right font-bold item-total-display" style="vertical-align: middle;">
            ${formatRp(totalVal)}
        </td>
        <td class="text-center" style="vertical-align: middle;">
            <button type="button" class="btn-aksi-tabel btn-aksi-hapus" onclick="hapusBarisItemInvoice(this)" title="Hapus baris ini" aria-label="Hapus baris">
                <svg><use href="#icon-trash"></use></svg>
            </button>
        </td>
    `;
    tbody.appendChild(tr);
    hitungTotalInvoice();
}

function hapusBarisItemInvoice(btn) {
    const tr = btn.closest('tr');
    if (tr) {
        tr.remove();
        // Perbarui nomor urut
        const rows = document.querySelectorAll('#tbody-input-items-invoice tr');
        rows.forEach((r, idx) => {
            const noCell = r.querySelector('.nomor-urut-item');
            if (noCell) noCell.textContent = idx + 1;
        });
        hitungTotalInvoice();
    }
}

function hitungTotalInvoice() {
    let subtotal = 0;
    const rows = document.querySelectorAll('#tbody-input-items-invoice tr');

    rows.forEach(r => {
        const qty = parseNominal(r.querySelector('.item-qty')?.value);
        const harga = parseNominal(r.querySelector('.item-harga')?.value);
        const totalBaris = qty * harga;
        subtotal += totalBaris;

        const disp = r.querySelector('.item-total-display');
        if (disp) disp.textContent = formatRp(totalBaris);
    });

    const persenPpn = parseNominal(document.getElementById('invoice-ppn-persen')?.value);
    const nominalPpn = Number((subtotal * (persenPpn / 100)).toFixed(2));
    const totalTagihan = subtotal + nominalPpn;

    document.getElementById('invoice-subtotal-text').textContent = formatRp(subtotal);
    document.getElementById('invoice-ppn-nominal-text').textContent = formatRp(nominalPpn);
    document.getElementById('invoice-total-text').textContent = formatRp(totalTagihan);

    return { subtotal, persenPpn, nominalPpn, totalTagihan };
}

async function simpanDataInvoice(e, callbackCetak = false) {
    if (e) e.preventDefault();
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Hanya User Admin yang berhak menyimpan invoice.', 'error');
        return;
    }
    const btn = document.getElementById('btn-simpan-invoice');
    if (btn) { btn.disabled = true; btn.textContent = 'Menyimpan...'; }

    try {
        const rows = document.querySelectorAll('#tbody-input-items-invoice tr');
        if (rows.length === 0) {
            tampilToast('Harap tambahkan minimal 1 baris barang/jasa.', 'error');
            return;
        }

        const items = [];
        let itemValid = true;
        rows.forEach(r => {
            const desc = r.querySelector('.item-deskripsi').value.trim();
            const qty = parseNominal(r.querySelector('.item-qty')?.value) || 1;
            const harga = parseNominal(r.querySelector('.item-harga')?.value);
            if (!desc) itemValid = false;
            items.push({
                deskripsi: desc,
                qty: qty,
                harga: harga,
                total: qty * harga
            });
        });

        if (!itemValid) {
            tampilToast('Semua deskripsi barang/jasa wajib diisi.', 'error');
            return;
        }

        const calc = hitungTotalInvoice();

        const data = {
            ID: document.getElementById('invoice-id').value,
            NoInvoice: document.getElementById('invoice-no').value.trim(),
            NoTrans: document.getElementById('invoice-notrans').value.trim(),
            Tanggal: document.getElementById('invoice-tgl').value,
            Kepada: document.getElementById('invoice-kepada').value.trim(),
            JudulPekerjaan: document.getElementById('invoice-pekerjaan').value.trim(),
            ItemsJSON: JSON.stringify(items),
            Subtotal: calc.subtotal,
            PpnPersen: calc.persenPpn,
            PpnNominal: calc.nominalPpn,
            TotalTagihan: calc.totalTagihan,
            BankPembayaran: document.getElementById('invoice-bank').value.trim(),
            NoRekening: document.getElementById('invoice-norek').value.trim(),
            AtasNama: 'CV Bhaskara Solusindo Utama',
            NamaPenandatangan: document.getElementById('invoice-ttd').value.trim(),
            Status: document.getElementById('invoice-status').value
        };

        const res = await panggil('simpanInvoice', state.token, data);
        if (data.Status === 'Lunas') {
            tampilToast('Invoice berstatus LUNAS! Dana masuk otomatis tercatat di Buku Arus Kas.', 'sukses');
        } else {
            tampilToast('Invoice berhasil disimpan', 'sukses');
        }
        tutupModal('modal-invoice');

        await muatInvoice(true);
        if (typeof segarkanSemuaCacheDanTampilan === 'function') {
            segarkanSemuaCacheDanTampilan('Invoice');
        }

        if (callbackCetak) {
            bukaCetakInvoice(res.ID);
        }
    } catch(err) {
        // Error sudah ditangani panggil()
    } finally {
        if (btn) { btn.disabled = false; btn.textContent = 'Simpan Invoice'; }
    }
}

function simpanDanCetakInvoice(e) {
    simpanDataInvoice(e, true);
}

function formatTanggalIndo(tglStr) {
    if (!tglStr) return '-';
    const parts = String(tglStr).split('-');
    if (parts.length === 3) {
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return tglStr;
}

// Alias fungsi pemformat tanggal Indonesia agar seragam
function formatTglIndo(tglStr) {
    return formatTanggalIndo(tglStr);
}

function bukaCetakInvoice(idInvoice) {
    const inv = (dataInvoiceCache || []).find(x => x.ID === idInvoice);
    if (!inv) {
        tampilToast('Data invoice tidak ditemukan.', 'error');
        return;
    }

    // Set nilai metadata cetak
    document.getElementById('print-notrans').textContent = inv.NoTrans || '-';
    document.getElementById('print-kepada').textContent = inv.Kepada || '-';
    document.getElementById('print-noinv').textContent = inv.NoInvoice || '-';
    document.getElementById('print-tgl').textContent = formatTanggalIndo(inv.Tanggal);
    document.getElementById('print-pekerjaan').textContent = inv.JudulPekerjaan || '-';

    // Rincian Items
    const items = inv.items || [];
    const tbody = document.getElementById('print-tbody-items');
    tbody.innerHTML = items.map((it, idx) => `
        <tr>
            <td style="text-align: center;">${idx + 1}</td>
            <td>${esc(it.deskripsi || it.Deskripsi || '')}</td>
            <td style="text-align: center;">${it.qty || it.Qty || 1}</td>
            <td style="text-align: right;">${formatRp(it.harga || it.Harga || 0)}</td>
            <td style="text-align: right; font-weight: 600;">${formatRp(it.total || it.Total || 0)}</td>
        </tr>
    `).join('');

    // Summary
    document.getElementById('print-subtotal').textContent = formatRp(inv.Subtotal);
    const persenPpn = inv.PpnPersen || 0;
    document.getElementById('print-ppn-label').textContent = `PPN (${persenPpn}%)`;
    document.getElementById('print-ppn').textContent = formatRp(inv.PpnNominal);
    document.getElementById('print-total').textContent = formatRp(inv.TotalTagihan);

    // Footer
    document.getElementById('print-bank-text').textContent = inv.BankPembayaran || 'Transfer Bank Jatim - A/N CV Bhaskara Solusindo Utama';
    document.getElementById('print-norek-text').textContent = inv.NoRekening || '004-110-3361';
    document.getElementById('print-ttd-text').textContent = `(${inv.NamaPenandatangan || 'Gusti Muhammad Bahrudin'})`;

    bukaModal('modal-print-invoice');
}

function cetakDokumenInvoice() {
    if (typeof kirimLogAktivitasFrontend === 'function') {
        const noInv = document.getElementById('print-noinv') ? document.getElementById('print-noinv').textContent : '-';
        kirimLogAktivitasFrontend('Invoice Tagihan', 'CETAK_PDF', 'Mencetak Invoice ' + noInv, { noInvoice: noInv }, noInv);
    }
    window.print();
}
// ===== AKHIR BLOK: M9_INVOICE =====

// ===== BLOK: M16_PENGELUARAN_OPERASIONAL =====
let dataOperasionalCache = null;
let lastOperasionalFetchTime = 0;

async function muatOperasional(force = false) {
    const tbody = document.getElementById('tbody-operasional');
    if (!tbody) return;

    const now = Date.now();
    if (!force && dataOperasionalCache && dataOperasionalCache.daftar && dataOperasionalCache.daftar.length > 0) {
        renderTabelOperasional(dataOperasionalCache.daftar, dataOperasionalCache.ringkasan);
        if (now - lastOperasionalFetchTime < 20000) return;
    } else {
        tbody.innerHTML = '<tr><td colspan="8" class="text-center py-4">Memuat data pengeluaran operasional...</td></tr>';
    }

    try {
        const res = await panggil('getPengeluaranOperasional', state.token);
        lastOperasionalFetchTime = Date.now();
        dataOperasionalCache = res;
        renderTabelOperasional(res.daftar || [], res.ringkasan || {});
        if (typeof perbaruiOpsiFilterBulan === 'function') {
            perbaruiOpsiFilterBulan('filter-bulan-operasional', (res.daftar || []).map(x => x.Tanggal));
        }
    } catch(err) {
        console.error('Gagal memuat pengeluaran operasional:', err);
        if (!dataOperasionalCache || !dataOperasionalCache.daftar) {
            tbody.innerHTML = '<tr><td colspan="8" class="text-center py-4 text-bahaya">Gagal memuat pengeluaran operasional: ' + (err.message || err) + '</td></tr>';
        }
    }
}

function renderTabelOperasional(daftar, ringkasan = {}) {
    const tbody = document.getElementById('tbody-operasional');
    if (!tbody) return;

    // Perbarui 4 Kartu di atas tabel
    const elTot = document.getElementById('ops-tot-pengeluaran');
    if (elTot) elTot.textContent = formatRp(ringkasan.totalPengeluaran || 0);

    const elCount = document.getElementById('ops-count-transaksi');
    if (elCount) elCount.textContent = (ringkasan.totalTransaksi || 0) + ' Transaksi Tercatat';

    const elStripBulan = document.getElementById('ops-strip-bulan');
    if (elStripBulan) elStripBulan.textContent = 'Bulan Ini: ' + formatRp(ringkasan.totalBulanIni || 0);

    const elKantor = document.getElementById('ops-tot-kantor');
    if (elKantor) elKantor.textContent = formatRp(ringkasan.totalKantor || 0);

    const elStripKantor = document.getElementById('ops-strip-kantor-count');
    if (elStripKantor) elStripKantor.textContent = (ringkasan.countKantor || 0) + ' Transaksi';

    const elAdmin = document.getElementById('ops-tot-admin');
    if (elAdmin) elAdmin.textContent = formatRp(ringkasan.totalAdmin || 0);

    const elStripAdmin = document.getElementById('ops-strip-admin-count');
    if (elStripAdmin) elStripAdmin.textContent = (ringkasan.countAdmin || 0) + ' Transaksi';

    const elRata = document.getElementById('ops-rata-bulanan');
    if (elRata) elRata.textContent = formatRp(ringkasan.rataBulanan || 0);

    if (!daftar || daftar.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" class="text-center py-4 text-redup">Belum ada catatan pengeluaran operasional. Klik tombol "+ Catat Biaya Operasional" untuk menambahkan.</td></tr>';
        if (typeof perbaruiPagingTabel === 'function') perbaruiPagingTabel('tabel-operasional', true);
        return;
    }

    tbody.innerHTML = daftar.map(t => {
        const nom = Number(t.Nominal) || 0;
        const qty = Number(t.Jumlah) || (Number(t.Qty) || 1);
        const hargaSatuan = Number(t.HargaSatuan) || (qty > 0 ? Math.round(nom / qty) : nom);
        const ket = esc(t.Keterangan || '-');
        const kat = esc(t.KategoriTransaksi || 'Operasional CV');
        const item = esc(t.KategoriItem || '-');
        const tglTampil = formatTanggalIndo(t.Tanggal);
        const tglStr = String(t.Tanggal || '');

        return `
        <tr data-tgl="${esc(tglStr)}">
            <td data-label="Tanggal">${tglTampil}</td>
            <td data-label="Kategori"><span class="badge badge-peringatan">${kat}</span></td>
            <td data-label="Item Kebutuhan"><span class="font-bold text-sm" style="color: #1E293B;">${item}</span></td>
            <td data-label="Keterangan / Keperluan">${ket}</td>
            <td data-label="Qty" class="text-center font-bold">${qty}</td>
            <td data-label="Harga Satuan" class="text-right text-redup">${formatRp(hargaSatuan)}</td>
            <td data-label="Total Nominal" class="text-right font-bold" style="color: #DC2626;">${formatRp(nom)}</td>
            <td data-label="Aksi" class="admin-only text-right">
                <div class="tabel-aksi">
                    <button type="button" class="btn-aksi-tabel btn-aksi-edit" onclick='bukaEditOperasional(${JSON.stringify(t).replace(/'/g, "&#39;")})' title="Ubah Biaya Operasional" aria-label="Ubah Biaya Operasional">
                        <svg><use href="#icon-edit"></use></svg>
                    </button>
                    <button type="button" class="btn-aksi-tabel btn-aksi-hapus" onclick="hapusOperasional('${t.ID}')" title="Hapus Biaya Operasional" aria-label="Hapus Biaya Operasional">
                        <svg><use href="#icon-trash"></use></svg>
                    </button>
                </div>
            </td>
        </tr>
        `;
    }).join('');

    aturRoleTampilan();
    saringOperasional();
}

function saringOperasional() {
    const kataKunci = (document.getElementById('cari-operasional')?.value || '').toLowerCase().trim();
    const filterBulan = (document.getElementById('filter-bulan-operasional')?.value || '').trim();
    const filterKat = (document.getElementById('filter-kat-operasional')?.value || '').toLowerCase().trim();

    const tbody = document.getElementById('tbody-operasional');
    if (!tbody) return;
    const baris = tbody.querySelectorAll('tr');

    const daftarSemua = (dataOperasionalCache && dataOperasionalCache.daftar) ? dataOperasionalCache.daftar : [];

    let totalPengeluaran = 0;
    let totalKantor = 0;
    let totalAdmin = 0;
    let totalBulanIni = 0;
    let countTransaksi = 0;
    const bulanUnikSet = new Set();
    const nowMonthKey = new Date().toISOString().slice(0, 7);

    daftarSemua.forEach(t => {
        const rawTgl = t.Tanggal || '';
        const tglKey = typeof ambilBulanTahunDariTanggal === 'function' ? ambilBulanTahunDariTanggal(rawTgl) : '';
        const teks = `${t.Keterangan || ''} ${t.KategoriTransaksi || ''} ${t.KategoriItem || ''}`.toLowerCase();
        const katTrans = (t.KategoriTransaksi || '').toLowerCase();

        const cocokCari = !kataKunci || teks.includes(kataKunci);
        const cocokBulan = !filterBulan || tglKey === filterBulan;
        const cocokKat = !filterKat || katTrans.includes(filterKat);

        if (cocokCari && cocokBulan && cocokKat) {
            const nom = Number(t.Nominal) || 0;
            totalPengeluaran += nom;
            countTransaksi++;
            if (tglKey) bulanUnikSet.add(tglKey);
            if (tglKey === nowMonthKey) totalBulanIni += nom;

            if (katTrans.includes('administrasi') || katTrans.includes('kantor') && katTrans.includes('adm')) {
                totalAdmin += nom;
            } else if (katTrans.includes('operasional')) {
                totalKantor += nom;
            } else {
                totalKantor += nom;
            }
        }
    });

    const jmlBulan = Math.max(1, bulanUnikSet.size || 1);
    const rataBulanan = Math.round(totalPengeluaran / jmlBulan);

    // Update 4 Kartu Metrik Operasional
    const elTot = document.getElementById('ops-tot-pengeluaran');
    if (elTot) elTot.textContent = formatRp(totalPengeluaran);

    const elCount = document.getElementById('ops-count-transaksi');
    if (elCount) elCount.textContent = countTransaksi + ' Transaksi Tercatat';

    const elStripBulan = document.getElementById('ops-strip-bulan');
    if (elStripBulan) elStripBulan.textContent = 'Bulan Ini: ' + formatRp(totalBulanIni);

    const elKantor = document.getElementById('ops-tot-kantor');
    if (elKantor) elKantor.textContent = formatRp(totalKantor);

    const elAdmin = document.getElementById('ops-tot-admin');
    if (elAdmin) elAdmin.textContent = formatRp(totalAdmin);

    const elRata = document.getElementById('ops-rata-bulanan');
    if (elRata) elRata.textContent = formatRp(rataBulanan);

    // Filter baris DOM tabel
    baris.forEach(tr => {
        if (tr.children.length === 1 && tr.firstElementChild && tr.firstElementChild.hasAttribute('colspan')) return;
        const teksBaris = tr.textContent.toLowerCase();
        const katTd = tr.children[1] ? tr.children[1].textContent.toLowerCase() : '';
        const rawTgl = tr.getAttribute('data-tgl') || (tr.children[0] ? tr.children[0].textContent.trim() : '');
        const tglKey = typeof ambilBulanTahunDariTanggal === 'function' ? ambilBulanTahunDariTanggal(rawTgl) : '';

        const cocokCari = !kataKunci || teksBaris.includes(kataKunci);
        const cocokBulan = !filterBulan || tglKey === filterBulan;
        const cocokKat = !filterKat || katTd.includes(filterKat);

        if (cocokCari && cocokBulan && cocokKat) {
            tr.classList.remove('paging-filtered-out');
        } else {
            tr.classList.add('paging-filtered-out');
        }
    });

    if (typeof perbaruiPagingTabel === 'function') {
        perbaruiPagingTabel('tabel-operasional', true);
    }
}

let modeKasKhusus = null;

function bukaModalOperasional() {
    modeKasKhusus = 'operasional';
    bukaFormArusKas();
    document.getElementById('judul-modal-aruskas').textContent = 'Catat Biaya Operasional';
    const elJenis = document.getElementById('kas-jenis');
    if (elJenis) {
        elJenis.value = 'Pengeluaran (Belanja)';
        elJenis.disabled = true; // Kunci ke pengeluaran
    }
    const daftarKatOps = ['Operasional CV', 'Administrasi & Kantor', 'Lain-lain'];
    perbaruiPilihanKategoriKas('Operasional CV', null, null, daftarKatOps);
}

function bukaEditOperasional(data) {
    modeKasKhusus = 'operasional';
    bukaFormArusKas(data);
    document.getElementById('judul-modal-aruskas').textContent = 'Ubah Biaya Operasional';
    const elJenis = document.getElementById('kas-jenis');
    if (elJenis) {
        elJenis.value = 'Pengeluaran (Belanja)';
        elJenis.disabled = true;
    }
    const daftarKatOps = ['Operasional CV', 'Administrasi & Kantor', 'Lain-lain'];
    perbaruiPilihanKategoriKas(data.KategoriTransaksi || 'Operasional CV', data.KategoriItem, null, daftarKatOps);
}

function hapusOperasional(id) {
    bukaKonfirmasiKustom({
        judul: 'Hapus Biaya Operasional',
        pesan: 'Apakah Anda yakin ingin menghapus catatan pengeluaran operasional ini? Data pada Buku Arus Kas akan ikut terhapus secara otomatis.',
        tipe: 'bahaya',
        teksYa: 'Ya, Hapus',
        aksiYa: async () => {
            try {
                await panggil('hapusArusKas', state.token, id);
                tampilToast('Pengeluaran operasional berhasil dihapus!', 'sukses');
                await muatOperasional(true);
                await muatArusKas(true);
                if (typeof segarkanSemuaCacheDanTampilan === 'function') {
                    segarkanSemuaCacheDanTampilan('Operasional');
                }
            } catch(e) {
                tampilToast(e.message || 'Gagal menghapus operasional', 'error');
            }
        }
    });
}
// ===== AKHIR BLOK: M16_PENGELUARAN_OPERASIONAL =====
