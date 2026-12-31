// ===== BLOK: M17_AI (ANALISA & LAPORAN KEUANGAN GEMINI AI - ADMIN ONLY) =====
const AI_ALLOWED_MODELS = ['auto'];
const AI_DEFAULT_MODEL = 'auto';
const AI_MODELS_CACHE_KEY = 'gemini_models_list_v1';

function isValidGeminiModelName_(name) {
  const s = String(name || '').trim();
  if (!s) return false;
  return AI_ALLOWED_MODELS.includes(s) || /^gemini-[a-z0-9._-]+$/i.test(s);
}

function cariDaftarModelGeminiTersediaCached_(apiKey) {
  if (!apiKey) return [];
  const cache = CacheService.getScriptCache();
  try {
    const cached = cache.get(AI_MODELS_CACHE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {}
  const daftar = cariDaftarModelGeminiTersedia_(apiKey);
  if (daftar.length > 0) {
    try { cache.put(AI_MODELS_CACHE_KEY, JSON.stringify(daftar), 300); } catch (e) {}
  }
  return daftar;
}

function maskApiKey_(key) {
  const s = String(key || '').trim();
  if (!s) return '';
  if (s.length <= 8) return '••••••••';
  return s.slice(0, 4) + '••••••••••••' + s.slice(-4);
}

function parseDaftarApiKey_(raw) {
  const parts = String(raw || '').split(/[\r\n,;]+/).map(s => s.trim()).filter(Boolean);
  const uniq = [];
  parts.forEach(k => {
    if (!uniq.includes(k)) uniq.push(k);
  });
  return uniq;
}

function getDaftarApiKey_(props) {
  const p = props || PropertiesService.getScriptProperties();
  const rawMulti = (p.getProperty('GEMINI_API_KEYS') || '').trim();
  const rawSingle = (p.getProperty('GEMINI_API_KEY') || '').trim();
  let keys = [];
  if (rawMulti) {
    try {
      const parsed = JSON.parse(rawMulti);
      if (Array.isArray(parsed)) keys = parsed.map(x => String(x || '').trim()).filter(Boolean);
    } catch (e) {
      keys = parseDaftarApiKey_(rawMulti);
    }
  }
  if (rawSingle && !keys.includes(rawSingle)) {
    keys.unshift(rawSingle);
  }
  return keys;
}

function getStatusKonfigurasiAI(token) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);

    const props = PropertiesService.getScriptProperties();
    const keys = getDaftarApiKey_(props);
    const savedModel = (props.getProperty('GEMINI_MODEL') || AI_DEFAULT_MODEL).trim();
    let availableModels = [];
    for (let i = 0; i < keys.length; i++) {
      availableModels = cariDaftarModelGeminiTersediaCached_(keys[i]);
      if (availableModels.length > 0) break;
    }
    let model = isValidGeminiModelName_(savedModel) ? savedModel : AI_DEFAULT_MODEL;
    if (model !== 'auto' && availableModels.length > 0 && !availableModels.includes(model)) {
      model = 'auto';
      try { props.setProperty('GEMINI_MODEL', 'auto'); } catch (e) {}
    }

    return {
      configured: keys.length > 0,
      keyCount: keys.length,
      maskedKey: keys.map(maskApiKey_).join(', '),
      model: model,
      availableModels: availableModels
    };
  });
}

