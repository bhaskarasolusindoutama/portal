// ===== BLOK: AUTH =====
// ===== SECURITY HELPERS & SECURE CREDENTIALS STORE =====
function getJwtSecret_() {
  let sec = PropertiesService.getScriptProperties().getProperty('JWT_SECRET');
  if (!sec) {
    sec = 'CV_BHASKARA_' + Utilities.getUuid() + '_' + Utilities.getUuid();
    try { PropertiesService.getScriptProperties().setProperty('JWT_SECRET', sec); } catch(e){}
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

const SESSION_ACTIVE_TTL_SEC = 180; // 3 menit sliding TTL (diperpanjang heartbeat 60 detik saat tab aktif)

function keySesiAktif_(userId, username) {
  const keyBase = String(userId || '').trim() || String(username || '').trim().toLowerCase();
  return 'ACTIVE_SESSION_' + keyBase;
}

function getSesiAktif_(userId, username) {
  const key = keySesiAktif_(userId, username);
  if (!key || key === 'ACTIVE_SESSION_') return null;
  const props = PropertiesService.getScriptProperties();
  const raw = props.getProperty(key);
  if (!raw) return null;
  try {
    const obj = JSON.parse(raw);
    if (!obj || !obj.sid || !obj.exp || Date.now() > Number(obj.exp || 0)) {
      try { props.deleteProperty(key); } catch (e) {}
      return null;
    }
    return obj;
  } catch (e) {
    try { props.deleteProperty(key); } catch (err) {}
    return null;
  }
}

function setSesiAktif_(userId, sid, username) {
  const key = keySesiAktif_(userId, username);
  const props = PropertiesService.getScriptProperties();
  const now = Date.now();
  const payload = {
    sid: sid,
    username: String(username || ''),
    exp: now + (SESSION_ACTIVE_TTL_SEC * 1000),
    updatedAt: now
  };
  props.setProperty(key, JSON.stringify(payload));
}

function perpanjangSesiAktif_(userId, username, sesiObj) {
  if (!sesiObj || !sesiObj.sid) return;
  const now = Date.now();
  if ((now - Number(sesiObj.updatedAt || 0)) < 30000) return; // Throttle 30 detik
  try {
    setSesiAktif_(userId, sesiObj.sid, username || sesiObj.username);
  } catch (e) {}
}

function hapusSesiAktif_(userId, username) {
  const props = PropertiesService.getScriptProperties();
  const key = keySesiAktif_(userId, username);
  if (key && key !== 'ACTIVE_SESSION_') {
    try { props.deleteProperty(key); } catch (e) {}
  }
  const uid = String(userId || '').trim();
  const uname = String(username || '').trim().toLowerCase();
  if (uid && uname && keySesiAktif_(uid, '') !== keySesiAktif_('', uname)) {
    try { props.deleteProperty(keySesiAktif_('', uname)); } catch (e) {}
  }
  // Bersihkan sisa legacy key di CacheService dari versi @149
  if (uid) {
    try { CacheService.getScriptCache().remove('active_session_' + uid); } catch (e) {}
  }
}

function isUserSedangLogin_(userId, username) {
  return !!getSesiAktif_(userId, username);
}

function login(username, password) {
  return respon(() => {
    const cleanUser = String(username || '').toLowerCase().trim();
    if (!cleanUser || !password) throw new Error("Username dan password wajib diisi");

    const cache = CacheService.getScriptCache();
    const lockKey = 'lock_login_' + cleanUser;
    const failKey = 'fail_count_' + cleanUser;

    if (cache.get(lockKey)) {
      catatLogAktivitas_({
        aktor: { username: cleanUser || '-', nama: '-', role: '-' },
        modul: 'Autentikasi',
        aksi: 'LOGIN_GAGAL',
        targetId: cleanUser || '-',
        ringkasan: `Percobaan login ditolak: akun "${cleanUser}" terkunci sementara (15 menit)`,
        detail: { username: cleanUser, alasan: 'Terlalu banyak percobaan gagal' },
        sumber: 'Backend',
        status: 'Gagal'
      });
      throw new Error("Terlalu banyak percobaan login yang gagal. Akun dikunci sementara selama 15 menit demi keamanan.");
    }

    try { sinkronisasiPenggunaSekutu_(); } catch(e){}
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
        catatLogAktivitas_({
          aktor: { username: cleanUser || '-', nama: '-', role: '-' },
          modul: 'Autentikasi',
          aksi: 'LOGIN_GAGAL',
          targetId: cleanUser || '-',
          ringkasan: `Akun "${cleanUser}" dikunci sementara setelah 5x gagal login`,
          detail: { username: cleanUser, percobaanGagal: fails },
          sumber: 'Backend',
          status: 'Gagal'
        });
        throw new Error("Terlalu banyak percobaan login gagal. Akun Anda dikunci sementara selama 15 menit.");
      } else {
        cache.put(failKey, String(fails), 900);
        catatLogAktivitas_({
          aktor: { username: cleanUser || '-', nama: '-', role: '-' },
          modul: 'Autentikasi',
          aksi: 'LOGIN_GAGAL',
          targetId: cleanUser || '-',
          ringkasan: `Gagal login untuk username "${cleanUser}" (percobaan ke-${fails})`,
          detail: { username: cleanUser, percobaanGagal: fails },
          sumber: 'Backend',
          status: 'Gagal'
        });
        throw new Error("Username atau password salah (" + (5 - fails) + " percobaan tersisa)");
      }
    }

    // Login sukses: bersihkan counter kegagalan
    cache.remove(failKey);
    cache.remove(lockKey);

    if (userMatched.Status && userMatched.Status !== 'Aktif') {
      catatLogAktivitas_({
        aktor: { username: userMatched.Username, nama: userMatched.NamaLengkap, role: userMatched.Role },
        modul: 'Autentikasi',
        aksi: 'LOGIN_GAGAL',
        targetId: userMatched.ID || userMatched.Username,
        ringkasan: `Login ditolak: akun "${userMatched.Username}" berstatus Nonaktif`,
        detail: { username: userMatched.Username, statusAkun: userMatched.Status },
        sumber: 'Backend',
        status: 'Gagal'
      });
      throw new Error("Akun Anda berstatus Nonaktif. Hubungi Admin.");
    }

    setAktorLogAktif_({ id: userMatched.ID, role: userMatched.Role, nama: userMatched.NamaLengkap, username: userMatched.Username });

    // Auto-upgrade hash lama ke HMAC-SHA256 baru jika masih legacy
    if (needUpgradeHash) {
      try {
        ubahData_('Pengguna', userMatched.ID, { Password: hashModern });
      } catch(e) {
        console.error("Gagal auto-upgrade hash password:", e);
      }
    }

    let sid = '';
    const lock = LockService.getScriptLock();
    const acquiredLock = lock.tryLock(10000);
    if (!acquiredLock) {
      throw new Error("Server sedang sibuk memproses login. Silakan coba beberapa detik lagi.");
    }
    try {
      const sesiAktif = getSesiAktif_(userMatched.ID, userMatched.Username);
      if (sesiAktif) {
        catatLogAktivitas_({
          aktor: { username: userMatched.Username, nama: userMatched.NamaLengkap, role: userMatched.Role },
          modul: 'Autentikasi',
          aksi: 'LOGIN_GAGAL',
          targetId: userMatched.ID || userMatched.Username,
          ringkasan: `Login ditolak: akun "${userMatched.Username}" masih aktif login di sesi/perangkat lain`,
          detail: { username: userMatched.Username, alasan: 'single_session_active' },
          sumber: 'Backend',
          status: 'Gagal'
        });
        throw new Error("Akun ini sedang aktif login di perangkat/sesi lain. Silakan logout terlebih dahulu atau tunggu sesi berakhir otomatis (maks. 3 menit jika browser sudah ditutup).");
      }
      sid = Utilities.getUuid();
      setSesiAktif_(userMatched.ID, sid, userMatched.Username);
    } finally {
      try { lock.releaseLock(); } catch(e) {}
    }

    const sessionData = {
      id: userMatched.ID,
      role: userMatched.Role,
      nama: userMatched.NamaLengkap,
      username: userMatched.Username,
      sid: sid,
      exp: Date.now() + (24 * 60 * 60 * 1000) // Sesi aman 24 jam
    };
    const token = buatSignedToken_(sessionData);
    try { CacheService.getScriptCache().put(token, JSON.stringify(sessionData), 21600); } catch(e){}
    catatLogAktivitas_({
      aktor: { username: userMatched.Username, nama: userMatched.NamaLengkap, role: userMatched.Role },
      modul: 'Autentikasi',
      aksi: 'LOGIN',
      targetId: userMatched.ID || userMatched.Username,
      ringkasan: `Login berhasil sebagai ${userMatched.NamaLengkap} (${userMatched.Role})`,
      detail: { username: userMatched.Username, role: userMatched.Role, upgradedHash: needUpgradeHash },
      sumber: 'Backend',
      status: 'Berhasil'
    });
    return { token: token, role: userMatched.Role, nama: userMatched.NamaLengkap };
  });
}

