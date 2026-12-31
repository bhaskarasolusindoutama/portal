// ===== BLOK: M19_PROPOSAL_PENAWARAN =====
const PROPOSAL_LOCAL_CACHE_KEY = 'cv_cache_proposal_v1';
let lastProposalFetchTime = 0;
let proposalPernahDimuat = false;
let proposalSedangFetch = false;
let fileProposalTerpilih = null;
let cacheFileProposalMem = {};
let cacheFileProposalOrder = [];
let previewProposalAktif = null;
let pdfPreviewDocAktif = null;
let pdfPreviewScale = 1.15;
let pdfRenderSessionId = 0;
let pdfPageObserver = null;
let imgPreviewNaturalWidth = 0;
let imgPreviewElAktif = null;
let imgPreviewScale = 1;
let activePreviewObjectUrls = [];

function daftarPreviewObjectUrl(url) {
    if (url) activePreviewObjectUrls.push(url);
    return url;
}

function bersihkanPreviewObjectUrls() {
    while (activePreviewObjectUrls.length > 0) {
        const u = activePreviewObjectUrls.pop();
        try { URL.revokeObjectURL(u); } catch (e) {}
    }
}

function tutupPreviewProposal() {
    pdfRenderSessionId++;
    if (pdfPageObserver) {
        try { pdfPageObserver.disconnect(); } catch (e) {}
        pdfPageObserver = null;
    }
    pdfPreviewDocAktif = null;
    imgPreviewElAktif = null;
    imgPreviewNaturalWidth = 0;
    bersihkanPreviewObjectUrls();
    const viewer = document.getElementById('preview-proposal-viewer');
    if (viewer) viewer.innerHTML = '';
    tutupModal('modal-preview-proposal');
}

function muatCacheProposalLokal() {
    try {
        const raw = localStorage.getItem(PROPOSAL_LOCAL_CACHE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.list)) return parsed;
    } catch (e) {}
    return null;
}

function simpanCacheProposalLokal(list) {
    try {
        localStorage.setItem(PROPOSAL_LOCAL_CACHE_KEY, JSON.stringify({
            ts: Date.now(),
            list: Array.isArray(list) ? list : []
        }));
    } catch (e) {}
}

function simpanMemCacheProposal_(id, docData) {
    if (!id || !docData) return;
    cacheFileProposalMem[id] = docData;
    cacheFileProposalOrder = cacheFileProposalOrder.filter(k => k !== id);
    cacheFileProposalOrder.push(id);
    while (cacheFileProposalOrder.length > 5) {
        const oldest = cacheFileProposalOrder.shift();
        if (oldest && oldest !== id) delete cacheFileProposalMem[oldest];
    }
}

function catatLogProposalNonBlocking_(aksi, docData) {
    if (!docData || !state || !state.token) return;
    const targetId = docData.ID || '-';
    const isLihat = aksi === 'LIHAT_PROPOSAL';
    const prefix = isLihat ? 'Melihat pratinjau' : 'Mengunduh';
    setTimeout(() => {
        try {
            panggilSilent("catatAktivitasFrontend", state.token, {
                modul: 'Proposal Penawaran',
                aksi: aksi,
                targetId: targetId,
                ringkasan: `${prefix} proposal ${docData.NoProposal ? docData.NoProposal + ' - ' : ''}${docData.JudulProposal || '-'} (${docData.NamaFile || '-'})`,
                detail: { noProposal: docData.NoProposal, judul: docData.JudulProposal, kategori: docData.Kategori, namaFile: docData.NamaFile }
            });
        } catch (e) {}
    }, 400);
}

function formatTglProposal(tglStr) {
    if (!tglStr) return '-';
    const s = String(tglStr).trim();
    const datePart = /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : s;
    if (typeof formatTglIndo === 'function') return formatTglIndo(datePart);
    const parts = datePart.split('-');
    if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
    return datePart || '-';
}

function formatUkuranFile(bytes) {
    const b = Number(bytes) || 0;
    if (b <= 0) return '-';
    if (b < 1024) return b + ' B';
    if (b < 1024 * 1024) return (b / 1024).toFixed(1) + ' KB';
    return (b / (1024 * 1024)).toFixed(2) + ' MB';
}

function getBadgeEkstensiFile(namaFile, mimeType) {
    const ext = (String(namaFile || '').split('.').pop() || '').toUpperCase();
    const mime = String(mimeType || '').toLowerCase();
    if (ext === 'PDF' || mime.includes('pdf')) {
        return '<span class="badge font-bold" style="background:#FEE2E2; color:#B91C1C; font-size:10px;">PDF</span>';
    }
    if (['DOC', 'DOCX'].includes(ext) || mime.includes('word')) {
        return '<span class="badge font-bold" style="background:#DBEAFE; color:#1D4ED8; font-size:10px;">WORD</span>';
    }
    if (['XLS', 'XLSX'].includes(ext) || mime.includes('excel') || mime.includes('sheet')) {
        return '<span class="badge font-bold" style="background:#DCFCE7; color:#15803D; font-size:10px;">EXCEL</span>';
    }
    if (['PPT', 'PPTX'].includes(ext) || mime.includes('powerpoint') || mime.includes('presentation')) {
        return '<span class="badge font-bold" style="background:#FFEDD5; color:#C2410C; font-size:10px;">PPT</span>';
    }
    if (['JPG', 'JPEG', 'PNG', 'WEBP'].includes(ext) || mime.startsWith('image/')) {
        return '<span class="badge font-bold" style="background:#EDE9FE; color:#6D28D9; font-size:10px;">GAMBAR</span>';
    }
    return `<span class="badge bg-abu text-hitam" style="font-size:10px;">${esc(ext || 'FILE')}</span>`;
}

function normalisasiStatusProposal(status) {
    return String(status || '').trim() === 'Tidak Aktif' ? 'Tidak Aktif' : 'Aktif';
}

