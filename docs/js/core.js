const GAS_API_URL = 'https://script.google.com/macros/s/AKfycbwig0cVRZjwkUMVYL2WHfyedZhuefhRQBsMJlnfS_eIIUhNRcABrGdyCBHj7VlOWUtf/exec';

async function panggilSilent(namaFungsi, ...args) {
    try {
        const res = await fetch(GAS_API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ action: namaFungsi, args: args })
        });
        if (!res.ok) return null;
        return await res.json();
    } catch (e) {
        return null;
    }
}

// Pencegahan Dialog Native Browser (Alert / Confirm / Prompt) secara global
window.alert = function(pesan) {
    if (typeof tampilToast === 'function') {
        tampilToast(String(pesan || ''), 'info');
    } else {
        console.log("Alert dicegah:", pesan);
    }
};
window.confirm = function(pesan) {
    console.warn("window.confirm native dicegah untuk menjaga estetika UI:", pesan);
    return false;
};

// ===== BLOK: SCRIPT_CORE =====
let state = {
    token: localStorage.getItem('cv_token') || sessionStorage.getItem('token'),
    role: localStorage.getItem('cv_role') || null,
    nama: localStorage.getItem('cv_nama') || null,
    itemHapusId: null,
    tipeHapus: null,
    chartKas: null
};
let statePaging = {};

// ===== SHARED GLOBAL DATA CACHES =====
let dataProyekCache = [];
let proyekTerpilih = null;
let dataBelanjaProyekCache = [];
let dataKasCache = [];
let dataSekutuCache = [];
let dataSekutuPasifCache = [];
let dataSekutuAktifCache = [];
let dataModalCache = [];
let dataDividenCache = [];
let rekapDividenCache = [];
let ringkasanDividenCache = null;
let dataPenarikanDividenCache = [];
let dataPenarikanRingkasanCache = null;
let cacheSaldoSekutuDipilih = 0;
let dataPajakCache = [];
let dataInvoiceCache = [];
let dataAsetCache = [];
let dataPersediaanCache = [];
let dataUserCache = [];
let dataProfilCache = null;
let dataLogAktivitasCache = [];
let dataProposalCache = [];
// =====================================


const DAFTAR_NAMA_BULAN = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

function ambilBulanTahunDariTanggal(tglStr) {
    if (!tglStr) return '';
    const str = String(tglStr).trim();
    // Format YYYY-MM-DD atau YYYY-MM
    const isoMatch = str.match(/^(\d{4})-(\d{1,2})/);
    if (isoMatch) {
        const y = isoMatch[1];
        const m = parseInt(isoMatch[2], 10);
        if (m >= 1 && m <= 12) {
            return `${y}-${String(m).padStart(2, '0')}`;
        }
    }
    // Format DD/MM/YYYY
    const slashMatch = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (slashMatch) {
        const y = slashMatch[3];
        const m = parseInt(slashMatch[2], 10);
        if (m >= 1 && m <= 12) {
            return `${y}-${String(m).padStart(2, '0')}`;
        }
    }
    const d = new Date(str);
    if (!isNaN(d.getTime())) {
        const y = d.getFullYear();
        const m = d.getMonth() + 1;
        return `${y}-${String(m).padStart(2, '0')}`;
    }
    return '';
}

function perbaruiOpsiFilterBulan(selectId, kumpulanTanggal = []) {
    const el = document.getElementById(selectId);
    if (!el) return;
    const currentVal = el.value;
    const setBulan = new Set();
    
    (kumpulanTanggal || []).forEach(t => {
        const key = ambilBulanTahunDariTanggal(t);
        if (key) setBulan.add(key);
    });

    const listSorted = Array.from(setBulan).sort((a, b) => b.localeCompare(a));
    
    let html = '<option value="">Semua Bulan</option>';
    listSorted.forEach(key => {
        const [y, mStr] = key.split('-');
        const mIdx = parseInt(mStr, 10) - 1;
        const namaBulan = DAFTAR_NAMA_BULAN[mIdx] || mStr;
        html += `<option value="${key}">${namaBulan} ${y}</option>`;
    });
    
    el.innerHTML = html;
    if (currentVal && setBulan.has(currentVal)) {
        el.value = currentVal;
    } else {
        el.value = '';
    }
}

// Mengurutkan data dari yang terbaru ke terlama (data yang baru diinput selalu berada paling atas)
function urutkanDataTerbaru(arr, fieldTanggal) {
    if (!Array.isArray(arr) || arr.length === 0) return [];
    const salinan = arr.slice();
    if (fieldTanggal) {
        salinan.sort((a, b) => {
            const valA = a[fieldTanggal];
            const valB = b[fieldTanggal];
            if (valA && valB) {
                const timeA = new Date(valA).getTime();
                const timeB = new Date(valB).getTime();
                if (!isNaN(timeA) && !isNaN(timeB) && timeA !== timeB) {
                    return timeB - timeA;
                }
            } else if (valB && !valA) {
                return 1;
            } else if (valA && !valB) {
                return -1;
            }
            return 0;
        });
    }
    return salinan;
}

function setUserInfoUI(nama, role) {
    const namaUser = nama || 'Administrator';
    const roleUser = (role === 'Admin Utama' || role === 'User Admin') ? 'User Admin' : 'User Biasa';
    const initial = namaUser.trim().charAt(0).toUpperCase() || 'A';

    const elNama = document.getElementById('topbar-user-nama') || document.getElementById('user-nama');
    if (elNama && elNama.tagName !== 'INPUT') elNama.textContent = namaUser;
    const elRole = document.getElementById('topbar-user-role') || document.getElementById('user-role');
    if (elRole && elRole.tagName !== 'SELECT') elRole.textContent = roleUser;
    const elSideNama = document.getElementById('sidebar-user-nama');
    if (elSideNama) elSideNama.textContent = namaUser;
    const elSideRole = document.getElementById('sidebar-user-role');
    if (elSideRole) elSideRole.textContent = roleUser;
    const elTopAv = document.getElementById('topbar-avatar-char');
    if (elTopAv) elTopAv.textContent = initial;
    const elSideAv = document.getElementById('sidebar-avatar-char');
    if (elSideAv) elSideAv.textContent = initial;
}

function esc(str) {
    if (str === null || str === undefined) return '';
    return String(str).replace(/[&<>"']/g, function (m) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m];
    });
}

function escUrl(url) {
    if (!url) return '';
    const clean = String(url).trim();
    if (/^(javascript:|data:(?!image\/))/i.test(clean)) return '#';
    return esc(clean);
}

function parseNominal(val) {
    if (typeof val === 'number') return isNaN(val) ? 0 : val;
    if (!val && val !== 0) return 0;
    let s = String(val).trim();
    if (!s) return 0;
    
    const isNeg = s.startsWith('-') || (s.includes('(') && s.includes(')'));
    s = s.replace(/[^0-9.,]/g, '');
    if (!s) return 0;

    const lastDot = s.lastIndexOf('.');
    const lastComma = s.lastIndexOf(',');

    if (lastDot !== -1 && lastComma !== -1) {
        if (lastComma > lastDot) {
            s = s.replace(/\./g, '').replace(',', '.');
        } else {
            s = s.replace(/,/g, '');
        }
    } else if (lastComma !== -1) {
        const parts = s.split(',');
        if (parts.length > 2) {
            s = s.replace(/,/g, '');
        } else {
            s = s.replace(',', '.');
        }
    } else if (lastDot !== -1) {
        const parts = s.split('.');
        if (parts.length > 2) {
            s = s.replace(/\./g, '');
        } else if (parts.length === 2 && /^\d{3}$/.test(parts[1]) && parts[0].length >= 1 && parts[0].length <= 3) {
            s = parts[0] + parts[1];
        }
    }

    const num = parseFloat(s);
    if (isNaN(num)) return 0;
    return isNeg ? -Math.abs(num) : num;
}

const DAFTAR_ID_INPUT_NOMINAL = new Set([
    'belanja-harga-satuan', 'belanja-nominal',
    'proyek-nilai',
    'kas-harga-satuan', 'kas-nom',
    'modal-nominal',
    'penarikan-dividen-nominal',
    'pajak-nominal',
    'aset-harga',
    'persediaan-harga'
]);

function isInputNominal(el) {
    if (!el || el.tagName !== 'INPUT') return false;
    if (el.id && DAFTAR_ID_INPUT_NOMINAL.has(el.id)) return true;
    return el.classList.contains('item-harga') || el.classList.contains('input-nominal');
}

function formatAngkaInput(angka) {
    if (angka === '' || angka === null || angka === undefined) return '';
    const num = typeof angka === 'number' ? angka : parseNominal(angka);
    if (isNaN(num)) return '';
    const isNeg = num < 0;
    const rounded = Math.round(Math.abs(num) * 10000) / 10000;
    const parts = String(rounded).split('.');
    const intFormatted = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    const decPart = parts[1] ? ',' + parts[1] : '';
    return (isNeg ? '-' : '') + intFormatted + decPart;
}

function formatElemenInputNominal(el) {
    if (!el) return;
    const raw = String(el.value || '');
    if (!raw) return;

    const selStart = typeof el.selectionStart === 'number' ? el.selectionStart : raw.length;
    const prefix = raw.slice(0, selStart);
    const tokenSebelumKursor = (prefix.match(/[0-9,]/g) || []).length;

    // Bersihkan karakter selain angka & koma; izinkan maksimal 1 koma desimal
    let clean = raw.replace(/[^0-9,]/g, '');
    if (!clean) {
        el.value = '';
        return;
    }

    const firstComma = clean.indexOf(',');
    let intPart = '';
    let decPart = '';
    let hasComma = false;

    if (firstComma !== -1) {
        hasComma = true;
        intPart = clean.slice(0, firstComma).replace(/,/g, '');
        decPart = clean.slice(firstComma + 1).replace(/,/g, '').slice(0, 4);
    } else {
        intPart = clean;
    }

    if (intPart.length > 1) {
        intPart = intPart.replace(/^0+/, '') || '0';
    } else if (!intPart && hasComma) {
        intPart = '0';
    }

    const intFormatted = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    const formatted = intFormatted + (hasComma ? ',' + decPart : '');

    if (el.value !== formatted) {
        el.value = formatted;
        // Kembalikan posisi kursor sesuai jumlah digit/koma sebelum kursor
        let pos = 0;
        let seen = 0;
        while (pos < formatted.length && seen < tokenSebelumKursor) {
            if (/[0-9,]/.test(formatted[pos])) seen++;
            pos++;
        }
        try { el.setSelectionRange(pos, pos); } catch (e) { }
    }
}

function formatSemuaInputNominalDi(containerEl) {
    if (!containerEl || !containerEl.querySelectorAll) return;
    containerEl.querySelectorAll('input').forEach(inp => {
        if (!isInputNominal(inp)) return;
        const val = String(inp.value || '').trim();
        if (!val) return;
        const num = parseNominal(val);
        inp.value = formatAngkaInput(num);
    });
}

document.addEventListener('input', function (e) {
    if (isInputNominal(e.target)) {
        formatElemenInputNominal(e.target);
    }
}, true);

document.addEventListener('blur', function (e) {
    if (isInputNominal(e.target)) {
        const val = String(e.target.value || '').trim();
        if (!val) return;
        if (val.endsWith(',')) {
            e.target.value = val.slice(0, -1);
        }
        const num = parseNominal(e.target.value);
        e.target.value = formatAngkaInput(num);
    }
}, true);

function formatRp(angka) {
    const num = typeof angka === 'number' ? angka : parseNominal(angka);
    return new Intl.NumberFormat('id-ID', { 
        style: 'currency', 
        currency: 'IDR', 
        minimumFractionDigits: 0,
        maximumFractionDigits: 2 
    }).format(num || 0);
}

function kompresGambar(file, maxWidth = 800, quality = 0.72) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                let w = img.width;
                let h = img.height;
                if (w > maxWidth) {
                    h = Math.round((h * maxWidth) / w);
                    w = maxWidth;
                }
                const canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, w, h);
                
                let result = canvas.toDataURL('image/jpeg', quality);
                // Batas aman karakter Google Sheets (50.000 karakter per sel)
                if (result.length > 45000) {
                    result = canvas.toDataURL('image/jpeg', 0.55);
                }
                if (result.length > 45000) {
                    const canvasKecil = document.createElement('canvas');
                    canvasKecil.width = Math.round(w * 0.75);
                    canvasKecil.height = Math.round(h * 0.75);
                    const ctx2 = canvasKecil.getContext('2d');
                    ctx2.drawImage(img, 0, 0, canvasKecil.width, canvasKecil.height);
                    result = canvasKecil.toDataURL('image/jpeg', 0.50);
                }
                resolve(result);
            };
            img.onerror = () => reject(new Error("Gagal membaca gambar"));
            img.src = e.target.result;
        };
        reader.onerror = () => reject(new Error("Gagal memproses file gambar"));
        reader.readAsDataURL(file);
    });
}

let _toastTimer = null;
function tampilToast(pesan, tipe = 'info') {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = pesan;
    toast.style.background = tipe === 'error' ? 'var(--bahaya)' : (tipe === 'sukses' ? 'var(--sukses)' : '#1E293B');
    toast.classList.add('tampil');
    if (_toastTimer) clearTimeout(_toastTimer);
    const durasi = tipe === 'error' ? 4500 : 3000;
    _toastTimer = setTimeout(() => toast.classList.remove('tampil'), durasi);
}

async function panggil(namaFungsi, ...args) {
    if (typeof catatAktivitasPengguna === 'function') catatAktivitasPengguna();
    let res;
    try {
        res = await fetch(GAS_API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ action: namaFungsi, args: args })
        });
    } catch (errNet) {
        tampilToast("Terjadi kesalahan koneksi.", 'error');
        throw errNet;
    }
    if (!res.ok) {
        const msgHttp = "Terjadi kesalahan koneksi (HTTP " + res.status + ").";
        tampilToast(msgHttp, 'error');
        throw new Error(msgHttp);
    }
    const json = await res.json();
    if (json && json.ok) {
        return json.data;
    }
    const pesanErr = (json && json.pesan) ? String(json.pesan) : 'Terjadi kesalahan pada server.';
    const isSesiInvalid = state && state.token && (
        pesanErr.includes('Sesi habis') ||
        pesanErr.includes('Sesi Anda telah berakhir') ||
        pesanErr.includes('direset') ||
        pesanErr.includes('dinonaktifkan')
    );
    if (isSesiInvalid) {
        eksekusiLogoutOtomatis(pesanErr, false);
    } else {
        tampilToast(pesanErr, 'error');
    }
    throw pesanErr;
}

