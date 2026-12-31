// ===== BLOK: M2_SEKUTU_PASIF (Alokasi 30%) =====
// dataSekutuPasifCache declared in ScriptCore
let lastPasifFetchTime = 0;
async function muatSekutuPasif(force = false) {
    const tbody = document.getElementById('tbody-sekutupasif') || document.getElementById('tbody-sekutu1');
    if (!tbody) return;
    const now = Date.now();
    if (!force && dataSekutuPasifCache && dataSekutuPasifCache.length > 0) {
        renderTabelSekutuPasif(dataSekutuPasifCache);
        if (now - lastPasifFetchTime < 30000) return;
    } else {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4">Memuat data sekutu pasif...</td></tr>';
    }
    try {
        const res = await panggil('getSekutuPasif', state.token);
        lastPasifFetchTime = Date.now();
        dataSekutuPasifCache = urutkanDataTerbaru(Array.isArray(res) ? res : []);
        renderTabelSekutuPasif(dataSekutuPasifCache);
    } catch (e) {
        if (!dataSekutuPasifCache || dataSekutuPasifCache.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-bahaya">Gagal memuat data sekutu pasif</td></tr>';
        }
    }
}

function renderTabelSekutuPasif(data) {
    const tbody = document.getElementById('tbody-sekutupasif') || document.getElementById('tbody-sekutu1');
    if (!tbody) return;
    if (!data || data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-redup">Belum ada data sekutu pasif (Alokasi 30%). Silakan tambah sekutu.</td></tr>';
        perbaruiPagingTabel('tabel-sekutupasif');
        return;
    }
    const totalPersen = data.reduce((s, x) => s + (Number(x.PersentaseBagiHasil) || 0), 0);
    const efektifTotal = (totalPersen * 0.30).toFixed(1);
    
    tbody.innerHTML = data.map(s => {
        const persenInternal = Number(s.PersentaseBagiHasil || 0);
        const persenEfektif = (persenInternal * 0.30).toFixed(1);
        return `
        <tr>
            <td data-label="Nama Sekutu Pasif"><div class="font-bold">${esc(s.NamaSekutu)}</div></td>
            <td data-label="Jenis Sekutu"><span class="badge badge-biru">${esc(s.JenisSekutu || 'Pasif')}</span></td>
            <td data-label="Porsi Internal" class="text-right font-bold text-utama">${persenInternal}%</td>
            <td data-label="Efektif dr Laba CV" class="text-right font-bold" style="color:#0284C7">${persenEfektif}%</td>
            <td data-label="Status"><span class="badge ${s.Status === 'Aktif' ? 'badge-sukses' : 'bg-abu text-redup'}">${esc(s.Status)}</span></td>
            <td data-label="Aksi" class="admin-only text-right">
                <div class="tabel-aksi">
                    <button type="button" class="btn-aksi-tabel btn-aksi-edit" onclick='bukaFormSekutuPasif(${JSON.stringify(s).replace(/'/g, "&#39;")})' title="Ubah Sekutu Pasif" aria-label="Ubah Sekutu Pasif">
                        <svg><use href="#icon-edit"></use></svg>
                    </button>
                    <button type="button" class="btn-aksi-tabel btn-aksi-hapus" onclick="siapkanHapus('SekutuPasif', '${s.ID}')" title="Hapus Sekutu Pasif" aria-label="Hapus Sekutu Pasif">
                        <svg><use href="#icon-trash"></use></svg>
                    </button>
                </div>
            </td>
        </tr>
        `;
    }).join('') + `
        <tr class="font-bold baris-total" style="background:#F8FAFC">
            <td colspan="2" class="text-redup" style="padding:10px 12px">Total Porsi Pasif (${data.length} Sekutu)</td>
            <td class="text-right" style="padding:10px 12px;color:${Math.abs(totalPersen - 100) < 0.1 ? '#16A34A' : '#DC2626'}">${totalPersen.toFixed(1)}%</td>
            <td class="text-right" style="padding:10px 12px;color:${Math.abs(totalPersen - 100) < 0.1 ? '#16A34A' : '#DC2626'}">${efektifTotal}%</td>
            <td colspan="2" class="text-xs ${Math.abs(totalPersen - 100) < 0.1 ? 'text-sukses' : 'text-bahaya'}" style="padding:10px 12px;">
                ${Math.abs(totalPersen - 100) < 0.1 ? '✓ Pas 100% (Porsi 30% CV)' : '⚠ Belum 100%'}
            </td>
        </tr>
    `;
    aturRoleTampilan();
    perbaruiPagingTabel('tabel-sekutupasif');
}

function bukaFormSekutuPasif(data = null) {
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Hanya User Admin yang berhak menambah atau mengubah data sekutu pasif.', 'error');
        return;
    }
    const form = document.getElementById('form-sekutupasif') || document.getElementById('form-sekutu1');
    if (form) form.reset();
    const idEl = document.getElementById('sekutupasif-id') || document.getElementById('sekutu1-id');
    const judulEl = document.getElementById('judul-modal-sekutupasif') || document.getElementById('judul-modal-sekutu1');
    if (idEl) idEl.value = '';
    if (judulEl) judulEl.textContent = 'Tambah Sekutu Pasif';

    if (data) {
        if (judulEl) judulEl.textContent = 'Ubah Sekutu Pasif';
        if (idEl) idEl.value = data.ID;
        const namaEl = document.getElementById('sekutupasif-nama') || document.getElementById('sekutu1-nama');
        const jenisEl = document.getElementById('sekutupasif-jenis') || document.getElementById('sekutu1-jenis');
        const persenEl = document.getElementById('sekutupasif-persen') || document.getElementById('sekutu1-persen');
        const statusEl = document.getElementById('sekutupasif-status') || document.getElementById('sekutu1-status');
        if (namaEl) namaEl.value = data.NamaSekutu;
        if (jenisEl) jenisEl.value = data.JenisSekutu || 'Pasif';
        if (persenEl) persenEl.value = data.PersentaseBagiHasil;
        if (statusEl) statusEl.value = data.Status;
    }
    bukaModal(document.getElementById('modal-sekutupasif') ? 'modal-sekutupasif' : 'modal-sekutu1');
}

async function simpanDataSekutuPasif(e) {
    e.preventDefault();
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Hanya User Admin yang berhak menyimpan data sekutu pasif.', 'error');
        return;
    }
    const btn = document.getElementById('btn-simpan-sekutupasif') || document.getElementById('btn-simpan-sekutu1');
    if (btn) { btn.disabled = true; btn.textContent = 'Menyimpan...'; }
    try {
        const idVal = (document.getElementById('sekutupasif-id') || document.getElementById('sekutu1-id')).value;
        const namaVal = (document.getElementById('sekutupasif-nama') || document.getElementById('sekutu1-nama')).value;
        const jenisVal = (document.getElementById('sekutupasif-jenis') || document.getElementById('sekutu1-jenis')).value || 'Pasif';
        const persenVal = parseNominal((document.getElementById('sekutupasif-persen') || document.getElementById('sekutu1-persen')).value);
        const statusVal = (document.getElementById('sekutupasif-status') || document.getElementById('sekutu1-status')).value;
        
        const data = {
            ID: idVal,
            NamaSekutu: namaVal,
            JenisSekutu: jenisVal,
            PersentaseBagiHasil: persenVal,
            Status: statusVal
        };
        const res = await panggil('simpanSekutuPasif', state.token, data);
        tampilToast('Data sekutu pasif berhasil disimpan', 'sukses');
        tutupModal(document.getElementById('modal-sekutupasif') ? 'modal-sekutupasif' : 'modal-sekutu1');
        
        await muatSekutuPasif(true);
        if (typeof segarkanSemuaCacheDanTampilan === 'function') {
            segarkanSemuaCacheDanTampilan('SekutuPasif');
        }
    } catch (err) {}
    finally { if (btn) { btn.disabled = false; btn.textContent = 'Simpan'; } }
}



// ===== BLOK: M2_SEKUTU_AKTIF (Alokasi 50%) =====
// dataSekutuAktifCache declared in ScriptCore
let lastAktifFetchTime = 0;
async function muatSekutuAktif(force = false) {
    const tbody = document.getElementById('tbody-sekutuaktif') || document.getElementById('tbody-sekutu2');
    if (!tbody) return;
    const now = Date.now();
    if (!force && dataSekutuAktifCache && dataSekutuAktifCache.length > 0) {
        renderTabelSekutuAktif(dataSekutuAktifCache);
        if (now - lastAktifFetchTime < 30000) return;
    } else {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4">Memuat data sekutu aktif...</td></tr>';
    }
    try {
        const res = await panggil('getSekutuAktif', state.token);
        lastAktifFetchTime = Date.now();
        dataSekutuAktifCache = urutkanDataTerbaru(Array.isArray(res) ? res : []);
        renderTabelSekutuAktif(dataSekutuAktifCache);
    } catch (e) {
        if (!dataSekutuAktifCache || dataSekutuAktifCache.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-bahaya">Gagal memuat data sekutu aktif</td></tr>';
        }
    }
}

