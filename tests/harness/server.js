const http = require('http');
const fs = require('fs');
const path = require('path');
const { getDb, resetDb, setDb } = require('./mockDb');

const PORT = process.env.PORT || 3000;
let faultConfig = { networkError: false, delayMs: 0, forceExpire: false };

function assembleHtml() {
  const root = path.resolve(__dirname, '../../');
  let indexHtml = fs.readFileSync(path.join(root, 'Index.html'), 'utf8');

  // Replace <?!= include('FileName'); ?> tags
  const includeRegex = /<\?!=\s*include\(['"]([^'"]+)['"]\);\s*\?>/g;
  indexHtml = indexHtml.replace(includeRegex, (match, fileName) => {
    const fileWithExt = fileName.endsWith('.html') ? fileName : `${fileName}.html`;
    const filePath = path.join(root, fileWithExt);
    if (fs.existsSync(filePath)) {
      return fs.readFileSync(filePath, 'utf8');
    }
    console.warn(`Include file not found: ${filePath}`);
    return '';
  });

  // Inject Mock Bridge for google.script.run before closing body
  const mockScript = `
  <script>
    window.__MOCK_TEST_HARNESS__ = true;
    (function() {
      function rpcCall(methodName, args) {
        return fetch('/api/rpc', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ method: methodName, args: args })
        }).then(res => res.json());
      }

      window.google = window.google || {};
      window.google.script = window.google.script || {};
      window.google.script.run = new Proxy({}, {
        get: function(target, prop) {
          return function(...args) {
            let successHandler = null;
            let failureHandler = null;

            const runner = {
              withSuccessHandler: function(fn) { successHandler = fn; return runner; },
              withFailureHandler: function(fn) { failureHandler = fn; return runner; }
            };

            // If a property is called as a function (e.g. google.script.run[methodName](...args))
            if (prop !== 'withSuccessHandler' && prop !== 'withFailureHandler') {
              rpcCall(prop, args).then(res => {
                if (successHandler) successHandler(res);
              }).catch(err => {
                if (failureHandler) failureHandler(err);
              });
              return runner;
            }

            // Return runner to chain withSuccessHandler / withFailureHandler
            return function(...subArgs) {
              const actualMethod = Object.keys(target)[0];
              // fallback
            };
          };
        }
      });
    })();
  </script>
  `;

  return indexHtml.replace('</body>', `${mockScript}</body>`);
}