function tampilHalaman(id) {
    const landing = document.getElementById('halaman-landing');
    const login = document.getElementById('halaman-login');
    const app = document.getElementById('halaman-app');
    const tabBar = document.getElementById('mobile-tab-bar');

    [landing, login, app].forEach(el => {
        if (el) {
            el.classList.add('sembunyi');
            el.classList.remove('halaman-fade-in');
        }
    });

    if (tabBar) {
        if (id === 'halaman-app') {
            tabBar.classList.remove('sembunyi');
        } else {
            tabBar.classList.add('sembunyi');
        }
    }

    const target = document.getElementById(id);
    if (target) {
        target.classList.remove('sembunyi');
        /* Trigger reflow untuk mengulang animasi perpindahan halaman */
        void target.offsetWidth;
        target.classList.add('halaman-fade-in');
    }
    try {
        localStorage.setItem('cv_last_halaman', id);
    } catch (e) {}
    try {
        window.scrollTo({ top: 0, behavior: 'instant' });
    } catch (e) {}
    if (id === 'halaman-landing') {
        if (typeof inisialisasiScrollReveal === 'function') inisialisasiScrollReveal();
        if (typeof inisialisasiScrollSpy === 'function') inisialisasiScrollSpy();
    }
    evaluasiVisibilitasTabBar();
}

function evaluasiVisibilitasTabBar() {
    const bar = document.getElementById('mobile-tab-bar');
    if (!bar) return;
    if (window.innerWidth > 768) {
        bar.classList.add('sembunyi');
        bar.style.setProperty('display', 'none', 'important');
        return;
    }
    const app = document.getElementById('halaman-app');
    if (!app || app.classList.contains('sembunyi')) {
        bar.classList.add('sembunyi');
        bar.style.setProperty('display', 'none', 'important');
        return;
    }

    // Periksa apakah ada modal atau bottom sheet yang benar-benar terbuka (tidak berkelas .sembunyi dan terlihat)
    const modals = Array.from(document.querySelectorAll('.modal-backdrop:not(.sembunyi)'));
    const adaModal = modals.some(m => m.style.display !== 'none' && window.getComputedStyle(m).display !== 'none');

    const sheets = Array.from(document.querySelectorAll('.mobile-sheet-backdrop:not(.sembunyi)'));
    const adaSheet = sheets.some(s => s.style.display !== 'none' && window.getComputedStyle(s).display !== 'none');

    // Validasi input aktif: hanya jika input benar-benar visible pada layar dan tidak berada di dalam kontainer tersembunyi
    let isInputActive = false;
    const activeEl = document.activeElement;
    if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.tagName === 'SELECT')) {
        const inHidden = activeEl.closest('.sembunyi');
        if (!inHidden && activeEl.offsetParent !== null) {
            isInputActive = true;
        } else {
            // Jika elemen aktif ternyata berada di modal/elemen tersembunyi, lepaskan fokusnya segera
            try { activeEl.blur(); } catch(e) {}
        }
    }

    if (adaModal || adaSheet || isInputActive) {
        bar.classList.add('sembunyi');
        bar.style.setProperty('display', 'none', 'important');
    } else {
        bar.classList.remove('sembunyi');
        bar.style.setProperty('display', 'flex', 'important');
    }
}

function bukaModal(id) { 
    const el = document.getElementById(id);
    if (el) {
        el.classList.remove('sembunyi');
        el.style.removeProperty('display');
        formatSemuaInputNominalDi(el);
    }
    evaluasiVisibilitasTabBar();
}

function tutupModal(id) { 
    if (document.activeElement && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
    }
    const el = document.getElementById(id);
    if (el) {
        el.classList.add('sembunyi');
        el.style.setProperty('display', 'none', 'important');
    }
    evaluasiVisibilitasTabBar();
    setTimeout(evaluasiVisibilitasTabBar, 80);
}

// ===== KONTROL NAVIGASI MOBILE (BOTTOM TAB & BOTTOM SHEETS) =====
function pilihTabUtamaMobile(idMenu, btn) {
    bukaMenu(idMenu);
}

function bukaSheetLainnya() {
    const sheet = document.getElementById('mobile-more-sheet');
    if (sheet) {
        sheet.classList.remove('sembunyi');
        sheet.style.removeProperty('display');
    }
    evaluasiVisibilitasTabBar();
}

function tutupSheetLainnya(e) {
    if (e && e.target !== e.currentTarget && !e.target.classList.contains('btn-close-sheet')) return;
    if (document.activeElement && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
    }
    const sheet = document.getElementById('mobile-more-sheet');
    if (sheet) {
        sheet.classList.add('sembunyi');
        sheet.style.setProperty('display', 'none', 'important');
    }
    evaluasiVisibilitasTabBar();
    setTimeout(evaluasiVisibilitasTabBar, 80);
}

function pilihMenuMobile(idMenu) {
    tutupSheetLainnya();
    bukaMenu(idMenu);
}

function sinkronTabAktif(idMenu) {
    document.querySelectorAll('.mobile-tab-bar .tab-item').forEach(btn => btn.classList.remove('aktif'));
    const directTab = document.getElementById('tab-' + idMenu);
    if (directTab) {
        directTab.classList.add('aktif');
    } else {
        const tabLainnya = document.getElementById('tab-lainnya');
        if (tabLainnya) tabLainnya.classList.add('aktif');
    }
}

// ===== KONTROL FILTER BOTTOM SHEET =====
let currentFilterBarMobile = null;

function bukaFilterSheet(context) {
    const sheet = document.getElementById('mobile-filter-sheet');
    const body = document.getElementById('mobile-filter-sheet-body');
    const title = document.getElementById('mobile-filter-sheet-title');
    if (!sheet || !body) return;
    
    const activeSection = document.querySelector('.menu-section:not(.sembunyi)');
    const filterBar = activeSection ? activeSection.querySelector('.filter-bar-horizontal') : null;
    currentFilterBarMobile = filterBar;
    
    body.innerHTML = '';
    const judulMap = {
        'proyek': 'Filter Data Proyek',
        'aruskas': 'Filter Buku Arus Kas',
        'invoice': 'Filter Invoice Tagihan',
        'aset': 'Filter Daftar Aset',
        'persediaan': 'Filter Persediaan Barang',
        'pajak': 'Filter Kewajiban Pajak'
    };
    if (title) title.textContent = judulMap[context] || 'Filter Data';
    
    if (filterBar) {
        const selects = filterBar.querySelectorAll('select.select-filter');
        selects.forEach(sel => {
            const wrap = document.createElement('div');
            wrap.className = 'form-group mb-3';
            
            let labelText = sel.options[0] ? sel.options[0].textContent : 'Pilih Filter';
            if (labelText.startsWith('Semua ')) labelText = labelText.replace('Semua ', 'Pilih ');
            
            wrap.innerHTML = `
                <label style="font-size: 13px; font-weight: 700; color: #334155; margin-bottom: 8px; display: block;">${labelText}</label>
                <select class="input select-filter-sheet" style="min-height: 48px; font-size: 15px; border-radius: 10px; width: 100%; border: 1.5px solid var(--border); padding: 0 12px; background: #FFFFFF;">
                    ${sel.innerHTML}
                </select>
            `;
            const sheetSelect = wrap.querySelector('select');
            sheetSelect.value = sel.value;
            sheetSelect.onchange = () => {
                sel.value = sheetSelect.value;
                sel.dispatchEvent(new Event('change'));
            };
            body.appendChild(wrap);
        });
    }
    
    sheet.classList.remove('sembunyi');
    sheet.style.removeProperty('display');
    evaluasiVisibilitasTabBar();
}

function tutupFilterSheet(e) {
    if (e && e.target !== e.currentTarget && !e.target.classList.contains('btn-close-sheet')) return;
    if (document.activeElement && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
    }
    const sheet = document.getElementById('mobile-filter-sheet');
    if (sheet) {
        sheet.classList.add('sembunyi');
        sheet.style.setProperty('display', 'none', 'important');
    }
    evaluasiVisibilitasTabBar();
    setTimeout(evaluasiVisibilitasTabBar, 80);
}

function resetFilterAktif() {
    if (currentFilterBarMobile) {
        const selects = currentFilterBarMobile.querySelectorAll('select.select-filter');
        selects.forEach(sel => {
            sel.value = '';
            sel.dispatchEvent(new Event('change'));
        });
    }
    const sheetSelects = document.querySelectorAll('.select-filter-sheet');
    sheetSelects.forEach(s => s.value = '');
    tutupFilterSheet();
}

function isAdmin() {
    const r = (state.role || localStorage.getItem('cv_role') || '').trim().toLowerCase();
    return r === 'admin utama' || r === 'user admin' || r === 'admin';
}

// ===== KONTROL ACTION BOTTOM SHEET (MORE MENU TABEL MOBILE) =====
function bukaSheetAksi(btn) {
    const adminMode = isAdmin();
    const row = btn.closest('tr');
    if (!row) return;
    const container = document.getElementById('mobile-action-sheet-items');
    if (!container) return;
    container.innerHTML = '';
    
    const rawActions = Array.from(row.querySelectorAll('.tabel-aksi .link-aksi, .tabel-aksi a, .tabel-aksi button:not(.btn-card-more), td[data-label="Aksi"] .link-aksi, td[data-label="Aksi"] a, td[data-label="Aksi"] button:not(.btn-card-more)'));
    const allActions = Array.from(new Set(rawActions));
    const actions = allActions.filter(act => {
        if (!adminMode && (act.classList.contains('admin-only') || act.closest('.admin-only'))) return false;
        return true;
    });

    if (actions.length === 0) {
        const info = document.createElement('div');
        info.className = 'text-center text-redup py-4';
        info.style.cssText = 'font-size: 14px; font-weight: 500; color: #64748B; padding: 12px 0;';
        info.textContent = adminMode ? 'Tidak ada aksi yang tersedia untuk baris ini.' : 'Hanya Administrator yang memiliki akses untuk mengubah atau menghapus data ini.';
        container.appendChild(info);
    } else {
        actions.forEach(act => {
            if (act.classList.contains('text-redup')) return;
            const b = document.createElement('button');
            b.type = 'button';
            let teks = (act.getAttribute('title') || act.getAttribute('aria-label') || act.textContent || act.innerText || '').trim();
            const isMerah = act.classList.contains('merah') || act.classList.contains('btn-aksi-hapus') || teks.toLowerCase().includes('hapus');
            b.className = 'btn-sheet-action ' + (isMerah ? 'btn-sheet-action-danger' : 'btn-sheet-action-primary');
            
            let iconHtml = '';
            if (isMerah) {
                iconHtml = '<svg style="width:18px;height:18px;flex-shrink:0;"><use href="#icon-trash"></use></svg>';
            } else if (teks.toLowerCase().includes('ubah') || teks.toLowerCase().includes('edit')) {
                iconHtml = '<svg style="width:18px;height:18px;flex-shrink:0;"><use href="#icon-edit"></use></svg>';
            } else if (teks.toLowerCase().includes('detail') || teks.toLowerCase().includes('lihat')) {
                iconHtml = '<svg style="width:18px;height:18px;flex-shrink:0;"><use href="#icon-eye"></use></svg>';
            } else if (teks.toLowerCase().includes('cetak')) {
                iconHtml = '<svg style="width:18px;height:18px;flex-shrink:0;"><use href="#icon-printer"></use></svg>';
            } else if (teks.toLowerCase().includes('tarik')) {
                iconHtml = '<svg style="width:18px;height:18px;flex-shrink:0;"><use href="#icon-coins"></use></svg>';
            } else if (teks.toLowerCase().includes('setujui')) {
                iconHtml = '<svg style="width:18px;height:18px;flex-shrink:0;"><use href="#icon-check-circle"></use></svg>';
            } else if (teks.toLowerCase().includes('tolak')) {
                iconHtml = '<svg style="width:18px;height:18px;flex-shrink:0;"><use href="#icon-x"></use></svg>';
            }
            b.innerHTML = `${iconHtml}<span>${teks || 'Aksi'}</span>`;
            b.onclick = (e) => {
                e.stopPropagation();
                tutupActionSheet();
                if (typeof act.onclick === 'function') {
                    act.onclick.call(act, e);
                } else {
                    act.click();
                }
            };
            container.appendChild(b);
        });
    }
    
    const sheet = document.getElementById('mobile-action-sheet');
    if (sheet) {
        sheet.classList.remove('sembunyi');
        sheet.style.removeProperty('display');
        sheet.style.setProperty('display', 'flex', 'important');
        sheet.style.setProperty('z-index', '65000', 'important');
    }
    evaluasiVisibilitasTabBar();
}

function tutupActionSheet(e) {
    if (e && e.target !== e.currentTarget && !e.target.classList.contains('btn-close-sheet')) return;
    if (document.activeElement && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
    }
    const sheet = document.getElementById('mobile-action-sheet');
    if (sheet) {
        sheet.classList.add('sembunyi');
        sheet.style.setProperty('display', 'none', 'important');
    }
    evaluasiVisibilitasTabBar();
    setTimeout(evaluasiVisibilitasTabBar, 80);
}

// Listeners Keyboard & Viewport agar form input & keyboard tidak terhalang bottom tab bar
document.addEventListener('focusin', (e) => {
    if (window.innerWidth > 768) return;
    const tag = e.target ? e.target.tagName : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        const bar = document.getElementById('mobile-tab-bar');
        if (bar) {
            bar.classList.add('sembunyi');
            bar.style.setProperty('display', 'none', 'important');
        }
    }
});

document.addEventListener('focusout', (e) => {
    if (window.innerWidth > 768) return;
    setTimeout(evaluasiVisibilitasTabBar, 120);
});

window.addEventListener('resize', evaluasiVisibilitasTabBar);

function pasangAksiMoreMobile(table) {
    if (!table) return;
    const adminMode = isAdmin();
    const rows = table.querySelectorAll('tbody > tr');
    rows.forEach(r => {
        if (r.children.length === 1 && r.firstElementChild && r.firstElementChild.hasAttribute('colspan')) return;
        if (r.classList.contains('baris-total') || r.classList.contains('paging-summary-row')) return;
        
        const tdAksi = r.querySelector('td[data-label="Aksi"], td.tabel-aksi');
        if (!tdAksi) return;

        // Jika bukan admin dan tidak ada aksi selain admin-only, sembunyikan tdAksi & jangan pasang Opsi
        if (!adminMode) {
            const rawAllowed = Array.from(r.querySelectorAll('.tabel-aksi .link-aksi, .tabel-aksi a, .tabel-aksi button:not(.btn-card-more), td[data-label="Aksi"] .link-aksi, td[data-label="Aksi"] a, td[data-label="Aksi"] button:not(.btn-card-more)'));
            const allowedActions = Array.from(new Set(rawAllowed)).filter(act => {
                return !act.classList.contains('admin-only') && !act.closest('.admin-only');
            });
            if (allowedActions.length === 0) {
                tdAksi.classList.add('admin-only', 'sembunyi');
                tdAksi.style.setProperty('display', 'none', 'important');
                const existBtn = tdAksi.querySelector('.btn-card-more');
                if (existBtn) existBtn.remove();
                return;
            }
        }

        const divAksi = tdAksi.querySelector('.tabel-aksi') || tdAksi;
        if (!divAksi.querySelector('.btn-card-more')) {
            const btnMore = document.createElement('button');
            btnMore.type = 'button';
            btnMore.className = 'btn-card-more mobile-only';
            btnMore.setAttribute('aria-label', 'Menu Opsi');
            btnMore.innerHTML = '<span style="font-size:20px; line-height:1; font-weight:bold;">&ctdot;</span><span>Opsi</span>';
            btnMore.onclick = (e) => {
                e.stopPropagation();
                bukaSheetAksi(btnMore);
            };
            divAksi.appendChild(btnMore);
        }
    });
}

