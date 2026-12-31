// ===== BLOK: API_ROUTER (REST/JSON POST UNTUK FRONTEND EKSTERNAL / GITHUB PAGES) =====
const API_WHITELIST_ = {
  login: (a) => login(...a),
  logout: (a) => logout(...a),
  cekSesi: (a) => cekSesi(...a),
  heartbeatSesi: (a) => heartbeatSesi(...a),
  paksaLogoutUser: (a) => paksaLogoutUser(...a),
  muatAwal: (a) => muatAwal(...a),
  muatDataPublik: (a) => muatDataPublik(...a),
  sinkronDatabase: (a) => sinkronDatabase(...a),
  catatAktivitasFrontend: (a) => catatAktivitasFrontend(...a),
  getLogAktivitas: (a) => getLogAktivitas(...a),

  getProyek: (a) => getProyek(...a),
  simpanProyek: (a) => simpanProyek(...a),
  toggleBintangLandingProyek: (a) => toggleBintangLandingProyek(...a),
  hapusProyek: (a) => hapusProyek(...a),
  getBelanjaProyek: (a) => getBelanjaProyek(...a),
  simpanBelanjaProyek: (a) => simpanBelanjaProyek(...a),
  hapusBelanjaProyekBackend: (a) => hapusBelanjaProyekBackend(...a),

  getPengeluaranOperasional: (a) => getPengeluaranOperasional(...a),
  getArusKas: (a) => getArusKas(...a),
  simpanArusKas: (a) => simpanArusKas(...a),
  hapusArusKas: (a) => hapusArusKas(...a),
  getModal: (a) => getModal(...a),
  simpanModal: (a) => simpanModal(...a),
  hapusModal: (a) => hapusModal(...a),
  getPajak: (a) => getPajak(...a),
  simpanPajak: (a) => simpanPajak(...a),
  hapusPajak: (a) => hapusPajak(...a),
  getInvoice: (a) => getInvoice(...a),
  simpanInvoice: (a) => simpanInvoice(...a),
  hapusInvoice: (a) => hapusInvoice(...a),

  getDividen: (a) => getDividen(...a),
  hapusDividen: (a) => hapusDividen(...a),
  getPenarikanDividen: (a) => getPenarikanDividen(...a),
  getSaldoDividenSekutu: (a) => getSaldoDividenSekutu(...a),
  simpanPenarikanDividen: (a) => simpanPenarikanDividen(...a),
  setujuiPenarikanDividen: (a) => setujuiPenarikanDividen(...a),
  tolakPenarikanDividen: (a) => tolakPenarikanDividen(...a),
  hapusPenarikanDividen: (a) => hapusPenarikanDividen(...a),
  getProfilSaya: (a) => getProfilSaya(...a),
  updateProfilSaya: (a) => updateProfilSaya(...a),

  getSekutuPasif: (a) => getSekutuPasif(...a),
  simpanSekutuPasif: (a) => simpanSekutuPasif(...a),
  hapusSekutuPasif: (a) => hapusSekutuPasif(...a),
  getSekutuAktif: (a) => getSekutuAktif(...a),
  simpanSekutuAktif: (a) => simpanSekutuAktif(...a),
  hapusSekutuAktif: (a) => hapusSekutuAktif(...a),
  getSemuaSekutu: (a) => getSemuaSekutu(...a),
  getSekutu: (a) => getSekutu(...a),
  getPengaturanWeb: (a) => getPengaturanWeb(...a),
  simpanPengaturanWeb: (a) => simpanPengaturanWeb(...a),
  getKonfigurasiWA: (a) => getKonfigurasiWA(...a),
  simpanKonfigurasiWA: (a) => simpanKonfigurasiWA(...a),
  tesKirimNotifikasiWA: (a) => tesKirimNotifikasiWA(...a),

  getAset: (a) => getAset(...a),
  simpanAset: (a) => simpanAset(...a),
  hapusAset: (a) => hapusAset(...a),
  getPersediaan: (a) => getPersediaan(...a),
  getMutasiPersediaan: (a) => getMutasiPersediaan(...a),
  simpanPersediaan: (a) => simpanPersediaan(...a),
  hapusPersediaan: (a) => hapusPersediaan(...a),
  getPengguna: (a) => getPengguna(...a),
  simpanPengguna: (a) => simpanPengguna(...a),
  hapusPengguna: (a) => hapusPengguna(...a),

  getStatusKonfigurasiAI: (a) => getStatusKonfigurasiAI(...a),
  simpanKonfigurasiAI: (a) => simpanKonfigurasiAI(...a),
  buatLaporanAnalisaAI: (a) => buatLaporanAnalisaAI(...a),
  tanyaAIKeuangan: (a) => tanyaAIKeuangan(...a),

  getProposal: (a) => getProposal(...a),
  simpanProposal: (a) => simpanProposal(...a),
  hapusProposal: (a) => hapusProposal(...a),
  unduhDokumenProposal: (a) => unduhDokumenProposal(...a)
};

function buatJsonOutput_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const req = JSON.parse(raw);
    const action = String(req.action || '').trim();
    const args = Array.isArray(req.args) ? req.args : [];

    if (!action || typeof API_WHITELIST_[action] !== 'function') {
      return buatJsonOutput_({ ok: false, pesan: 'Endpoint API tidak ditemukan: ' + action });
    }

    const hasil = API_WHITELIST_[action](args);
    return buatJsonOutput_(hasil);
  } catch (err) {
    return buatJsonOutput_({
      ok: false,
      pesan: String((err && err.message) || err || 'Terjadi kesalahan pada server API.')
    });
  }
}