function getBadgeStatusProposal(status) {
    const s = normalisasiStatusProposal(status);
    if (s === 'Tidak Aktif') return '<span class="badge bg-abu text-redup">Tidak Aktif</span>';
    return '<span class="badge badge-sukses">Aktif</span>';
}

function buatPreviewNoProposalOtomatis() {
    const now = new Date();
    const prefix = `PROP/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/`;
    let maxUrut = 0;
    (Array.isArray(dataProposalCache) ? dataProposalCache : []).forEach(p => {
        const no = String(p.NoProposal || '').trim();
        if (no.startsWith(prefix)) {
            const angka = parseInt(no.slice(prefix.length), 10);
            if (!isNaN(angka) && angka > maxUrut) maxUrut = angka;
        }
    });
    return prefix + String(maxUrut + 1).padStart(3, '0');
}

async function muatProposal(force = false) {
    const tbody = document.getElementById('tbody-proposal');
    if (!tbody) return;

    // Preload PDF.js di latar belakang agar saat user klik preview sudah siap
    setTimeout(() => { try { muatPdfJsJikaPerlu(); } catch (e) {} }, 500);

    const now = Date.now();
    let sudahAdaTampilanData = Array.isArray(dataProposalCache) && dataProposalCache.length > 0;

    if (!force) {
        if (!sudahAdaTampilanData) {
            const cachedLokal = muatCacheProposalLokal();
            if (cachedLokal && Array.isArray(cachedLokal.list)) {
                dataProposalCache = urutkanDataTerbaru(cachedLokal.list, 'Tanggal');
                sudahAdaTampilanData = true;
                saringProposal();
                if (proposalPernahDimuat && (now - (cachedLokal.ts || 0) < 60000)) return;
            }
        } else {
            saringProposal();
            if (proposalPernahDimuat && (now - lastProposalFetchTime < 60000)) return;
        }
    }

    if (!sudahAdaTampilanData) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4">Memuat dokumen proposal penawaran...</td></tr>';
    }

    if (proposalSedangFetch && !force) return;
    proposalSedangFetch = true;

    try {
        const res = await panggil('getProposal', state.token);
        lastProposalFetchTime = Date.now();
        proposalPernahDimuat = true;
        dataProposalCache = Array.isArray(res) ? urutkanDataTerbaru(res, 'Tanggal') : [];
        simpanCacheProposalLokal(dataProposalCache);
        saringProposal();
    } catch (e) {
        console.error('Gagal memuat/merender proposal:', e);
        if (!dataProposalCache || dataProposalCache.length === 0 || (tbody.textContent || '').includes('Memuat')) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-bahaya">Gagal memuat dokumen proposal penawaran. Silakan klik Segarkan.</td></tr>';
        }
    } finally {
        proposalSedangFetch = false;
    }
}

function resetFilterProposal() {
    const elCari = document.getElementById('cari-proposal');
    const elStatus = document.getElementById('filter-status-proposal');
    const elKat = document.getElementById('filter-kategori-proposal');
    if (elCari) elCari.value = '';
    if (elStatus) elStatus.value = '';
    if (elKat) elKat.value = '';
    saringProposal();
}

function saringProposal() {
    const kw = (document.getElementById('cari-proposal')?.value || '').toLowerCase().trim();
    const st = (typeof isAdmin === 'function' && isAdmin()) ? (document.getElementById('filter-status-proposal')?.value || '').trim() : '';
    const kat = (document.getElementById('filter-kategori-proposal')?.value || '').trim();

    const list = (Array.isArray(dataProposalCache) ? dataProposalCache : []).filter(p => {
        const stItem = normalisasiStatusProposal(p.Status);
        if (typeof isAdmin === 'function' && !isAdmin() && stItem === 'Tidak Aktif') return false;
        if (st && stItem !== st) return false;
        if (kat && String(p.Kategori || '') !== kat) return false;
        if (kw) {
            const hay = `${p.NoProposal || ''} ${p.ID || ''} ${p.JudulProposal || ''} ${p.Kategori || ''} ${p.NamaFile || ''} ${p.DiuploadOleh || ''} ${p.Keterangan || ''}`.toLowerCase();
            if (!hay.includes(kw)) return false;
        }
        return true;
    });
    renderTabelProposal(list);
}