// ===== UNIVERSAL TABLE SORTING HELPER =====
const stateSortTabel = {};

function pasangSortHeaderTabel(table) {
    if (!table) return;
    const thead = table.querySelector('thead');
    if (!thead) return;

    const thList = thead.querySelectorAll('th');
    thList.forEach((th, colIdx) => {
        // Abaikan kolom yang tidak perlu disort (Aksi, Foto, dsb)
        const teks = th.textContent.trim();
        if (th.classList.contains('no-sort') || th.classList.contains('admin-only') || teks.toLowerCase() === 'aksi' || teks === '⭐' || teks === 'Foto') {
            return;
        }

        if (th.getAttribute('data-sort-installed') === 'true') return;
        th.setAttribute('data-sort-installed', 'true');
        th.classList.add('th-sortable');
        th.setAttribute('title', 'Klik untuk mengurutkan data');

        if (!th.querySelector('.sort-icon-indicator')) {
            const spanIcon = document.createElement('span');
            spanIcon.className = 'sort-icon-indicator';
            spanIcon.innerHTML = '&#8645;';
            th.appendChild(spanIcon);
        }

        th.addEventListener('click', (e) => {
            // Jika klik pada input / tombol di dalam header, abaikan
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON' || e.target.tagName === 'SELECT') return;
            eksekusiSortTabel(table, colIdx, th);
        });
    });
}

function eksekusiSortTabel(table, colIndex, thEl) {
    const tableId = table.id;
    if (!tableId) return;

    const tbody = table.querySelector('tbody');
    if (!tbody) return;

    if (!stateSortTabel[tableId]) {
        stateSortTabel[tableId] = { col: -1, asc: true };
    }

    const currentSort = stateSortTabel[tableId];
    if (currentSort.col === colIndex) {
        currentSort.asc = !currentSort.asc;
    } else {
        currentSort.col = colIndex;
        currentSort.asc = true;
    }

    // Perbarui ikon indikator di semua header tabel ini
    table.querySelectorAll('thead th').forEach((th, idx) => {
        const ind = th.querySelector('.sort-icon-indicator');
        if (!ind) return;
        if (idx === colIndex) {
            th.classList.add('sorted-active');
            ind.innerHTML = currentSort.asc ? '&#9650;' : '&#9660;';
            ind.style.color = 'var(--primary)';
        } else {
            th.classList.remove('sorted-active');
            ind.innerHTML = '&#8645;';
            ind.style.color = '#94A3B8';
        }
    });

    // Ambil baris data (kecuali baris empty state atau baris-total)
    const allRows = Array.from(tbody.querySelectorAll(':scope > tr'));
    const barisTotal = allRows.filter(r => r.classList.contains('baris-total') || r.classList.contains('paging-summary-row'));
    const barisData = allRows.filter(r => !r.classList.contains('baris-total') && !r.classList.contains('paging-summary-row') && !(r.children.length === 1 && r.firstElementChild && r.firstElementChild.hasAttribute('colspan')));

    if (barisData.length <= 1) return;

    // Helper parse nilai sel untuk perbandingan numerik, tanggal, atau teks
    function parseNilaiSel(tr) {
        const td = tr.children[colIndex];
        if (!td) return '';
        const rawText = td.textContent.trim();
        
        // Cek jika format Rupiah / Angka
        if (/[0-9]/.test(rawText) && !/^\d{4}[-\/]\d{1,2}[-\/]\d{1,2}/.test(rawText) && !/^\d{1,2}[-\/]\d{1,2}[-\/]\d{4}/.test(rawText)) {
            const num = parseNominal(rawText);
            if (!isNaN(num) && (rawText.toLowerCase().includes('rp') || /^[-\d\.,\s%]+$/.test(rawText))) {
                return num;
            }
        }

        // Cek jika format Tanggal (YYYY-MM-DD atau DD/MM/YYYY)
        const m1 = rawText.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
        if (m1) return new Date(m1[1], m1[2] - 1, m1[3]).getTime();
        const m2 = rawText.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/);
        if (m2) return new Date(m2[3], m2[2] - 1, m2[1]).getTime();

        return rawText.toLowerCase();
    }

    barisData.sort((rowA, rowB) => {
        const valA = parseNilaiSel(rowA);
        const valB = parseNilaiSel(rowB);

        let hasil = 0;
        if (typeof valA === 'number' && typeof valB === 'number') {
            hasil = valA - valB;
        } else {
            hasil = String(valA).localeCompare(String(valB), 'id', { numeric: true });
        }

        return currentSort.asc ? hasil : -hasil;
    });

    // Masukkan kembali baris terurut ke tbody, lalu append kembali baris total di paling bawah
    barisData.forEach(r => tbody.appendChild(r));
    barisTotal.forEach(r => tbody.appendChild(r));

    // Perbarui paging tampilan setelah sorting
    if (typeof perbaruiPagingTabel === 'function') {
        perbaruiPagingTabel(tableId, true);
    }
}

function aturRoleTampilan() {
    const adminMode = isAdmin();
    const adminEls = document.querySelectorAll('.admin-only');
    adminEls.forEach(el => {
        if (!adminMode) {
            el.classList.add('sembunyi');
            el.style.setProperty('display', 'none', 'important');
        } else {
            el.classList.remove('sembunyi');
            el.style.removeProperty('display');
        }
    });

    // Sembunyikan atau tampilkan tombol .btn-card-more dan kolom aksi sesuai ketersediaan aksi non-admin
    document.querySelectorAll('.btn-card-more').forEach(btn => {
        const row = btn.closest('tr');
        if (!row) return;
        if (!adminMode) {
            const rawAllowed = Array.from(row.querySelectorAll('.tabel-aksi .link-aksi, .tabel-aksi a, .tabel-aksi button:not(.btn-card-more), td[data-label="Aksi"] .link-aksi, td[data-label="Aksi"] a, td[data-label="Aksi"] button:not(.btn-card-more)'));
            const allowedActions = Array.from(new Set(rawAllowed)).filter(act => {
                return !act.classList.contains('admin-only') && !act.closest('.admin-only');
            });
            if (allowedActions.length === 0) {
                btn.style.setProperty('display', 'none', 'important');
                btn.classList.add('sembunyi');
                const tdAksi = btn.closest('td');
                if (tdAksi) {
                    tdAksi.classList.add('admin-only', 'sembunyi');
                    tdAksi.style.setProperty('display', 'none', 'important');
                }
            } else {
                btn.classList.remove('sembunyi');
                btn.style.removeProperty('display');
            }
        } else {
            btn.classList.remove('sembunyi');
            btn.style.removeProperty('display');
        }
    });
}

function kirimLogAktivitasFrontend(modul, aksi, ringkasan, detailObj, targetId) {
    try {
        if (!state || !state.token) return;
        const aksiUp = String(aksi || 'AKSI_UI').toUpperCase();
        if (aksiUp === 'BUKA_MENU') {
            const now = Date.now();
            const keyMenu = String((detailObj && detailObj.menu) || ringkasan || '');
            if (window._lastLogMenuKey === keyMenu && (now - (window._lastLogMenuTime || 0)) < 2500) {
                return;
            }
            window._lastLogMenuKey = keyMenu;
            window._lastLogMenuTime = now;
        }
        panggilSilent("catatAktivitasFrontend", state.token, {
                modul: modul || 'Navigasi',
                aksi: aksiUp,
                targetId: targetId || '-',
                ringkasan: ringkasan || aksiUp,
                detail: detailObj || null
            });
    } catch (e) { }
}

function bukaMenu(idMenu, elNav) {
    if (!isAdmin() && (idMenu === 'm11-user' || idMenu === 'm8-web' || idMenu === 'm17-ai' || idMenu === 'm18-log')) {
        tampilToast('Akses ditolak: Menu ini khusus untuk User Admin.', 'error');
        idMenu = 'm1-dashboard';
        elNav = document.querySelector(`.nav-item[onclick*="m1-dashboard"]`);
    }

    // Sembunyikan semua menu & picu animasi transisi smooth pada menu tujuan
    document.querySelectorAll('.menu-section').forEach(el => {
        el.classList.add('sembunyi');
        el.classList.remove('menu-transisi-masuk');
    });
    const menuEl = document.getElementById(idMenu);
    if (menuEl) {
        menuEl.classList.remove('sembunyi');
        void menuEl.offsetWidth;
        menuEl.classList.add('menu-transisi-masuk');
        menuEl.addEventListener('animationend', function onAnimEnd() {
            menuEl.classList.remove('menu-transisi-masuk');
            menuEl.removeEventListener('animationend', onAnimEnd);
        });
    }
    try {
        if (window.scrollY > 120) window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (eScroll) {}
    
    // Simpan menu terakhir ke localStorage jika berada di app
    try {
        localStorage.setItem('cv_last_menu', idMenu);
    } catch(e) {}

    // Sinkronkan elemen navigasi yang aktif
    let navItem = elNav;
    if (!navItem && idMenu) {
        navItem = document.querySelector(`.nav-item[onclick*="${idMenu}"]`);
    }

    if (navItem) {
        document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('aktif'));
        navItem.classList.add('aktif');
        
        // Update Title Topbar Mobile
        const spanJudul = navItem.querySelector('span');
        const judul = spanJudul ? spanJudul.textContent : '';
        const topbarTitle = document.getElementById('topbar-title-mobile');
        if (topbarTitle && judul) topbarTitle.textContent = judul;
    }

    sinkronTabAktif(idMenu);
    evaluasiVisibilitasTabBar();

    // Tutup menu mobile dropdown jika ada
    const moreItems = document.getElementById('nav-more-items');
    if (moreItems) moreItems.classList.remove('show');

    aturRoleTampilan();

    // Panggil pemuat data sesuai menu yang dibuka
    try {
        if (idMenu === 'm1-dashboard') muatDashboard();
        else if (idMenu === 'm16-operasional') muatOperasional();
        else if (idMenu === 'm6-proyek') muatProyek();
        else if (idMenu === 'm4-aruskas') muatArusKas();
        else if (idMenu === 'm2-sekutupasif' || idMenu === 'm2-sekutu1') muatSekutuPasif();
        else if (idMenu === 'm2-sekutuaktif' || idMenu === 'm2-sekutu2') muatSekutuAktif();
        else if (idMenu === 'm2-sekutu') muatSekutuPasif();
        else if (idMenu === 'm3-modal') muatModal();
        else if (idMenu === 'm5-dividen') muatDividen();
        else if (idMenu === 'm13-penarikandividen') muatPenarikanDividen();
        else if (idMenu === 'm7-pajak') muatPajak();
        else if (idMenu === 'm9-invoice') muatInvoice();
        else if (idMenu === 'm10-aset') muatAset();
        else if (idMenu === 'm14-persediaan') muatPersediaan();
        else if (idMenu === 'm8-web') muatWebForm();
        else if (idMenu === 'm11-user') muatUserControl();
        else if (idMenu === 'm12-profil') muatProfilSaya();
        else if (idMenu === 'm17-ai') muatHalamanAI();
        else if (idMenu === 'm18-log') muatLogAktivitas();
        else if (idMenu === 'm19-proposal') muatProposal();
    } catch (errMenu) {
        console.error('Gagal memuat data menu ' + idMenu, errMenu);
    }

    if (state && state.token) {
        const namaMenuLabel = (navItem && navItem.querySelector('span')) ? navItem.querySelector('span').textContent.trim() : idMenu;
        setTimeout(() => {
            kirimLogAktivitasFrontend('Navigasi', 'BUKA_MENU', 'Membuka halaman ' + namaMenuLabel, { menuId: idMenu, menuNama: namaMenuLabel }, idMenu);
        }, 1200);
    }
}
// ===== AKHIR BLOK: SCRIPT_CORE =====

// ===== BLOK: PEMANTAU INAKTIFITAS & AUTO-LOGOUT 30 MENIT =====
const BATAS_WAKTU_INAKTIF_MS = 30 * 60 * 1000; // 30 Menit (1.800.000 ms)
let waktuAktivitasTerakhir = Date.now();
let timerPengecekInaktif = null;
let lastThrottleActivityTime = 0;

const INTERVAL_HEARTBEAT_MS = 60 * 1000; // Heartbeat 60 detik menjaga TTL sesi 3 menit di server
let timerHeartbeatSesi = null;
let lastHeartbeatSentAt = 0;
let visibilityHeartbeatTerpasang = false;

function kirimHeartbeatSesi(paksa = false) {
    if (!state || !state.token) return;
    const storedLast = Number(localStorage.getItem('cv_last_activity')) || waktuAktivitasTerakhir;
    if ((Date.now() - storedLast) >= BATAS_WAKTU_INAKTIF_MS) return;

    const now = Date.now();
    if (!paksa && (now - lastHeartbeatSentAt) < 45000) return;
    lastHeartbeatSentAt = now;

    try {
        panggilSilent("heartbeatSesi", state.token).then(res => { if (res) { 
                if (res && !res.ok) {
                    const msg = String(res.pesan || '');
                    if (state && state.token && (
                        msg.includes('Sesi habis') ||
                        msg.includes('Sesi Anda telah berakhir') ||
                        msg.includes('direset') ||
                        msg.includes('dinonaktifkan')
                    )) {
                        eksekusiLogoutOtomatis(msg, false);
                    }
                }
             } });
    } catch (e) {}
}

function mulaiHeartbeatSesi() {
    if (timerHeartbeatSesi) clearInterval(timerHeartbeatSesi);
    if (!state || !state.token) return;
    lastHeartbeatSentAt = Date.now();
    timerHeartbeatSesi = setInterval(() => {
        kirimHeartbeatSesi(false);
    }, INTERVAL_HEARTBEAT_MS);

    if (!visibilityHeartbeatTerpasang) {
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible' && state && state.token) {
                kirimHeartbeatSesi(false);
            }
        });
        visibilityHeartbeatTerpasang = true;
    }
}

function hentikanHeartbeatSesi() {
    if (timerHeartbeatSesi) {
        clearInterval(timerHeartbeatSesi);
        timerHeartbeatSesi = null;
    }
}

function catatAktivitasPengguna() {
    const now = Date.now();
    waktuAktivitasTerakhir = now;
    // Throttle penulisan ke localStorage setiap 5 detik agar performa UI tetap maksimal
    if (now - lastThrottleActivityTime > 5000) {
        lastThrottleActivityTime = now;
        try {
            localStorage.setItem('cv_last_activity', String(now));
        } catch(e) {}
    }
}