function renderTabelSekutuAktif(data) {
    const tbody = document.getElementById('tbody-sekutuaktif') || document.getElementById('tbody-sekutu2');
    if (!tbody) return;
    if (!data || data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-redup">Belum ada data sekutu aktif (Alokasi 50%). Silakan tambah sekutu.</td></tr>';
        perbaruiPagingTabel('tabel-sekutuaktif');
        return;
    }
    const totalPersen = data.reduce((s, x) => s + (Number(x.PersentaseBagiHasil) || 0), 0);
    const efektifTotal = (totalPersen * 0.50).toFixed(1);

    tbody.innerHTML = data.map(s => {
        const persenInternal = Number(s.PersentaseBagiHasil || 0);
        const persenEfektif = (persenInternal * 0.50).toFixed(1);
        return `
        <tr>
            <td data-label="Nama Sekutu Aktif"><div class="font-bold">${esc(s.NamaSekutu)}</div></td>
            <td data-label="Peran / Jabatan"><span class="badge" style="background:#EDE9FE; color:#7C3AED;">${esc(s.JenisSekutu)}</span></td>
            <td data-label="Porsi Internal" class="text-right font-bold text-utama">${persenInternal}%</td>
            <td data-label="Efektif dr Laba CV" class="text-right font-bold" style="color:#7C3AED">${persenEfektif}%</td>
            <td data-label="Status"><span class="badge ${s.Status === 'Aktif' ? 'badge-sukses' : 'bg-abu text-redup'}">${esc(s.Status)}</span></td>
            <td data-label="Aksi" class="admin-only text-right">
                <div class="tabel-aksi">
                    <button type="button" class="btn-aksi-tabel btn-aksi-edit" onclick='bukaFormSekutuAktif(${JSON.stringify(s).replace(/'/g, "&#39;")})' title="Ubah Sekutu Aktif" aria-label="Ubah Sekutu Aktif">
                        <svg><use href="#icon-edit"></use></svg>
                    </button>
                    <button type="button" class="btn-aksi-tabel btn-aksi-hapus" onclick="siapkanHapus('SekutuAktif', '${s.ID}')" title="Hapus Sekutu Aktif" aria-label="Hapus Sekutu Aktif">
                        <svg><use href="#icon-trash"></use></svg>
                    </button>
                </div>
            </td>
        </tr>
        `;
    }).join('') + `
        <tr class="font-bold baris-total" style="background:#F8FAFC">
            <td colspan="2" class="text-redup" style="padding:10px 12px">Total Porsi Aktif (${data.length} Sekutu)</td>
            <td class="text-right" style="padding:10px 12px;color:${Math.abs(totalPersen - 100) < 0.1 ? '#16A34A' : '#DC2626'}">${totalPersen.toFixed(1)}%</td>
            <td class="text-right" style="padding:10px 12px;color:${Math.abs(totalPersen - 100) < 0.1 ? '#16A34A' : '#DC2626'}">${efektifTotal}%</td>
            <td colspan="2" class="text-xs ${Math.abs(totalPersen - 100) < 0.1 ? 'text-sukses' : 'text-bahaya'}" style="padding:10px 12px;">
                ${Math.abs(totalPersen - 100) < 0.1 ? '✓ Pas 100% (Porsi 50% CV)' : '⚠ Belum 100%'}
            </td>
        </tr>
    `;
    aturRoleTampilan();
    perbaruiPagingTabel('tabel-sekutuaktif');
}

function bukaFormSekutuAktif(data = null) {
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Hanya User Admin yang berhak menambah atau mengubah data sekutu aktif.', 'error');
        return;
    }
    const form = document.getElementById('form-sekutuaktif') || document.getElementById('form-sekutu2');
    if (form) form.reset();
    const idEl = document.getElementById('sekutuaktif-id') || document.getElementById('sekutu2-id');
    const judulEl = document.getElementById('judul-modal-sekutuaktif') || document.getElementById('judul-modal-sekutu2');
    if (idEl) idEl.value = '';
    if (judulEl) judulEl.textContent = 'Tambah Sekutu Aktif';

    if (data) {
        if (judulEl) judulEl.textContent = 'Ubah Sekutu Aktif';
        if (idEl) idEl.value = data.ID;
        const namaEl = document.getElementById('sekutuaktif-nama') || document.getElementById('sekutu2-nama');
        const jenisEl = document.getElementById('sekutuaktif-jenis') || document.getElementById('sekutu2-jenis');
        const persenEl = document.getElementById('sekutuaktif-persen') || document.getElementById('sekutu2-persen');
        const statusEl = document.getElementById('sekutuaktif-status') || document.getElementById('sekutu2-status');
        if (namaEl) namaEl.value = data.NamaSekutu;
        if (jenisEl) jenisEl.value = data.JenisSekutu;
        if (persenEl) persenEl.value = data.PersentaseBagiHasil;
        if (statusEl) statusEl.value = data.Status;
    }
    bukaModal(document.getElementById('modal-sekutuaktif') ? 'modal-sekutuaktif' : 'modal-sekutu2');
}

async function simpanDataSekutuAktif(e) {
    e.preventDefault();
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Hanya User Admin yang berhak menyimpan data sekutu aktif.', 'error');
        return;
    }
    const btn = document.getElementById('btn-simpan-sekutuaktif') || document.getElementById('btn-simpan-sekutu2');
    if (btn) { btn.disabled = true; btn.textContent = 'Menyimpan...'; }
    try {
        const idVal = (document.getElementById('sekutuaktif-id') || document.getElementById('sekutu2-id')).value;
        const namaVal = (document.getElementById('sekutuaktif-nama') || document.getElementById('sekutu2-nama')).value;
        const jenisVal = (document.getElementById('sekutuaktif-jenis') || document.getElementById('sekutu2-jenis')).value;
        const persenVal = parseNominal((document.getElementById('sekutuaktif-persen') || document.getElementById('sekutu2-persen')).value);
        const statusVal = (document.getElementById('sekutuaktif-status') || document.getElementById('sekutu2-status')).value;
        
        const data = {
            ID: idVal,
            NamaSekutu: namaVal,
            JenisSekutu: jenisVal,
            PersentaseBagiHasil: persenVal,
            Status: statusVal
        };
        const res = await panggil('simpanSekutuAktif', state.token, data);
        tampilToast('Data sekutu aktif berhasil disimpan', 'sukses');
        tutupModal(document.getElementById('modal-sekutuaktif') ? 'modal-sekutuaktif' : 'modal-sekutu2');
        
        await muatSekutuAktif(true);
        if (typeof segarkanSemuaCacheDanTampilan === 'function') {
            segarkanSemuaCacheDanTampilan('SekutuAktif');
        }
    } catch (err) {}
    finally { if (btn) { btn.disabled = false; btn.textContent = 'Simpan'; } }
}

// ===== AKHIR BLOK: M2_SEKUTU_PASIF_AKTIF =====

// ===== BLOK: M8_WEB =====
let dataWebCache = null;
let lastWebFetchTime = 0;
async function muatWebForm(force = false) {
    const now = Date.now();
    if (!force && dataWebCache && (now - lastWebFetchTime < 60000)) {
        isiFormWeb_(dataWebCache);
        if (isAdmin()) muatKonfigurasiWA_();
        return;
    }
    try {
        const data = await panggil('getPengaturanWeb', state.token);
        lastWebFetchTime = Date.now();
        dataWebCache = data;
        isiFormWeb_(data);
        if (isAdmin()) muatKonfigurasiWA_();
    } catch(e) {}
}

function ubahProviderWA() {
    const prov = document.getElementById('wa-notif-provider')?.value || 'fonnte';
    const wrapUrl = document.getElementById('wrap-wa-notif-url');
    if (wrapUrl) {
        if (prov === 'fonnte') wrapUrl.classList.add('sembunyi');
        else wrapUrl.classList.remove('sembunyi');
    }
}

async function muatKonfigurasiWA_() {
    try {
        const cfg = await panggil('getKonfigurasiWA', state.token);
        if (!cfg) return;
        const elAktif = document.getElementById('wa-notif-aktif');
        const elTarget = document.getElementById('wa-notif-target');
        const elProv = document.getElementById('wa-notif-provider');
        const elUrl = document.getElementById('wa-notif-url');
        const elToken = document.getElementById('wa-notif-token');
        const elTokenInfo = document.getElementById('wa-notif-token-info');
        const elBadge = document.getElementById('wa-notif-badge');

        if (elAktif) elAktif.checked = cfg.aktif !== false;
        if (elTarget) elTarget.value = cfg.target || '';
        if (elProv) elProv.value = cfg.provider || 'fonnte';
        if (elUrl) elUrl.value = cfg.webhookUrl || '';
        if (elToken) {
            elToken.value = '';
            elToken.placeholder = cfg.hasToken ? ('Token tersimpan: ' + cfg.maskedToken) : 'Masukkan token gateway WA...';
        }
        if (elTokenInfo) {
            elTokenInfo.textContent = cfg.hasToken
                ? 'Token aktif (' + cfg.maskedToken + '). Kosongkan jika tidak ingin mengubah token.'
                : 'Belum ada token tersimpan. Diperlukan untuk kirim otomatis tanpa klik manual.';
        }
        if (elBadge) {
            if (!cfg.aktif) {
                elBadge.className = 'badge badge-amber-soft';
                elBadge.textContent = 'Nonaktif';
            } else if ((cfg.hasToken || cfg.provider === 'custom') && cfg.target) {
                elBadge.className = 'badge badge-sukses';
                elBadge.textContent = 'Siap Kirim Otomatis';
            } else {
                elBadge.className = 'badge badge-light';
                elBadge.textContent = 'Belum Lengkap';
            }
        }
        ubahProviderWA();
    } catch (e) {}
}

async function simpanKonfigurasiWADariTampilan() {
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Hanya User Admin yang berhak mengubah pengaturan WhatsApp.', 'error');
        return;
    }
    const btn = document.getElementById('btn-simpan-wa');
    if (btn) { btn.disabled = true; btn.textContent = 'Menyimpan...'; }
    try {
        await panggil('simpanKonfigurasiWA', state.token, {
            aktif: Boolean(document.getElementById('wa-notif-aktif')?.checked),
            target: document.getElementById('wa-notif-target')?.value.trim() || '',
            provider: document.getElementById('wa-notif-provider')?.value || 'fonnte',
            webhookUrl: document.getElementById('wa-notif-url')?.value.trim() || '',
            apiToken: document.getElementById('wa-notif-token')?.value.trim() || ''
        });
        tampilToast('Pengaturan notifikasi WhatsApp berhasil disimpan!', 'sukses');
        await muatKonfigurasiWA_();
    } catch (err) {
        tampilToast(err.message || 'Gagal menyimpan pengaturan WhatsApp', 'error');
    } finally {
        if (btn) { btn.disabled = false; btn.textContent = 'Simpan Pengaturan WA'; }
    }
}