function simpanKonfigurasiAI(token, data) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);

    const props = PropertiesService.getScriptProperties();
    const payload = data || {};

    if (payload.hapusKey === true) {
      props.deleteProperty('GEMINI_API_KEY');
      props.deleteProperty('GEMINI_API_KEYS');
    } else if (payload.apiKey !== undefined && payload.apiKey !== null) {
      const newKeys = parseDaftarApiKey_(payload.apiKey);
      if (newKeys.length > 0) {
        const invalid = newKeys.find(k => k.length < 15);
        if (invalid) {
          throw new Error('Salah satu format Gemini API Key tidak valid. Pastikan Anda menyalin API Key lengkap dari Google AI Studio.');
        }
        props.setProperty('GEMINI_API_KEYS', JSON.stringify(newKeys));
        props.setProperty('GEMINI_API_KEY', newKeys[0]);
      }
    }

    if (payload.model) {
      const cleanModel = String(payload.model).trim();
      if (!isValidGeminiModelName_(cleanModel)) {
        throw new Error('Model Gemini tidak didukung.');
      }
      props.setProperty('GEMINI_MODEL', cleanModel);
    }

    try {
      const cache = CacheService.getScriptCache();
      cache.remove(AI_MODELS_CACHE_KEY);
      cache.remove(AI_QUOTA_COOLDOWN_CACHE_KEY);
    } catch (e) {}

    const updatedKeys = getDaftarApiKey_(props);
    let availableModels = [];
    for (let i = 0; i < updatedKeys.length; i++) {
      availableModels = cariDaftarModelGeminiTersediaCached_(updatedKeys[i]);
      if (availableModels.length > 0) break;
    }
    const updatedModel = (props.getProperty('GEMINI_MODEL') || AI_DEFAULT_MODEL).trim();
    let finalModel = isValidGeminiModelName_(updatedModel) ? updatedModel : AI_DEFAULT_MODEL;
    if (finalModel !== 'auto' && availableModels.length > 0 && !availableModels.includes(finalModel)) {
      finalModel = 'auto';
      try { props.setProperty('GEMINI_MODEL', 'auto'); } catch (e) {}
    }

    catatLogAktivitas_({
      modul: 'Analisa AI',
      aksi: 'AI_CONFIG',
      targetId: finalModel,
      ringkasan: payload.hapusKey === true
        ? 'Menghapus Gemini API Key dari konfigurasi server'
        : `Memperbarui konfigurasi Gemini API (Model: ${finalModel}, Jumlah API Key: ${updatedKeys.length})`,
      detail: { model: finalModel, keyCount: updatedKeys.length, hapusKey: !!payload.hapusKey, keyDiperbarui: !!(payload.apiKey && String(payload.apiKey).trim()) },
      sumber: 'Backend',
      status: 'Berhasil'
    });

    return {
      configured: updatedKeys.length > 0,
      keyCount: updatedKeys.length,
      maskedKey: updatedKeys.map(maskApiKey_).join(', '),
      model: finalModel,
      availableModels: availableModels
    };
  });
}

function hitungRentangPeriodeAI_(filter) {
  const tz = Session.getScriptTimeZone() || 'Asia/Jakarta';
  const now = new Date();
  const f = filter || {};
  const periode = String(f.periode || 'semua');

  const pad2 = n => String(n).padStart(2, '0');
  const fmt = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

  if (periode === 'bulan_ini') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    const blnLabel = Utilities.formatDate(now, tz, 'MMMM yyyy');
    return { startStr: fmt(start), endStr: fmt(end), periodeLabel: `Bulan Ini (${blnLabel})` };
  }

  if (periode === 'kuartal_ini') {
    const q = Math.floor(now.getMonth() / 3);
    const start = new Date(now.getFullYear(), q * 3, 1);
    const end = new Date(now.getFullYear(), q * 3 + 3, 0);
    return { startStr: fmt(start), endStr: fmt(end), periodeLabel: `Kuartal ${q + 1} Tahun ${now.getFullYear()}` };
  }

  if (periode === 'tahun_ini') {
    const startStr = `${now.getFullYear()}-01-01`;
    const endStr = `${now.getFullYear()}-12-31`;
    return { startStr, endStr, periodeLabel: `Tahun ${now.getFullYear()}` };
  }

  if (periode === 'custom') {
    const s = formatTglISO_(f.tglMulai);
    const e = formatTglISO_(f.tglSelesai);
    if (!s && !e) {
      return { startStr: '', endStr: '', periodeLabel: 'Semua Periode' };
    }
    const label = `${s || 'Awal'} s/d ${e || 'Sekarang'}`;
    return { startStr: s, endStr: e, periodeLabel: `Periode Kustom (${label})` };
  }

  return { startStr: '', endStr: '', periodeLabel: 'Semua Periode (Keseluruhan)' };
}

function masukRentangTanggalAI_(tglRaw, startStr, endStr) {
  if (!startStr && !endStr) return true;
  const iso = formatTglISO_(tglRaw);
  if (!iso) return false;
  if (startStr && iso < startStr) return false;
  if (endStr && iso > endStr) return false;
  return true;
}