function inisialisasiPemantauAktivitas() {
    catatAktivitasPengguna();

    // Pantau aktivitas interaktif pengguna
    const events = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'click'];
    events.forEach(evt => {
        window.addEventListener(evt, catatAktivitasPengguna, { passive: true });
    });

    // Sinkronisasi status antar-tab browser melalui storage event
    window.addEventListener('storage', (e) => {
        if (e.key === 'cv_last_activity' && e.newValue) {
            waktuAktivitasTerakhir = Number(e.newValue) || Date.now();
        } else if (e.key === 'cv_token' && !e.newValue && state.token) {
            eksekusiLogoutOtomatis('Akun Anda telah keluar dari sesi.', false);
        }
    });

    // Pengecekan inaktifitas periodik setiap 15 detik
    if (timerPengecekInaktif) clearInterval(timerPengecekInaktif);
    timerPengecekInaktif = setInterval(() => {
        // Hanya periksa jika pengguna saat ini sedang login
        const tokenAktif = state.token || localStorage.getItem('cv_token');
        if (!tokenAktif) return;

        const storedLast = Number(localStorage.getItem('cv_last_activity')) || waktuAktivitasTerakhir;
        const durasiInaktif = Date.now() - storedLast;

        if (durasiInaktif >= BATAS_WAKTU_INAKTIF_MS) {
            eksekusiLogoutOtomatis('Sesi Anda telah berakhir karena tidak ada aktivitas selama 30 menit. Silakan login kembali.');
        }
    }, 15000);
}

function eksekusiLogoutOtomatis(pesan = 'Sesi Anda telah berakhir karena tidak ada aktivitas selama 30 menit. Silakan login kembali.', panggilServer = true) {
    hentikanHeartbeatSesi();
    const tokenLama = (state && state.token) || localStorage.getItem('cv_token');
    if (panggilServer && tokenLama) {
        try {
            panggilSilent("logout", tokenLama, 'auto_timeout');
        } catch (e) {}
    }
    state.token = null; 
    state.role = null; 
    state.nama = null;
    try {
        localStorage.removeItem('cv_token');
        localStorage.removeItem('cv_role');
        localStorage.removeItem('cv_nama');
        localStorage.removeItem('cv_last_halaman');
        localStorage.removeItem('cv_last_menu');
        localStorage.removeItem('cv_last_activity');
        sessionStorage.removeItem('token');
    } catch(e) {}

    // Tutup seluruh modal & sheet yang mungkin sedang terbuka
    document.querySelectorAll('.modal-backdrop').forEach(m => m.classList.add('sembunyi'));
    const filterSheet = document.getElementById('mobile-filter-sheet');
    if (filterSheet) filterSheet.classList.add('sembunyi');
    const actSheet = document.getElementById('mobile-action-sheet');
    if (actSheet) actSheet.classList.add('sembunyi');

    tampilToast(pesan, 'info');
    tampilHalaman('halaman-login');
}

// ===== BLOK: INIT_DAN_AUTH =====
window.onload = async () => {
    // Kunci setiap modal agar tidak tertutup saat klik di luar modal (backdrop)
    document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
        backdrop.addEventListener('click', (e) => {
            if (e.target === backdrop) {
                // Beri efek getar/pulse lembut yang menandakan modal terkunci
                const modalBox = backdrop.querySelector('.modal');
                if (modalBox) {
                    modalBox.classList.remove('modal-terkunci-shake');
                    void modalBox.offsetWidth; // Trigger reflow
                    modalBox.classList.add('modal-terkunci-shake');
                    setTimeout(() => modalBox.classList.remove('modal-terkunci-shake'), 250);
                }
            }
        });
    });

    const savedToken = state.token || localStorage.getItem('cv_token') || sessionStorage.getItem('token');
    const lastActivity = Number(localStorage.getItem('cv_last_activity')) || 0;

    if (savedToken) {
        // Cek apakah sesi yang tersimpan sudah inaktif melebihi 30 menit
        if (lastActivity && (Date.now() - lastActivity >= BATAS_WAKTU_INAKTIF_MS)) {
            eksekusiLogoutOtomatis('Sesi Anda telah berakhir karena tidak ada aktivitas selama 30 menit. Silakan login kembali.');
            return;
        }

        catatAktivitasPengguna();
        inisialisasiPemantauAktivitas();

        state.token = savedToken;
        state.role = state.role || localStorage.getItem('cv_role');
        state.nama = state.nama || localStorage.getItem('cv_nama');
        mulaiHeartbeatSesi();

        // Buka langsung aplikasi tanpa kedip
        tampilHalaman('halaman-app');
        if (state.nama || state.role) {
            setUserInfoUI(state.nama, state.role);
            aturRoleTampilan();
        }

        // Buka menu terakhir yang dibuka sebelum refresh
        const lastMenu = localStorage.getItem('cv_last_menu') || 'm1-dashboard';
        bukaMenu(lastMenu);

        // Verifikasi sesi di latar belakang jika bukan dashboard (karena muatDashboard otomatis memuat & memvalidasi sesi)
        if (lastMenu !== 'm1-dashboard') {
            try {
                const userData = await panggil('cekSesi', savedToken);
                if (userData) {
                    state.role = userData.role || state.role;
                    state.nama = userData.nama || state.nama;
                    localStorage.setItem('cv_role', state.role);
                    localStorage.setItem('cv_nama', state.nama);
                    setUserInfoUI(state.nama, state.role);
                    aturRoleTampilan();
                }
            } catch (e) {
                const pesanErr = String(e || '');
                if (pesanErr.includes('Sesi habis') || pesanErr.includes('Sesi Anda telah berakhir') || pesanErr.includes('direset') || pesanErr.includes('dinonaktifkan') || pesanErr.includes('Unauthenticated') || pesanErr.includes('ditolak')) {
                    eksekusiLogoutOtomatis('Sesi Anda telah kedaluwarsa atau direset, silakan masuk kembali.', false);
                } else {
                    console.warn('Verifikasi sesi offline/lambat sementara:', e);
                }
            }
        }
    } else {
        inisialisasiPemantauAktivitas();
        const lastHal = localStorage.getItem('cv_last_halaman');
        if (lastHal === 'halaman-login') {
            tampilHalaman('halaman-login');
        } else {
            tampilHalaman('halaman-landing');
        }
        muatDataPublik();
    }

    // Ikat tombol Masuk Sistem di landing page
    const btnMasuk = document.getElementById('btn-masuk-sistem');
    if (btnMasuk) {
        btnMasuk.addEventListener('click', (e) => {
            e.preventDefault();
            tampilHalaman('halaman-login');
        });
    }

    // Ikat form login & tombol masuk
    const formLogin = document.getElementById('form-login');
    if (formLogin) {
        formLogin.addEventListener('submit', prosesLogin);
    }

    /* Inisialisasi animasi scroll & navigasi landing page */
    inisialisasiScrollReveal();
    inisialisasiScrollSpy();
};

/* ===== ANIMASI PERPINDAHAN TAMPILAN & SCROLL REVEAL PADA LANDING PAGE ===== */
function inisialisasiScrollReveal() {
    const elements = document.querySelectorAll('.reveal-on-scroll:not(.is-visible)');
    if (!elements.length) return;

    if (!('IntersectionObserver' in window)) {
        elements.forEach(el => el.classList.add('is-visible'));
        return;
    }

    const observer = new IntersectionObserver((entries, obs) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('is-visible');
                obs.unobserve(entry.target);
            }
        });
    }, {
        root: null,
        rootMargin: '0px 0px -40px 0px',
        threshold: 0.08
    });

    elements.forEach(el => observer.observe(el));
}

let scrollSpyTerpasang = false;
function inisialisasiScrollSpy() {
    const navLinks = document.querySelectorAll('.nav-landing-link');
    if (!navLinks.length) return;

    const sections = ['profil', 'portofolio', 'kontak'].map(id => document.getElementById(id)).filter(Boolean);

    function updateActiveNav() {
        const scrollPosition = window.scrollY + 120;
        let activeId = '';

        for (let i = sections.length - 1; i >= 0; i--) {
            const sec = sections[i];
            if (sec && sec.offsetTop <= scrollPosition) {
                activeId = sec.getAttribute('id');
                break;
            }
        }

        if (!activeId && sections.length > 0) {
            activeId = sections[0].getAttribute('id');
        }

        navLinks.forEach(link => {
            const href = link.getAttribute('href');
            if (href === '#' + activeId) {
                link.classList.add('aktif');
            } else {
                link.classList.remove('aktif');
            }
        });
    }

    if (!scrollSpyTerpasang) {
        window.addEventListener('scroll', updateActiveNav, { passive: true });

        /* Smooth scrolling dengan offset presisi saat link anchor diklik */
        document.querySelectorAll('a[href^="#"]').forEach(anchor => {
            anchor.addEventListener('click', function(e) {
                const href = this.getAttribute('href');
                if (href && href.startsWith('#') && href.length > 1) {
                    const target = document.querySelector(href);
                    if (target) {
                        e.preventDefault();
                        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        navLinks.forEach(l => l.classList.remove('aktif'));
                        const matched = document.querySelector('.nav-landing-link[href="' + href + '"]');
                        if (matched) matched.classList.add('aktif');
                    }
                }
            });
        });

        scrollSpyTerpasang = true;
    }

    updateActiveNav();
}

// Fitur Tampilkan / Sembunyikan Password pada Input Field
function toggleLihatPassword(inputId, btnEl) {
    const input = document.getElementById(inputId);
    if (!input) return;
    const isPassword = input.type === 'password';
    input.type = isPassword ? 'text' : 'password';
    if (btnEl) {
        const svgUse = btnEl.querySelector('use');
        if (svgUse) {
            svgUse.setAttribute('href', isPassword ? '#icon-eye-off' : '#icon-eye');
        }
        btnEl.setAttribute('title', isPassword ? 'Sembunyikan password' : 'Lihat password');
        btnEl.setAttribute('aria-label', isPassword ? 'Sembunyikan password' : 'Lihat password');
        btnEl.style.color = isPassword ? '#2563EB' : '#64748B';
    }
}

let sedangLogin = false;
async function prosesLogin(e) {
    if (e && e.preventDefault) e.preventDefault();
    if (sedangLogin) return;

    const uEl = document.getElementById('login-username');
    const pEl = document.getElementById('login-password');
    const u = uEl ? uEl.value.trim() : '';
    const p = pEl ? pEl.value.trim() : '';

    if (!u || !p) {
        tampilToast('Silakan masukkan username dan password', 'error');
        if (!u && uEl) uEl.focus();
        else if (!p && pEl) pEl.focus();
        return;
    }

    const btn = document.getElementById('btn-login');
    if (btn) {
        btn.disabled = true;
        btn.textContent = 'Memeriksa...';
    }
    sedangLogin = true;

    try {
        const res = await panggil('login', u, p);
        
        state.token = res.token;
        state.role = res.role;
        state.nama = res.nama;
        localStorage.setItem('cv_token', res.token);
        localStorage.setItem('cv_role', res.role);
        localStorage.setItem('cv_nama', res.nama);
        sessionStorage.setItem('token', res.token);
        catatAktivitasPengguna();
        mulaiHeartbeatSesi();
        
        setUserInfoUI(res.nama, res.role);
        aturRoleTampilan();

        const formLogin = document.getElementById('form-login');
        if (formLogin) formLogin.reset();
        tampilToast('Berhasil masuk', 'sukses');
        tampilHalaman('halaman-app');

        const lastMenu = localStorage.getItem('cv_last_menu') || 'm1-dashboard';
        bukaMenu(lastMenu);
    } catch (err) {
        console.error("Gagal login:", err);
        // Error sudah ditangani panggil() / toast
    } finally {
        sedangLogin = false;
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = 'Masuk &rarr;';
        }
    }
}

function prosesLogout(tanpaKonfirmasi = false) {
    if (tanpaKonfirmasi) {
        eksekusiLogout();
        return;
    }
    bukaKonfirmasiKustom({
        judul: 'Keluar dari Sistem',
        pesan: 'Apakah Anda yakin ingin keluar dari sistem (Logout)? Anda harus masuk kembali menggunakan username dan password untuk mengakses data operasional CV.',
        tipe: 'bahaya',
        teksYa: 'Ya, Keluar',
        aksiYa: () => {
            eksekusiLogout();
        }
    });
}

function eksekusiLogout() {
    hentikanHeartbeatSesi();
    tutupModal('modal-logout');
    tutupModal('modal-konfirmasi-umum');
    const tokenLama = (state && state.token) || localStorage.getItem('cv_token');
    if (tokenLama) {
        try {
            panggilSilent("logout", tokenLama, 'manual');
        } catch (e) {}
    }
    state.token = null; state.role = null; state.nama = null;
    localStorage.removeItem('cv_token');
    localStorage.removeItem('cv_role');
    localStorage.removeItem('cv_nama');
    localStorage.removeItem('cv_last_halaman');
    localStorage.removeItem('cv_last_menu');
    localStorage.removeItem('cv_last_activity');
    sessionStorage.removeItem('token');
    tampilToast('Anda telah berhasil keluar dari akun', 'sukses');
    tampilHalaman('halaman-landing');
    muatDataPublik();
}
// ===== AKHIR BLOK: INIT_DAN_AUTH =====

// ===== BLOK: GENERIK_DAN_HAPUS =====
// Dialog Konfirmasi Kustom (Menggantikan confirm browser native 100%)
let aksiKonfirmasiKustomAktif = null;
function bukaKonfirmasiKustom({ judul, pesan, tipe, teksYa, aksiYa }) {
    const elJ = document.getElementById('modal-konfirmasi-judul');
    if (elJ) elJ.textContent = judul || 'Konfirmasi Tindakan';

    const elP = document.getElementById('modal-konfirmasi-pesan');
    if (elP) elP.textContent = pesan || 'Apakah Anda yakin ingin melanjutkan tindakan ini?';

    const btnYa = document.getElementById('btn-konfirmasi-ya');
    if (btnYa) {
        btnYa.textContent = teksYa || 'Lanjutkan';
        if (tipe === 'bahaya') {
            btnYa.className = 'btn btn-danger btn-sm';
        } else {
            btnYa.className = 'btn btn-utama btn-sm';
        }
    }

    aksiKonfirmasiKustomAktif = aksiYa;
    bukaModal('modal-konfirmasi-umum');
}

const btnKonfYa = document.getElementById('btn-konfirmasi-ya');
if (btnKonfYa) {
    btnKonfYa.addEventListener('click', async () => {
        tutupModal('modal-konfirmasi-umum');
        if (typeof aksiKonfirmasiKustomAktif === 'function') {
            const fn = aksiKonfirmasiKustomAktif;
            aksiKonfirmasiKustomAktif = null;
            await fn();
        }
    });
}

// Pencegahan Alert & Confirm Native Browser secara menyeluruh di seluruh aplikasi
window.alert = function(pesan) {
    tampilToast(String(pesan || ''), 'info');
};
window.confirm = function(pesan) {
    console.warn("Panggilan window.confirm native diblokir untuk menjaga UI aplikasi tetap bersih:", pesan);
    return false;
};

