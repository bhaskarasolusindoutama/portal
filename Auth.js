// ===== BLOK: AUTH =====
// ===== SECURITY HELPERS & SECURE CREDENTIALS STORE =====
function getJwtSecret_() {
  let sec = PropertiesService.getScriptProperties().getProperty('JWT_SECRET');
  if (!sec) {
    sec = 'CV_BHASKARA_' + Utilities.getUuid() + '_' + Utilities.getUuid();
    try { PropertiesService.getScriptProperties().setProperty('JWT_SECRET', sec); } catch(e) { console.error(e); }
  }
  return sec;
}

function sanitasiFormula_(val) {
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (/^[=+\-@\t\r]/.test(trimmed)) {
      return "'" + val; // Netralkan Formula/CSV Injection
    }
  }
  return val;
}

function hashPassword_(password) {
  if (!password) return '';
  const sig = Utilities.computeHmacSha256Signature(String(password), getJwtSecret_());
  return sig.map(b => (b < 0 ? b + 256 : b).toString(16).padStart(2, '0')).join('');
}

function legacyHashPassword_(password) {
  if (!password) return '';
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(password))
    .map(b => (b < 0 ? b + 256 : b).toString(16).padStart(2, '0')).join('');
}

function dapatkanIdSekutuUser_(userId, username, namaLengkap) {
  const userList = bacaSheet_('Pengguna') || [];
  const curUser = userList.find(u => u.ID === userId || String(u.Username).toLowerCase() === String(username).toLowerCase());
  if (!curUser) return '';

  const pasifList = bacaSheet_('DataSekutuPasif') || [];
  const aktifList = bacaSheet_('DataSekutuAktif') || [];
  const sp = curUser.IDSekutuPasif ? pasifList.find(x => x.ID === curUser.IDSekutuPasif) : 
             pasifList.find(x => String(x.NamaSekutu).toLowerCase().trim() === String(curUser.NamaLengkap || namaLengkap).toLowerCase().trim());
  const sa = curUser.IDSekutuAktif ? aktifList.find(x => x.ID === curUser.IDSekutuAktif) : 
             aktifList.find(x => String(x.NamaSekutu).toLowerCase().trim() === String(curUser.NamaLengkap || namaLengkap).toLowerCase().trim());

  return (sp ? sp.ID : (sa ? sa.ID : '')) || curUser.IDSekutu || curUser.IDSekutuPasif || curUser.IDSekutuAktif || '';
}


function buatSignedToken_(payload) {
  const payloadStr = Utilities.base64EncodeWebSafe(JSON.stringify(payload));
  const signatureBytes = Utilities.computeHmacSha256Signature(payloadStr, getJwtSecret_());
  const signatureStr = Utilities.base64EncodeWebSafe(signatureBytes);
  return payloadStr + '.' + signatureStr;
}

function verifikasiSignedToken_(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const payloadStr = parts[0];
  const signatureStr = parts[1];
  const expectedSigBytes = Utilities.computeHmacSha256Signature(payloadStr, getJwtSecret_());
  const expectedSigStr = Utilities.base64EncodeWebSafe(expectedSigBytes);
  
  if (signatureStr !== expectedSigStr) return null;
  try {
    const jsonStr = Utilities.newBlob(Utilities.base64DecodeWebSafe(payloadStr)).getDataAsString();
    const payload = JSON.parse(jsonStr);
    if (payload.exp && Date.now() > payload.exp) return null;
    return payload;
  } catch (e) {
    return null;
  }
}

function login(username, password) {
  return respon(() => {
    const cleanUser = String(username || '').toLowerCase().trim();
    if (!cleanUser || !password) throw new Error("Username dan password wajib diisi");

    const cache = CacheService.getScriptCache();
    const lockKey = 'lock_login_' + cleanUser;
    const failKey = 'fail_count_' + cleanUser;

    if (cache.get(lockKey)) {
      throw new Error("Terlalu banyak percobaan login yang gagal. Akun dikunci sementara selama 15 menit demi keamanan.");
    }

    try { sinkronisasiPenggunaSekutu_(); } catch(e) { console.error(e); }
    const data = bacaSheet_('Pengguna');
    const hashModern = hashPassword_(password);
    const hashLegacy = legacyHashPassword_(password);
    
    let userMatched = null;
    let needUpgradeHash = false;

    for (let i = 0; i < data.length; i++) {
      if (String(data[i].Username).toLowerCase() === cleanUser) {
        if (data[i].Password === hashModern) {
          userMatched = data[i];
          break;
        } else if (data[i].Password === hashLegacy) {
          userMatched = data[i];
          needUpgradeHash = true;
          break;
        }
      }
    }

    if (!userMatched) {
      let fails = Number(cache.get(failKey) || 0) + 1;
      if (fails >= 5) {
        cache.put(lockKey, 'locked', 900);
        cache.remove(failKey);
        throw new Error("Terlalu banyak percobaan login gagal. Akun Anda dikunci sementara selama 15 menit.");
      } else {
        cache.put(failKey, String(fails), 900);
        throw new Error("Username atau password salah (" + (5 - fails) + " percobaan tersisa)");
      }
    }

    // Login sukses: bersihkan counter kegagalan
    cache.remove(failKey);
    cache.remove(lockKey);

    if (userMatched.Status && userMatched.Status !== 'Aktif') {
      throw new Error("Akun Anda berstatus Nonaktif. Hubungi Admin.");
    }

    // Auto-upgrade hash lama ke HMAC-SHA256 baru jika masih legacy
    if (needUpgradeHash) {
      try {
        ubahData_('Pengguna', userMatched.ID, { Password: hashModern });
      } catch(e) {
        console.error("Gagal auto-upgrade hash password:", e);
      }
    }

    const sessionData = {
      id: userMatched.ID,
      role: userMatched.Role,
      nama: userMatched.NamaLengkap,
      username: userMatched.Username,
      exp: Date.now() + (24 * 60 * 60 * 1000) // Sesi aman 24 jam
    };
    const token = buatSignedToken_(sessionData);
    try { CacheService.getScriptCache().put(token, JSON.stringify(sessionData), 21600); } catch(e) { console.error(e); }
    return { token: token, role: userMatched.Role, nama: userMatched.NamaLengkap };
  });
}

function cekSesi(token) {
  const payload = verifikasiSignedToken_(token);
  if (payload) {
    try {
      const users = bacaSheet_('Pengguna') || [];
      const user = users.find(u => u.ID === payload.id || String(u.Username).toLowerCase() === String(payload.username).toLowerCase());
      if (!user) {
        throw new Error("Sesi tidak valid: Pengguna tidak terdaftar.");
      }
      if (user.Status && user.Status !== 'Aktif') {
        throw new Error("Akun Anda telah dinonaktifkan. Hubungi Admin.");
      }
      return { id: user.ID, role: user.Role, nama: user.NamaLengkap, username: user.Username };
    } catch (errUser) {
      if (errUser.message && errUser.message.includes("Akun Anda telah dinonaktifkan")) {
        throw errUser;
      }
      return { id: payload.id, role: payload.role, nama: payload.nama, username: payload.username };
    }
  }
  throw new Error("Sesi habis, silakan login kembali");
}

function wajibAdmin(role) {
  if (role !== 'Admin Utama' && role !== 'User Admin') {
    throw new Error("Akses ditolak: Hanya User Admin yang berhak melakukan penambahan, pengeditan, atau penghapusan data.");
  }
}
// ===== AKHIR BLOK: AUTH =====