function cekSesi(token) {
  const payload = verifikasiSignedToken_(token);
  if (payload) {
    const sesiAktif = getSesiAktif_(payload.id, payload.username);
    if (!payload.sid || !sesiAktif || sesiAktif.sid !== payload.sid) {
      throw new Error("Sesi Anda telah berakhir atau direset. Silakan login kembali.");
    }
    // Sliding TTL: perpanjang 3 menit setiap ada aktivitas backend (dithrottle 30 detik)
    perpanjangSesiAktif_(payload.id, payload.username, sesiAktif);

    try {
      const users = bacaSheet_('Pengguna') || [];
      const user = users.find(u => u.ID === payload.id || String(u.Username).toLowerCase() === String(payload.username).toLowerCase());
      if (!user) {
        throw new Error("Sesi tidak valid: Pengguna tidak terdaftar.");
      }
      if (user.Status && user.Status !== 'Aktif') {
        hapusSesiAktif_(user.ID, user.Username);
        throw new Error("Akun Anda telah dinonaktifkan. Hubungi Admin.");
      }
      const aktorObj = { id: user.ID, role: user.Role, nama: user.NamaLengkap, username: user.Username };
      setAktorLogAktif_(aktorObj);
      return aktorObj;
    } catch (errUser) {
      if (errUser.message && errUser.message.includes("Akun Anda telah dinonaktifkan")) {
        throw errUser;
      }
      const fallbackObj = { id: payload.id, role: payload.role, nama: payload.nama, username: payload.username };
      setAktorLogAktif_(fallbackObj);
      return fallbackObj;
    }
  }
  throw new Error("Sesi habis, silakan login kembali");
}