// Pusat Sinkronisasi & Invalidasi Cache Global: dipanggil setiap ada Tambah, Ubah, atau Hapus data
function segarkanSemuaCacheDanTampilan(modulPemicu = '') {
    // 1. Reset seluruh timestamp cache & array cache lokal agar menu sinkron selalu memuat data terbaru
    if (typeof lastKasFetchTime !== 'undefined') lastKasFetchTime = 0;
    if (typeof lastProyekFetchTime !== 'undefined') lastProyekFetchTime = 0;
    if (typeof lastModalFetchTime !== 'undefined') lastModalFetchTime = 0;
    if (typeof lastPajakFetchTime !== 'undefined') lastPajakFetchTime = 0;
    if (typeof lastInvoiceFetchTime !== 'undefined') lastInvoiceFetchTime = 0;
    if (typeof lastDividenFetchTime !== 'undefined') lastDividenFetchTime = 0;
    if (typeof lastPenarikanFetchTime !== 'undefined') lastPenarikanFetchTime = 0;
    if (typeof lastOperasionalFetchTime !== 'undefined') lastOperasionalFetchTime = 0;
    if (typeof lastAsetFetchTime !== 'undefined') lastAsetFetchTime = 0;
    if (typeof lastPersediaanFetchTime !== 'undefined') lastPersediaanFetchTime = 0;
    if (typeof lastUserFetchTime !== 'undefined') lastUserFetchTime = 0;
    if (typeof lastProfilFetchTime !== 'undefined') lastProfilFetchTime = 0;
    if (typeof lastPasifFetchTime !== 'undefined') lastPasifFetchTime = 0;
    if (typeof lastAktifFetchTime !== 'undefined') lastAktifFetchTime = 0;
    if (typeof lastWebFetchTime !== 'undefined') lastWebFetchTime = 0;
    if (typeof lastDashboardFetchTime !== 'undefined') lastDashboardFetchTime = 0;
    if (typeof lastLogFetchTime !== 'undefined') lastLogFetchTime = 0;
    if (typeof lastProposalFetchTime !== 'undefined') lastProposalFetchTime = 0;

    if (typeof dataKasCache !== 'undefined') dataKasCache = [];
    if (typeof dataProyekCache !== 'undefined') dataProyekCache = [];
    if (typeof dataModalCache !== 'undefined') dataModalCache = [];
    if (typeof dataPajakCache !== 'undefined') dataPajakCache = [];
    if (typeof dataInvoiceCache !== 'undefined') dataInvoiceCache = [];
    if (typeof dataDividenCache !== 'undefined') dataDividenCache = [];
    if (typeof dataPenarikanDividenCache !== 'undefined') dataPenarikanDividenCache = [];
    if (typeof dataOperasionalCache !== 'undefined') dataOperasionalCache = [];
    if (typeof dataAsetCache !== 'undefined') dataAsetCache = [];
    if (typeof dataPersediaanCache !== 'undefined') dataPersediaanCache = [];
    if (typeof dataMutasiPersediaanCache !== 'undefined') dataMutasiPersediaanCache = [];
    if (typeof dataUserCache !== 'undefined') dataUserCache = [];
    if (typeof dataProfilCache !== 'undefined') dataProfilCache = null;
    if (typeof dataSekutuPasifCache !== 'undefined') dataSekutuPasifCache = [];
    if (typeof dataSekutuAktifCache !== 'undefined') dataSekutuAktifCache = [];
    if (typeof dataSekutuCache !== 'undefined') dataSekutuCache = [];
    if (typeof dataLogCache !== 'undefined') dataLogCache = [];
    if (typeof cacheResDashboard !== 'undefined') cacheResDashboard = null;
    if (typeof cacheDataDashboard !== 'undefined') cacheDataDashboard = null;

    // 2. Bersihkan fokus dan pastikan tab bar / semua tombol mobile tidak terblokir
    if (document.activeElement && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
    }
    evaluasiVisibilitasTabBar();
    setTimeout(evaluasiVisibilitasTabBar, 100);

    // 3. Selalu perbarui Dashboard secara paksa (force=true) agar metrik ringkasan sinkron
    try {
        if (typeof muatDashboard === 'function') muatDashboard(true);
    } catch(eDash) {}

    // 4. Deteksi menu yang sedang aktif di layar dan segarkan segera dengan force=true
    const activeSection = document.querySelector('.menu-section:not(.sembunyi)');
    const activeMenuId = activeSection ? activeSection.id : '';
    if (activeMenuId && activeMenuId !== 'm1-dashboard') {
        try {
            if (activeMenuId === 'm6-proyek' && typeof muatProyek === 'function') muatProyek(true);
            else if (activeMenuId === 'm4-aruskas' && typeof muatArusKas === 'function') muatArusKas(true);
            else if (activeMenuId === 'm16-operasional' && typeof muatOperasional === 'function') muatOperasional(true);
            else if (activeMenuId === 'm3-modal' && typeof muatModal === 'function') muatModal(true);
            else if (activeMenuId === 'm5-dividen' && typeof muatDividen === 'function') muatDividen(true);
            else if (activeMenuId === 'm13-penarikandividen' && typeof muatPenarikanDividen === 'function') muatPenarikanDividen(true);
            else if (activeMenuId === 'm7-pajak' && typeof muatPajak === 'function') muatPajak(true);
            else if (activeMenuId === 'm9-invoice' && typeof muatInvoice === 'function') muatInvoice(true);
            else if (activeMenuId === 'm10-aset' && typeof muatAset === 'function') muatAset(true);
            else if (activeMenuId === 'm14-persediaan' && typeof muatPersediaan === 'function') muatPersediaan(true);
            else if ((activeMenuId === 'm2-sekutupasif' || activeMenuId === 'm2-sekutu1') && typeof muatSekutuPasif === 'function') muatSekutuPasif(true);
            else if ((activeMenuId === 'm2-sekutuaktif' || activeMenuId === 'm2-sekutu2') && typeof muatSekutuAktif === 'function') muatSekutuAktif(true);
            else if (activeMenuId === 'm11-user' && typeof muatUserControl === 'function') muatUserControl(true);
            else if (activeMenuId === 'm12-profil' && typeof muatProfilSaya === 'function') muatProfilSaya(true);
            else if (activeMenuId === 'm19-proposal' && typeof muatProposal === 'function') muatProposal(true);
        } catch(eMenu) {
            console.error('Gagal segarkan menu aktif:', eMenu);
        }
    }
}

async function eksekusiHapusDataMaster() {
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Hanya User Admin yang berhak menghapus data.', 'error');
        return;
    }
    try {
        await panggil('hapus' + state.tipeHapus, state.token, state.itemHapusId);
        tampilToast('Data & data terkait berhasil dihapus serta dihitung ulang', 'sukses');
        tutupModal('modal-hapus');
        tutupModal('modal-konfirmasi-umum');
        
        // Bersihkan cache lokal jika ada
        if (state.tipeHapus === 'Proyek' && dataProyekCache) {
            dataProyekCache = dataProyekCache.filter(x => x.ID !== state.itemHapusId);
        } else if (state.tipeHapus === 'ArusKas' && dataKasCache) {
            dataKasCache = dataKasCache.filter(x => x.ID !== state.itemHapusId);
        } else if ((state.tipeHapus === 'SekutuPasif' || state.tipeHapus === 'Sekutu1') && dataSekutuPasifCache) {
            dataSekutuPasifCache = dataSekutuPasifCache.filter(x => x.ID !== state.itemHapusId);
        } else if ((state.tipeHapus === 'SekutuAktif' || state.tipeHapus === 'Sekutu2') && dataSekutuAktifCache) {
            dataSekutuAktifCache = dataSekutuAktifCache.filter(x => x.ID !== state.itemHapusId);
        } else if (state.tipeHapus === 'Modal' && dataModalCache) {
            dataModalCache = dataModalCache.filter(x => x.ID !== state.itemHapusId);
        } else if (state.tipeHapus === 'Dividen' && dataDividenCache) {
            dataDividenCache = dataDividenCache.filter(x => x.ID !== state.itemHapusId);
        } else if (state.tipeHapus === 'Pajak' && dataPajakCache) {
            dataPajakCache = dataPajakCache.filter(x => x.ID !== state.itemHapusId);
        } else if (state.tipeHapus === 'Invoice' && dataInvoiceCache) {
            dataInvoiceCache = dataInvoiceCache.filter(x => x.ID !== state.itemHapusId);
        } else if (state.tipeHapus === 'Aset' && dataAsetCache) {
            dataAsetCache = dataAsetCache.filter(x => x.ID !== state.itemHapusId);
        } else if (state.tipeHapus === 'Persediaan' && dataPersediaanCache) {
            dataPersediaanCache = dataPersediaanCache.filter(x => x.ID !== state.itemHapusId);
        } else if (state.tipeHapus === 'Proposal' && dataProposalCache) {
            dataProposalCache = dataProposalCache.filter(x => x.ID !== state.itemHapusId);
            if (typeof cacheFileProposalMem !== 'undefined') delete cacheFileProposalMem[state.itemHapusId];
            if (typeof simpanCacheProposalLokal === 'function') simpanCacheProposalLokal(dataProposalCache);
            if (typeof lastProposalFetchTime !== 'undefined') lastProposalFetchTime = Date.now();
            if (typeof saringProposal === 'function') saringProposal();
            evaluasiVisibilitasTabBar();
            return;
        } else if (state.tipeHapus === 'Pengguna' && dataUserCache) {
            dataUserCache = dataUserCache.filter(x => x.ID !== state.itemHapusId);
        }

        // Segarkan semua cache, metrik kartu, dashboard, dan menu aktif
        segarkanSemuaCacheDanTampilan(state.tipeHapus);
    } catch (err) {
        console.error("Gagal menghapus:", err);
        tampilToast('Gagal menghapus: ' + (err.message || err), 'error');
    }
}

function siapkanHapus(tipe, id) {
    if (!isAdmin()) {
        tampilToast('Akses ditolak: Hanya User Admin yang berhak menghapus data.', 'error');
        return;
    }
    state.tipeHapus = tipe;
    state.itemHapusId = id;

    const labelTipe = {
        'Proyek': 'Data Proyek',
        'ArusKas': 'Transaksi Kas',
        'Sekutu': 'Data Sekutu',
        'SekutuPasif': 'Data Sekutu Pasif',
        'SekutuAktif': 'Data Sekutu Aktif',
        'Modal': 'Catatan Modal',
        'Dividen': 'Alokasi Dividen',
        'Pajak': 'Catatan Pajak',
        'Invoice': 'Invoice',
        'Aset': 'Data Aset',
        'Persediaan': 'Data Persediaan',
        'Pengguna': 'Akun Pengguna'
    }[tipe] || ('Data ' + tipe);

    bukaKonfirmasiKustom({
        judul: 'Hapus ' + labelTipe,
        pesan: 'Apakah Anda yakin ingin menghapus data ' + labelTipe.toLowerCase() + ' ini? Data yang terkait akan ikut disesuaikan secara otomatis.',
        tipe: 'bahaya',
        teksYa: 'Hapus Data',
        aksiYa: async () => {
            await eksekusiHapusDataMaster();
        }
    });
}

const btnKonfHapus = document.getElementById('btn-konfirmasi-hapus');
if (btnKonfHapus) {
    btnKonfHapus.addEventListener('click', async () => {
        const btn = document.getElementById('btn-konfirmasi-hapus');
        if (btn) { btn.disabled = true; btn.textContent = 'Menghapus...'; }
        await eksekusiHapusDataMaster();
        if (btn) { btn.disabled = false; btn.textContent = 'Hapus'; }
    });
}
// ===== AKHIR BLOK: GENERIK_DAN_HAPUS =====

// ===== BLOK: SISTEM_PAGING_DAN_EKSPOR_EXCEL =====
// ==========================================

function initPagingTabel(tabelId, defaultPageSize = 10) {
    if (!statePaging[tabelId]) {
        statePaging[tabelId] = {
            page: 1,
            pageSize: defaultPageSize
        };
    }
    return statePaging[tabelId];
}

function perbaruiPagingTabel(tabelId, resetPage1 = false) {
    const table = document.getElementById(tabelId);
    if (!table) return;
    const tbody = table.querySelector('tbody');
    if (!tbody) return;

    pasangAksiMoreMobile(table);
    pasangSortHeaderTabel(table);

    const defaultSize = tabelId.startsWith('tabel-dash') ? 5 : 10;
    const conf = initPagingTabel(tabelId, defaultSize);
    if (resetPage1) conf.page = 1;

    const semuaBaris = Array.from(tbody.querySelectorAll(':scope > tr'));
    const isBarisKosong = semuaBaris.length === 1 && semuaBaris[0].children.length === 1 && semuaBaris[0].firstElementChild && semuaBaris[0].firstElementChild.hasAttribute('colspan');

    const barisTotalList = semuaBaris.filter(r => r.classList.contains('baris-total') || r.classList.contains('paging-summary-row'));
    const barisData = semuaBaris.filter(r => !r.classList.contains('baris-total') && !r.classList.contains('paging-summary-row') && !(r.children.length === 1 && r.firstElementChild && r.firstElementChild.hasAttribute('colspan')));

    const barisAktif = barisData.filter(r => !r.classList.contains('paging-filtered-out'));
    const totalData = barisAktif.length;
    const pageSize = conf.pageSize === 'all' ? totalData : parseInt(conf.pageSize, 10);
    const totalHalaman = (conf.pageSize === 'all' || totalData === 0) ? 1 : Math.max(1, Math.ceil(totalData / pageSize));

    if (conf.page > totalHalaman) conf.page = totalHalaman;
    if (conf.page < 1) conf.page = 1;

    if (isBarisKosong || totalData === 0) {
        semuaBaris.forEach(r => {
            if (r.children.length === 1 && r.firstElementChild && r.firstElementChild.hasAttribute('colspan')) {
                r.style.display = '';
            } else if (r.classList.contains('baris-total')) {
                r.style.display = '';
            } else {
                r.style.display = 'none';
            }
        });
        renderKontrolPaging(tabelId, 0, 0, 0, 1, 1, conf.pageSize);
        return;
    }

    barisTotalList.forEach(r => { r.style.display = ''; });

    if (conf.pageSize === 'all') {
        barisData.forEach(r => {
            r.style.display = r.classList.contains('paging-filtered-out') ? 'none' : '';
        });
        renderKontrolPaging(tabelId, 1, totalData, totalData, 1, 1, 'all');
    } else {
        const mulaiIndex = (conf.page - 1) * pageSize;
        const selesaiIndex = Math.min(mulaiIndex + pageSize, totalData);

        barisData.forEach(r => {
            if (r.classList.contains('paging-filtered-out')) {
                r.style.display = 'none';
            }
        });

        barisAktif.forEach((r, idx) => {
            if (idx >= mulaiIndex && idx < selesaiIndex) {
                r.style.display = '';
            } else {
                r.style.display = 'none';
            }
        });

        renderKontrolPaging(tabelId, mulaiIndex + 1, selesaiIndex, totalData, conf.page, totalHalaman, conf.pageSize);
    }
}