function kumpulkanKonteksKeuangan_(filter) {
  const { startStr, endStr, periodeLabel } = hitungRentangPeriodeAI_(filter);

  const web = bacaSheet_('PengaturanWeb') || [];
  const arusKas = bacaSheet_('ArusKas') || [];
  const proyek = bacaSheet_('DataProyek') || [];
  const belanjaProyek = bacaSheet_('DataBelanjaProyek') || [];
  const modal = bacaSheet_('PencatatanModal') || [];
  const pajak = bacaSheet_('DataPajak') || [];
  const invoice = bacaSheet_('DataInvoice') || [];
  const dividen = bacaSheet_('PembagianKeuntungan') || [];
  const aset = bacaSheet_('DataAset') || [];
  const persediaan = bacaSheet_('DataPersediaan') || [];

  const profilRow = web.length > 0 ? web[0] : {};
  const namaCV = profilRow.NamaPerusahaan || 'CV Bhaskara Solusindo Utama';

  // 1. Arus Kas keseluruhan (untuk saldo kas riil saat ini) & dalam periode
  let saldoMasukAll = 0;
  let saldoKeluarAll = 0;
  let totalMasuk = 0;
  let totalKeluar = 0;
  let bebanOperasional = 0;
  const perKategoriMasuk = {};
  const perKategoriKeluar = {};
  const trenBulananMap = {};

  arusKas.forEach(k => {
    const nom = Number(k.Nominal) || 0;
    const j = String(k.JenisArusKas || '').toLowerCase();
    const kt = String(k.KategoriTransaksi || '');
    const ktLow = kt.toLowerCase();
    const itemLow = String(k.KategoriItem || '').toLowerCase();
    const ketLow = String(k.Keterangan || '').toLowerCase();

    const isMasuk = j.includes('masuk') || ktLow.includes('pendapatan') || ktLow.includes('penerimaan');
    if (isMasuk) saldoMasukAll += nom;
    else saldoKeluarAll += nom;

    const tglRef = k.Tanggal || k.Dibuat;
    if (!masukRentangTanggalAI_(tglRef, startStr, endStr)) return;

    const katLabel = kt || 'Lain-lain';
    const tglIso = formatTglISO_(tglRef);
    const blnKey = tglIso ? tglIso.slice(0, 7) : 'Lainnya';
    if (!trenBulananMap[blnKey]) trenBulananMap[blnKey] = { bulan: blnKey, masuk: 0, keluar: 0 };

    if (isMasuk) {
      totalMasuk += nom;
      perKategoriMasuk[katLabel] = (perKategoriMasuk[katLabel] || 0) + nom;
      trenBulananMap[blnKey].masuk += nom;
    } else {
      totalKeluar += nom;
      perKategoriKeluar[katLabel] = (perKategoriKeluar[katLabel] || 0) + nom;
      trenBulananMap[blnKey].keluar += nom;

      // Hitung beban operasional CV murni sesuai aturan Keuangan.js
      const isBelanjaProyek = k.IDProyek || ktLow.includes('belanja proyek') || ketLow.includes('[belanja:') || ketLow.includes('[proyek:');
      const isPersediaan = ktLow.includes('persediaan') || itemLow.includes('persediaan') || ketLow.includes('[persediaan:');
      const isAset = ktLow.includes('aset') || itemLow.includes('aset') || ketLow.includes('[aset:');
      const isPajak = ktLow.includes('pajak') || ktLow.includes('legalitas') || itemLow.includes('pajak') || ketLow.includes('[pajak:');
      const isDividenModal = ktLow.includes('modal') || ktLow.includes('dividen') || itemLow.includes('dividen') || ketLow.includes('[penarikan_dividen:');

      if (!(isBelanjaProyek || isPersediaan || isAset || isPajak || isDividenModal)) {
        const isOps = ktLow.includes('operasional') || ktLow.includes('administrasi') || ktLow.includes('kantor') ||
          ktLow.includes('lain-lain') || j.includes('keluar') || j.includes('biaya');
        if (isOps) bebanOperasional += nom;
      }
    }
  });

  const saldoKasKeseluruhan = saldoMasukAll - saldoKeluarAll;
  const arusKasBersih = totalMasuk - totalKeluar;
  const trenBulanan = Object.keys(trenBulananMap)
    .sort()
    .slice(-12)
    .map(b => ({
      bulan: b,
      masuk: trenBulananMap[b].masuk,
      keluar: trenBulananMap[b].keluar,
      bersih: trenBulananMap[b].masuk - trenBulananMap[b].keluar
    }));

  // 2. Belanja Proyek per IDProyek
  const belanjaPerProyek = {};
  belanjaProyek.forEach(b => {
    if (!b.IDProyek) return;
    const nom = Number(b.Nominal) || 0;
    belanjaPerProyek[b.IDProyek] = (belanjaPerProyek[b.IDProyek] || 0) + nom;
  });

  // 3. Evaluasi Proyek & Laba Rugi (sesuai Master.js)
  const statusCounts = { Perencanaan: 0, Berjalan: 0, Selesai: 0, Lunas: 0, Dibatalkan: 0 };
  let totalNilaiKontrakLunas = 0;
  let totalBelanjaProyekLunas = 0;
  let totalLabaProyekLunas = 0;
  let totalNilaiKontrakAktif = 0;
  const daftarRingkasProyek = [];
  const proyekRisiko = [];

  proyek.forEach(p => {
    const st = p.Status || 'Perencanaan';
    statusCounts[st] = (statusCounts[st] || 0) + 1;
    if (st === 'Dibatalkan') return;

    const kontrak = Number(p.NilaiKontrak) || 0;
    const belanja = Number(belanjaPerProyek[p.ID]) || 0;
    const laba = kontrak - belanja;
    const marginPersen = kontrak > 0 ? Number(((laba / kontrak) * 100).toFixed(2)) : 0;

    if (st === 'Lunas') {
      totalNilaiKontrakLunas += kontrak;
      totalBelanjaProyekLunas += belanja;
      totalLabaProyekLunas += Math.max(0, laba);
    } else {
      totalNilaiKontrakAktif += kontrak;
    }

    const itemP = {
      nama: p.NamaProyek,
      klien: p.Klien || '-',
      status: st,
      nilaiKontrak: kontrak,
      totalBelanja: belanja,
      laba: laba,
      marginPersen: marginPersen
    };
    daftarRingkasProyek.push(itemP);

    if (kontrak > 0 && marginPersen < 15) {
      proyekRisiko.push(itemP);
    }
  });

  daftarRingkasProyek.sort((a, b) => b.nilaiKontrak - a.nilaiKontrak);

  // 4. Pajak 11%
  let totalPajak11 = 0;
  let pajakSudahBayar = 0;
  let pajakBelumBayar = 0;
  let countPajakBelumBayar = 0;
  pajak.forEach(pj => {
    const nom = Number(pj.Nominal) || 0;
    totalPajak11 += nom;
    const st = String(pj.StatusPembayaran || '').toLowerCase();
    if (st.includes('lunas') || st.includes('sudah')) {
      pajakSudahBayar += nom;
    } else {
      pajakBelumBayar += nom;
      countPajakBelumBayar++;
    }
  });

  const labaKotorProyekLunas = totalNilaiKontrakLunas - totalBelanjaProyekLunas;
  const labaBersihProyekSetelahPajak = Math.max(0, totalLabaProyekLunas - totalPajak11);
  const labaBersihOperasional = labaKotorProyekLunas - bebanOperasional - totalPajak11;

  // 5. Piutang & Invoice
  let countBelumLunas = 0;
  let totalPiutangBelumLunas = 0;
  const daftarInvoiceBelumLunas = [];
  invoice.forEach(inv => {
    const st = String(inv.Status || '').toLowerCase();
    if (st === 'lunas' || st === 'dibatalkan') return;
    const nom = Number(inv.TotalTagihan) || 0;
    countBelumLunas++;
    totalPiutangBelumLunas += nom;
    daftarInvoiceBelumLunas.push({
      noInvoice: inv.NoInvoice,
      kepada: inv.Kepada,
      tanggal: formatTglISO_(inv.Tanggal || inv.Dibuat),
      status: inv.Status,
      totalTagihan: nom
    });
  });

  // 6. Aset & Persediaan
  let totalNilaiAset = 0;
  const asetPerKategori = {};
  aset.forEach(a => {
    const h = Number(a.HargaPerolehan) || 0;
    totalNilaiAset += h;
    const kat = a.KategoriAset || 'Lain-lain';
    asetPerKategori[kat] = (asetPerKategori[kat] || 0) + h;
  });

  let totalNilaiPersediaan = 0;
  persediaan.forEach(pr => {
    totalNilaiPersediaan += Number(pr.TotalNilai) || 0;
  });

  // 7. Modal & Dividen
  let totalSetoranModal = 0;
  let totalPenarikanModal = 0;
  modal.forEach(m => {
    const nom = Number(m.Nominal) || 0;
    if (m.JenisTransaksi === 'Setoran Modal') totalSetoranModal += nom;
    else totalPenarikanModal += nom;
  });
  const modalBersih = totalSetoranModal - totalPenarikanModal;

  let totalDividen = 0;
  let dividenBelumCair = 0;
  dividen.forEach(d => {
    const nom = Number(d.NominalBagian) || 0;
    totalDividen += nom;
    const st = String(d.StatusPembayaran || '').toLowerCase();
    if (!st.includes('lunas') && !st.includes('cair') && !st.includes('sudah')) {
      dividenBelumCair += nom;
    }
  });

  const konteksObj = {
    profilCV: { namaPerusahaan: namaCV, periodeAnalisis: periodeLabel },
    arusKas: {
      periode: periodeLabel,
      totalMasuk,
      totalKeluar,
      arusKasBersih,
      saldoKasKeseluruhan,
      perKategoriMasuk,
      perKategoriKeluar,
      trenBulanan
    },
    labaRugi: {
      totalNilaiKontrakLunas,
      totalBelanjaProyekLunas,
      labaKotorProyekLunas,
      bebanOperasionalPeriode: bebanOperasional,
      totalPajak11,
      pajakSudahBayar,
      pajakBelumBayar,
      countPajakBelumBayar,
      labaBersihProyekSetelahPajak,
      labaBersihOperasional
    },
    proyek: {
      totalProyekAktifDanSelesai: proyek.length - (statusCounts.Dibatalkan || 0),
      statusCounts,
      totalNilaiKontrakAktifBelumLunas: totalNilaiKontrakAktif,
      proyekTerbesarTop15: daftarRingkasProyek.slice(0, 15),
      proyekMarginRendahAtauRugi: proyekRisiko.slice(0, 10)
    },
    invoice: {
      countBelumLunas,
      totalPiutangBelumLunas,
      daftarBelumLunasTop10: daftarInvoiceBelumLunas.slice(0, 10)
    },
    asetDanPersediaan: {
      jumlahAset: aset.length,
      totalNilaiAset,
      asetPerKategori,
      jumlahPersediaan: persediaan.length,
      totalNilaiPersediaan
    },
    modalDanDividen: {
      totalSetoranModal,
      totalPenarikanModal,
      modalBersih,
      totalDividenTercatat: totalDividen,
      dividenBelumCair
    }
  };

  const angkaRingkasan = {
    saldoKasKeseluruhan,
    totalMasuk,
    totalKeluar,
    arusKasBersih,
    labaBersihProyekSetelahPajak,
    totalNilaiAset,
    totalNilaiPersediaan,
    totalAsetDanPersediaan: totalNilaiAset + totalNilaiPersediaan,
    pajakBelumBayar,
    totalPiutangBelumLunas
  };

  return { konteksObj, angkaRingkasan, periodeLabel };
}