function renderTabelProposal(data) {
    const tbody = document.getElementById('tbody-proposal');
    if (!tbody) return;
    const list = Array.isArray(data) ? data : [];

    if (list.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-redup">Belum ada dokumen proposal penawaran yang sesuai.</td></tr>';
        perbaruiPagingTabel('tabel-proposal');
        return;
    }

    tbody.innerHTML = list.map(p => {
        const tglTampil = formatTglProposal(p.Tanggal || p.Dibuat);
        const badgeExt = getBadgeEkstensiFile(p.NamaFile, p.TipeMime);
        const ukTampil = formatUkuranFile(p.UkuranByte);
        const ketTampil = p.Keterangan ? esc(p.Keterangan) : '<span class="text-redup text-xs">-</span>';
        const idEsc = JSON.stringify(String(p.ID || ''));
        const badgeStorage = p.SumberSimpan === 'DRIVE'
            ? '<span class="badge admin-only" style="background:#EEF2FF; color:#4338CA; font-size:10px;">Drive</span>'
            : (p.SumberSimpan === 'SHEET'
                ? '<span class="badge admin-only" style="background:#FEF3C7; color:#B45309; font-size:10px;">Sheet</span>'
                : '');

        return `
        <tr onclick='lihatDokumenProposal(${idEsc})' style="cursor: pointer;" title="Klik baris ini untuk melihat pratinjau dokumen proposal">
            <td data-label="ID Proposal &amp; Tgl Upload">
                <div class="font-bold text-utama">${esc(p.NoProposal || p.ID || '-')}</div>
                <div class="text-xs text-redup">${esc(tglTampil)}</div>
            </td>
            <td data-label="Judul Proposal &amp; File">
                <div class="font-bold" style="color:#0F172A;">${esc(p.JudulProposal || '-')}</div>
                <div class="flex-center gap-1 mt-1" style="justify-content:flex-start; flex-wrap:wrap;">
                    ${badgeExt}
                    ${badgeStorage}
                    <span class="text-xs text-redup" style="word-break:break-all;">${esc(p.NamaFile || '-')} (${esc(ukTampil)})</span>
                </div>
            </td>
            <td data-label="Kategori">
                <div class="font-semibold">${esc(p.Kategori || '-')}</div>
                <div class="text-xs text-redup">Oleh: ${esc(p.DiuploadOleh || 'Admin')}</div>
            </td>
            <td data-label="Keterangan / Ruang Lingkup">
                <div class="text-sm" style="color:#334155;">${ketTampil}</div>
            </td>
            <td data-label="Status" class="text-center">
                ${getBadgeStatusProposal(p.Status)}
            </td>
            <td data-label="Aksi" class="text-right" onclick="event.stopPropagation()">
                <div class="tabel-aksi">
                    <button type="button" class="btn-aksi-tabel" style="background:#EFF6FF; color:#2563EB; border-color:#BFDBFE;" onclick='event.stopPropagation(); lihatDokumenProposal(${idEsc})' title="Lihat / Pratinjau Dokumen" aria-label="Lihat Dokumen">
                        <svg><use href="#icon-eye"></use></svg>
                    </button>
                    <button type="button" class="btn-aksi-tabel" style="background:#ECFDF5; color:#059669; border-color:#A7F3D0;" onclick='event.stopPropagation(); unduhDokumenProposal(${idEsc})' title="Download Dokumen" aria-label="Download Dokumen">
                        <svg><use href="#icon-download"></use></svg>
                    </button>
                    <button type="button" class="btn-aksi-tabel btn-aksi-edit admin-only" onclick='event.stopPropagation(); bukaFormProposalById(${idEsc})' title="Ubah Proposal" aria-label="Ubah Proposal">
                        <svg><use href="#icon-edit"></use></svg>
                    </button>
                    <button type="button" class="btn-aksi-tabel btn-aksi-hapus admin-only" onclick='event.stopPropagation(); siapkanHapus("Proposal", ${idEsc})' title="Hapus Proposal" aria-label="Hapus Proposal">
                        <svg><use href="#icon-trash"></use></svg>
                    </button>
                </div>
            </td>
        </tr>`;
    }).join('');

    perbaruiPagingTabel('tabel-proposal');
    aturRoleTampilan();
}

function bukaFormProposalById(id) {
    const item = (Array.isArray(dataProposalCache) ? dataProposalCache : []).find(x => String(x.ID) === String(id || ''));
    if (!item) {
        tampilToast('Data proposal tidak ditemukan.', 'error');
        return;
    }
    bukaFormProposal(item);
}

function bukaFormProposal(data = null) {
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Hanya User Admin yang dapat mengupload atau mengubah proposal.', 'error');
        return;
    }
    const form = document.getElementById('form-proposal');
    if (form) form.reset();

    fileProposalTerpilih = null;
    const prevEl = document.getElementById('proposal-file-preview');
    if (prevEl) { prevEl.classList.add('sembunyi'); prevEl.innerHTML = ''; }
    const existEl = document.getElementById('proposal-file-existing');
    if (existEl) { existEl.classList.add('sembunyi'); existEl.innerHTML = ''; }
    const bintangEl = document.getElementById('proposal-file-wajib-bintang');

    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    if (data && data.ID) {
        document.getElementById('modal-proposal-judul').textContent = 'Ubah Proposal Penawaran';
        document.getElementById('proposal-id').value = data.ID || '';
        document.getElementById('proposal-no').value = data.NoProposal || data.ID || '';
        document.getElementById('proposal-tgl').value = (data.Tanggal && String(data.Tanggal).length >= 10) ? String(data.Tanggal).slice(0, 10) : todayStr;
        document.getElementById('proposal-judul').value = data.JudulProposal || '';
        document.getElementById('proposal-kategori').value = data.Kategori || 'Pengadaan & Jasa';
        document.getElementById('proposal-status').value = normalisasiStatusProposal(data.Status);
        document.getElementById('proposal-ket').value = data.Keterangan || '';
        document.getElementById('btn-simpan-proposal').textContent = 'Simpan Perubahan';
        if (bintangEl) bintangEl.classList.add('sembunyi');
        if (existEl && data.NamaFile) {
            existEl.innerHTML = `📄 <strong>Dokumen saat ini:</strong> ${esc(data.NamaFile)} (${esc(formatUkuranFile(data.UkuranByte))}). Kosongkan pilihan file di bawah jika tidak ingin mengganti dokumen.`;
            existEl.classList.remove('sembunyi');
        }
    } else {
        document.getElementById('modal-proposal-judul').textContent = 'Upload Proposal Penawaran';
        document.getElementById('proposal-id').value = '';
        document.getElementById('proposal-no').value = buatPreviewNoProposalOtomatis();
        document.getElementById('proposal-tgl').value = todayStr;
        document.getElementById('proposal-status').value = 'Aktif';
        document.getElementById('btn-simpan-proposal').textContent = 'Simpan & Upload Proposal';
        if (bintangEl) bintangEl.classList.remove('sembunyi');
    }

    bukaModal('modal-proposal');
}