function renderKontrolPaging(tabelId, mulai, selesai, total, currentPage, totalHalaman, pageSize) {
    const table = document.getElementById(tabelId);
    if (!table) return;

    let barEl = document.getElementById('paging-bar-' + tabelId);
    if (!barEl) {
        barEl = document.createElement('div');
        barEl.id = 'paging-bar-' + tabelId;
        barEl.className = 'tabel-paging-bar';

        const parentResp = table.closest('.table-responsive');
        if (parentResp && parentResp.parentNode) {
            parentResp.parentNode.insertBefore(barEl, parentResp.nextSibling);
        } else if (table.parentNode) {
            table.parentNode.insertBefore(barEl, table.nextSibling);
        }
    }

    if (total === 0) {
        barEl.innerHTML = `
            <div class="paging-info">
                <span>0 data</span>
            </div>
            <div class="paging-btns">
                <button type="button" class="btn-paging" disabled>&lsaquo;</button>
                <button type="button" class="btn-paging aktif" disabled>1</button>
                <button type="button" class="btn-paging" disabled>&rsaquo;</button>
            </div>
        `;
        return;
    }

    const prevDisabled = currentPage <= 1 ? 'disabled' : '';
    const nextDisabled = currentPage >= totalHalaman ? 'disabled' : '';

    let pageNumbersHtml = '';
    const maxButtons = 5;
    let startPage = Math.max(1, currentPage - Math.floor(maxButtons / 2));
    let endPage = Math.min(totalHalaman, startPage + maxButtons - 1);
    if (endPage - startPage + 1 < maxButtons) {
        startPage = Math.max(1, endPage - maxButtons + 1);
    }

    if (startPage > 1) {
        pageNumbersHtml += `<button type="button" class="btn-paging" onclick="gantiHalamanPaging('${tabelId}', 1)">1</button>`;
        if (startPage > 2) {
            pageNumbersHtml += `<span class="paging-ellipsis">...</span>`;
        }
    }

    for (let p = startPage; p <= endPage; p++) {
        const isAktif = p === currentPage;
        pageNumbersHtml += `
            <button type="button" class="btn-paging ${isAktif ? 'aktif' : ''}" ${isAktif ? 'disabled' : ''} onclick="gantiHalamanPaging('${tabelId}', ${p})">${p}</button>
        `;
    }

    if (endPage < totalHalaman) {
        if (endPage < totalHalaman - 1) {
            pageNumbersHtml += `<span class="paging-ellipsis">...</span>`;
        }
        pageNumbersHtml += `<button type="button" class="btn-paging" onclick="gantiHalamanPaging('${tabelId}', ${totalHalaman})">${totalHalaman}</button>`;
    }

    barEl.innerHTML = `
        <div class="paging-info">
            <span>Menampilkan <strong>${mulai} - ${selesai}</strong> dari <strong>${total}</strong> data</span>
            <span class="paging-size-wrap">
                | Baris:
                <select class="input-select-paging" onchange="ubahUkuranPaging('${tabelId}', this.value)" title="Pilih jumlah baris per halaman">
                    <option value="5" ${String(pageSize) === '5' ? 'selected' : ''}>5</option>
                    <option value="10" ${String(pageSize) === '10' ? 'selected' : ''}>10</option>
                    <option value="25" ${String(pageSize) === '25' ? 'selected' : ''}>25</option>
                    <option value="50" ${String(pageSize) === '50' ? 'selected' : ''}>50</option>
                    <option value="100" ${String(pageSize) === '100' ? 'selected' : ''}>100</option>
                    <option value="all" ${String(pageSize) === 'all' ? 'selected' : ''}>Semua</option>
                </select>
            </span>
        </div>
        <div class="paging-btns">
            <button type="button" class="btn-paging" title="Halaman Pertama" onclick="gantiHalamanPaging('${tabelId}', 1)" ${prevDisabled}>&laquo;</button>
            <button type="button" class="btn-paging" title="Sebelumnya" onclick="gantiHalamanPaging('${tabelId}', ${currentPage - 1})" ${prevDisabled}>&lsaquo;</button>
            ${pageNumbersHtml}
            <button type="button" class="btn-paging" title="Berikutnya" onclick="gantiHalamanPaging('${tabelId}', ${currentPage + 1})" ${nextDisabled}>&rsaquo;</button>
            <button type="button" class="btn-paging" title="Halaman Terakhir" onclick="gantiHalamanPaging('${tabelId}', ${totalHalaman})" ${nextDisabled}>&raquo;</button>
        </div>
    `;
}

function gantiHalamanPaging(tabelId, hal) {
    if (!statePaging[tabelId]) statePaging[tabelId] = { page: 1, pageSize: 10 };
    statePaging[tabelId].page = hal;
    perbaruiPagingTabel(tabelId, false);
}

function ubahUkuranPaging(tabelId, size) {
    if (!statePaging[tabelId]) statePaging[tabelId] = { page: 1, pageSize: 10 };
    statePaging[tabelId].pageSize = size;
    statePaging[tabelId].page = 1;
    perbaruiPagingTabel(tabelId, true);
}

// ===== SISTEM EKSPOR EXCEL UNIVERSAL =====

function bersihkanTagSistemExcel(str) {
    return String(str || '')
        .replace(/\[(KAS|PROYEK|ASET|PERSEDIAAN|BELANJA|INVOICE|SEKUTU|PENARIKAN_DIVIDEN|PAJAK|SUMBER):[^\]]+\]/gi, '')
        .replace(/\[[^\]]+\]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}

function formatTglExcel(val) {
    if (!val) return '-';
    const s = String(val).trim();
    if (!s || s === '-') return '-';
    const mIso = s.match(/^(\d{4}-\d{2}-\d{2})/);
    if (mIso) return mIso[1];
    const d = new Date(s);
    if (!isNaN(d.getTime())) {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    }
    return s;
}

function parseAngkaDariTeks(val) {
    if (typeof val === 'number') return val;
    if (typeof val !== 'string') return val;
    val = val.trim();
    const m = val.match(/^-?Rp\s*([-\d\.,]+)$/i);
    if (m) {
        return parseNominal(val);
    }
    return val;
}

function buatSheetDariArray2D(dataAoa) {
    if (typeof XLSX === 'undefined' || !XLSX.utils || !XLSX.utils.aoa_to_sheet) return null;
    const ws = XLSX.utils.aoa_to_sheet(dataAoa);
    const colWidths = [];
    dataAoa.forEach((row, rIdx) => {
        row.forEach((cell, cIdx) => {
            const strVal = cell !== null && cell !== undefined ? String(cell) : '';
            const len = Math.max(strVal.length, 8);
            colWidths[cIdx] = Math.min(52, Math.max(colWidths[cIdx] || 10, len + 3));

            if (rIdx > 0 && cIdx > 0 && typeof cell === 'number' && isFinite(cell)) {
                const addr = XLSX.utils.encode_cell({ r: rIdx, c: cIdx });
                if (ws[addr]) ws[addr].z = '#,##0';
            }
        });
    });
    ws['!cols'] = colWidths.map(w => ({ wch: w }));
    return ws;
}

function buatSheetDariDOM(tabelId) {
    const table = document.getElementById(tabelId);
    if (!table) return null;

    const headers = [];
    const skipColIdx = new Set();
    const ths = table.querySelectorAll('thead th');
    ths.forEach((th, idx) => {
        const txt = (th.textContent || '').trim().replace(/\s+/g, ' ');
        if (txt.toLowerCase() === 'aksi' || th.classList.contains('admin-only')) {
            skipColIdx.add(idx);
        } else {
            headers.push(txt);
        }
    });

    const rows = [headers];
    const trs = table.querySelectorAll('tbody tr');
    trs.forEach(tr => {
        if (tr.children.length === 1 && tr.firstElementChild && tr.firstElementChild.hasAttribute('colspan')) return;
        const rowData = [];
        Array.from(tr.children).forEach((td, idx) => {
            if (skipColIdx.has(idx)) return;
            let val = (td.textContent || '').trim().replace(/\r?\n+/g, ' ').replace(/\s+/g, ' ');
            val = val.replace(/^[🖨️✏️🗑️📁👤🏢⭐✓⚠]\s*/, '').trim();
            val = parseAngkaDariTeks(val);
            rowData.push(val);
        });
        if (rowData.length > 0) rows.push(rowData);
    });

    if (rows.length <= 1) return null;
    return buatSheetDariArray2D(rows);
}

async function pastikanDataEksporTersedia(kebutuhanList) {
    const perlu = new Set(kebutuhanList || []);
    const tasks = [];

    const butuhProyek = perlu.has('proyek') || perlu.has('dividen') || perlu.has('dividen_rincian') || perlu.has('penarikan_dividen');
    const butuhSekutu = perlu.has('sekutu') || perlu.has('modal') || perlu.has('dividen') || perlu.has('dividen_rincian') || perlu.has('penarikan_dividen');

    if (butuhProyek && (!Array.isArray(dataProyekCache) || dataProyekCache.length === 0)) {
        tasks.push(panggil('getProyek', state.token).then(res => {
            if (Array.isArray(res)) dataProyekCache = urutkanDataTerbaru(res);
        }));
    }
    if (perlu.has('aruskas') && (!Array.isArray(dataKasCache) || dataKasCache.length === 0)) {
        tasks.push(panggil('getArusKas', state.token).then(res => {
            if (Array.isArray(res)) dataKasCache = urutkanDataTerbaru(res, 'Tanggal');
        }));
    }
    if (perlu.has('operasional') && (!dataOperasionalCache || !Array.isArray(dataOperasionalCache.daftar))) {
        tasks.push(panggil('getPengeluaranOperasional', state.token).then(res => {
            if (res && typeof res === 'object') dataOperasionalCache = res;
        }));
    }
    if (perlu.has('invoice') && (!Array.isArray(dataInvoiceCache) || dataInvoiceCache.length === 0)) {
        tasks.push(panggil('getInvoice', state.token).then(res => {
            if (Array.isArray(res)) dataInvoiceCache = urutkanDataTerbaru(res, 'Tanggal');
        }));
    }
    if (perlu.has('aset') && (!Array.isArray(dataAsetCache) || dataAsetCache.length === 0)) {
        tasks.push(panggil('getAset', state.token).then(res => {
            if (Array.isArray(res)) dataAsetCache = urutkanDataTerbaru(res, 'TanggalPerolehan');
        }));
    }
    if (perlu.has('persediaan') && (!Array.isArray(dataPersediaanCache) || dataPersediaanCache.length === 0)) {
        tasks.push(panggil('getPersediaan', state.token).then(res => {
            if (Array.isArray(res)) dataPersediaanCache = urutkanDataTerbaru(res, 'TanggalMasuk');
        }));
    }
    if (perlu.has('sekutupasif') && (!Array.isArray(dataSekutuPasifCache) || dataSekutuPasifCache.length === 0)) {
        tasks.push(panggil('getSekutuPasif', state.token).then(res => {
            if (Array.isArray(res)) dataSekutuPasifCache = urutkanDataTerbaru(res);
        }));
    }
    if (perlu.has('sekutuaktif') && (!Array.isArray(dataSekutuAktifCache) || dataSekutuAktifCache.length === 0)) {
        tasks.push(panggil('getSekutuAktif', state.token).then(res => {
            if (Array.isArray(res)) dataSekutuAktifCache = urutkanDataTerbaru(res);
        }));
    }
    if (butuhSekutu && (!Array.isArray(dataSekutuCache) || dataSekutuCache.length === 0)) {
        tasks.push(panggil('getSemuaSekutu', state.token).then(res => {
            if (Array.isArray(res)) dataSekutuCache = res;
        }));
    }
    if (perlu.has('modal') && (!Array.isArray(dataModalCache) || dataModalCache.length === 0)) {
        tasks.push(panggil('getModal', state.token).then(res => {
            if (Array.isArray(res)) dataModalCache = urutkanDataTerbaru(res, 'Tanggal');
        }));
    }
    if ((perlu.has('dividen') || perlu.has('dividen_rekap') || perlu.has('dividen_rincian')) && (!Array.isArray(dataDividenCache) || dataDividenCache.length === 0 || !Array.isArray(rekapDividenCache))) {
        tasks.push(panggil('getDividen', state.token).then(res => {
            if (Array.isArray(res)) {
                dataDividenCache = urutkanDataTerbaru(res, 'Dibuat');
                rekapDividenCache = [];
            } else if (res && typeof res === 'object') {
                dataDividenCache = urutkanDataTerbaru(res.daftar || [], 'Dibuat');
                rekapDividenCache = res.rekapPenerima || [];
                ringkasanDividenCache = res.ringkasan || null;
            }
        }));
    }
    if (perlu.has('penarikan_dividen') && (!Array.isArray(dataPenarikanDividenCache) || dataPenarikanDividenCache.length === 0)) {
        tasks.push(panggil('getPenarikanDividen', state.token).then(res => {
            const daftar = (res && res.daftar) ? res.daftar : (Array.isArray(res) ? res : []);
            dataPenarikanDividenCache = urutkanDataTerbaru(daftar, 'Tanggal');
            if (res && res.ringkasan) dataPenarikanRingkasanCache = res.ringkasan;
        }));
    }
    if (perlu.has('pajak') && (!Array.isArray(dataPajakCache) || dataPajakCache.length === 0)) {
        tasks.push(panggil('getPajak', state.token).then(res => {
            if (Array.isArray(res)) dataPajakCache = urutkanDataTerbaru(res, 'TanggalBayar');
        }));
    }
    if (perlu.has('proposal') && (!Array.isArray(dataProposalCache) || dataProposalCache.length === 0)) {
        tasks.push(panggil('getProposal', state.token).then(res => {
            if (Array.isArray(res)) dataProposalCache = urutkanDataTerbaru(res, 'Tanggal');
        }));
    }
    if (perlu.has('user') && typeof isAdmin === 'function' && isAdmin() && (!Array.isArray(dataUserCache) || dataUserCache.length === 0)) {
        tasks.push(panggil('getPengguna', state.token).then(res => {
            if (Array.isArray(res)) dataUserCache = urutkanDataTerbaru(res, 'Dibuat');
        }));
    }
    if (perlu.has('log_aktivitas') && typeof isAdmin === 'function' && isAdmin() && (!Array.isArray(dataLogAktivitasCache) || dataLogAktivitasCache.length === 0)) {
        tasks.push(panggil('getLogAktivitas', state.token).then(res => {
            const list = (res && Array.isArray(res.daftar)) ? res.daftar : (Array.isArray(res) ? res : []);
            dataLogAktivitasCache = list;
        }));
    }
    if (perlu.has('belanja_proyek') && proyekTerpilih && proyekTerpilih.ID && (!Array.isArray(dataBelanjaProyekCache) || !dataBelanjaProyekCache.some(b => b.IDProyek === proyekTerpilih.ID))) {
        tasks.push(panggil('getBelanjaProyek', state.token, proyekTerpilih.ID).then(res => {
            if (Array.isArray(res)) dataBelanjaProyekCache = urutkanDataTerbaru(res, 'Tanggal');
        }));
    }

    if (tasks.length > 0) {
        await Promise.allSettled(tasks);
    }
}