function cariDaftarModelGeminiTersedia_(apiKey) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`;
  const res = UrlFetchApp.fetch(url, { method: 'get', muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) return [];

  let parsed = null;
  try {
    parsed = JSON.parse(res.getContentText() || '{}');
  } catch (e) {
    return [];
  }

  const list = Array.isArray(parsed && parsed.models) ? parsed.models : [];
  const kandidat = list
    .filter(m => {
      const methods = Array.isArray(m.supportedGenerationMethods) ? m.supportedGenerationMethods : [];
      const rawName = String(m.name || '').replace(/^models\//, '');
      const low = rawName.toLowerCase();
      return methods.includes('generateContent') &&
        low.includes('gemini') &&
        !/embedding|vision|aqa|tts|image|audio|live|robotics/i.test(low);
    })
    .map(m => String(m.name || '').replace(/^models\//, ''));

  if (kandidat.length === 0) return [];

  // Urutkan: non-lite flash terbaru dulu, lalu model gemini lainnya (versi menurun)
  const flashNonLite = kandidat
    .filter(n => n.toLowerCase().includes('flash') && !n.toLowerCase().includes('lite'))
    .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
  const lainnya = kandidat
    .filter(n => !flashNonLite.includes(n))
    .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));

  return flashNonLite.concat(lainnya);
}

function cariModelGeminiTersedia_(apiKey) {
  const daftar = cariDaftarModelGeminiTersedia_(apiKey);
  return daftar.length > 0 ? daftar[0] : '';
}

const AI_QUOTA_COOLDOWN_CACHE_KEY = 'gemini_quota_cooldown_v1';

function getModelCooldownMap_() {
  const now = Date.now();
  try {
    const raw = CacheService.getScriptCache().get(AI_QUOTA_COOLDOWN_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    const clean = {};
    for (let k in parsed) {
      if (Number(parsed[k]) > now) clean[k] = Number(parsed[k]);
    }
    return clean;
  } catch (e) {
    return {};
  }
}

function tandaiModelKuotaHabis_(modelName, errBodyText) {
  if (!modelName) return;
  const map = getModelCooldownMap_();
  let waitSec = 120;
  const txt = String(errBodyText || '');
  const mSec = txt.match(/retry in\s+(\d+(?:\.\d+)?)s/i) || txt.match(/"retryDelay"\s*:\s*"(\d+)s"/i);
  if (mSec) {
    waitSec = Math.max(30, Math.min(600, Math.ceil(Number(mSec[1]))));
  } else if (/per\s*day|daily|limit:\s*0/i.test(txt)) {
    waitSec = 600;
  }
  map[modelName] = Date.now() + (waitSec * 1000);
  try {
    CacheService.getScriptCache().put(AI_QUOTA_COOLDOWN_CACHE_KEY, JSON.stringify(map), 600);
  } catch (e) {}
}

function urutkanModelBerdasarkanKuota_(daftarModel) {
  const list = Array.isArray(daftarModel) ? daftarModel.slice() : [];
  if (list.length <= 1) return list;
  const map = getModelCooldownMap_();
  const now = Date.now();
  const siap = list.filter(m => !(map[m] && map[m] > now));
  const cooldown = list
    .filter(m => map[m] && map[m] > now)
    .sort((a, b) => (map[a] || 0) - (map[b] || 0));
  return siap.concat(cooldown);
}

function panggilGeminiAPI_(systemPrompt, contents, options) {
  const props = PropertiesService.getScriptProperties();
  const apiKeys = getDaftarApiKey_(props);
  if (apiKeys.length === 0) {
    throw new Error('Gemini API Key belum dikonfigurasi. Klik tombol "Pengaturan Gemini API" untuk memasukkan API Key.');
  }

  const savedSetting = (props.getProperty('GEMINI_MODEL') || AI_DEFAULT_MODEL).trim();
  const requestedModel = isValidGeminiModelName_(savedSetting) ? savedSetting : AI_DEFAULT_MODEL;

  const opts = options || {};
  const payloadObj = {
    systemInstruction: {
      parts: [{ text: String(systemPrompt || '') }]
    },
    contents: contents,
    generationConfig: {
      temperature: opts.temperature !== undefined ? opts.temperature : 0.3,
      maxOutputTokens: opts.maxOutputTokens || 16384
    }
  };

  const kirimRequest = (targetKey, targetModel, reqContents) => {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(targetModel)}:generateContent?key=${encodeURIComponent(targetKey)}`;
    const body = Object.assign({}, payloadObj, { contents: reqContents || payloadObj.contents });
    return UrlFetchApp.fetch(url, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify(body),
      muteHttpExceptions: true
    });
  };

  // Kumpulkan daftar model kompatibel dari key pertama yang aktif
  let daftarModelKompatibel = [];
  for (let i = 0; i < apiKeys.length; i++) {
    daftarModelKompatibel = cariDaftarModelGeminiTersediaCached_(apiKeys[i]);
    if (daftarModelKompatibel.length > 0) break;
  }
  if (daftarModelKompatibel.length === 0) {
    daftarModelKompatibel = ['gemini-2.5-flash'];
  }

  const modelCandidates = requestedModel === 'auto'
    ? daftarModelKompatibel
    : [requestedModel].concat(daftarModelKompatibel.filter(m => m !== requestedModel));

  // Susun antrean pasangan (apiKey, model) dengan prioritas kombinasi yang tidak sedang cooldown kuota
  const cooldownMap = getModelCooldownMap_();
  const now = Date.now();
  const siapPairs = [];
  const cooldownPairs = [];

  for (let mIdx = 0; mIdx < modelCandidates.length; mIdx++) {
    const mName = modelCandidates[mIdx];
    for (let kIdx = 0; kIdx < apiKeys.length; kIdx++) {
      const cdAll = cooldownMap['k' + kIdx + ':ALL'] || 0;
      const cdPair = cooldownMap['k' + kIdx + ':' + mName] || 0;
      const maxCd = Math.max(cdAll, cdPair);
      const pair = { keyIdx: kIdx, apiKey: apiKeys[kIdx], model: mName, cdUntil: maxCd };
      if (maxCd > now) {
        cooldownPairs.push(pair);
      } else {
        siapPairs.push(pair);
      }
    }
  }
  cooldownPairs.sort((a, b) => a.cdUntil - b.cdUntil);
  const antreanPairs = siapPairs.concat(cooldownPairs).slice(0, Math.max(4, Math.min(8, apiKeys.length * 3)));

  let activeKey = antreanPairs[0].apiKey;
  let model = antreanPairs[0].model;
  let res = null;
  let code = 0;
  let bodyText = '';

  const isRetryableFailover = c => c === 429 || c === 404 || c === 400 || c === 401 || c === 403 || [500, 502, 503, 504].includes(c);

  for (let pIdx = 0; pIdx < antreanPairs.length; pIdx++) {
    const pair = antreanPairs[pIdx];
    activeKey = pair.apiKey;
    model = pair.model;
    res = kirimRequest(activeKey, model);
    code = res.getResponseCode();
    bodyText = res.getContentText() || '';

    if (code === 200) {
      if (savedSetting !== model && savedSetting !== 'auto' && pIdx === 0) {
        try { props.setProperty('GEMINI_MODEL', model); } catch (e) { }
      }
      break;
    }

    if (code === 429) {
      tandaiModelKuotaHabis_('k' + pair.keyIdx + ':' + model, bodyText);
    } else if (code === 401 || code === 403) {
      tandaiModelKuotaHabis_('k' + pair.keyIdx + ':ALL', 'limit: 0');
    }

    if (!isRetryableFailover(code)) break;
  }

  let parsed = null;
  try {
    parsed = JSON.parse(bodyText);
  } catch (e) { }

  if (code !== 200) {
    const apiErrMsg = (parsed && parsed.error && parsed.error.message) ? parsed.error.message : bodyText.slice(0, 200);
    if (code === 400 || code === 401 || code === 403) {
      throw new Error(`Gemini API Key tidak valid atau akses ditolak (HTTP ${code}). Periksa kembali daftar API Key Anda di Pengaturan Gemini API. Detail: ${apiErrMsg}`);
    }
    if (code === 429) {
      throw new Error(`Batas kuota / rate limit Gemini API tercapai pada ${apiKeys.length} API Key yang dicoba (HTTP 429). Mohon tunggu beberapa saat atau tambahkan API Key cadangan lainnya.`);
    }
    if (code === 503) {
      throw new Error('Server model Gemini sedang sibuk sementara akibat lonjakan trafik (HTTP 503). Silakan klik Generate / Kirim ulang beberapa detik lagi.');
    }
    throw new Error(`Gagal menghubungi Gemini API (HTTP ${code}): ${apiErrMsg}`);
  }

  const extractTextAndReason = parsedObj => {
    const cands = parsedObj && parsedObj.candidates;
    if (!cands || cands.length === 0 || !cands[0].content || !cands[0].content.parts) {
      return { text: '', finishReason: '' };
    }
    const text = cands[0].content.parts
      .filter(p => p && p.thought !== true && typeof p.text === 'string')
      .map(p => p.text)
      .join('\n')
      .trim();
    return { text, finishReason: String(cands[0].finishReason || '') };
  };

  const firstOut = extractTextAndReason(parsed);
  if (!firstOut.text) {
    const hasAnyCandidate = parsed && parsed.candidates && parsed.candidates.length > 0;
    if (!hasAnyCandidate) {
      throw new Error('Gemini API tidak mengembalikan isi jawaban. Silakan coba ulangi permintaan Anda.');
    }
    throw new Error('Respon AI kosong. Silakan coba lagi.');
  }

  let finalText = firstOut.text;

  // Jika masih terpotong karena batas token (MAX_TOKENS), lanjutkan otomatis 1x memakai key & model yang sama
  if (firstOut.finishReason === 'MAX_TOKENS') {
    try {
      const contContents = (Array.isArray(contents) ? contents.slice() : []).concat([
        { role: 'model', parts: [{ text: finalText }] },
        { role: 'user', parts: [{ text: 'Lanjutkan tepat dari bagian terakhir yang terpotong tanpa mengulang bagian sebelumnya.' }] }
      ]);
      const contRes = kirimRequest(activeKey, model, contContents);
      if (contRes.getResponseCode() === 200) {
        const contParsed = JSON.parse(contRes.getContentText() || '{}');
        const contOut = extractTextAndReason(contParsed);
        if (contOut.text) {
          finalText = finalText + '\n' + contOut.text;
        }
      }
    } catch (errCont) {
      console.error('Gagal melanjutkan output terpotong:', errCont);
    }
  }

  return { text: finalText.trim(), modelUsed: model };
}