async function tesNotifikasiWADariTampilan() {
    if (!isAdmin()) return;
    const btn = document.getElementById('btn-tes-wa');
    if (btn) { btn.disabled = true; btn.textContent = 'Mengirim...'; }
    try {
        const res = await panggil('tesKirimNotifikasiWA', state.token);
        if (res && res.terkirim) {
            tampilToast('Pesan tes WhatsApp berhasil dikirim ke ' + (res.target || 'Admin') + '!', 'sukses');
        } else if (res && res.waUrl) {
            tampilToast(res.alasan || 'Token gateway belum diisi. Membuka tautan WhatsApp manual...', 'info');
            window.open(res.waUrl, '_blank', 'noopener');
        } else {
            tampilToast((res && res.alasan) || 'Gagal mengirim pesan tes WhatsApp.', 'error');
        }
    } catch (err) {
        tampilToast(err.message || 'Gagal menjalankan tes kirim WhatsApp', 'error');
    } finally {
        if (btn) { btn.disabled = false; btn.textContent = 'Tes Kirim WhatsApp'; }
    }
}

function isiFormWeb_(data) {
    if (data && data.length > 0) {
        const w = data[0];
        const elId = document.getElementById('web-id'); if (elId) elId.value = w.ID || '';
        const elNama = document.getElementById('web-nama'); if (elNama) elNama.value = w.NamaPerusahaan || '';
        const elDesc = document.getElementById('web-desc'); if (elDesc) elDesc.value = w.DeskripsiProfil || '';
        const elAlm = document.getElementById('web-alamat'); if (elAlm) elAlm.value = w.AlamatLengkap || '';
        const elTelp = document.getElementById('web-telp'); if (elTelp) elTelp.value = w.Telepon || '';
        const elEmail = document.getElementById('web-email'); if (elEmail) elEmail.value = w.Email || '';
        const elMaps = document.getElementById('web-maps'); if (elMaps) elMaps.value = w.LinkGoogleMaps || '';
    }
}

async function simpanWebDariTampilan() {
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Hanya User Admin yang berhak mengubah pengaturan web profil.', 'error');
        return;
    }
    const btn = document.querySelector('#m8-web button');
    if (btn) { btn.disabled = true; btn.textContent = 'Menyimpan...'; }
    try {
        const data = {
            ID: document.getElementById('web-id').value,
            NamaPerusahaan: document.getElementById('web-nama').value,
            DeskripsiProfil: document.getElementById('web-desc').value,
            AlamatLengkap: document.getElementById('web-alamat').value,
            Telepon: document.getElementById('web-telp').value,
            Email: document.getElementById('web-email').value,
            LinkGoogleMaps: document.getElementById('web-maps').value
        };
        await panggil('simpanPengaturanWeb', state.token, data);
        tampilToast('Pengaturan Profil berhasil disimpan', 'sukses');
        muatDataPublik();
    } catch(err) {}
    finally {
        if (btn) { btn.disabled = false; btn.textContent = 'Simpan Perubahan'; }
    }
}
// ===== AKHIR BLOK: M8_WEB =====

// ==========================================
// BLOK: M10_ASET (Manajemen Aset & Inventaris)
// ==========================================
// dataAsetCache declared in ScriptCore
let lastAsetFetchTime = 0;
async function muatAset(force = false) {
    const tbody = document.getElementById('tbody-aset');
    const now = Date.now();
    if (!force && dataAsetCache && dataAsetCache.length > 0) {
        renderTabelAset(dataAsetCache);
        if (now - lastAsetFetchTime < 60000) return;
    } else {
        if (tbody) tbody.innerHTML = '<tr><td colspan="12" class="text-center py-4">Memuat data aset...</td></tr>';
    }
    try {
        const res = await panggil('getAset', state.token);
        lastAsetFetchTime = Date.now();
        dataAsetCache = urutkanDataTerbaru(Array.isArray(res) ? res : [], 'TanggalPerolehan');
        renderTabelAset(dataAsetCache);
    } catch (e) {
        console.error("Gagal muat aset:", e);
        if (!dataAsetCache || dataAsetCache.length === 0) {
            tampilToast("Gagal memuat daftar aset", "error");
        }
    }
}