function cariNamaSekutuEkspor(idSekutu) {
    if (!idSekutu) return '-';
    if (idSekutu === 'OPERASIONAL_CV') return 'Cadangan Operasional CV';
    const semua = Array.isArray(dataSekutuCache) ? dataSekutuCache : [];
    let s = semua.find(x => x.ID === idSekutu);
    if (!s && Array.isArray(dataSekutuPasifCache)) s = dataSekutuPasifCache.find(x => x.ID === idSekutu);
    if (!s && Array.isArray(dataSekutuAktifCache)) s = dataSekutuAktifCache.find(x => x.ID === idSekutu);
    if (!s) return idSekutu;
    const kel = s.Kelompok || s.JenisSekutu || '';
    return kel ? `${s.NamaSekutu} (${kel})` : (s.NamaSekutu || idSekutu);
}

function bangunSheetEkspor(tipe) {
    if (tipe === 'proyek') {
        const list = Array.isArray(dataProyekCache) ? dataProyekCache : [];
        const aoa = [
            ['No', 'Nama Proyek', 'Klien', 'Nilai Kontrak (Rp)', 'Total Belanja (Rp)', 'Laba Proyek (Rp)', 'Kas Masuk (Rp)', 'Status', 'Landing Page', 'Tanggal Dibuat']
        ];
        list.forEach((p, idx) => {
            const nilaiK = Number(p.NilaiKontrak) || 0;
            const totalB = Number(p.TotalBelanja) || 0;
            const laba = nilaiK - totalB;
            const kasM = Number(p.TotalKasMasuk) || 0;
            const isFeatured = p.TampilLandingPage === true || p.TampilLandingPage === 'true' || p.TampilLandingPage === 'Ya' || p.Bintang === true || p.Bintang === 'Ya';
            aoa.push([
                idx + 1,
                p.NamaProyek || '-',
                p.Klien || '-',
                nilaiK,
                totalB,
                laba,
                kasM,
                p.Status || 'Berjalan',
                isFeatured ? 'Ya' : 'Tidak',
                formatTglExcel(p.Dibuat)
            ]);
        });
        return list.length > 0 ? buatSheetDariArray2D(aoa) : buatSheetDariDOM('tabel-proyek');
    }

    if (tipe === 'belanja_proyek') {
        const idP = proyekTerpilih ? proyekTerpilih.ID : '';
        const listBelanja = (dataBelanjaProyekCache || []).filter(b => !idP || b.IDProyek === idP);
        const aoa = [
            ['No', 'Tanggal', 'Kategori Kebutuhan', 'Sumber Pengadaan', 'Keterangan / Barang', 'Qty', 'Harga Satuan (Rp)', 'Total Nominal (Rp)']
        ];
        listBelanja.forEach((b, idx) => {
            const rawKet = b.Keterangan || b.Uraian || '-';
            const isFromPersediaan = b.SumberBarang === 'persediaan' || rawKet.includes('[SUMBER:PERSEDIAAN]') || rawKet.includes('[PERSEDIAAN:');
            const ket = bersihkanTagSistemExcel(rawKet);
            const jml = Number(b.Jumlah) || (Number(b.Qty) || 1);
            const nom = Number(b.Nominal) || 0;
            const hargaSatuan = Number(b.HargaSatuan) || (jml > 0 ? Math.round(nom / jml) : nom);
            aoa.push([
                idx + 1,
                formatTglExcel(b.Tanggal || b.Dibuat),
                b.KategoriKebutuhan || b.Kategori || 'Material Proyek',
                isFromPersediaan ? 'Dari Persediaan Gudang (Bebas Kas)' : 'Belanja Kas Perusahaan',
                ket || '-',
                jml,
                hargaSatuan,
                nom
            ]);
        });
        return listBelanja.length > 0 ? buatSheetDariArray2D(aoa) : buatSheetDariDOM('tabel-belanja-proyek');
    }

    if (tipe === 'aruskas') {
        const list = Array.isArray(dataKasCache) ? dataKasCache : [];
        const aoa = [
            ['No', 'Tanggal', 'Jenis Arus Kas', 'Kategori Transaksi', 'Kategori Item / Proyek', 'Keterangan', 'Qty', 'Harga Satuan (Rp)', 'Total Nominal (Rp)']
        ];
        list.forEach((k, idx) => {
            const ket = bersihkanTagSistemExcel(k.Keterangan);
            const jml = Number(k.Jumlah) || (Number(k.Qty) || 1);
            const nom = Number(k.Nominal) || 0;
            const hargaSatuan = Number(k.HargaSatuan) || (jml > 0 ? Math.round(nom / jml) : nom);
            aoa.push([
                idx + 1,
                formatTglExcel(k.Tanggal || k.Dibuat),
                k.JenisArusKas || '-',
                k.KategoriTransaksi || '-',
                k.KategoriItem || '-',
                ket || '-',
                jml,
                hargaSatuan,
                nom
            ]);
        });
        return list.length > 0 ? buatSheetDariArray2D(aoa) : buatSheetDariDOM('tabel-aruskas');
    }

    if (tipe === 'operasional') {
        const list = (dataOperasionalCache && Array.isArray(dataOperasionalCache.daftar)) ? dataOperasionalCache.daftar : [];
        const aoa = [
            ['No', 'Tanggal', 'Kategori Transaksi', 'Item Kebutuhan', 'Keterangan / Keperluan', 'Qty', 'Harga Satuan (Rp)', 'Total Nominal (Rp)']
        ];
        list.forEach((t, idx) => {
            const ket = bersihkanTagSistemExcel(t.Keterangan);
            const jml = Number(t.Jumlah) || 1;
            const nom = Number(t.Nominal) || 0;
            const hargaSatuan = Number(t.HargaSatuan) || (jml > 0 ? Math.round(nom / jml) : nom);
            aoa.push([
                idx + 1,
                formatTglExcel(t.Tanggal || t.Dibuat),
                t.KategoriTransaksi || 'Operasional CV',
                t.KategoriItem || '-',
                ket || '-',
                jml,
                hargaSatuan,
                nom
            ]);
        });
        return list.length > 0 ? buatSheetDariArray2D(aoa) : buatSheetDariDOM('tabel-operasional');
    }

    if (tipe === 'invoice') {
        const list = Array.isArray(dataInvoiceCache) ? dataInvoiceCache : [];
        const aoa = [
            ['No', 'No. Invoice', 'No. Transaksi', 'Tanggal', 'Kepada Yth.', 'Judul Pekerjaan', 'Subtotal (Rp)', 'PPN (%)', 'PPN Nominal (Rp)', 'Total Tagihan (Rp)', 'Bank Pembayaran', 'Status', 'Keterangan']
        ];
        list.forEach((inv, idx) => {
            const ppnPersen = Number(inv.PpnPersen) || 0;
            const ppnNominal = Number(inv.PpnNominal !== undefined ? inv.PpnNominal : inv.PPN) || 0;
            const bankInfo = inv.BankPembayaran ? `${inv.BankPembayaran}${inv.NoRekening ? ' - ' + inv.NoRekening : ''}` : '-';
            aoa.push([
                idx + 1,
                inv.NoInvoice || '-',
                inv.NoTrans || '-',
                formatTglExcel(inv.Tanggal || inv.Dibuat),
                inv.Kepada || '-',
                inv.JudulPekerjaan || '-',
                Number(inv.Subtotal) || 0,
                ppnPersen,
                ppnNominal,
                Number(inv.TotalTagihan) || 0,
                bankInfo,
                inv.Status || 'Draft',
                bersihkanTagSistemExcel(inv.Keterangan) || '-'
            ]);
        });
        return list.length > 0 ? buatSheetDariArray2D(aoa) : buatSheetDariDOM('tabel-invoice');
    }

    if (tipe === 'aset') {
        const list = Array.isArray(dataAsetCache) ? dataAsetCache : [];
        const aoa = [
            ['No', 'Kode Aset', 'Nama Aset', 'Kategori', 'Tanggal Perolehan', 'Harga Perolehan (Rp)', 'Kondisi', 'Status Aset', 'Lokasi', 'Penanggung Jawab', 'No Seri / Nopol', 'Keterangan']
        ];
        list.forEach((a, idx) => {
            aoa.push([
                idx + 1,
                a.KodeAset || '-',
                a.NamaAset || '-',
                a.KategoriAset || '-',
                formatTglExcel(a.TanggalPerolehan || a.Dibuat),
                Number(a.HargaPerolehan) || 0,
                a.Kondisi || 'Baik',
                a.StatusAset || 'Aktif Digunakan',
                a.Lokasi || '-',
                a.PenanggungJawab || '-',
                a.NomorSeri || '-',
                bersihkanTagSistemExcel(a.Keterangan) || '-'
            ]);
        });
        return list.length > 0 ? buatSheetDariArray2D(aoa) : buatSheetDariDOM('tabel-aset');
    }

    if (tipe === 'persediaan') {
        const list = Array.isArray(dataPersediaanCache) ? dataPersediaanCache : [];
        const aoa = [
            ['No', 'Kode Barang', 'Nama Barang / Persediaan', 'Kategori', 'Tanggal Masuk', 'Jumlah Stok', 'Satuan', 'Harga Satuan (Rp)', 'Total Nilai (Rp)', 'Status Stok', 'Lokasi Gudang', 'Penanggung Jawab', 'Keterangan']
        ];
        list.forEach((p, idx) => {
            aoa.push([
                idx + 1,
                p.KodeBarang || '-',
                p.NamaBarang || '-',
                p.KategoriPersediaan || '-',
                formatTglExcel(p.TanggalMasuk || p.Dibuat),
                Number(p.Jumlah) || 0,
                p.Satuan || 'Unit',
                Number(p.HargaSatuan) || 0,
                Number(p.TotalNilai) || 0,
                p.StatusStok || 'Tersedia',
                p.Lokasi || '-',
                p.PenanggungJawab || '-',
                bersihkanTagSistemExcel(p.Keterangan) || '-'
            ]);
        });
        return list.length > 0 ? buatSheetDariArray2D(aoa) : buatSheetDariDOM('tabel-persediaan');
    }

    if (tipe === 'sekutupasif') {
        const list = Array.isArray(dataSekutuPasifCache) ? dataSekutuPasifCache : [];
        const aoa = [
            ['No', 'Nama Sekutu Pasif', 'Jenis Sekutu', 'Porsi Internal (%)', 'Efektif dr Laba CV (%)', 'Status']
        ];
        list.forEach((s, idx) => {
            const pInternal = Number(s.PersentaseBagiHasil || 0);
            const pEfektif = Number((pInternal * 0.30).toFixed(2));
            aoa.push([
                idx + 1,
                s.NamaSekutu || '-',
                s.JenisSekutu || 'Pasif',
                pInternal,
                pEfektif,
                s.Status || 'Aktif'
            ]);
        });
        return list.length > 0 ? buatSheetDariArray2D(aoa) : buatSheetDariDOM('tabel-sekutupasif');
    }

    if (tipe === 'sekutuaktif') {
        const list = Array.isArray(dataSekutuAktifCache) ? dataSekutuAktifCache : [];
        const aoa = [
            ['No', 'Nama Sekutu Aktif', 'Peran / Jabatan', 'Porsi Internal (%)', 'Efektif dr Laba CV (%)', 'Status']
        ];
        list.forEach((s, idx) => {
            const pInternal = Number(s.PersentaseBagiHasil || 0);
            const pEfektif = Number((pInternal * 0.50).toFixed(2));
            aoa.push([
                idx + 1,
                s.NamaSekutu || '-',
                s.JenisSekutu || 'Aktif',
                pInternal,
                pEfektif,
                s.Status || 'Aktif'
            ]);
        });
        return list.length > 0 ? buatSheetDariArray2D(aoa) : buatSheetDariDOM('tabel-sekutuaktif');
    }

    if (tipe === 'modal') {
        const list = Array.isArray(dataModalCache) ? dataModalCache : [];
        const aoa = [
            ['No', 'Tanggal', 'Nama Sekutu', 'Jenis Transaksi', 'Nominal (Rp)', 'Keterangan']
        ];
        list.forEach((m, idx) => {
            aoa.push([
                idx + 1,
                formatTglExcel(m.Tanggal || m.Dibuat),
                cariNamaSekutuEkspor(m.IDSekutu),
                m.JenisTransaksi || '-',
                Number(m.Nominal) || 0,
                bersihkanTagSistemExcel(m.Keterangan) || '-'
            ]);
        });
        return list.length > 0 ? buatSheetDariArray2D(aoa) : buatSheetDariDOM('tabel-modal');
    }

    if (tipe === 'dividen_rekap') {
        const list = Array.isArray(rekapDividenCache) ? rekapDividenCache : [];
        if (list.length > 0) {
            const aoa = [
                ['No', 'Penerima / Pemodal', 'Kelompok Alokasi', 'Porsi Efektif', 'Porsi Internal', 'Total Hak Dividen (Rp)', 'Sudah Ditarik (Rp)', 'Sisa Saldo (Rp)', 'Kontribusi Proyek']
            ];
            list.forEach((r, idx) => {
                const isOp = r.id === 'OPERASIONAL_CV';
                const kelompok = isOp
                    ? 'Operasional CV (20%)'
                    : (r.isGanda ? 'Sekutu Pasif (30%) & Aktif (50%)' : (r.kelompok || '-'));
                const totalLaba = Number(r.totalLaba) || 0;
                const totalDitarik = isOp ? 0 : (Number(r.totalDitarik) || 0);
                const sisaSaldo = isOp ? 0 : (r.sisaSaldo !== undefined ? Number(r.sisaSaldo) : Math.max(0, totalLaba - totalDitarik));
                aoa.push([
                    idx + 1,
                    r.nama || '-',
                    kelompok,
                    isOp ? '20.0% (Alokasi Tetap)' : (r.porsiEfektif || '-'),
                    isOp ? '-' : (r.porsiInternal || '-'),
                    totalLaba,
                    isOp ? '-' : totalDitarik,
                    isOp ? '-' : sisaSaldo,
                    (Number(r.jumlahProyek) || 0) + ' Proyek'
                ]);
            });
            return buatSheetDariArray2D(aoa);
        }
        return buatSheetDariDOM('tabel-rekap-dividen');
    }

    if (tipe === 'dividen_rincian') {
        const list = Array.isArray(dataDividenCache) ? dataDividenCache : [];
        if (list.length > 0) {
            const aoa = [
                ['No', 'Periode', 'Sekutu / Penerima', 'Proyek Terkait', 'Jenis Keuntungan', 'Nominal Hak (Rp)', 'Status Pembayaran', 'Keterangan']
            ];
            list.forEach((d, idx) => {
                const namaPenerima = cariNamaSekutuEkspor(d.IDSekutu);
                const proyek = (dataProyekCache || []).find(p => p.ID === d.IDProyek);
                let namaProyek = proyek ? proyek.NamaProyek : '';
                if (!namaProyek && d.Keterangan) {
                    const mP = d.Keterangan.match(/Proyek:\s*([^(\[]+)/i);
                    if (mP) namaProyek = mP[1].trim();
                }
                const periode = `${d.PeriodeBulan || ''} ${d.PeriodeTahun || ''}`.trim() || formatTglExcel(d.Dibuat);
                aoa.push([
                    idx + 1,
                    periode,
                    namaPenerima,
                    namaProyek || '-',
                    d.JenisKeuntungan || '-',
                    Number(d.NominalBagian) || 0,
                    d.StatusPembayaran || '-',
                    bersihkanTagSistemExcel(d.Keterangan) || '-'
                ]);
            });
            return buatSheetDariArray2D(aoa);
        }
        return buatSheetDariDOM('tabel-dividen');
    }

    if (tipe === 'penarikan_dividen') {
        const list = Array.isArray(dataPenarikanDividenCache) ? dataPenarikanDividenCache : [];
        const aoa = [
            ['No', 'Tanggal Penarikan', 'Sekutu Penerima', 'Kelompok Sekutu', 'Proyek Terkait', 'Nominal Ditarik (Rp)', 'Metode Penyaluran', 'Keterangan', 'Status']
        ];
        list.forEach((p, idx) => {
            aoa.push([
                idx + 1,
                formatTglExcel(p.Tanggal || p.Dibuat),
                p.NamaSekutu || cariNamaSekutuEkspor(p.IDSekutu),
                p.JenisSekutu || '-',
                p.NamaProyek || '-',
                Number(p.Nominal) || 0,
                p.MetodePenyaluran || 'Transfer Bank',
                bersihkanTagSistemExcel(p.Keterangan) || '-',
                p.Status || 'Dicairkan'
            ]);
        });
        return list.length > 0 ? buatSheetDariArray2D(aoa) : buatSheetDariDOM('tabel-penarikan-dividen');
    }

    if (tipe === 'pajak') {
        const list = Array.isArray(dataPajakCache) ? dataPajakCache : [];
        const aoa = [
            ['No', 'Jenis Pajak', 'Masa Bulan', 'Masa Tahun', 'Tanggal Bayar', 'Nominal (Rp)', 'Status Pembayaran', 'Keterangan']
        ];
        list.forEach((p, idx) => {
            aoa.push([
                idx + 1,
                p.JenisPajak || '-',
                p.MasaPajakBulan || '-',
                p.MasaPajakTahun || '-',
                formatTglExcel(p.TanggalBayar),
                Number(p.Nominal) || 0,
                p.StatusPembayaran || '-',
                bersihkanTagSistemExcel(p.Keterangan) || '-'
            ]);
        });
        return list.length > 0 ? buatSheetDariArray2D(aoa) : buatSheetDariDOM('tabel-pajak');
    }

    if (tipe === 'user') {
        const list = Array.isArray(dataUserCache) ? dataUserCache : [];
        const aoa = [
            ['No', 'Username', 'Nama Lengkap', 'Role Hak Akses', 'Sekutu Pasif (%)', 'Sekutu Aktif (%)', 'Total Efektif (%)', 'Status']
        ];
        list.forEach((u, idx) => {
            aoa.push([
                idx + 1,
                u.Username || '-',
                u.NamaLengkap || '-',
                u.Role || 'User Biasa',
                u.IsPasif ? (Number(u.PersentasePasif) || 0) : '-',
                u.IsAktif ? (Number(u.PersentaseAktif) || 0) : '-',
                u.TotalEfektif ? Number(u.TotalEfektif) : '-',
                u.Status || 'Aktif'
            ]);
        });
        return list.length > 0 ? buatSheetDariArray2D(aoa) : buatSheetDariDOM('tabel-user');
    }

    if (tipe === 'log_aktivitas') {
        const list = Array.isArray(dataLogAktivitasCache) ? dataLogAktivitasCache : [];
        const aoa = [
            ['No', 'Waktu', 'Username', 'Nama Pengguna', 'Role', 'Modul', 'Aksi', 'Target ID', 'Ringkasan Aktivitas', 'Sumber', 'Status', 'Detail JSON']
        ];
        list.forEach((l, idx) => {
            aoa.push([
                idx + 1,
                l.Waktu || formatTglExcel(l.Dibuat),
                l.Username || '-',
                l.NamaPengguna || '-',
                l.Role || '-',
                l.Modul || '-',
                l.Aksi || '-',
                l.TargetID || '-',
                l.Ringkasan || '-',
                l.Sumber || '-',
                l.Status || '-',
                l.DetailJSON || '-'
            ]);
        });
        return list.length > 0 ? buatSheetDariArray2D(aoa) : buatSheetDariDOM('tabel-log');
    }

    if (tipe === 'proposal') {
        const list = Array.isArray(dataProposalCache) ? dataProposalCache : [];
        const aoa = [
            ['No', 'ID Proposal', 'Tanggal Upload', 'Judul Proposal', 'Kategori', 'Status', 'Nama File', 'Ukuran (KB)', 'Diupload Oleh', 'Keterangan / Ruang Lingkup']
        ];
        list.forEach((p, idx) => {
            const st = String(p.Status || '').trim() === 'Tidak Aktif' ? 'Tidak Aktif' : 'Aktif';
            aoa.push([
                idx + 1,
                p.NoProposal || p.ID || '-',
                formatTglExcel(p.Tanggal || p.Dibuat),
                p.JudulProposal || '-',
                p.Kategori || '-',
                st,
                p.NamaFile || '-',
                p.UkuranByte ? Math.round((Number(p.UkuranByte) / 1024) * 10) / 10 : 0,
                p.DiuploadOleh || '-',
                bersihkanTagSistemExcel(p.Keterangan) || '-'
            ]);
        });
        return list.length > 0 ? buatSheetDariArray2D(aoa) : buatSheetDariDOM('tabel-proposal');
    }

    return null;
}

function unduhFallbackCSV(csvContent, namaFile) {
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', namaFile + '.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

function simpanWorkbookExcel(wb, namaFile) {
    try {
        if (typeof XLSX !== 'undefined' && XLSX.writeFile) {
            XLSX.writeFile(wb, namaFile + '.xlsx');
            tampilToast('File Excel "' + namaFile + '.xlsx" berhasil diunduh', 'sukses');
            kirimLogAktivitasFrontend('Export Excel', 'EKSPOR_EXCEL', 'Mengunduh file Excel ' + namaFile + '.xlsx', { namaFile: namaFile + '.xlsx', format: 'xlsx' });
        } else {
            const firstSheet = wb.SheetNames[0];
            const csv = (typeof XLSX !== 'undefined' && XLSX.utils) ? XLSX.utils.sheet_to_csv(wb.Sheets[firstSheet]) : '';
            unduhFallbackCSV(csv, namaFile);
            tampilToast('File CSV "' + namaFile + '.csv" berhasil diunduh', 'sukses');
            kirimLogAktivitasFrontend('Export Excel', 'EKSPOR_EXCEL', 'Mengunduh file CSV ' + namaFile + '.csv', { namaFile: namaFile + '.csv', format: 'csv' });
        }
    } catch (err) {
        console.error('Gagal export excel:', err);
        tampilToast('Gagal melakukan ekspor: ' + err.message, 'error');
    }
}

function dapatkanTanggalExportLokal() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function dapatkanLabelTanggalEkspor(tipe) {
    const filterMap = {
        operasional: 'filter-bulan-operasional',
        proyek: 'filter-bulan-proyek',
        aruskas: 'filter-bulan-aruskas',
        invoice: 'filter-bulan-invoice',
        modal: 'filter-bulan-modal',
        dividen: 'filter-bulan-dividen',
        dividen_rekap: 'filter-bulan-dividen',
        dividen_rincian: 'filter-bulan-dividen',
        penarikan_dividen: 'filter-bulan-penarikan',
        pajak: 'filter-bulan-pajak'
    };
    const filterId = filterMap[tipe];
    if (filterId) {
        const el = document.getElementById(filterId);
        const val = el ? String(el.value || '').trim() : '';
        if (val) {
            return val.replace(/[^a-zA-Z0-9_-]/g, '-');
        }
    }
    return dapatkanTanggalExportLokal();
}

async function eksporExcelMenu(tipe) {
    try {
        tampilToast('Menyiapkan data ekspor Excel...', 'info');
        const labelTgl = dapatkanLabelTanggalEkspor(tipe);

        if (typeof XLSX === 'undefined') {
            tampilToast('Memuat komponen Excel SheetJS...', 'info');
            await new Promise((resolve) => {
                const s = document.createElement('script');
                s.src = 'https:' + '/' + '/cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
                s.onload = resolve;
                s.onerror = resolve;
                document.head.appendChild(s);
            });
        }

        const wb = (typeof XLSX !== 'undefined' && XLSX.utils) ? XLSX.utils.book_new() : { SheetNames: [], Sheets: {} };

        if (tipe === 'master_semua') {
            const kebutuhan = [
                'proyek', 'proposal', 'aruskas', 'operasional', 'invoice', 'aset', 'persediaan',
                'sekutupasif', 'sekutuaktif', 'modal', 'dividen', 'penarikan_dividen', 'pajak'
            ];
            if (typeof isAdmin === 'function' && isAdmin()) kebutuhan.push('user');
            await pastikanDataEksporTersedia(kebutuhan);

            let sheetsAdded = 0;
            const daftarModul = [
                { tipe: 'proyek', name: 'Data Proyek' },
                { tipe: 'proposal', name: 'Proposal Penawaran' },
                { tipe: 'aruskas', name: 'Buku Arus Kas' },
                { tipe: 'operasional', name: 'Pengeluaran Operasional' },
                { tipe: 'invoice', name: 'Invoice' },
                { tipe: 'aset', name: 'Aset & Inventaris' },
                { tipe: 'persediaan', name: 'Persediaan Barang' },
                { tipe: 'sekutupasif', name: 'Sekutu Pasif (30%)' },
                { tipe: 'sekutuaktif', name: 'Sekutu Aktif (50%)' },
                { tipe: 'modal', name: 'Pencatatan Modal' },
                { tipe: 'dividen_rekap', name: 'Rekap Dividen' },
                { tipe: 'dividen_rincian', name: 'Rincian Dividen' },
                { tipe: 'penarikan_dividen', name: 'Penarikan Dividen' },
                { tipe: 'pajak', name: 'Kewajiban Pajak' }
            ];
            if (typeof isAdmin === 'function' && isAdmin()) {
                daftarModul.push({ tipe: 'user', name: 'Data User' });
            }

            daftarModul.forEach(m => {
                const ws = bangunSheetEkspor(m.tipe);
                if (ws) {
                    XLSX.utils.book_append_sheet(wb, ws, m.name.substring(0, 31));
                    sheetsAdded++;
                }
            });

            if (sheetsAdded === 0) {
                tampilToast('Tidak ada data untuk diekspor', 'error');
                return;
            }
            simpanWorkbookExcel(wb, 'Master_Laporan_' + labelTgl);
            return;
        }

        if (tipe === 'dividen' || tipe === 'dividen_rekap') {
            await pastikanDataEksporTersedia(['dividen', 'proyek', 'sekutu']);
            const wsRekap = bangunSheetEkspor('dividen_rekap');
            const wsRincian = tipe === 'dividen' ? bangunSheetEkspor('dividen_rincian') : null;
            if (wsRekap) XLSX.utils.book_append_sheet(wb, wsRekap, 'Rekapitulasi Dividen');
            if (wsRincian) XLSX.utils.book_append_sheet(wb, wsRincian, 'Rincian Dividen');

            if (!wsRekap && !wsRincian) {
                tampilToast('Data dividen tidak tersedia', 'error');
                return;
            }
            simpanWorkbookExcel(wb, (tipe === 'dividen_rekap' ? 'Rekap_Dividen_' : 'Pembagian_Dividen_') + labelTgl);
            return;
        }

        if (tipe === 'dividen_rincian') {
            await pastikanDataEksporTersedia(['dividen', 'proyek', 'sekutu']);
            const wsRincian = bangunSheetEkspor('dividen_rincian');
            if (!wsRincian) { tampilToast('Data rincian dividen tidak tersedia', 'error'); return; }
            XLSX.utils.book_append_sheet(wb, wsRincian, 'Rincian Dividen');
            simpanWorkbookExcel(wb, 'Rincian_Dividen_' + labelTgl);
            return;
        }

        const metaEkspor = {
            proyek: { sheet: 'Data Proyek', file: 'Data_Proyek_' },
            belanja_proyek: {
                sheet: 'Belanja Proyek',
                file: 'Belanja_Proyek_' + (proyekTerpilih && proyekTerpilih.NamaProyek ? proyekTerpilih.NamaProyek.replace(/[^a-zA-Z0-9_-]/g, '_') + '_' : '')
            },
            aruskas: { sheet: 'Arus Kas', file: 'Buku_Arus_Kas_' },
            operasional: { sheet: 'Pengeluaran Operasional', file: 'Pengeluaran_Operasional_' },
            invoice: { sheet: 'Invoice', file: 'Invoice_Tagihan_' },
            aset: { sheet: 'Aset & Inventaris', file: 'Daftar_Aset_' },
            persediaan: { sheet: 'Persediaan Barang', file: 'Persediaan_Barang_' },
            sekutupasif: { sheet: 'Sekutu Pasif (30%)', file: 'Sekutu_Pasif_' },
            sekutuaktif: { sheet: 'Sekutu Aktif (50%)', file: 'Sekutu_Aktif_' },
            modal: { sheet: 'Catatan Modal', file: 'Pencatatan_Modal_' },
            penarikan_dividen: { sheet: 'Riwayat Penarikan', file: 'Riwayat_Penarikan_Dividen_' },
            pajak: { sheet: 'Kewajiban Pajak', file: 'Kewajiban_Pajak_' },
            user: { sheet: 'Data User', file: 'Control_User_' },
            log_aktivitas: { sheet: 'Log Aktivitas', file: 'Log_Aktivitas_' },
            proposal: { sheet: 'Proposal Penawaran', file: 'Daftar_Proposal_Penawaran_' }
        };

        if (metaEkspor[tipe]) {
            await pastikanDataEksporTersedia([tipe]);
            const ws = bangunSheetEkspor(tipe);
            if (!ws) {
                tampilToast('Data ' + metaEkspor[tipe].sheet.toLowerCase() + ' tidak tersedia', 'error');
                return;
            }
            XLSX.utils.book_append_sheet(wb, ws, metaEkspor[tipe].sheet.substring(0, 31));
            simpanWorkbookExcel(wb, metaEkspor[tipe].file + labelTgl);
            return;
        }

        // Generic fallback by tabelId
        const wsDefault = buatSheetDariDOM(tipe);
        if (wsDefault) {
            XLSX.utils.book_append_sheet(wb, wsDefault, 'Data');
            simpanWorkbookExcel(wb, tipe.replace(/[^a-zA-Z0-9_-]/g, '_') + '_' + labelTgl);
        } else {
            tampilToast('Tipe ekspor "' + tipe + '" tidak dikenali', 'error');
        }
    } catch (e) {
        console.error('Error saat ekspor excel:', e);
        tampilToast('Gagal melakukan ekspor: ' + e.message, 'error');
    }
}
// ===== AKHIR BLOK: SISTEM_PAGING_DAN_EKSPOR_EXCEL =====