function buatLaporanAnalisaAI(token, params) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);

    const p = params || {};
    const fokus = String(p.fokus || 'lengkap');
    const { konteksObj, angkaRingkasan, periodeLabel } = kumpulkanKonteksKeuangan_(p);

    let instruksiFokus = 'Buat laporan keuangan lengkap dan menyeluruh mencakup semua aspek.';
    if (fokus === 'aruskas') {
      instruksiFokus = 'Fokuskan analisa secara mendalam pada Arus Kas, likuiditas, pos pengeluaran terbesar, tren bulanan, dan efisiensi biaya operasional.';
    } else if (fokus === 'proyek') {
      instruksiFokus = 'Fokuskan analisa secara mendalam pada profitabilitas proyek, margin per proyek, efisiensi belanja proyek, risiko proyek margin rendah, serta penagihan piutang invoice.';
    }

    const systemPrompt = [
      'Anda adalah Akuntan Senior & CFO Profesional berbahasa Indonesia.',
      'Tugas Anda adalah menyusun Laporan Keuangan Lengkap dan Analisa Strategis berdasarkan data JSON riil perusahaan.',
      'ATURAN KETAT:',
      '1. Gunakan HANYA angka dari data JSON yang diberikan. DILARANG mengarang atau menebak angka yang tidak ada di JSON.',
      '2. Format semua nilai uang dalam Rupiah Indonesia (contoh: Rp 15.000.000).',
      '3. Gunakan format Markdown yang rapi, profesional, dengan tabel Markdown untuk ringkasan angka.',
      '4. Jika suatu pos bernilai 0 atau kosong, jelaskan secara objektif sesuai data.'
    ].join('\n');

    const userPrompt = [
      `Susun Laporan Keuangan & Analisa Eksekutif untuk **${konteksObj.profilCV.namaPerusahaan}** pada **${periodeLabel}**.`,
      `Fokus Laporan: ${instruksiFokus}`,
      '',
      'Gunakan struktur berikut:',
      '## 1. Ringkasan Eksekutif',
      '## 2. Laporan Laba Rugi (Proyek Lunas & Operasional)',
      '(Sajikan dalam tabel Markdown rapi dengan kolom Komponen | Nilai (Rp) | Keterangan)',
      '## 3. Analisa Arus Kas & Likuiditas',
      '(Bahas arus kas masuk, keluar, arus kas bersih periode, saldo kas keseluruhan, serta tren bulanan & kategori pengeluaran terbesar)',
      '## 4. Evaluasi Kinerja Proyek & Piutang Invoice',
      '(Evaluasi status proyek, proyek dengan nilai kontrak terbesar, proyek dengan margin rendah <15%/rugi jika ada, dan piutang invoice belum lunas)',
      '## 5. Posisi Aset, Persediaan, Modal, Pajak & Dividen',
      '## 6. Deteksi Risiko & Rekomendasi Strategis',
      '(Berikan 3-5 poin rekomendasi tindakan konkret dan terukur berdasarkan data di atas)',
      '',
      'DATA KEUANGAN JSON:',
      JSON.stringify(konteksObj)
    ].join('\n');

    const aiRes = panggilGeminiAPI_(systemPrompt, [{ role: 'user', parts: [{ text: userPrompt }] }], {
      temperature: 0.25,
      maxOutputTokens: 16384
    });

    const tz = Session.getScriptTimeZone() || 'Asia/Jakarta';
    const waktuGenerate = Utilities.formatDate(new Date(), tz, 'dd/MM/yyyy HH:mm');

    catatLogAktivitas_({
      modul: 'Analisa AI',
      aksi: 'AI_LAPORAN',
      targetId: aiRes.modelUsed,
      ringkasan: `Membuat Laporan Keuangan AI (${periodeLabel}, Fokus: ${fokus}, Model: ${aiRes.modelUsed})`,
      detail: { periode: periodeLabel, fokus: fokus, model: aiRes.modelUsed, panjangKarakter: aiRes.text.length },
      sumber: 'Backend',
      status: 'Berhasil'
    });

    return {
      laporanMarkdown: aiRes.text,
      angkaRingkasan,
      periodeLabel,
      modelDipakai: aiRes.modelUsed,
      waktuGenerate
    };
  });
}