function renderTabelAset(data) {
    const list = data || [];
    const tbody = document.getElementById('tbody-aset');
    if (!tbody) return;

    // Hitung ringkasan statistik
    const totalUnit = list.length;
    let totalNilai = 0;
    let totalBaik = 0;
    let totalRusak = 0;

    list.forEach(a => {
        totalNilai += Number(a.HargaPerolehan) || 0;
        const kond = String(a.Kondisi || '').toLowerCase();
        if (kond === 'baik') {
            totalBaik++;
        } else if (kond.includes('rusak') || kond.includes('perbaikan')) {
            totalRusak++;
        }
    });

    const elUnit = document.getElementById('aset-tot-unit');
    const elNilai = document.getElementById('aset-tot-nilai');
    const elBaik = document.getElementById('aset-tot-baik');
    const elRusak = document.getElementById('aset-tot-rusak');

    if (elUnit) elUnit.textContent = `${totalUnit} Unit`;
    if (elNilai) elNilai.textContent = formatRp(totalNilai);
    if (elBaik) elBaik.textContent = `${totalBaik} Unit`;
    if (elRusak) elRusak.textContent = `${totalRusak} Unit`;

    if (list.length === 0) {
        tbody.innerHTML = '<tr><td colspan="12" class="text-center text-redup p-4">Belum ada data aset atau inventaris yang tercatat.</td></tr>';
        perbaruiPagingTabel('tabel-aset');
        return;
    }

    tbody.innerHTML = list.map(item => {
        // Badge kondisi
        let badgeKondisi = 'badge-green-soft';
        const k = String(item.Kondisi || '').toLowerCase();
        if (k === 'baik') badgeKondisi = 'badge-sukses';
        else if (k.includes('ringan') || k.includes('perbaikan')) badgeKondisi = 'badge-amber-soft';
        else if (k.includes('berat')) badgeKondisi = 'badge-red-soft';

        // Badge status
        let badgeStatus = 'badge-blue-soft';
        const s = String(item.StatusAset || '').toLowerCase();
        if (s.includes('aktif')) badgeStatus = 'badge-sukses';
        else if (s.includes('gudang')) badgeStatus = 'badge-blue-soft';
        else if (s.includes('pinjam') || s.includes('lapangan')) badgeStatus = 'badge-amber-soft';
        else if (s.includes('jual') || s.includes('hibah')) badgeStatus = 'badge-red-soft';

        const rawData = JSON.stringify(item).replace(/"/g, '&quot;');

        return `
            <tr>
                <td data-label="Kode Aset" class="font-bold text-navy" style="white-space: nowrap;">${esc(item.KodeAset || '-')}</td>
                <td data-label="Nama Aset" class="font-bold">${esc(item.NamaAset || '-')}</td>
                <td data-label="Kategori"><span class="badge badge-light" style="color: #1E293B; background: #F1F5F9; border: 1px solid #E2E8F0;">${esc(item.KategoriAset || '-')}</span></td>
                <td data-label="Tgl Perolehan" style="white-space: nowrap;">${formatTanggalIndo(item.TanggalPerolehan)}</td>
                <td data-label="Harga Perolehan" class="text-right font-bold">${formatRp(item.HargaPerolehan)}</td>
                <td data-label="Kondisi" class="text-center"><span class="badge ${badgeKondisi}">${esc(item.Kondisi || 'Baik')}</span></td>
                <td data-label="Status" class="text-center"><span class="badge ${badgeStatus}">${esc(item.StatusAset || 'Aktif Digunakan')}</span></td>
                <td data-label="Lokasi">${esc(item.Lokasi || '-')}</td>
                <td data-label="PIC">${esc(item.PenanggungJawab || '-')}</td>
                <td data-label="No. Seri / Nopol" class="text-xs text-redup">${esc(item.NomorSeri || '-')}</td>
                <td data-label="Keterangan" class="text-xs text-redup" style="max-width: 180px; word-break: break-word;">${esc(item.Keterangan || '-')}</td>
                <td data-label="Aksi" class="admin-only text-right" style="white-space: nowrap;">
                    <div class="tabel-aksi">
                        <button type="button" class="btn-aksi-tabel btn-aksi-edit" title="Ubah Aset" aria-label="Ubah Aset" onclick="bukaFormAset(${rawData})">
                            <svg><use href="#icon-edit"></use></svg>
                        </button>
                        <button type="button" class="btn-aksi-tabel btn-aksi-hapus" title="Hapus Aset" aria-label="Hapus Aset" onclick="siapkanHapus('Aset', '${item.ID}')">
                            <svg><use href="#icon-trash"></use></svg>
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
    aturRoleTampilan();
    perbaruiPagingTabel('tabel-aset');
}

function saringAset() {
    const q = (document.getElementById('cari-aset')?.value || '').toLowerCase().trim();
    const kat = (document.getElementById('filter-kategori-aset')?.value || '').trim();
    const kond = (document.getElementById('filter-kondisi-aset')?.value || '').trim();
    const stat = (document.getElementById('filter-status-aset')?.value || '').trim();

    const hasil = (dataAsetCache || []).filter(item => {
        const cocokTeks = !q || 
            (String(item.KodeAset || '').toLowerCase().includes(q)) ||
            (String(item.NamaAset || '').toLowerCase().includes(q)) ||
            (String(item.Lokasi || '').toLowerCase().includes(q)) ||
            (String(item.PenanggungJawab || '').toLowerCase().includes(q)) ||
            (String(item.NomorSeri || '').toLowerCase().includes(q)) ||
            (String(item.Keterangan || '').toLowerCase().includes(q));

        const cocokKat = !kat || (item.KategoriAset === kat);
        const cocokKond = !kond || (item.Kondisi === kond);
        const cocokStat = !stat || (item.StatusAset === stat);

        return cocokTeks && cocokKat && cocokKond && cocokStat;
    });

    renderTabelAset(hasil);
}

function buatKodeAsetOtomatis() {
    const thn = new Date().getFullYear();
    let maxNo = 0;
    (dataAsetCache || []).forEach(item => {
        const raw = String(item.KodeAset || '');
        const match = raw.match(/AST-\d{4}-(\d+)/i) || raw.match(/AST-(\d+)/i);
        if (match) {
            const num = parseInt(match[1], 10);
            if (!isNaN(num) && num > maxNo) {
                maxNo = num;
            }
        }
    });
    return `AST-${thn}-${String(maxNo + 1).padStart(3, '0')}`;
}

function bukaFormAset(data = null) {
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Hanya User Admin yang berhak menambah atau mengubah aset.', 'error');
        return;
    }
    const form = document.getElementById('form-aset');
    if (!form) return;
    form.reset();

    const tglDefault = new Date().toISOString().split('T')[0];

    if (data) {
        document.getElementById('judul-modal-aset').textContent = 'Edit Data Aset';
        document.getElementById('aset-id').value = data.ID || '';
        document.getElementById('aset-kode').value = data.KodeAset || '';
        document.getElementById('aset-nama').value = data.NamaAset || '';
        document.getElementById('aset-kategori').value = data.KategoriAset || 'Perangkat IT & Komputer';
        document.getElementById('aset-tgl').value = data.TanggalPerolehan ? data.TanggalPerolehan.substring(0, 10) : tglDefault;
        document.getElementById('aset-harga').value = data.HargaPerolehan || 0;
        document.getElementById('aset-kondisi').value = data.Kondisi || 'Baik';
        document.getElementById('aset-status').value = data.StatusAset || 'Aktif Digunakan';
        document.getElementById('aset-lokasi').value = data.Lokasi || '';
        document.getElementById('aset-pic').value = data.PenanggungJawab || '';
        document.getElementById('aset-sn').value = data.NomorSeri || '';
        document.getElementById('aset-ket').value = data.Keterangan || '';
    } else {
        document.getElementById('judul-modal-aset').textContent = 'Tambah Data Aset';
        document.getElementById('aset-id').value = '';
        document.getElementById('aset-kode').value = buatKodeAsetOtomatis();
        document.getElementById('aset-tgl').value = tglDefault;
        document.getElementById('aset-harga').value = 0;
        document.getElementById('aset-kondisi').value = 'Baik';
        document.getElementById('aset-status').value = 'Aktif Digunakan';
    }

    bukaModal('modal-aset');
}

async function simpanDataAset(e) {
    e.preventDefault();
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Hanya User Admin yang berhak menyimpan data aset.', 'error');
        return;
    }
    const btn = document.getElementById('btn-simpan-aset');
    btn.disabled = true;
    btn.textContent = 'Menyimpan...';

    const payload = {
        ID: document.getElementById('aset-id').value,
        KodeAset: document.getElementById('aset-kode').value.trim(),
        NamaAset: document.getElementById('aset-nama').value.trim(),
        KategoriAset: document.getElementById('aset-kategori').value,
        TanggalPerolehan: document.getElementById('aset-tgl').value,
        HargaPerolehan: parseNominal(document.getElementById('aset-harga').value),
        Kondisi: document.getElementById('aset-kondisi').value,
        StatusAset: document.getElementById('aset-status').value,
        Lokasi: document.getElementById('aset-lokasi').value.trim(),
        PenanggungJawab: document.getElementById('aset-pic').value.trim(),
        NomorSeri: document.getElementById('aset-sn').value.trim(),
        Keterangan: document.getElementById('aset-ket').value.trim()
    };

    try {
        const res = await panggil('simpanAset', state.token, payload);
        tampilToast(payload.HargaPerolehan > 0 ? 'Data aset berhasil disimpan & tersinkron ke Arus Kas' : 'Data aset berhasil disimpan', 'sukses');
        tutupModal('modal-aset');

        await muatAset(true);
        if (typeof segarkanSemuaCacheDanTampilan === 'function') {
            segarkanSemuaCacheDanTampilan('Aset');
        }
    } catch (err) {
        console.error("Gagal simpan aset:", err);
    } finally {
        btn.disabled = false;
        btn.textContent = 'Simpan Data Aset';
    }
}
// ===== AKHIR BLOK: M10_ASET =====

// ===== BLOK: M14_PERSEDIAAN =====
// dataPersediaanCache declared in ScriptCore
let dataMutasiPersediaanCache = [];
let lastPersediaanFetchTime = 0;
async function muatPersediaan(force = false) {
    const tbody = document.getElementById('tbody-persediaan');
    const tbodyMutasi = document.getElementById('tbody-mutasi-persediaan');
    const now = Date.now();
    if (!force && dataPersediaanCache && dataPersediaanCache.length > 0) {
        renderTabelPersediaan(dataPersediaanCache);
        renderTabelMutasiPersediaan(dataMutasiPersediaanCache);
        if (now - lastPersediaanFetchTime < 60000) return;
    } else {
        if (tbody) tbody.innerHTML = '<tr><td colspan="12" class="text-center py-4">Memuat data persediaan...</td></tr>';
        if (tbodyMutasi) tbodyMutasi.innerHTML = '<tr><td colspan="6" class="text-center py-4">Memuat mutasi barang persediaan...</td></tr>';
    }
    try {
        const [res, resMutasi] = await Promise.all([
            panggil('getPersediaan', state.token),
            panggil('getMutasiPersediaan', state.token).catch(() => [])
        ]);
        lastPersediaanFetchTime = Date.now();
        dataPersediaanCache = urutkanDataTerbaru(Array.isArray(res) ? res : [], 'TanggalMasuk');
        dataMutasiPersediaanCache = urutkanDataTerbaru(Array.isArray(resMutasi) ? resMutasi : [], 'Tanggal');
        renderTabelPersediaan(dataPersediaanCache);
        renderTabelMutasiPersediaan(dataMutasiPersediaanCache);
    } catch (e) {
        console.error("Gagal muat persediaan:", e);
        const errMsg = (e && e.message) ? e.message : (typeof e === 'string' ? e : 'Terjadi kendala jaringan/server');
        if (!dataPersediaanCache || dataPersediaanCache.length === 0) {
            if (tbody) tbody.innerHTML = `<tr><td colspan="12" class="text-center py-4 text-bahaya">Gagal memuat daftar persediaan (${esc(errMsg)})</td></tr>`;
            tampilToast("Gagal memuat daftar persediaan: " + errMsg, "error");
        }
        if (tbodyMutasi && (!dataMutasiPersediaanCache || dataMutasiPersediaanCache.length === 0)) {
            tbodyMutasi.innerHTML = `<tr><td colspan="6" class="text-center py-4 text-bahaya">Gagal memuat mutasi persediaan (${esc(errMsg)})</td></tr>`;
        }
    }
}

function renderTabelMutasiPersediaan(data) {
    const list = data || [];
    const tbody = document.getElementById('tbody-mutasi-persediaan');
    if (!tbody) return;

    if (list.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center text-redup p-4">Belum ada riwayat mutasi barang masuk atau keluar.</td></tr>';
        perbaruiPagingTabel('tabel-mutasi-persediaan');
        return;
    }

    tbody.innerHTML = list.map(m => {
        const isKeluar = String(m.StatusMutasi || '').toLowerCase() === 'keluar';
        const badgeClass = isKeluar ? 'badge-red-soft' : 'badge-sukses';
        const statusText = isKeluar ? 'Keluar' : 'Masuk';
        const tanda = isKeluar ? '-' : '+';
        const warnaQty = isKeluar ? '#DC2626' : '#059669';
        const qty = Number(m.Jumlah) || 0;
        const nom = Number(m.Nominal) || 0;
        const proyekBadge = m.NamaProyek
            ? `<div class="mb-1"><span class="badge" style="background: #EFF6FF; color: #1D4ED8; border: 1px solid #BFDBFE; font-size: 11px;">🏗️ ${esc(m.NamaProyek)}</span></div>`
            : '';
        const ketText = m.Keterangan ? `<span class="text-xs text-redup">${esc(m.Keterangan)}</span>` : (!m.NamaProyek ? '<span class="text-xs text-redup">-</span>' : '');

        return `
            <tr>
                <td data-label="Tanggal" style="white-space: nowrap;">${m.Tanggal ? formatTglIndo(m.Tanggal) : '-'}</td>
                <td data-label="Nama Barang">
                    <div class="font-bold">${esc(m.NamaBarang || '-')}</div>
                    <div class="text-xs text-redup">${esc(m.KodeBarang || '-')}</div>
                </td>
                <td data-label="Jumlah" class="text-center font-bold" style="color: ${warnaQty}; white-space: nowrap;">
                    ${tanda}${qty} <small class="text-redup">${esc(m.Satuan || 'Unit')}</small>
                </td>
                <td data-label="Nominal" class="text-right font-bold" style="white-space: nowrap;">${formatRp(nom)}</td>
                <td data-label="Status" class="text-center"><span class="badge ${badgeClass}">${statusText}</span></td>
                <td data-label="Keterangan / Proyek" style="max-width: 280px; word-break: break-word;">
                    ${proyekBadge}${ketText}
                </td>
            </tr>
        `;
    }).join('');

    perbaruiPagingTabel('tabel-mutasi-persediaan');
}

function saringMutasiPersediaan() {
    const q = (document.getElementById('cari-mutasi-persediaan')?.value || '').toLowerCase().trim();
    const stat = (document.getElementById('filter-status-mutasi-persediaan')?.value || '').trim();

    const hasil = (dataMutasiPersediaanCache || []).filter(m => {
        const cocokTeks = !q ||
            String(m.NamaBarang || '').toLowerCase().includes(q) ||
            String(m.KodeBarang || '').toLowerCase().includes(q) ||
            String(m.NamaProyek || '').toLowerCase().includes(q) ||
            String(m.Keterangan || '').toLowerCase().includes(q);
        const cocokStat = !stat || String(m.StatusMutasi || '') === stat;
        return cocokTeks && cocokStat;
    });

    renderTabelMutasiPersediaan(hasil);
}

function renderTabelPersediaan(data) {
    const list = data || [];
    const tbody = document.getElementById('tbody-persediaan');
    if (!tbody) return;

    // Hitung ringkasan statistik persediaan
    const totalJenis = list.length;
    let totalNilai = 0;
    let totalTersedia = 0;
    let totalKritis = 0;

    list.forEach(p => {
        totalNilai += Number(p.TotalNilai) || 0;
        const st = String(p.StatusStok || '').toLowerCase();
        if (st.includes('tersedia')) {
            totalTersedia++;
        } else if (st.includes('menipis') || st.includes('habis') || st.includes('rusak') || st.includes('kedaluwarsa')) {
            totalKritis++;
        }
    });

    const elJenis = document.getElementById('persediaan-tot-jenis');
    const elNilai = document.getElementById('persediaan-tot-nilai');
    const elTersedia = document.getElementById('persediaan-tot-tersedia');
    const elKritis = document.getElementById('persediaan-tot-kritis');

    if (elJenis) elJenis.textContent = `${totalJenis} Jenis`;
    if (elNilai) elNilai.textContent = formatRp(totalNilai);
    if (elTersedia) elTersedia.textContent = `${totalTersedia} Barang`;
    if (elKritis) elKritis.textContent = `${totalKritis} Barang`;

    if (list.length === 0) {
        tbody.innerHTML = '<tr><td colspan="12" class="text-center text-redup p-4">Belum ada data persediaan atau stok barang yang tercatat.</td></tr>';
        perbaruiPagingTabel('tabel-persediaan');
        return;
    }

    tbody.innerHTML = list.map(item => {
        // Badge status stok
        let badgeStatus = 'badge-sukses';
        const st = String(item.StatusStok || '').toLowerCase();
        if (st.includes('tersedia')) badgeStatus = 'badge-sukses';
        else if (st.includes('menipis')) badgeStatus = 'badge-amber-soft';
        else if (st.includes('habis')) badgeStatus = 'badge-red-soft';
        else if (st.includes('rusak') || st.includes('kedaluwarsa')) badgeStatus = 'badge font-bold" style="background: #FEE2E2; color: #991B1B;';

        const rawData = JSON.stringify(item).replace(/"/g, '&quot;');
        const jml = Number(item.Jumlah) || 0;
        const hargaSatuan = Number(item.HargaSatuan) || 0;
        const tot = Number(item.TotalNilai) || (jml * hargaSatuan);

        const ketBersih = (item.Keterangan || '').replace(/\[KAS:[^\]]+\]/g, '').replace(/\[PERSEDIAAN:[^\]]+\]/g, '').trim();

        return `
            <tr>
                <td data-label="Kode Barang" class="font-bold text-navy" style="white-space: nowrap;">${esc(item.KodeBarang || '-')}</td>
                <td data-label="Nama Barang" class="font-bold">
                    ${esc(item.NamaBarang || '-')}
                    ${(item.Keterangan || '').includes('[KAS:') ? '<span class="badge badge-sukses text-xs" style="margin-left: 4px; font-size: 10px; padding: 1px 5px;" title="Tersinkronisasi dengan Buku Arus Kas">💰 Kas</span>' : ''}
                </td>
                <td data-label="Kategori"><span class="badge badge-light" style="color: #1E293B; background: #F1F5F9; border: 1px solid #E2E8F0;">${esc(item.KategoriPersediaan || '-')}</span></td>
                <td data-label="Tgl Masuk" style="white-space: nowrap;">${item.TanggalMasuk ? formatTglIndo(item.TanggalMasuk) : '-'}</td>
                <td data-label="Stok" class="text-center font-bold" style="font-size: 14px;">${jml} <small class="text-redup">${esc(item.Satuan || 'Unit')}</small></td>
                <td data-label="Harga Satuan" class="text-right font-bold">${formatRp(hargaSatuan)}</td>
                <td data-label="Total Nilai" class="text-right font-bold text-utama">${formatRp(tot)}</td>
                <td data-label="Status Stok" class="text-center"><span class="badge ${badgeStatus}">${esc(item.StatusStok || 'Tersedia')}</span></td>
                <td data-label="Lokasi Gudang">${esc(item.Lokasi || '-')}</td>
                <td data-label="PIC">${esc(item.PenanggungJawab || '-')}</td>
                <td data-label="Keterangan" class="text-xs text-redup" style="max-width: 180px; word-break: break-word;">${esc(ketBersih) || '-'}</td>
                <td data-label="Aksi" class="admin-only text-right" style="white-space: nowrap;">
                    <div class="tabel-aksi">
                        <button type="button" class="btn-aksi-tabel btn-aksi-edit" title="Ubah Persediaan" aria-label="Ubah Persediaan" onclick="bukaFormPersediaan(${rawData})">
                            <svg><use href="#icon-edit"></use></svg>
                        </button>
                        <button type="button" class="btn-aksi-tabel btn-aksi-hapus" title="Hapus Persediaan" aria-label="Hapus Persediaan" onclick="siapkanHapus('Persediaan', '${item.ID}')">
                            <svg><use href="#icon-trash"></use></svg>
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');

    aturRoleTampilan();
    perbaruiPagingTabel('tabel-persediaan');
}

function saringPersediaan() {
    const q = (document.getElementById('cari-persediaan')?.value || '').toLowerCase().trim();
    const kat = (document.getElementById('filter-kategori-persediaan')?.value || '').trim();
    const stat = (document.getElementById('filter-status-persediaan')?.value || '').trim();

    const hasil = (dataPersediaanCache || []).filter(item => {
        const cocokTeks = !q || 
            (String(item.KodeBarang || '').toLowerCase().includes(q)) ||
            (String(item.NamaBarang || '').toLowerCase().includes(q)) ||
            (String(item.Lokasi || '').toLowerCase().includes(q)) ||
            (String(item.PenanggungJawab || '').toLowerCase().includes(q)) ||
            (String(item.Keterangan || '').toLowerCase().includes(q));

        const cocokKat = !kat || (item.KategoriPersediaan === kat);
        const cocokStat = !stat || (item.StatusStok === stat);

        return cocokTeks && cocokKat && cocokStat;
    });

    renderTabelPersediaan(hasil);
}

function buatKodePersediaanOtomatis() {
    const thn = new Date().getFullYear();
    let maxNo = 0;
    (dataPersediaanCache || []).forEach(item => {
        const raw = String(item.KodeBarang || '');
        const match = raw.match(/STK-\d{4}-(\d+)/i) || raw.match(/PRD-\d{4}-(\d+)/i) || raw.match(/STK-(\d+)/i);
        if (match) {
            const num = parseInt(match[1], 10);
            if (!isNaN(num) && num > maxNo) {
                maxNo = num;
            }
        }
    });
    return `STK-${thn}-${String(maxNo + 1).padStart(3, '0')}`;
}

function ubahStatusPersediaan() {
    const elStatus = document.getElementById('persediaan-status');
    const elJml = document.getElementById('persediaan-jumlah');
    if (!elStatus || !elJml) return;
    if (elStatus.value === 'Habis') {
        elJml.value = '0';
        hitungTotalNilaiPersediaan(true);
    }
}

function hitungTotalNilaiPersediaan(skipStatusSync = false) {
    const jml = Math.max(0, parseNominal(document.getElementById('persediaan-jumlah')?.value));
    const harga = parseNominal(document.getElementById('persediaan-harga')?.value);
    const total = jml <= 0 ? 0 : jml * harga;
    const elTampil = document.getElementById('persediaan-total-tampil');
    const elVal = document.getElementById('persediaan-total');
    if (elTampil) elTampil.textContent = formatRp(total);
    if (elVal) elVal.value = total;

    if (!skipStatusSync) {
        const elStatus = document.getElementById('persediaan-status');
        if (elStatus) {
            if (jml <= 0) {
                elStatus.value = 'Habis';
            } else if (elStatus.value === 'Habis') {
                elStatus.value = jml <= 3 ? 'Menipis' : 'Tersedia';
            }
        }
    }
}

function bukaFormPersediaan(data = null) {
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Hanya User Admin yang berhak menambah atau mengubah data persediaan.', 'error');
        return;
    }
    const form = document.getElementById('form-persediaan');
    if (!form) return;
    form.reset();

    const tglDefault = new Date().toISOString().split('T')[0];

    if (data) {
        document.getElementById('judul-modal-persediaan').textContent = 'Edit Data Persediaan';
        document.getElementById('persediaan-id').value = data.ID || '';
        document.getElementById('persediaan-kode').value = data.KodeBarang || '';
        document.getElementById('persediaan-nama').value = data.NamaBarang || '';
        document.getElementById('persediaan-kategori').value = data.KategoriPersediaan || 'Material Proyek';
        document.getElementById('persediaan-tgl').value = data.TanggalMasuk ? data.TanggalMasuk.substring(0, 10) : tglDefault;
        document.getElementById('persediaan-jumlah').value = (data.Jumlah !== undefined && data.Jumlah !== null && data.Jumlah !== '') ? (Number(data.Jumlah) || 0) : 0;
        document.getElementById('persediaan-satuan').value = data.Satuan || 'Unit';
        document.getElementById('persediaan-harga').value = Number(data.HargaSatuan) || 0;
        document.getElementById('persediaan-status').value = data.StatusStok || 'Tersedia';
        document.getElementById('persediaan-lokasi').value = data.Lokasi || '';
        document.getElementById('persediaan-pic').value = data.PenanggungJawab || '';
        document.getElementById('persediaan-ket').value = (data.Keterangan || '').replace(/\[KAS:[^\]]+\]/g, '').replace(/\[PERSEDIAAN:[^\]]+\]/g, '').trim();
        hitungTotalNilaiPersediaan();
    } else {
        document.getElementById('judul-modal-persediaan').textContent = 'Tambah Data Persediaan';
        document.getElementById('persediaan-id').value = '';
        document.getElementById('persediaan-kode').value = buatKodePersediaanOtomatis();
        document.getElementById('persediaan-tgl').value = tglDefault;
        document.getElementById('persediaan-jumlah').value = 1;
        document.getElementById('persediaan-satuan').value = 'Unit';
        document.getElementById('persediaan-harga').value = 0;
        document.getElementById('persediaan-status').value = 'Tersedia';
        document.getElementById('persediaan-lokasi').value = 'Gudang Utama';
        hitungTotalNilaiPersediaan();
    }

    bukaModal('modal-persediaan');
}