function pilihFileProposal(e) {
    const input = e && e.target ? e.target : document.getElementById('proposal-file-input');
    const file = input && input.files ? input.files[0] : null;
    const prevEl = document.getElementById('proposal-file-preview');

    if (!file) {
        fileProposalTerpilih = null;
        if (prevEl) { prevEl.classList.add('sembunyi'); prevEl.innerHTML = ''; }
        return;
    }

    const allowedExt = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'jpg', 'jpeg', 'png', 'webp'];
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (!allowedExt.includes(ext)) {
        tampilToast('Format file tidak didukung. Gunakan PDF, DOC/DOCX, XLS/XLSX, PPT/PPTX, JPG, PNG, atau WEBP.', 'error');
        input.value = '';
        fileProposalTerpilih = null;
        if (prevEl) { prevEl.classList.add('sembunyi'); prevEl.innerHTML = ''; }
        return;
    }

    if (file.size > 15 * 1024 * 1024) {
        tampilToast('Ukuran file maksimal 15 MB.', 'error');
        input.value = '';
        fileProposalTerpilih = null;
        if (prevEl) { prevEl.classList.add('sembunyi'); prevEl.innerHTML = ''; }
        return;
    }

    if (prevEl) {
        prevEl.innerHTML = `⏳ Membaca file <strong>${esc(file.name)}</strong> (${esc(formatUkuranFile(file.size))})...`;
        prevEl.classList.remove('sembunyi');
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
        fileProposalTerpilih = {
            name: file.name,
            type: file.type || '',
            size: file.size,
            base64: String(ev.target.result || '')
        };
        if (prevEl) {
            prevEl.innerHTML = `✅ File siap diunggah: <strong>${esc(file.name)}</strong> (${esc(formatUkuranFile(file.size))})`;
            prevEl.classList.remove('sembunyi');
        }
    };
    reader.onerror = () => {
        fileProposalTerpilih = null;
        tampilToast('Gagal membaca file yang dipilih.', 'error');
        if (prevEl) { prevEl.classList.add('sembunyi'); prevEl.innerHTML = ''; }
    };
    reader.readAsDataURL(file);
}

async function simpanProposal(e) {
    if (e && e.preventDefault) e.preventDefault();
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Hanya User Admin yang dapat menyimpan proposal.', 'error');
        return;
    }

    const idEdit = document.getElementById('proposal-id').value.trim();
    const judul = document.getElementById('proposal-judul').value.trim();
    if (!judul) {
        tampilToast('Judul Proposal wajib diisi.', 'error');
        return;
    }
    if (!idEdit && (!fileProposalTerpilih || !fileProposalTerpilih.base64)) {
        tampilToast('Silakan pilih file dokumen proposal yang akan diunggah.', 'error');
        return;
    }

    const btn = document.getElementById('btn-simpan-proposal');
    const teksAsli = btn ? btn.textContent : 'Simpan Proposal';
    if (btn) {
        btn.disabled = true;
        btn.textContent = fileProposalTerpilih
            ? `Mengunggah (${formatUkuranFile(fileProposalTerpilih.size)})... Mohon tunggu`
            : 'Menyimpan perubahan...';
    }

    try {
        const payload = {
            ID: idEdit,
            NoProposal: document.getElementById('proposal-no').value.trim(),
            Tanggal: document.getElementById('proposal-tgl').value,
            JudulProposal: judul,
            Kategori: document.getElementById('proposal-kategori').value,
            Status: document.getElementById('proposal-status').value,
            Keterangan: document.getElementById('proposal-ket').value.trim()
        };
        if (fileProposalTerpilih && fileProposalTerpilih.base64) {
            payload.NamaFile = fileProposalTerpilih.name;
            payload.TipeMime = fileProposalTerpilih.type;
            payload.FileBase64 = fileProposalTerpilih.base64;
        }

        const saved = await panggil('simpanProposal', state.token, payload);
        if (idEdit && cacheFileProposalMem[idEdit]) {
            delete cacheFileProposalMem[idEdit];
        }
        if (saved && saved.ID) {
            if (cacheFileProposalMem[saved.ID]) delete cacheFileProposalMem[saved.ID];
            const listLama = Array.isArray(dataProposalCache) ? dataProposalCache.slice() : [];
            const idxExist = listLama.findIndex(x => x.ID === saved.ID);
            if (idxExist !== -1) {
                listLama[idxExist] = saved;
            } else {
                listLama.unshift(saved);
            }
            dataProposalCache = urutkanDataTerbaru(listLama, 'Tanggal');
            lastProposalFetchTime = Date.now();
            proposalPernahDimuat = true;
            simpanCacheProposalLokal(dataProposalCache);
            saringProposal();
        }

        if (saved && saved.SumberSimpan === 'SHEET' && fileProposalTerpilih) {
            tampilToast('Proposal tersimpan di Sheet fallback. Jalankan otorisasiIzinDrive() 1x di GAS Editor agar tersimpan di Google Drive.', 'info');
        } else {
            tampilToast('Dokumen proposal penawaran berhasil disimpan.', 'sukses');
        }
        tutupModal('modal-proposal');
    } catch (err) {
        console.error('Gagal menyimpan proposal:', err);
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = teksAsli;
        }
    }
}

function base64KeUint8Array(base64Str) {
    let clean = String(base64Str || '').trim();
    const idx = clean.indexOf('base64,');
    if (idx !== -1) clean = clean.slice(idx + 7);
    const bin = atob(clean);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
        bytes[i] = bin.charCodeAt(i);
    }
    return bytes;
}

async function base64KeUint8ArrayCepat(base64Str) {
    let clean = String(base64Str || '').trim();
    const idx = clean.indexOf('base64,');
    if (idx !== -1) clean = clean.slice(idx + 7);
    clean = clean.replace(/\s+/g, '');
    if (typeof fetch === 'function') {
        try {
            const resp = await fetch('data:application/octet-stream;base64,' + clean);
            const buf = await resp.arrayBuffer();
            return new Uint8Array(buf);
        } catch (e) {}
    }
    return base64KeUint8Array(clean);
}