function tanyaAIKeuangan(token, params) {
  return respon(() => {
    const user = cekSesi(token);
    wajibAdmin(user.role);

    const p = params || {};
    const pertanyaan = String(p.pertanyaan || '').trim();
    if (!pertanyaan) {
      throw new Error('Pertanyaan tidak boleh kosong.');
    }

    const { konteksObj, periodeLabel } = kumpulkanKonteksKeuangan_(p);

    const systemPrompt = [
      `Anda adalah Asisten AI Analis Keuangan untuk ${konteksObj.profilCV.namaPerusahaan}.`,
      'Jawab pertanyaan admin dengan akurat, ringkas, jelas, dan berbasis fakta dari DATA KEUANGAN JSON di bawah.',
      'ATURAN KETAT:',
      '1. Gunakan HANYA angka dari DATA KEUANGAN JSON. Jangan mengarang data.',
      '2. Format nominal dalam Rupiah (Rp ...).',
      '3. Jika data yang ditanyakan tidak tersedia di JSON, katakan dengan jujur bahwa data tersebut belum tercatat/tidak ada di ringkasan sistem.',
      '4. Gunakan Markdown (bold, list, atau tabel singkat bila membantu keterbacaan).',
      '',
      `Periode Konteks Aktif: ${periodeLabel}`,
      'DATA KEUANGAN JSON:',
      JSON.stringify(konteksObj)
    ].join('\n');

    const contents = [];
    const riwayat = Array.isArray(p.riwayat) ? p.riwayat.slice(-8) : [];
    riwayat.forEach(item => {
      if (!item || !item.text) return;
      const role = item.role === 'model' ? 'model' : 'user';
      contents.push({
        role: role,
        parts: [{ text: String(item.text).slice(0, 3000) }]
      });
    });

    contents.push({
      role: 'user',
      parts: [{ text: pertanyaan }]
    });

    const aiRes = panggilGeminiAPI_(systemPrompt, contents, {
      temperature: 0.3,
      maxOutputTokens: 8192
    });

    const tz = Session.getScriptTimeZone() || 'Asia/Jakarta';
    const waktuJawab = Utilities.formatDate(new Date(), tz, 'HH:mm');

    catatLogAktivitas_({
      modul: 'Analisa AI',
      aksi: 'AI_CHAT',
      targetId: aiRes.modelUsed,
      ringkasan: `Tanya Jawab AI: "${pertanyaan.slice(0, 120)}${pertanyaan.length > 120 ? '...' : ''}"`,
      detail: { pertanyaan: pertanyaan, periode: periodeLabel, model: aiRes.modelUsed },
      sumber: 'Backend',
      status: 'Berhasil'
    });

    return {
      jawabanMarkdown: aiRes.text,
      modelDipakai: aiRes.modelUsed,
      waktuJawab
    };
  });
}

// Jalankan fungsi ini 1x langsung dari editor Google Apps Script untuk memunculkan & menyetujui izin UrlFetchApp
function otorisasiIzinAI() {
  const res = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/', { muteHttpExceptions: true });
  Logger.log('Izin UrlFetchApp (script.external_request) berhasil diaktifkan! HTTP: ' + res.getResponseCode());
}
// ===== AKHIR BLOK: M17_AI =====