function handleRpc(method, args) {
  const db = getDb();

  if (faultConfig.networkError) {
    throw new Error("Simulated network connection failure");
  }

  // 1. Login
  if (method === 'login') {
    const [username, password] = args;
    const cleanUser = String(username || '').toLowerCase().trim();
    const user = db.Pengguna.find(u => String(u.Username).toLowerCase() === cleanUser);
    
    if (!user || user.Password !== password) {
      return { ok: false, pesan: "Username atau password salah" };
    }
    if (user.Status !== 'Aktif') {
      return { ok: false, pesan: "Akun Anda berstatus Nonaktif. Hubungi Admin." };
    }
    const token = 'MOCK_TOKEN_' + Buffer.from(JSON.stringify({ id: user.ID, role: user.Role, nama: user.NamaLengkap, username: user.Username })).toString('base64');
    return { ok: true, data: { token, role: user.Role, nama: user.NamaLengkap } };
  }

  // 2. Cek Sesi
  if (method === 'cekSesi') {
    const [token] = args;
    if (faultConfig.forceExpire || !token || !token.startsWith('MOCK_TOKEN_')) {
      return { ok: false, pesan: "Sesi habis, silakan login kembali" };
    }
    try {
      const payload = JSON.parse(Buffer.from(token.replace('MOCK_TOKEN_', ''), 'base64').toString('utf8'));
      const user = db.Pengguna.find(u => u.ID === payload.id);
      if (!user || user.Status !== 'Aktif') {
        return { ok: false, pesan: "Akun Anda telah dinonaktifkan. Hubungi Admin." };
      }
      return { ok: true, data: payload };
    } catch(e) {
      return { ok: false, pesan: "Sesi tidak valid" };
    }
  }

  // 3. Muat Data Publik
  if (method === 'muatDataPublik') {
    return {
      ok: true,
      data: {
        portofolio: db.DataProyek.filter(p => p.TampilLandingPage),
        stats: {
          totalProyek: db.DataProyek.length,
          proyekSelesai: db.DataProyek.filter(p => p.Status === 'Lunas' || p.Status === 'Selesai').length,
          klienPuas: 15
        }
      }
    };
  }

  // 4. Muat Awal Dashboard
  if (method === 'muatAwal') {
    let totalKasMasuk = 0;
    let totalKasKeluar = 0;
    db.ArusKas.forEach(k => {
      if (k.JenisArusKas === 'Pemasukan') totalKasMasuk += Number(k.Nominal || 0);
      else totalKasKeluar += Number(k.Nominal || 0);
    });

    return {
      ok: true,
      data: {
        role: 'Admin Utama',
        nama: 'Administrator Utama',
        ringkasan: {
          saldoKas: totalKasMasuk - totalKasKeluar,
          totalModal: 50000000,
          totalLabaProyek: 30000000,
          proyekBerjalan: db.DataProyek.filter(p => p.Status === 'Berjalan').length,
          proyekSelesai: db.DataProyek.filter(p => p.Status === 'Selesai' || p.Status === 'Lunas').length,
          totalKasMasuk,
          totalKasKeluar
        },
        counts: {
          sekutu: db.DataSekutuPasif.length + db.DataSekutuAktif.length,
          modal: db.PencatatanModal.length,
          dividen: db.PembagianKeuntungan.length,
          pajak: db.DataPajak.length,
          proyek: db.DataProyek.length,
          pengguna: db.Pengguna.length
        },
        proyekTerkini: db.DataProyek.slice(0, 5),
        pajakTerkini: db.DataPajak.slice(0, 5),
        dataKasDashboard: []
      }
    };
  }

  // 5. Proyek CRUD
  if (method === 'getProyek') {
    return { ok: true, data: db.DataProyek };
  }
  if (method === 'simpanProyek') {
    const [, data] = args;
    if (!data.NamaProyek || !data.NamaProyek.trim()) {
      return { ok: false, pesan: "Nama proyek wajib diisi" };
    }
    if (data.ID) {
      const idx = db.DataProyek.findIndex(p => p.ID === data.ID);
      if (idx !== -1) {
        db.DataProyek[idx] = Object.assign({}, db.DataProyek[idx], data);
        return { ok: true, data: db.DataProyek[idx] };
      }
    }
    const newP = Object.assign({}, data, { ID: 'PRJ-' + (db.DataProyek.length + 1).toString().padStart(3, '0') });
    db.DataProyek.unshift(newP);
    return { ok: true, data: newP };
  }
  if (method === 'hapusProyek') {
    const [, id] = args;
    db.DataProyek = db.DataProyek.filter(p => p.ID !== id);
    return { ok: true, data: { ok: true } };
  }

  // 6. Belanja Proyek CRUD
  if (method === 'getBelanjaProyek') {
    const [, idProyek] = args;
    const belanja = idProyek ? db.DataBelanjaProyek.filter(b => b.IDProyek === idProyek) : db.DataBelanjaProyek;
    return { ok: true, data: belanja };
  }
  if (method === 'simpanBelanjaProyek') {
    const [, data] = args;
    const nom = Number(data.Nominal);
    if (!nom || nom <= 0) return { ok: false, pesan: "Nominal belanja wajib lebih dari 0" };
    const newB = Object.assign({}, data, { ID: 'BLJ-' + (db.DataBelanjaProyek.length + 1).toString().padStart(3, '0') });
    db.DataBelanjaProyek.unshift(newB);
    return { ok: true, data: newB };
  }
  if (method === 'hapusBelanjaProyekBackend') {
    const [, id] = args;
    db.DataBelanjaProyek = db.DataBelanjaProyek.filter(b => b.ID !== id);
    return { ok: true, data: { ok: true } };
  }

  // 7. Arus Kas
  if (method === 'getArusKas') return { ok: true, data: db.ArusKas };
  if (method === 'simpanArusKas') {
    const [, data] = args;
    if (!data.Nominal || Number(data.Nominal) <= 0) return { ok: false, pesan: "Nominal transaksi tidak valid" };
    const newK = Object.assign({}, data, { ID: 'KAS-' + (db.ArusKas.length + 1).toString().padStart(3, '0') });
    db.ArusKas.unshift(newK);
    return { ok: true, data: newK };
  }

  // 8. Sekutu Master
  if (method === 'getSekutuPasif') return { ok: true, data: db.DataSekutuPasif };
  if (method === 'getSekutuAktif') return { ok: true, data: db.DataSekutuAktif };
  if (method === 'getSemuaSekutu' || method === 'getSekutu') {
    return { ok: true, data: [...db.DataSekutuPasif, ...db.DataSekutuAktif] };
  }

  // 9. Modal
  if (method === 'getModal') return { ok: true, data: db.PencatatanModal };

  // 10. Dividen & Penarikan
  if (method === 'getDividen') {
    return {
      ok: true,
      data: {
        daftar: db.PembagianKeuntungan,
        rekapPenerima: [
          {
            id: 'SP-001',
            nama: 'Budi Santoso',
            isPasif: true,
            totalLaba: 21525000,
            totalDitarik: 0,
            sisaSaldo: 21525000,
            jumlahProyek: 1,
            porsiEfektif: '15.0%'
          }
        ],
        ringkasan: { totalLabaBersihSemuaProyek: 30000000 }
      }
    };
  }
  if (method === 'getPenarikanDividen') return { ok: true, data: db.PenarikanDividen };
  if (method === 'getSaldoDividenSekutu') {
    const [, idSekutu] = args;
    return {
      ok: true,
      data: {
        idSekutu: idSekutu,
        kelompok: 'Sekutu Pasif (30%)',
        totalHak: 21525000,
        totalDitarik: 0,
        totalPending: 0,
        saldoTersedia: 21525000
      }
    };
  }
  if (method === 'simpanPenarikanDividen') {
    const [, data] = args;
    if (!data.IDSekutu) return { ok: false, pesan: "Sekutu penerima wajib dipilih" };
    if (!data.Nominal || Number(data.Nominal) <= 0) return { ok: false, pesan: "Nominal penarikan wajib lebih dari 0" };
    const newPenarikan = Object.assign({}, data, {
      ID: 'TRK-' + (db.PenarikanDividen.length + 1).toString().padStart(3, '0'),
      Status: 'Menunggu Persetujuan'
    });
    db.PenarikanDividen.unshift(newPenarikan);
    return { ok: true, data: newPenarikan };
  }

  // 11. Profil Pengguna
  if (method === 'getProfilSaya' || method === 'getProfilPengguna') {
    return {
      ok: true,
      data: {
        ID: 'USR-MITRA1',
        Username: 'mitrapasif',
        NamaLengkap: 'Budi Santoso',
        Role: 'User Biasa',
        Status: 'Aktif',
        IDSekutuPasif: 'SP-001',
        dividen: {
          isMitra: true,
          totalHakDividen: 21525000,
          totalSudahDiambil: 0,
          totalMenungguPersetujuan: 0,
          saldoDividenTersedia: 21525000,
          rincian: [
            { idProyek: 'PRJ-001', namaProyek: 'Pembangunan Saluran Drainase Kali Mas', nominalHak: 21525000, sudahDitarik: 0, sisaBisaDitarik: 21525000, statusPencairan: 'Siap Diambil' }
          ]
        }
      }
    };
  }

  // 12. Default fallback for other modules
  if (method === 'getPajak') return { ok: true, data: db.DataPajak };
  if (method === 'getInvoice') return { ok: true, data: db.DataInvoice };
  if (method === 'getAset') return { ok: true, data: db.DataAset };
  if (method === 'getPersediaan') return { ok: true, data: db.DataPersediaan };
  if (method === 'getPengguna') return { ok: true, data: db.Pengguna };
  if (method === 'getPengaturanWeb') return { ok: true, data: [] };

  return { ok: true, data: [] };
}