async function pastikanBytesProposal_(docData) {
    if (!docData) return new Uint8Array(0);
    if (docData._bytes) return docData._bytes;
    if (docData.Base64) {
        const bytes = await base64KeUint8ArrayCepat(docData.Base64);
        docData._bytes = bytes;
        // Bebaskan string Base64 agar tidak terjadi duplikasi memori RAM
        delete docData.Base64;
        return bytes;
    }
    return new Uint8Array(0);
}

function picuDownloadBlob(blob, namaFile) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = namaFile || 'dokumen_proposal';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => { try { URL.revokeObjectURL(url); } catch (e) {} }, 3000);
}

async function muatPdfJsJikaPerlu() {
    const cdnBase = 'https:' + '/' + '/cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/';
    if (typeof pdfjsLib !== 'undefined') {
        if (pdfjsLib.GlobalWorkerOptions && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
            pdfjsLib.GlobalWorkerOptions.workerSrc = cdnBase + 'pdf.worker.min.js';
        }
        return true;
    }
    try {
        await new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = cdnBase + 'pdf.min.js';
            s.onload = resolve;
            s.onerror = reject;
            document.head.appendChild(s);
        });
        if (typeof pdfjsLib !== 'undefined') {
            pdfjsLib.GlobalWorkerOptions.workerSrc = cdnBase + 'pdf.worker.min.js';
            return true;
        }
    } catch (e) {
        console.warn('Gagal memuat PDF.js dari CDN:', e);
    }
    return false;
}

async function renderPdfKeContainer(pdfDoc, container, scale = null) {
    if (!pdfDoc || !container) return;
    if (pdfPageObserver) {
        try { pdfPageObserver.disconnect(); } catch (e) {}
        pdfPageObserver = null;
    }
    const mySession = ++pdfRenderSessionId;

    const totalHal = pdfDoc.numPages || 1;
    const firstPage = await pdfDoc.getPage(1);
    if (mySession !== pdfRenderSessionId) return;

    const baseVp = firstPage.getViewport({ scale: 1 });
    let activeScale = scale;
    if (!activeScale || isNaN(activeScale)) {
        const availW = Math.max(260, (container.clientWidth || 680) - 36);
        activeScale = Math.max(0.6, Math.min(1.35, Number((availW / Math.max(baseVp.width, 1)).toFixed(2))));
        pdfPreviewScale = activeScale;
    }

    const zoomLabel = document.getElementById('preview-proposal-zoom-label');
    if (zoomLabel) zoomLabel.textContent = Math.round(activeScale * 100) + '%';

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const estWidth = Math.floor(baseVp.width * activeScale);
    const estHeight = Math.floor(baseVp.height * activeScale);

    container.innerHTML = '';
    container.style.textAlign = 'left';

    const inner = document.createElement('div');
    inner.style.cssText = 'display: flex; flex-direction: column; align-items: center; width: max-content; min-width: 100%; gap: 14px;';
    container.appendChild(inner);

    const pageJobs = [];

    for (let pageNum = 1; pageNum <= totalHal; pageNum++) {
        const wrap = document.createElement('div');
        wrap.style.cssText = 'margin: 0; background: #FFFFFF; border-radius: 6px; box-shadow: 0 2px 8px rgba(15,23,42,0.12); display: inline-block; flex-shrink: 0; overflow: hidden;';

        const label = document.createElement('div');
        label.style.cssText = 'font-size: 11px; color: #64748B; background: #F8FAFC; padding: 4px 10px; border-bottom: 1px solid #E2E8F0; text-align: right;';
        label.textContent = `Halaman ${pageNum} dari ${totalHal}`;

        const bodyWrap = document.createElement('div');
        bodyWrap.style.cssText = `min-height: ${Math.min(estHeight, 520)}px; min-width: ${estWidth}px; display: flex; align-items: center; justify-content: center;`;
        bodyWrap.innerHTML = `<span class="text-xs text-redup">Memuat halaman ${pageNum}...</span>`;

        wrap.appendChild(label);
        wrap.appendChild(bodyWrap);
        inner.appendChild(wrap);
        pageJobs.push({ pageNum, wrap, bodyWrap, rendered: false, rendering: false });
    }

    const renderSinglePage = async (job) => {
        if (!job || job.rendered || job.rendering || mySession !== pdfRenderSessionId) return;
        job.rendering = true;
        try {
            const page = job.pageNum === 1 ? firstPage : await pdfDoc.getPage(job.pageNum);
            if (mySession !== pdfRenderSessionId) return;
            const viewport = page.getViewport({ scale: activeScale });

            const canvas = document.createElement('canvas');
            canvas.width = Math.floor(viewport.width * dpr);
            canvas.height = Math.floor(viewport.height * dpr);
            canvas.style.width = Math.floor(viewport.width) + 'px';
            canvas.style.height = Math.floor(viewport.height) + 'px';
            canvas.style.maxWidth = 'none';
            canvas.style.display = 'block';

            const ctx = canvas.getContext('2d');
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            await page.render({ canvasContext: ctx, viewport: viewport }).promise;
            if (mySession !== pdfRenderSessionId) return;

            job.bodyWrap.style.minHeight = '';
            job.bodyWrap.style.minWidth = '';
            job.bodyWrap.innerHTML = '';
            job.bodyWrap.appendChild(canvas);
            job.rendered = true;
        } catch (errPg) {
            if (mySession === pdfRenderSessionId) {
                job.bodyWrap.innerHTML = `<span class="text-xs text-bahaya">Gagal merender halaman ${job.pageNum}</span>`;
            }
        } finally {
            job.rendering = false;
        }
    };

    // Render Halaman 1 segera agar langsung terlihat
    if (pageJobs[0]) {
        await renderSinglePage(pageJobs[0]);
    }

    if (totalHal > 1 && mySession === pdfRenderSessionId) {
        if (typeof IntersectionObserver !== 'undefined') {
            const jobByWrap = new WeakMap();
            pageJobs.slice(1).forEach(j => jobByWrap.set(j.wrap, j));
            pdfPageObserver = new IntersectionObserver((entries) => {
                if (mySession !== pdfRenderSessionId) return;
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        const job = jobByWrap.get(entry.target);
                        if (job) {
                            renderSinglePage(job);
                            if (pdfPageObserver) pdfPageObserver.unobserve(entry.target);
                        }
                    }
                });
            }, { root: container, rootMargin: '400px 0px', threshold: 0.01 });

            pageJobs.slice(1).forEach(j => pdfPageObserver.observe(j.wrap));
        } else {
            for (let i = 1; i < pageJobs.length; i++) {
                if (mySession !== pdfRenderSessionId) break;
                await renderSinglePage(pageJobs[i]);
            }
        }
    }
}