async function simpanDataPersediaan(e) {
    e.preventDefault();
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Hanya User Admin yang berhak menyimpan data persediaan.', 'error');
        return;
    }
    const btn = document.getElementById('btn-simpan-persediaan');
    if (btn) {
        btn.disabled = true;
        btn.textContent = 'Menyimpan...';
    }

    let statusStok = document.getElementById('persediaan-status').value;
    let jml = Math.max(0, parseNominal(document.getElementById('persediaan-jumlah').value));
    if (statusStok === 'Habis') {
        jml = 0;
    } else if (jml <= 0) {
        jml = 0;
        statusStok = 'Habis';
    }
    const harga = parseNominal(document.getElementById('persediaan-harga').value);
    const total = jml <= 0 ? 0 : jml * harga;

    const payload = {
        ID: document.getElementById('persediaan-id').value,
        KodeBarang: document.getElementById('persediaan-kode').value.trim(),
        NamaBarang: document.getElementById('persediaan-nama').value.trim(),
        KategoriPersediaan: document.getElementById('persediaan-kategori').value,
        TanggalMasuk: document.getElementById('persediaan-tgl').value,
        Jumlah: jml,
        Satuan: document.getElementById('persediaan-satuan').value.trim() || 'Unit',
        HargaSatuan: harga,
        TotalNilai: total,
        StatusStok: statusStok,
        Lokasi: document.getElementById('persediaan-lokasi').value.trim(),
        PenanggungJawab: document.getElementById('persediaan-pic').value.trim(),
        Keterangan: document.getElementById('persediaan-ket').value.trim()
    };

    try {
        const res = await panggil('simpanPersediaan', state.token, payload);
        tampilToast('Data persediaan berhasil disimpan & tersinkron ke Arus Kas!', 'sukses');
        tutupModal('modal-persediaan');

        await muatPersediaan(true);
        if (typeof segarkanSemuaCacheDanTampilan === 'function') {
            segarkanSemuaCacheDanTampilan('Persediaan');
        }
    } catch (err) {
        console.error("Gagal simpan persediaan:", err);
        tampilToast(err.message || 'Gagal menyimpan data persediaan', 'error');
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = 'Simpan Data Persediaan';
        }
    }
}
// ===== AKHIR BLOK: M14_PERSEDIAAN =====

