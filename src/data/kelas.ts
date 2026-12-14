export type Jenis = 'Teori' | 'Praktek'

export type Sesi = {
  matkul: string
  jenis?: Jenis
  ruang: string
  sks: number
  mulai: string
  selesai: string
}

export type Hari = {
  nama: string
  /** 1 = Senin ... 5 = Jumat (sesuai Date#getDay) */
  index: number
  sesi: Sesi[]
}

export const KELAS = {
  kode: 'SI/B',
  nama: 'Sistem Informasi B',
  jumlahMahasiswa: 28,
}

export const JADWAL: Hari[] = [
  {
    nama: 'Senin',
    index: 1,
    sesi: [{ matkul: 'Tata Kelola TI', ruang: 'Ruang 204', sks: 2, mulai: '08:00', selesai: '09:30' }],
  },
  {
    nama: 'Selasa',
    index: 2,
    sesi: [
      { matkul: 'Big Data', jenis: 'Teori', ruang: 'Ruang 210', sks: 2, mulai: '08:00', selesai: '09:30' },
      { matkul: 'Big Data', jenis: 'Praktek', ruang: 'Lab 2', sks: 2, mulai: '09:45', selesai: '10:30' },
    ],
  },
  {
    nama: 'Rabu',
    index: 3,
    sesi: [{ matkul: 'APSI', ruang: 'Ruang 210', sks: 3, mulai: '08:00', selesai: '10:30' }],
  },
  {
    nama: 'Kamis',
    index: 4,
    sesi: [
      { matkul: 'Transformasi Digital', ruang: 'Ruang 211', sks: 3, mulai: '08:00', selesai: '10:30' },
      { matkul: 'Keamanan Jaringan', ruang: 'Ruang 211', sks: 2, mulai: '13:15', selesai: '14:15' },
    ],
  },
  {
    nama: 'Jumat',
    index: 5,
    sesi: [
      { matkul: 'Pengembang Web', jenis: 'Praktek', ruang: 'Lab 2', sks: 2, mulai: '08:00', selesai: '09:30' },
      { matkul: 'Pengembang Web', jenis: 'Teori', ruang: 'Ruang 208', sks: 2, mulai: '09:30', selesai: '11:00' },
      { matkul: 'Struktur Data', jenis: 'Teori', ruang: 'Ruang 210', sks: 2, mulai: '11:00', selesai: '12:30' },
      { matkul: 'Struktur Data', jenis: 'Praktek', ruang: 'Lab 2', sks: 2, mulai: '14:00', selesai: '15:30' },
    ],
  },
]

/** Ganti dengan nama asli. Urutan = nomor absen. */
export const MAHASISWA: { nama: string; peran?: string }[] = Array.from(
  { length: KELAS.jumlahMahasiswa },
  (_, i) => ({ nama: `Mahasiswa ${String(i + 1).padStart(2, '0')}` }),
)
MAHASISWA[0].peran = 'ketua kelas'
MAHASISWA[1].peran = 'wakil'
MAHASISWA[2].peran = 'sekretaris'
MAHASISWA[3].peran = 'bendahara'

export const PENGUMUMAN: { tanggal: string; isi: string }[] = [
  { tanggal: '—', isi: 'Belum ada pengumuman. Edit di src/data/kelas.ts.' },
]