let panViewerTerpasang = false;
function inisialisasiPanViewerProposal() {
    const viewer = document.getElementById('preview-proposal-viewer');
    if (!viewer || panViewerTerpasang) return;
    panViewerTerpasang = true;

    let isPanning = false;
    let startX = 0;
    let startY = 0;
    let startScrollLeft = 0;
    let startScrollTop = 0;

    viewer.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        if (e.target && e.target.closest && e.target.closest('button, a, input, select, object')) return;
        isPanning = true;
        startX = e.clientX;
        startY = e.clientY;
        startScrollLeft = viewer.scrollLeft;
        startScrollTop = viewer.scrollTop;
        viewer.style.cursor = 'grabbing';
        e.preventDefault();
    });

    window.addEventListener('mousemove', (e) => {
        if (!isPanning) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        viewer.scrollLeft = startScrollLeft - dx;
        viewer.scrollTop = startScrollTop - dy;
    });

    const stopPan = () => {
        if (!isPanning) return;
        isPanning = false;
        viewer.style.cursor = 'grab';
    };

    window.addEventListener('mouseup', stopPan);
    window.addEventListener('mouseleave', stopPan);

    // Gesture pinch-to-zoom 2 jari untuk mode mobile (PDF & Gambar)
    let isPinching = false;
    let startDist = 0;
    let startScale = 1;
    let pinchScale = 1;
    let pinchRatioX = 0.5;
    let pinchRatioY = 0;
    let pinchMidX = 0;
    let pinchMidY = 0;
    let pinchRenderBusy = false;

    const getTouchDist = (t1, t2) => Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

    viewer.addEventListener('touchstart', (e) => {
        if (e.touches.length !== 2 || pinchRenderBusy) return;
        const isPdf = Boolean(pdfPreviewDocAktif);
        const isImg = Boolean(!isPdf && imgPreviewElAktif && imgPreviewNaturalWidth > 0);
        if (!isPdf && !isImg) return;

        isPanning = false;
        isPinching = true;
        startDist = getTouchDist(e.touches[0], e.touches[1]) || 1;
        startScale = isPdf ? pdfPreviewScale : imgPreviewScale;
        pinchScale = startScale;

        const rect = viewer.getBoundingClientRect();
        pinchMidX = ((e.touches[0].clientX + e.touches[1].clientX) / 2) - rect.left;
        pinchMidY = ((e.touches[0].clientY + e.touches[1].clientY) / 2) - rect.top;
        pinchRatioX = viewer.scrollWidth > 0 ? (viewer.scrollLeft + pinchMidX) / viewer.scrollWidth : 0.5;
        pinchRatioY = viewer.scrollHeight > 0 ? (viewer.scrollTop + pinchMidY) / viewer.scrollHeight : 0;

        if (e.cancelable) e.preventDefault();
    }, { passive: false });

    viewer.addEventListener('touchmove', (e) => {
        if (!isPinching || e.touches.length !== 2) return;
        if (e.cancelable) e.preventDefault();

        const curDist = getTouchDist(e.touches[0], e.touches[1]);
        if (curDist <= 0 || startDist <= 0) return;

        pinchScale = Math.max(0.5, Math.min(3.5, Number((startScale * (curDist / startDist)).toFixed(2))));
        const inner = viewer.firstElementChild;
        if (inner) {
            inner.style.transformOrigin = 'top left';
            inner.style.transform = 'scale(' + (pinchScale / startScale).toFixed(4) + ')';
        }
        const label = document.getElementById('preview-proposal-zoom-label');
        if (label) label.textContent = Math.round(pinchScale * 100) + '%';
    }, { passive: false });

    const selesaiPinch = async (e) => {
        if (!isPinching || (e.touches && e.touches.length >= 2)) return;
        isPinching = false;

        const inner = viewer.firstElementChild;
        if (inner) {
            inner.style.transform = '';
            inner.style.transformOrigin = '';
        }

        const label = document.getElementById('preview-proposal-zoom-label');
        if (Math.abs(pinchScale - startScale) < 0.01) {
            if (label) label.textContent = Math.round(startScale * 100) + '%';
            return;
        }

        pinchRenderBusy = true;
        try {
            if (pdfPreviewDocAktif) {
                pdfPreviewScale = pinchScale;
                if (label) label.textContent = Math.round(pdfPreviewScale * 100) + '%';
                await renderPdfKeContainer(pdfPreviewDocAktif, viewer, pdfPreviewScale);
            } else if (imgPreviewElAktif && imgPreviewNaturalWidth > 0) {
                imgPreviewScale = pinchScale;
                if (label) label.textContent = Math.round(imgPreviewScale * 100) + '%';
                imgPreviewElAktif.style.width = Math.floor(imgPreviewNaturalWidth * imgPreviewScale) + 'px';
                imgPreviewElAktif.style.maxWidth = 'none';
                imgPreviewElAktif.style.maxHeight = 'none';
            }

            if (viewer.scrollWidth > viewer.clientWidth) {
                viewer.scrollLeft = Math.max(0, Math.round(pinchRatioX * viewer.scrollWidth - pinchMidX));
            }
            if (viewer.scrollHeight > viewer.clientHeight) {
                viewer.scrollTop = Math.max(0, Math.round(pinchRatioY * viewer.scrollHeight - pinchMidY));
            }
        } finally {
            pinchRenderBusy = false;
        }
    };

    viewer.addEventListener('touchend', selesaiPinch);
    viewer.addEventListener('touchcancel', selesaiPinch);
}