// ===== BLOK: M11_USER_CONTROL =====
// dataUserCache declared in ScriptCore
let lastUserFetchTime = 0;
async function muatUserControl(force = false) {
    const tbody = document.getElementById('tbody-user');
    if (!tbody) return;
    const now = Date.now();
    if (!force && dataUserCache && dataUserCache.length > 0) {
        renderTabelUser(dataUserCache);
        if (now - lastUserFetchTime < 60000) return;
    } else {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4">Memuat data pengguna &amp; akun sekutu...</td></tr>';
    }
    try {
        const res = await panggil('getPengguna', state.token);
        lastUserFetchTime = Date.now();
        dataUserCache = urutkanDataTerbaru(Array.isArray(res) ? res : [], 'Dibuat');
        renderTabelUser(dataUserCache);
    } catch (e) {
        if (!dataUserCache || dataUserCache.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-bahaya">Gagal memuat data pengguna: ' + esc(e.message) + '</td></tr>';
        }
    }
}

function renderTabelUser(data) {
    const tbody = document.getElementById('tbody-user');
    if (!tbody) return;

    if (!Array.isArray(data)) data = [];

    // Hitung metrik pengguna
    let countTotal = data.length;
    let countAktif = 0;
    let countPasif = 0;
    let countSekutuAktif = 0;
    let countAdmin = 0;

    data.forEach(u => {
        if (u.Status === 'Aktif') countAktif++;
        if (u.Role === 'Admin Utama' || u.Role === 'User Admin') countAdmin++;
        if (u.IsPasif) countPasif++;
        if (u.IsAktif) countSekutuAktif++;
    });

    const elTotSemua = document.getElementById('user-tot-semua');
    if (elTotSemua) elTotSemua.textContent = countTotal + ' User';
    const elTotAktifCount = document.getElementById('user-tot-aktif-count');
    if (elTotAktifCount) elTotAktifCount.textContent = countAktif + ' Akun Aktif';
    const elTotPasif = document.getElementById('user-tot-pasif');
    if (elTotPasif) elTotPasif.textContent = countPasif + ' Mitra';
    const elTotAktif = document.getElementById('user-tot-aktif');
    if (elTotAktif) elTotAktif.textContent = countSekutuAktif + ' Mitra';
    const elTotAdmin = document.getElementById('user-tot-admin');
    if (elTotAdmin) elTotAdmin.textContent = countAdmin + ' Admin';

    if (data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-redup">Belum ada akun pengguna terdaftar.</td></tr>';
        perbaruiPagingTabel('tabel-user');
        return;
    }

    tbody.innerHTML = data.map(u => {
        const isCurrent = state.username && state.username.toLowerCase() === String(u.Username || '').toLowerCase();
        const initial = (u.NamaLengkap || u.Username || 'U').charAt(0).toUpperCase();

        const isAdmin = u.Role === 'Admin Utama' || u.Role === 'User Admin';
        const badgeRole = isAdmin
            ? '<span class="badge" style="background:#0F172A; color:#F8FAFC;">👑 User Admin</span>'
            : '<span class="badge bg-abu text-redup">👤 User Biasa</span>';

        let infoKemitraan = '';
        if (u.IsPasif && u.IsAktif) {
            infoKemitraan = `
                <div class="flex-center gap-1 flex-wrap" style="justify-content: flex-start;">
                    <span class="badge badge-biru font-bold">👥 Pasif (${u.PersentasePasif}%)</span>
                    <span class="badge font-bold" style="background:#EDE9FE; color:#7C3AED;">💼 Aktif (${u.PersentaseAktif}%)</span>
                </div>
                <div class="text-xs text-redup mt-1">Total Efektif: <strong>${u.TotalEfektif}%</strong></div>
            `;
        } else if (u.IsPasif) {
            infoKemitraan = `
                <div><span class="badge badge-biru font-bold">👥 Sekutu Pasif (${u.PersentasePasif}%)</span></div>
                <div class="text-xs text-redup mt-1">Efektif Laba: ${u.PorsiEfektifPasif}%</div>
            `;
        } else if (u.IsAktif) {
            infoKemitraan = `
                <div><span class="badge font-bold" style="background:#EDE9FE; color:#7C3AED;">💼 Sekutu Aktif (${u.PersentaseAktif}%)</span></div>
                <div class="text-xs text-redup mt-1">Efektif Laba: ${u.PorsiEfektifAktif}%</div>
            `;
        } else {
            infoKemitraan = '<span class="text-redup text-xs">Bukan Sekutu (Akses Sistem CV)</span>';
        }

        const isLunas = u.Status === 'Aktif';

        return `
        <tr>
            <td data-label="Username">
                <div class="flex-center gap-2" style="justify-content: flex-start;">
                    <div class="user-avatar-initial" style="width:28px; height:28px; font-size:12px; border-radius:50%; background:#2563EB; color:#fff; display:flex; align-items:center; justify-content:center;">${initial}</div>
                    <div>
                        <div class="font-bold text-utama">${esc(u.Username)}</div>
                        <div class="flex-center gap-1" style="justify-content:flex-start; flex-wrap:wrap; margin-top:2px;">
                            ${isCurrent ? '<span class="badge badge-sukses text-xs" style="font-size:10px;">Akun Anda</span>' : ''}
                            ${u.IsOnline ? '<span class="badge badge-sukses text-xs" style="font-size:10px;">● Sedang Login</span>' : ''}
                        </div>
                    </div>
                </div>
            </td>
            <td data-label="Nama Lengkap">
                <div class="font-bold">${esc(u.NamaLengkap)}</div>
                ${(u.IDSekutuPasif || u.IDSekutuAktif) ? `<span class="text-xs text-redup">${[u.IDSekutuPasif ? 'Pasif: ' + u.IDSekutuPasif : '', u.IDSekutuAktif ? 'Aktif: ' + u.IDSekutuAktif : ''].filter(Boolean).join(' | ')}</span>` : ''}
            </td>
            <td data-label="Role Hak Akses">${badgeRole}</td>
            <td data-label="Jenis Kemitraan Sekutu">${infoKemitraan}</td>
            <td data-label="Status" class="text-center">
                <span class="badge ${isLunas ? 'badge-sukses' : 'bg-abu text-redup'}">${esc(u.Status)}</span>
            </td>
            <td data-label="Aksi" class="admin-only text-right">
                <div class="tabel-aksi">
                    ${(u.IsOnline && !isCurrent) ? `
                    <button type="button" class="btn-aksi-tabel" style="background:#FEF3C7; color:#B45309; border-color:#FDE68A;" onclick='konfirmasiPaksaLogoutUser(${JSON.stringify(String(u.ID || ""))}, ${JSON.stringify(String(u.Username || ""))})' title="Reset Sesi / Paksa Logout" aria-label="Reset Sesi / Paksa Logout">
                        <svg><use href="#icon-logout"></use></svg>
                    </button>
                    ` : ''}
                    <button type="button" class="btn-aksi-tabel btn-aksi-edit" onclick='bukaFormUser(${JSON.stringify(u).replace(/'/g, "&#39;")})' title="Ubah Pengguna" aria-label="Ubah Pengguna">
                        <svg><use href="#icon-edit"></use></svg>
                    </button>
                    ${!isCurrent ? `
                    <button type="button" class="btn-aksi-tabel btn-aksi-hapus" onclick="siapkanHapus('Pengguna', '${u.ID}')" title="Hapus Pengguna" aria-label="Hapus Pengguna">
                        <svg><use href="#icon-trash"></use></svg>
                    </button>
                    ` : ''}
                </div>
            </td>
        </tr>`;
    }).join('');

    aturRoleTampilan();
    perbaruiPagingTabel('tabel-user');
}

