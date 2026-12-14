import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import bcrypt from 'bcryptjs'

export const DATA_DIR = process.env.DATA_DIR ?? join(process.cwd(), 'data')
export const UPLOAD_DIR = join(DATA_DIR, 'uploads')
export const TMP_DIR = join(DATA_DIR, 'tmp')
mkdirSync(UPLOAD_DIR, { recursive: true })
mkdirSync(TMP_DIR, { recursive: true })

export const db = new DatabaseSync(join(DATA_DIR, 'sib.db'))
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;')

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  nama TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'mahasiswa')),
  password_hash TEXT NOT NULL,
  no_absen INTEGER,
  jabatan TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS tracks (
  id INTEGER PRIMARY KEY,
  judul TEXT NOT NULL,
  artis TEXT NOT NULL DEFAULT '',
  file TEXT NOT NULL,
  urutan INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS photos (
  id INTEGER PRIMARY KEY,
  file TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS videos (
  id INTEGER PRIMARY KEY,
  file TEXT NOT NULL,
  poster TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  durasi REAL NOT NULL,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS profil (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  bio TEXT NOT NULL DEFAULT '',
  nim TEXT NOT NULL DEFAULT '',
  skill TEXT NOT NULL DEFAULT '',
  avatar TEXT,
  instagram TEXT NOT NULL DEFAULT '',
  tiktok TEXT NOT NULL DEFAULT '',
  x TEXT NOT NULL DEFAULT '',
  linkedin TEXT NOT NULL DEFAULT '',
  github TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  judul TEXT NOT NULL,
  deskripsi TEXT NOT NULL DEFAULT '',
  tech TEXT NOT NULL DEFAULT '',
  demo_url TEXT NOT NULL DEFAULT '',
  repo_url TEXT NOT NULL DEFAULT '',
  cover TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS links (
  id INTEGER PRIMARY KEY,
  label TEXT NOT NULL,
  url TEXT NOT NULL,
  keterangan TEXT NOT NULL DEFAULT '',
  urutan INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS announcements (
  id INTEGER PRIMARY KEY,
  isi TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS kas (
  id INTEGER PRIMARY KEY,
  tipe TEXT NOT NULL CHECK (tipe IN ('masuk', 'keluar')),
  jumlah INTEGER NOT NULL CHECK (jumlah > 0),
  keterangan TEXT NOT NULL DEFAULT '',
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  tanggal TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS tugas (
  id INTEGER PRIMARY KEY,
  judul TEXT NOT NULL,
  matkul TEXT NOT NULL DEFAULT '',
  keterangan TEXT NOT NULL DEFAULT '',
  kuota INTEGER,
  terbuka INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS kelompok (
  id INTEGER PRIMARY KEY,
  tugas_id INTEGER NOT NULL REFERENCES tugas(id) ON DELETE CASCADE,
  nama TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS anggota_kelompok (
  id INTEGER PRIMARY KEY,
  tugas_id INTEGER NOT NULL REFERENCES tugas(id) ON DELETE CASCADE,
  kelompok_id INTEGER NOT NULL REFERENCES kelompok(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'menunggu' CHECK (status IN ('menunggu', 'diterima', 'ditolak')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (tugas_id, user_id)
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`)

export const DEFAULT_MHS_PASSWORD = process.env.DEFAULT_MHS_PASSWORD ?? 'sib12345'

function seed() {
  const ada = db.prepare('SELECT COUNT(*) AS n FROM users').get() as { n: number }
  if (ada.n > 0) return

  const adminPass = process.env.ADMIN_PASSWORD ?? 'admin-sib'
  const ins = db.prepare(
    'INSERT INTO users (username, nama, role, password_hash, no_absen, jabatan) VALUES (?, ?, ?, ?, ?, ?)',
  )
  ins.run('admin', 'Admin SI/B', 'admin', bcrypt.hashSync(adminPass, 10), null, null)

  const mhsHash = bcrypt.hashSync(DEFAULT_MHS_PASSWORD, 10)
  const jabatan = ['ketua kelas', 'wakil', 'sekretaris', 'bendahara']
  for (let i = 1; i <= 28; i++) {
    const n = String(i).padStart(2, '0')
    ins.run(`mhs${n}`, `Mahasiswa ${n}`, 'mahasiswa', mhsHash, i, jabatan[i - 1] ?? null)
  }

  const link = db.prepare('INSERT INTO links (label, url, keterangan, urutan) VALUES (?, ?, ?, ?)')
  link.run('SIA Kaputama', 'https://sia.kaputama.ac.id/', 'KRS, KHS, nilai, biodata', 1)
  link.run('E-Learning Kaputama', 'https://e-learning.kaputama.ac.id/', 'materi & tugas dosen', 2)
  link.run('Website Kaputama', 'https://kaputama.ac.id/', 'info & berita kampus', 3)
  link.run('PDDikti', 'https://pddikti.kemdiktisaintek.go.id/', 'cek status mahasiswa', 4)
  link.run('Google Drive Kelas', '#', 'ganti link-nya di panel admin', 5)
  link.run('Grup WhatsApp', '#', 'ganti link-nya di panel admin', 6)

  db.prepare("INSERT INTO settings (key, value) VALUES ('iuran', '5000')").run()
  db.prepare('INSERT INTO announcements (isi) VALUES (?)').run(
    'Website kelas sudah online. Login pakai akun masing-masing, lalu ganti password.',
  )
  console.log(`[seed] admin / ${process.env.ADMIN_PASSWORD ? '(ADMIN_PASSWORD)' : adminPass}`)
  console.log(`[seed] mhs01..mhs28 / ${process.env.DEFAULT_MHS_PASSWORD ? '(DEFAULT_MHS_PASSWORD)' : DEFAULT_MHS_PASSWORD}`)
}
seed()