async function ubahZoomPreviewPdf(delta) {
    const viewer = document.getElementById('preview-proposal-viewer');
    const ratioX = viewer && viewer.scrollWidth > viewer.clientWidth
        ? (viewer.scrollLeft + viewer.clientWidth / 2) / viewer.scrollWidth
        : 0.5;
    const ratioY = viewer && viewer.scrollHeight > viewer.clientHeight
        ? (viewer.scrollTop + viewer.clientHeight / 2) / viewer.scrollHeight
        : 0;

    if (pdfPreviewDocAktif) {
        const next = Math.max(0.5, Math.min(3.5, Number((pdfPreviewScale + delta).toFixed(2))));
        if (next === pdfPreviewScale) return;
        pdfPreviewScale = next;
        try {
            await renderPdfKeContainer(pdfPreviewDocAktif, viewer, pdfPreviewScale);
            if (viewer) {
                viewer.scrollLeft = Math.max(0, ratioX * viewer.scrollWidth - viewer.clientWidth / 2);
                viewer.scrollTop = Math.max(0, ratioY * viewer.scrollHeight - viewer.clientHeight / 2);
            }
        } catch (e) {
            console.warn('Gagal mengubah zoom PDF:', e);
        }
        return;
    }

    if (imgPreviewElAktif && imgPreviewNaturalWidth > 0) {
        const next = Math.max(0.5, Math.min(3.5, Number((imgPreviewScale + delta).toFixed(2))));
        if (next === imgPreviewScale) return;
        imgPreviewScale = next;
        const zoomLabel = document.getElementById('preview-proposal-zoom-label');
        if (zoomLabel) zoomLabel.textContent = Math.round(imgPreviewScale * 100) + '%';
        imgPreviewElAktif.style.width = Math.floor(imgPreviewNaturalWidth * imgPreviewScale) + 'px';
        imgPreviewElAktif.style.height = 'auto';
        imgPreviewElAktif.style.maxWidth = 'none';
        imgPreviewElAktif.style.maxHeight = 'none';
        if (viewer) {
            viewer.scrollLeft = Math.max(0, ratioX * viewer.scrollWidth - viewer.clientWidth / 2);
            viewer.scrollTop = Math.max(0, ratioY * viewer.scrollHeight - viewer.clientHeight / 2);
        }
    }
}