function toggleSekutuInput() {
    const isPasif = document.getElementById('user-check-pasif')?.checked;
    const isAktif = document.getElementById('user-check-aktif')?.checked;
    const wrapPasif = document.getElementById('wrapper-persen-pasif');
    const wrapAktif = document.getElementById('wrapper-persen-aktif');
    if (wrapPasif) wrapPasif.classList.toggle('sembunyi', !isPasif);
    if (wrapAktif) wrapAktif.classList.toggle('sembunyi', !isAktif);
}


async function bukaFormUser(data = null) {
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Hanya User Admin yang berhak mengelola akun pengguna.', 'error');
        return;
    }
    document.getElementById('form-user').reset();
    document.getElementById('user-modal-id').value = '';
    document.getElementById('user-modal-pasif-id').value = '';
    document.getElementById('user-modal-aktif-id').value = '';

    const pwdEl = document.getElementById('user-modal-password');
    if (pwdEl) {
        pwdEl.value = '';
        pwdEl.type = 'password';
    }
    const btnToggleUser = document.querySelector('#modal-user .btn-toggle-password');
    if (btnToggleUser) {
        btnToggleUser.style.color = '#64748B';
        const u = btnToggleUser.querySelector('use');
        if (u) u.setAttribute('href', '#icon-eye');
    }

    if (!data) {
        document.getElementById('judul-modal-user').textContent = 'Tambah Pengguna Baru';
        document.getElementById('user-modal-role').value = 'User Biasa';
        document.getElementById('user-modal-status').value = 'Aktif';
        document.getElementById('user-check-pasif').checked = false;
        document.getElementById('user-persen-pasif').value = '';
        document.getElementById('user-check-aktif').checked = false;
        document.getElementById('user-persen-aktif').value = '';
        document.getElementById('label-user-password').textContent = 'Password Akun';
        document.getElementById('helper-user-password').innerHTML = 'Default: <strong>password123</strong> jika dikosongkan pada user baru.';
        toggleSekutuInput();
    } else {
        document.getElementById('judul-modal-user').textContent = 'Ubah Pengguna & Hak Akses';
        document.getElementById('user-modal-id').value = data.ID || '';
        document.getElementById('user-modal-pasif-id').value = data.IDSekutuPasif || '';
        document.getElementById('user-modal-aktif-id').value = data.IDSekutuAktif || '';
        document.getElementById('user-modal-username').value = data.Username || '';
        document.getElementById('user-modal-nama').value = data.NamaLengkap || '';
        document.getElementById('user-modal-role').value = (data.Role === 'Admin Utama' || data.Role === 'User Admin') ? 'Admin Utama' : 'User Biasa';
        document.getElementById('user-modal-status').value = data.Status || 'Aktif';
        
        document.getElementById('user-check-pasif').checked = !!data.IsPasif;
        document.getElementById('user-persen-pasif').value = (data.PersentasePasif !== null && data.PersentasePasif !== undefined) ? data.PersentasePasif : '';

        document.getElementById('user-check-aktif').checked = !!data.IsAktif;
        document.getElementById('user-persen-aktif').value = (data.PersentaseAktif !== null && data.PersentaseAktif !== undefined) ? data.PersentaseAktif : '';

        document.getElementById('user-modal-password').value = '';
        document.getElementById('label-user-password').textContent = 'Password Baru (Opsional)';
        document.getElementById('helper-user-password').textContent = 'Kosongkan jika tidak ingin mengubah password akun ini.';
        toggleSekutuInput();
    }

    bukaModal('modal-user');
}

async function simpanDataUser(e) {
    e.preventDefault();
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Hanya User Admin yang berhak menyimpan data pengguna.', 'error');
        return;
    }
    const btn = document.getElementById('btn-simpan-user');
    btn.disabled = true;
    btn.textContent = 'Menyimpan...';

    const payload = {
        ID: document.getElementById('user-modal-id').value,
        IDSekutuPasif: document.getElementById('user-modal-pasif-id').value,
        IDSekutuAktif: document.getElementById('user-modal-aktif-id').value,
        Username: document.getElementById('user-modal-username').value.trim(),
        NamaLengkap: document.getElementById('user-modal-nama').value.trim(),
        Role: document.getElementById('user-modal-role').value,
        Status: document.getElementById('user-modal-status').value,
        IsPasif: document.getElementById('user-check-pasif').checked,
        PersentasePasif: parseNominal(document.getElementById('user-persen-pasif').value),
        IsAktif: document.getElementById('user-check-aktif').checked,
        PersentaseAktif: parseNominal(document.getElementById('user-persen-aktif').value),
        Password: document.getElementById('user-modal-password').value
    };

    try {
        await panggil('simpanPengguna', state.token, payload);
        tampilToast('Data pengguna & status kemitraan sekutu berhasil disimpan serta disinkronkan', 'sukses');
        tutupModal('modal-user');

        await muatUserControl(true);
        if (typeof segarkanSemuaCacheDanTampilan === 'function') {
            segarkanSemuaCacheDanTampilan('Pengguna');
        }
    } catch (err) {
        console.error("Gagal simpan pengguna:", err);
    } finally {
        btn.disabled = false;
        btn.textContent = 'Simpan Pengguna';
    }
}

function konfirmasiPaksaLogoutUser(userId, username) {
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Hanya User Admin yang dapat mereset sesi pengguna.', 'error');
        return;
    }
    bukaKonfirmasiKustom({
        judul: 'Reset Sesi / Paksa Logout',
        pesan: `Apakah Anda yakin ingin mereset sesi login aktif milik "${username}"? Akun tersebut akan langsung keluar dan dapat login kembali dari perangkat baru.`,
        tipe: 'bahaya',
        teksYa: 'Ya, Reset Sesi',
        aksiYa: async () => {
            try {
                await panggil('paksaLogoutUser', state.token, userId);
                tampilToast(`Sesi akun "${username}" berhasil direset.`, 'sukses');
                await muatUserControl(true);
            } catch (err) {
                console.error('Gagal paksa logout user:', err);
            }
        }
    });
}
// ===== AKHIR BLOK: M11_USER_CONTROL =====

// ===== BLOK: M18_LOG_AKTIVITAS =====
let lastLogFetchTime = 0;

async function muatLogAktivitas(force = false) {
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Log Aktivitas hanya dapat diakses oleh User Admin.', 'error');
        bukaMenu('m1-dashboard');
        return;
    }
    const tbody = document.getElementById('tbody-log');
    if (!tbody) return;

    const now = Date.now();
    if (!force && Array.isArray(dataLogAktivitasCache) && dataLogAktivitasCache.length > 0) {
        renderTabelLogAktivitas(dataLogAktivitasCache);
        if (now - lastLogFetchTime < 15000) return;
    } else {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center py-4">Memuat log aktivitas sistem...</td></tr>';
    }

    try {
        const res = await panggil('getLogAktivitas', state.token);
        lastLogFetchTime = Date.now();
        const daftar = (res && Array.isArray(res.daftar)) ? res.daftar : (Array.isArray(res) ? res : []);
        dataLogAktivitasCache = daftar;

        if (res && res.ringkasan) {
            const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
            setTxt('log-tot-semua', res.ringkasan.total || daftar.length || 0);
            setTxt('log-tot-hari-ini', res.ringkasan.hariIni || 0);
            setTxt('log-tot-mutasi', res.ringkasan.mutasiData || 0);
            setTxt('log-tot-keamanan', res.ringkasan.keamanan || 0);
        }
        renderTabelLogAktivitas(dataLogAktivitasCache);
    } catch (e) {
        if (!dataLogAktivitasCache || dataLogAktivitasCache.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" class="text-center py-4 text-bahaya">Gagal memuat log aktivitas</td></tr>';
        }
    }
}