const server = http.createServer((req, res) => {
  // CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    return res.end();
  }

  // API Endpoints
  if (req.method === 'POST' && req.url === '/api/test/reset') {
    resetDb();
    faultConfig = { networkError: false, delayMs: 0, forceExpire: false };
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ ok: true, message: "Database reset to initial state" }));
  }

  if (req.method === 'POST' && req.url === '/api/test/fault') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const payload = JSON.parse(body);
        faultConfig = Object.assign(faultConfig, payload);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, faultConfig }));
      } catch(e) {
        res.writeHead(400); res.end();
      }
    });
    return;
  }

  if (req.method === 'POST' && req.url === '/api/rpc') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const { method, args } = JSON.parse(body);
        const result = handleRpc(method, args || []);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(result));
      } catch(err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, pesan: err.message }));
      }
    });
    return;
  }

  if (req.method === 'GET' && (req.url === '/' || req.url.startsWith('/?'))) {
    try {
      const html = assembleHtml();
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(html);
    } catch(err) {
      res.writeHead(500);
      return res.end(`Error assembling HTML: ${err.message}`);
    }
  }

  res.writeHead(404);
  res.end('Not Found');
});

if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`[TEST HARNESS] Server running at http://localhost:${PORT}`);
  });
}

module.exports = server;