async function lihatDokumenProposal(id) {
    inisialisasiPanViewerProposal();
    const metaItem = (dataProposalCache || []).find(x => x.ID === id);
    const judulEl = document.getElementById('preview-proposal-judul');
    const statusEl = document.getElementById('preview-proposal-status');
    const viewer = document.getElementById('preview-proposal-viewer');
    const zoomWrap = document.getElementById('preview-proposal-zoom-wrap');

    pdfRenderSessionId++;
    if (pdfPageObserver) {
        try { pdfPageObserver.disconnect(); } catch (e) {}
        pdfPageObserver = null;
    }
    pdfPreviewDocAktif = null;
    imgPreviewElAktif = null;
    imgPreviewNaturalWidth = 0;
    imgPreviewScale = 1;
    bersihkanPreviewObjectUrls();
    pdfPreviewScale = window.innerWidth < 640 ? 0.85 : 1.15;
    if (zoomWrap) zoomWrap.classList.add('sembunyi');

    previewProposalAktif = metaItem ? Object.assign({}, metaItem) : { ID: id };

    if (judulEl) judulEl.textContent = (metaItem && metaItem.JudulProposal) ? metaItem.JudulProposal : 'Pratinjau Dokumen Proposal';
    if (statusEl) statusEl.innerHTML = metaItem ? getBadgeStatusProposal(metaItem.Status) : '';
    if (viewer) {
        viewer.style.textAlign = 'center';
        viewer.innerHTML = '<div class="text-redup py-5">⏳ Mengambil &amp; menyiapkan pratinjau dokumen dari server...</div>';
    }
    bukaModal('modal-preview-proposal');

    // Muat PDF.js paralel sembari mengambil dokumen dari server
    const mimeMeta = String((metaItem && metaItem.TipeMime) || '').toLowerCase();
    const extMeta = (String((metaItem && metaItem.NamaFile) || '').split('.').pop() || '').toLowerCase();
    const promisePdfJs = (mimeMeta.includes('pdf') || extMeta === 'pdf' || !metaItem) ? muatPdfJsJikaPerlu() : Promise.resolve(false);

    try {
        let docData = cacheFileProposalMem[id];
        if (!docData || (!docData._bytes && !docData.Base64)) {
            docData = await panggil('unduhDokumenProposal', state.token, id, 'lihat');
            simpanMemCacheProposal_(id, docData);
        }
        previewProposalAktif = docData;

        if (judulEl) judulEl.textContent = docData.JudulProposal || 'Pratinjau Dokumen Proposal';
        if (statusEl) statusEl.innerHTML = getBadgeStatusProposal(docData.Status);

        catatLogProposalNonBlocking_('LIHAT_PROPOSAL', docData);

        const mime = String(docData.TipeMime || '').toLowerCase();
        const ext = (String(docData.NamaFile || '').split('.').pop() || '').toLowerCase();
        const isPdf = mime.includes('pdf') || ext === 'pdf';
        const isImg = mime.startsWith('image/') || ['jpg', 'jpeg', 'png', 'webp'].includes(ext);

        const bytesTask = pastikanBytesProposal_(docData);

        if (isPdf) {
            const [bytes, pdfReady] = await Promise.all([bytesTask, promisePdfJs]);
            const finalPdfReady = pdfReady || await muatPdfJsJikaPerlu();
            if (finalPdfReady && typeof pdfjsLib !== 'undefined') {
                if (viewer) viewer.innerHTML = '<div class="text-redup py-5">⏳ Merender halaman pertama PDF...</div>';
                const loadingTask = pdfjsLib.getDocument({ data: bytes.slice ? bytes.slice() : bytes });
                pdfPreviewDocAktif = await loadingTask.promise;
                if (zoomWrap) zoomWrap.classList.remove('sembunyi');
                await renderPdfKeContainer(pdfPreviewDocAktif, viewer, null);
            } else {
                const blob = new Blob([bytes], { type: 'application/pdf' });
                const blobUrl = daftarPreviewObjectUrl(URL.createObjectURL(blob));
                viewer.innerHTML = `
                    <object data="${blobUrl}" type="application/pdf" style="width:100%; height:58vh; border-radius:6px;">
                        <div class="kartu p-5 bg-putih mt-3">
                            <div class="font-bold mb-2">Browser tidak mendukung pratinjau PDF inline.</div>
                            <button type="button" class="btn btn-utama btn-sm" onclick="unduhDariModalPreviewProposal()">Download PDF Sekarang</button>
                        </div>
                    </object>
                `;
            }
        } else if (isImg) {
            const bytes = await bytesTask;
            const blob = new Blob([bytes], { type: docData.TipeMime || 'image/jpeg' });
            const imgUrl = daftarPreviewObjectUrl(URL.createObjectURL(blob));
            viewer.innerHTML = '';
            viewer.style.textAlign = 'left';
            const inner = document.createElement('div');
            inner.style.cssText = 'display: flex; justify-content: center; align-items: flex-start; width: max-content; min-width: 100%;';
            const img = document.createElement('img');
            img.src = imgUrl;
            img.alt = docData.NamaFile || 'Dokumen Gambar';
            img.draggable = false;
            img.style.cssText = 'border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.12); display: block; flex-shrink: 0; max-width: none; max-height: none;';
            img.onload = () => {
                imgPreviewElAktif = img;
                imgPreviewNaturalWidth = img.naturalWidth || 800;
                const availW = Math.max(260, (viewer.clientWidth || 680) - 36);
                imgPreviewScale = Math.max(0.5, Math.min(1.0, Number((availW / Math.max(imgPreviewNaturalWidth, 1)).toFixed(2))));
                img.style.width = Math.floor(imgPreviewNaturalWidth * imgPreviewScale) + 'px';
                img.style.height = 'auto';
                const zoomLabel = document.getElementById('preview-proposal-zoom-label');
                if (zoomLabel) zoomLabel.textContent = Math.round(imgPreviewScale * 100) + '%';
                if (zoomWrap) zoomWrap.classList.remove('sembunyi');
            };
            inner.appendChild(img);
            viewer.appendChild(inner);
        } else {
            await bytesTask;
            viewer.innerHTML = `
                <div class="kartu p-5 bg-putih" style="max-width:480px; margin:24px auto;">
                    <div class="mb-2">${getBadgeEkstensiFile(docData.NamaFile, docData.TipeMime)}</div>
                    <h4 class="font-bold text-base mb-1" style="word-break:break-word;">${esc(docData.NamaFile || 'Dokumen Proposal')}</h4>
                    <div class="text-xs text-redup mb-3">Ukuran: ${esc(formatUkuranFile(docData.UkuranByte))} &bull; Kategori: ${esc(docData.Kategori || '-')}</div>
                    <p class="text-sm text-redup mb-4">Pratinjau langsung di browser tersedia untuk format <strong>PDF</strong> dan <strong>Gambar</strong>. Untuk dokumen Office (${esc(ext.toUpperCase())}), silakan unduh untuk membukanya.</p>
                    <button type="button" class="btn btn-utama flex-center gap-1" style="margin:0 auto;" onclick="unduhDariModalPreviewProposal()">
                        <svg style="width:15px; height:15px;"><use href="#icon-download"></use></svg>
                        <span>Download ${esc(docData.NamaFile)}</span>
                    </button>
                </div>
            `;
        }
    } catch (err) {
        if (viewer) {
            viewer.innerHTML = `<div class="kartu p-4 bg-putih text-bahaya mt-3">Gagal memuat pratinjau dokumen: ${esc(String(err || 'Terjadi kesalahan'))}</div>`;
        }
    }
}

async function unduhDokumenProposal(id) {
    try {
        let docData = cacheFileProposalMem[id];
        if (!docData || (!docData._bytes && !docData.Base64)) {
            tampilToast('Mengunduh dokumen proposal...', 'info');
            docData = await panggil('unduhDokumenProposal', state.token, id, 'unduh');
            simpanMemCacheProposal_(id, docData);
        }
        const bytes = await pastikanBytesProposal_(docData);
        const blob = new Blob([bytes], { type: docData.TipeMime || 'application/octet-stream' });
        picuDownloadBlob(blob, docData.NamaFile || 'dokumen_proposal');
        tampilToast(`Dokumen "${docData.NamaFile}" berhasil diunduh.`, 'sukses');
        catatLogProposalNonBlocking_('UNDUH_PROPOSAL', docData);
    } catch (err) {
        console.error('Gagal mengunduh proposal:', err);
    }
}

function unduhDariModalPreviewProposal() {
    if (previewProposalAktif && previewProposalAktif.ID) {
        unduhDokumenProposal(previewProposalAktif.ID);
    }
}
// ===== AKHIR BLOK: M19_PROPOSAL_PENAWARAN =====