function getBadgeAksiLog(aksi) {
    const a = String(aksi || '').toUpperCase();
    if (a === 'TAMBAH') return '<span class="badge badge-sukses">TAMBAH</span>';
    if (a === 'UBAH') return '<span class="badge badge-biru">UBAH</span>';
    if (a === 'HAPUS') return '<span class="badge badge-bahaya">HAPUS</span>';
    if (a === 'LOGIN') return '<span class="badge badge-sukses">LOGIN</span>';
    if (a === 'LOGIN_GAGAL') return '<span class="badge badge-bahaya">LOGIN_GAGAL</span>';
    if (a === 'LOGOUT') return '<span class="badge bg-abu text-redup">LOGOUT</span>';
    if (a === 'PAKSA_LOGOUT') return '<span class="badge badge-peringatan">PAKSA_LOGOUT</span>';
    if (a === 'LIHAT_PROPOSAL') return '<span class="badge badge-biru">LIHAT_PROPOSAL</span>';
    if (a === 'UNDUH_PROPOSAL') return '<span class="badge badge-sukses">UNDUH_PROPOSAL</span>';
    if (a.startsWith('AI_')) return `<span class="badge" style="background:#EDE9FE; color:#7C3AED;">${esc(a)}</span>`;
    if (a === 'EKSPOR_EXCEL' || a === 'CETAK_PDF') return `<span class="badge badge-peringatan">${esc(a)}</span>`;
    return `<span class="badge bg-abu text-hitam">${esc(a || '-')}</span>`;
}

function renderTabelLogAktivitas(data) {
    const tbody = document.getElementById('tbody-log');
    if (!tbody) return;
    if (!Array.isArray(data) || data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center py-4 text-redup">Belum ada aktivitas yang tercatat.</td></tr>';
        if (typeof perbaruiPagingTabel === 'function') perbaruiPagingTabel('tabel-log');
        return;
    }

    tbody.innerHTML = data.map(l => {
        const waktu = esc(l.Waktu || l.Dibuat || '-');
        const st = String(l.Status || 'Berhasil');
        const badgeSt = st === 'Gagal'
            ? '<span class="badge badge-bahaya">Gagal</span>'
            : '<span class="badge badge-sukses">Berhasil</span>';
        return `
        <tr>
            <td data-label="Waktu" class="text-xs font-bold" style="white-space: nowrap;">${waktu}</td>
            <td data-label="Pengguna & Role">
                <div class="font-bold text-sm">${esc(l.NamaPengguna || l.Username || '-')}</div>
                <div class="text-xs text-redup">@${esc(l.Username || '-')} &bull; ${esc(l.Role || '-')}</div>
            </td>
            <td data-label="Modul"><span class="badge bg-abu text-hitam">${esc(l.Modul || '-')}</span></td>
            <td data-label="Aksi">${getBadgeAksiLog(l.Aksi)}</td>
            <td data-label="Ringkasan">
                <div class="text-sm">${esc(l.Ringkasan || '-')}</div>
                ${l.TargetID && l.TargetID !== '-' ? `<div class="text-xs text-redup mt-1">ID: ${esc(l.TargetID)} &bull; ${esc(l.Sumber || 'Backend')}</div>` : ''}
            </td>
            <td data-label="Status">${badgeSt}</td>
            <td data-label="Detail" class="text-center">
                <button type="button" class="btn-aksi-tabel btn-aksi-lihat" onclick="bukaDetailLogAktivitas('${esc(l.ID)}')" title="Lihat Detail Lengkap &amp; Perubahan" aria-label="Detail Log">
                    <svg><use href="#icon-eye"></use></svg>
                </button>
            </td>
        </tr>`;
    }).join('');

    saringLogAktivitas();
}

function saringLogAktivitas() {
    const cari = (document.getElementById('cari-log')?.value || '').toLowerCase().trim();
    const modul = (document.getElementById('filter-modul-log')?.value || '').toLowerCase().trim();
    const aksi = (document.getElementById('filter-aksi-log')?.value || '').toUpperCase().trim();
    const tglMulai = (document.getElementById('filter-tgl-mulai-log')?.value || '').trim();
    const tglSelesai = (document.getElementById('filter-tgl-selesai-log')?.value || '').trim();

    const tbody = document.getElementById('tbody-log');
    if (!tbody) return;
    const baris = tbody.querySelectorAll('tr');

    baris.forEach((tr, idx) => {
        if (tr.children.length === 1 && tr.firstElementChild && tr.firstElementChild.hasAttribute('colspan')) return;
        const item = (dataLogAktivitasCache || [])[idx];
        const teks = tr.textContent.toLowerCase();
        const itemModul = item ? String(item.Modul || '').toLowerCase() : '';
        const itemAksi = item ? String(item.Aksi || '').toUpperCase() : '';
        const itemTgl = item ? String(item.Waktu || item.Dibuat || '').slice(0, 10) : '';

        const cocokCari = !cari || teks.includes(cari) || (item && String(item.DetailJSON || '').toLowerCase().includes(cari));
        const cocokModul = !modul || itemModul === modul;
        const cocokAksi = !aksi || itemAksi === aksi;
        const cocokMulai = !tglMulai || (itemTgl && itemTgl >= tglMulai);
        const cocokSelesai = !tglSelesai || (itemTgl && itemTgl <= tglSelesai);

        if (cocokCari && cocokModul && cocokAksi && cocokMulai && cocokSelesai) {
            tr.classList.remove('paging-filtered-out');
        } else {
            tr.classList.add('paging-filtered-out');
        }
    });

    if (typeof perbaruiPagingTabel === 'function') perbaruiPagingTabel('tabel-log');
}

function resetFilterLogAktivitas() {
    const ids = ['cari-log', 'filter-modul-log', 'filter-aksi-log', 'filter-tgl-mulai-log', 'filter-tgl-selesai-log'];
    ids.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });
    saringLogAktivitas();
}

function bukaDetailLogAktivitas(idLog) {
    const item = (dataLogAktivitasCache || []).find(l => l.ID === idLog);
    if (!item) return;

    const body = document.getElementById('detail-log-body');
    if (!body) return;

    let parsedDetail = null;
    if (item.DetailJSON) {
        try { parsedDetail = JSON.parse(item.DetailJSON); } catch (e) { }
    }

    let diffHtml = '';
    if (parsedDetail && parsedDetail.perubahan && Object.keys(parsedDetail.perubahan).length > 0) {
        const rows = Object.keys(parsedDetail.perubahan).map(k => {
            const p = parsedDetail.perubahan[k] || {};
            return `
            <tr>
                <td class="font-bold text-xs">${esc(k)}</td>
                <td class="text-xs text-bahaya">${esc(String(p.sebelum !== undefined ? p.sebelum : '-'))}</td>
                <td class="text-xs text-sukses font-bold">${esc(String(p.sesudah !== undefined ? p.sesudah : '-'))}</td>
            </tr>`;
        }).join('');
        diffHtml = `
            <div class="mb-3">
              <div class="text-xs font-bold text-redup uppercase mb-2">Kolom yang Berubah (Sebelum vs Sesudah)</div>
              <div class="table-responsive" style="border: 1px solid #E2E8F0; border-radius: 8px;">
                <table class="tabel w-100" style="font-size: 12px;">
                  <thead><tr><th>Kolom</th><th>Sebelum</th><th>Sesudah</th></tr></thead>
                  <tbody>${rows}</tbody>
                </table>
              </div>
            </div>
        `;
    }

    const detailPretty = parsedDetail ? JSON.stringify(parsedDetail, null, 2) : (item.DetailJSON || '-');

    body.innerHTML = `
        <div class="grid grid-2 gap-3 mb-3">
          <div class="kartu p-3 bg-abu">
            <div class="text-xs text-redup font-bold">WAKTU &amp; SUMBER</div>
            <div class="font-bold text-sm mt-1">${esc(item.Waktu || item.Dibuat || '-')}</div>
            <div class="text-xs text-redup mt-1">Sumber: ${esc(item.Sumber || '-')} &bull; Status: ${esc(item.Status || '-')}</div>
          </div>
          <div class="kartu p-3 bg-abu">
            <div class="text-xs text-redup font-bold">PENGGUNA / AKTOR</div>
            <div class="font-bold text-sm mt-1">${esc(item.NamaPengguna || '-')} (@${esc(item.Username || '-')})</div>
            <div class="text-xs text-redup mt-1">Role: ${esc(item.Role || '-')}</div>
          </div>
        </div>
        <div class="kartu p-3 mb-3" style="background: #F8FAFC; border: 1px solid #E2E8F0;">
          <div class="flex-between mb-1" style="flex-wrap: wrap; gap: 6px;">
            <span class="text-xs font-bold text-utama">${esc(item.Modul || '-')} &bull; ${esc(item.Aksi || '-')}</span>
            <span class="text-xs text-redup">Target ID: <strong>${esc(item.TargetID || '-')}</strong></span>
          </div>
          <div class="text-sm font-semibold">${esc(item.Ringkasan || '-')}</div>
        </div>
        ${diffHtml}
        <div>
          <div class="text-xs font-bold text-redup uppercase mb-2">Payload / Data Lengkap</div>
          <pre style="background: #0F172A; color: #E2E8F0; padding: 12px; border-radius: 8px; font-size: 11.5px; overflow-x: auto; max-height: 280px; white-space: pre-wrap; word-break: break-word;">${esc(detailPretty)}</pre>
        </div>
    `;

    bukaModal('modal-detail-log');
}
// ===== AKHIR BLOK: M18_LOG_AKTIVITAS =====