function heartbeatSesi(token) {
  return respon(() => {
    const payload = verifikasiSignedToken_(token);
    if (!payload) {
      throw new Error("Sesi habis, silakan login kembali");
    }
    const sesiAktif = getSesiAktif_(payload.id, payload.username);
    if (!payload.sid || !sesiAktif || sesiAktif.sid !== payload.sid) {
      throw new Error("Sesi Anda telah berakhir atau direset. Silakan login kembali.");
    }
    setSesiAktif_(payload.id, sesiAktif.sid, payload.username || sesiAktif.username);
    return { ok: true, ttlSec: SESSION_ACTIVE_TTL_SEC };
  });
}

function logout(token, alasan) {
  return respon(() => {
    const payload = verifikasiSignedToken_(token);
    if (payload && (payload.id || payload.username)) {
      const sesiAktif = getSesiAktif_(payload.id, payload.username);
      if (!payload.sid || !sesiAktif || sesiAktif.sid === payload.sid) {
        hapusSesiAktif_(payload.id, payload.username);
      }
      try { if (token) CacheService.getScriptCache().remove(token); } catch (e) {}

      const isTimeout = alasan === 'auto_timeout';
      catatLogAktivitas_({
        aktor: { id: payload.id, username: payload.username, nama: payload.nama, role: payload.role },
        modul: 'Autentikasi',
        aksi: 'LOGOUT',
        targetId: payload.id || payload.username,
        ringkasan: isTimeout
          ? `Logout otomatis (${payload.nama || payload.username}) karena inaktivitas 30 menit`
          : `Logout manual oleh ${payload.nama || payload.username}`,
        detail: { username: payload.username, role: payload.role, alasan: alasan || 'manual' },
        sumber: 'Backend',
        status: 'Berhasil'
      });
    }
    return { ok: true };
  });
}

function paksaLogoutUser(token, targetUserId) {
  return respon(() => {
    const admin = cekSesi(token);
    wajibAdmin(admin.role);

    const targetId = String(targetUserId || '').trim();
    if (!targetId) throw new Error("ID pengguna target wajib diisi.");
    if (targetId === String(admin.id || '').trim()) {
      throw new Error("Tidak dapat mereset sesi akun Anda sendiri. Gunakan tombol Logout.");
    }

    let namaTarget = targetId;
    let usernameTarget = '';
    try {
      const users = bacaSheet_('Pengguna') || [];
      const uTarget = users.find(u => String(u.ID) === targetId);
      if (uTarget) {
        namaTarget = uTarget.NamaLengkap || uTarget.Username || targetId;
        usernameTarget = uTarget.Username || '';
      }
    } catch (e) {}

    hapusSesiAktif_(targetId, usernameTarget);

    catatLogAktivitas_({
      aktor: admin,
      modul: 'Autentikasi',
      aksi: 'PAKSA_LOGOUT',
      targetId: targetId,
      ringkasan: `Admin mereset sesi login aktif milik ${namaTarget}`,
      detail: { targetUserId: targetId, targetUsername: usernameTarget, namaTarget: namaTarget },
      sumber: 'Backend',
      status: 'Berhasil'
    });

    return { ok: true };
  });
}

function wajibAdmin(role) {
  if (role !== 'Admin Utama' && role !== 'User Admin') {
    throw new Error("Akses ditolak: Hanya User Admin yang berhak melakukan penambahan, pengeditan, atau penghapusan data.");
  }
}
// ===== AKHIR BLOK: AUTH =====