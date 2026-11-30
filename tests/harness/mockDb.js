/**
 * In-Memory Mock Database & Seed State untuk E2E Testing
 */
function createInitialState() {
  return {
    Pengguna: [
      {
        ID: 'USR-ADMIN',
        Username: 'admin',
        Password: 'password123',
        NamaLengkap: 'Administrator Utama',
        Role: 'Admin Utama',
        Status: 'Aktif'
      },
      {
        ID: 'USR-MITRA1',
        Username: 'mitrapasif',
        Password: 'password123',
        NamaLengkap: 'Budi Santoso',
        Role: 'User Biasa',
        Status: 'Aktif',
        IDSekutuPasif: 'SP-001'
      },
      {
        ID: 'USR-NONAKTIF',
        Username: 'usermatilokal',
        Password: 'password123',
        NamaLengkap: 'Akun Terblokir',
        Role: 'User Biasa',
        Status: 'Nonaktif'
      }
    ],
    DataSekutuPasif: [
      {
        ID: 'SP-001',
        NamaSekutu: 'Budi Santoso',
        PersentaseBagiHasil: 50,
        Status: 'Aktif',
        Kelompok: 'Sekutu Pasif (30%)',
        NoHP: '081234567890'
      }
    ],
    DataSekutuAktif: [
      {
        ID: 'SA-001',
        NamaSekutu: 'Gusti Muhammad Bahrudin',
        PersentaseBagiHasil: 100,
        Status: 'Aktif',
        Kelompok: 'Sekutu Aktif (50%)',
        NoHP: '081298765432'
      }
    ],
    DataProyek: [
      {
        ID: 'PRJ-001',
        NamaProyek: 'Pembangunan Saluran Drainase Kali Mas',
        Klien: 'Dinas PUPR',
        NilaiKontrak: 150000000,
        Status: 'Lunas',
        TanggalMulai: '2026-01-10',
        TanggalSelesai: '2026-03-20',
        Bintang: true,
        TampilLandingPage: true
      },
      {
        ID: 'PRJ-002',
        NamaProyek: 'Renovasi Gedung Pertemuan',
        Klien: 'PT Maju Bersama',
        NilaiKontrak: 75000000,
        Status: 'Berjalan',
        TanggalMulai: '2026-02-01',
        TanggalSelesai: '2026-05-01',
        Bintang: false,
        TampilLandingPage: false
      }
    ],
    DataBelanjaProyek: [
      {
        ID: 'BLJ-001',
        IDProyek: 'PRJ-001',
        Tanggal: '2026-01-15',
        Kategori: 'Material Proyek',
        Uraian: 'Semen Gresik 100 Sak',
        Jumlah: 100,
        HargaSatuan: 65000,
        Nominal: 6500000,
        SumberBarang: 'kas'
      }
    ],
    ArusKas: [
      {
        ID: 'KAS-001',
        Tanggal: '2026-01-12',
        JenisArusKas: 'Pemasukan',
        Kategori: 'Termin Proyek',
        Nominal: 150000000,
        Keterangan: 'Penerimaan termin lunas PRJ-001'
      },
      {
        ID: 'KAS-002',
        Tanggal: '2026-01-15',
        JenisArusKas: 'Pengeluaran (Belanja)',
        Kategori: 'Material Proyek',
        Nominal: 6500000,
        Keterangan: 'Belanja Semen Gresik [BELANJA:BLJ-001]'
      }
    ],
    PencatatanModal: [
      {
        ID: 'MDL-001',
        IDSekutu: 'SP-001',
        Tanggal: '2026-01-01',
        JenisTransaksi: 'Setoran Modal',
        Nominal: 50000000,
        Keterangan: 'Modal awal sekutu pasif'
      }
    ],
    PembagianKeuntungan: [
      {
        ID: 'DIV-001',
        IDProyek: 'PRJ-001',
        IDSekutu: 'SP-001',
        NominalBagian: 21525000,
        Dibuat: '2026-03-21 10:00:00',
        StatusPembayaran: 'Lunas',
        Keterangan: 'Dividen PRJ-001 [PENERIMA:SP-001]'
      }
    ],
    PenarikanDividen: [],
    DataPajak: [
      {
        ID: 'PJK-001',
        JenisPajak: 'PPN 11%',
        Nominal: 16500000,
        TanggalBayar: '2026-03-25',
        StatusPembayaran: 'Sudah Bayar',
        Keterangan: 'PPN Proyek PRJ-001'
      }
    ],
    DataInvoice: [],
    DataAset: [],
    DataPersediaan: [
      {
        ID: 'PSD-001',
        NamaBarang: 'Besi Beton 10mm',
        Kategori: 'Material Pokok',
        Jumlah: 50,
        Satuan: 'Batang',
        HargaSatuan: 85000,
        TanggalMasuk: '2026-01-05'
      }
    ]
  };
}

let db = createInitialState();

module.exports = {
  getDb: () => db,
  resetDb: () => { db = createInitialState(); return db; },
  setDb: (newState) => { db = Object.assign({}, createInitialState(), newState); return db; }
};

