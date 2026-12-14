# SI/B — website kelas Sistem Informasi B

Website kelas bergaya zine fotokopian / mixtape underground. Isinya jadwal kuliah (sebagai "tracklist"), direct link kampus, papan pengumuman, tugas kelompok, galeri foto & video pendek, pameran projek, uang kas, profil 28 mahasiswa, dan pemutar musik di beranda.

## Teknologi

| bagian | dipakai |
| --- | --- |
| frontend | Vite, React 19, TypeScript, React Router |
| backend | Hono di atas Node.js (`@hono/node-server`) |
| database | SQLite bawaan Node (`node:sqlite`), satu file `data/sib.db` |
| login | password di-hash bcrypt, sesi via cookie HTTP-only `sib_sesi` (30 hari) |
| video | `ffmpeg` / `ffprobe` untuk memotong video jadi maks 30 detik |

## Menjalankan

Syarat: **Node.js 24+** dan **ffmpeg** terpasang.

```bash
npm install
npm run dev
```

- Web: http://localhost:5173
- API: http://localhost:3001 (Vite mem-proxy `/api` dan `/uploads` ke sini, lihat `vite.config.ts`)

Production (satu server melayani API + hasil build):

```bash
npm run build
npm start          # PORT default 3001
```

Perintah lain: `npm run lint` (oxlint), `npx tsc -p tsconfig.server.json` (cek tipe backend).

### Environment variable (opsional)

| nama | default | fungsi |
| --- | --- | --- |
| `PORT` | `3001` | port server |
| `DATA_DIR` | `./data` | lokasi database, upload, file sementara |
| `ADMIN_PASSWORD` | `admin-sib` | password admin saat database pertama kali dibuat |
| `DEFAULT_MHS_PASSWORD` | `sib12345` | password awal semua akun mahasiswa |
| `FFMPEG_PATH` / `FFPROBE_PATH` | `ffmpeg` / `ffprobe` | lokasi binary ffmpeg |

## Akun awal

Dibuat otomatis saat `data/sib.db` belum ada:

| role | username | password |
| --- | --- | --- |
| admin | `admin` | `admin-sib` (atau `ADMIN_PASSWORD`) |
| mahasiswa | `mhs01` … `mhs28` | `sib12345` (atau `DEFAULT_MHS_PASSWORD`) |

**Ganti password admin sebelum dipakai beneran.** Nama asli mahasiswa diisi admin di Panel admin → akun.

## Hak akses

| fitur | tamu | mahasiswa | admin |
| --- | --- | --- | --- |
| jadwal, link, pengumuman, musik | lihat | lihat | kelola link, pengumuman, playlist |
| tugas kelompok | lihat | daftar ke kelompok (menunggu acc) | buat tugas & kelompok, acc / tolak / keluarkan |
| galeri foto & video pendek | lihat | upload, hapus milik sendiri | hapus semua |
| profil & pameran projek | lihat | edit profil & projek sendiri | edit / hapus semua |
| uang kas | — | lihat (transparan) | catat masuk/keluar, atur iuran |
| akun | — | ganti password | tambah/edit/hapus akun, reset password |

## Struktur folder

```
server/
  db.ts          skema SQLite + data awal (akun, link)
  index.ts       semua endpoint API, login, upload, potong video
src/
  main.tsx       entry React (BrowserRouter + StoreProvider)
  App.tsx        daftar route halaman
  data/kelas.ts  jadwal kuliah (statis, edit di sini)
  lib/
    api.ts       tipe data + helper fetch `api()` + format rupiah/tanggal
    store.tsx    state global: user login + data publik (`useStore()`)
    waktu.ts     jam WIB & kelas yang sedang/akan berlangsung
  pages/
    Home.tsx     beranda, menyusun semua section
    Login.tsx    form login
    Akun.tsx     ganti password
    Profil.tsx   halaman profil mahasiswa /m/:username + editor projek
    Admin.tsx    panel admin (tab kas, kelompok, musik, pengumuman, link, akun)
  components/    satu file per section beranda (Tracklist, Links, Kelompok,
                 Galeri, VideoPendek, Pameran, Kas, Anggota, Player, …)
  index.css      seluruh styling (tanpa framework CSS)
data/            (dibuat otomatis, tidak masuk git) sib.db, uploads/, tmp/
```

## Alur kode

### 1. Halaman dibuka
1. `main.tsx` membungkus aplikasi dengan `StoreProvider`.
2. `store.tsx` memanggil `GET /api/auth/me` (siapa yang login, dibaca dari cookie) lalu `GET /api/public`, yang mengembalikan semua data beranda sekaligus: mahasiswa, playlist, foto, video, projek, link, pengumuman, tugas kelompok.
3. `Home.tsx` mengambil data itu lewat `useStore()` dan membagikannya ke tiap komponen section.
4. Jadwal tidak dari database: `Tracklist`, `Matkul`, dan `NowPlaying` membaca `src/data/kelas.ts`, dan `waktu.ts` menghitung kelas yang sedang berjalan berdasarkan jam WIB.

### 2. Login
1. `Login.tsx` → `POST /api/auth/login`.
2. Server mencocokkan password dengan hash bcrypt (maks 5 kali gagal per 5 menit), membuat token acak di tabel `sessions`, lalu mengirim cookie `sib_sesi`.
3. Setiap request `/api/*` melewati middleware yang membaca cookie itu dan menaruh user di `c.get('user')`.
4. Endpoint dijaga `perluLogin` (harus login) atau `perluAdmin` (harus admin). Untuk data milik orang (foto, video, profil, projek), server mengecek pemiliknya sendiri.

### 3. Mengubah data
Semua form memanggil `api()` di `src/lib/api.ts` (JSON atau `FormData` untuk upload). Setelah berhasil, komponen memanggil `muatUlang()` dari store, sehingga `/api/public` diambil ulang dan semua section ikut ter-update.

### 4. Upload file
- Foto, cover projek, foto profil, dan lagu disimpan di `data/uploads/` dengan nama UUID acak (`simpanFile()` di `server/index.ts`). Format dan ukuran dicek: gambar maks 8 MB, lagu maks 25 MB.
- File disajikan lewat `/uploads/<nama>`.

### 5. Video pendek
1. `VideoPendek.tsx` memutar file langsung di browser untuk preview. Kalau durasinya lebih dari 30 detik, muncul slider **mulai** dan **panjang**, plus tombol preview potongan.
2. File asli dan angka `mulai` & `durasi` dikirim ke `POST /api/videos` (maks 200 MB).
3. Server menyimpan file sementara di `data/tmp`, mengecek isinya dengan `ffprobe`, lalu `ffmpeg` memotong (maks 30 detik, dipaksa di server), mengubahnya ke MP4 H.264 maks 1280px, dan membuat thumbnail. Proses ffmpeg diantrekan satu per satu, dan file sementara dihapus.

### 6. Tugas kelompok
- Tabel: `tugas` → `kelompok` → `anggota_kelompok` (status `menunggu` / `diterima` / `ditolak`, unik per tugas + mahasiswa).
- Mahasiswa `POST /api/kelompok/:id/gabung`: tercatat `menunggu`. Mahasiswa boleh pindah atau batal selama belum diterima.
- Admin `PUT /api/anggota/:id` untuk acc/tolak, dengan pengecekan kuota per kelompok.

### 7. Uang kas
- Tabel `kas` berisi transaksi `masuk` (bisa dikaitkan ke mahasiswa) dan `keluar`.
- `GET /api/kas` (harus login) menghitung saldo, total, dan setoran per mahasiswa.
- Iuran mingguan disimpan di tabel `settings`.

## Daftar endpoint API

| method | path | akses |
| --- | --- | --- |
| POST | `/api/auth/login`, `/api/auth/logout` | semua |
| GET | `/api/auth/me` | semua |
| POST | `/api/auth/password` | login |
| GET | `/api/public` | semua |
| GET | `/api/kas` | login |
| POST, DELETE, PUT | `/api/kas`, `/api/kas/:id`, `/api/kas/iuran` | admin |
| POST, DELETE | `/api/tracks`, `/api/tracks/:id`, `/api/tracks/:id/geser` | admin |
| POST, DELETE | `/api/photos`, `/api/photos/:id` | login (hapus: pemilik/admin) |
| POST, DELETE | `/api/videos`, `/api/videos/:id` | login (hapus: pemilik/admin) |
| GET | `/api/profil/:username` | semua |
| PUT, POST | `/api/profil/:username`, `/api/profil/:username/avatar` | pemilik/admin |
| POST, PUT, DELETE | `/api/projects`, `/api/projects/:id` | login (ubah: pemilik/admin) |
| POST, PUT, DELETE | `/api/links`, `/api/links/:id` | admin |
| POST, DELETE | `/api/announcements`, `/api/announcements/:id` | admin |
| POST, PUT, DELETE | `/api/tugas`, `/api/tugas/:id`, `/api/tugas/:id/kelompok`, `/api/kelompok/:id`, `/api/anggota/:id` | admin |
| POST | `/api/kelompok/:id/gabung` | mahasiswa |
| DELETE | `/api/tugas/:id/gabung` | mahasiswa (batal daftar) |
| GET, POST, PUT, DELETE | `/api/users`, `/api/users/:id`, `/api/users/:id/reset` | admin |

## Mengubah konten

- **Jadwal / matkul:** `src/data/kelas.ts`
- **Teks ticker atas:** `src/components/Ticker.tsx`
- **Warna & font:** variabel CSS di awal `src/index.css`
- **Link default saat database baru:** `server/db.ts`
- Data lain (nama mahasiswa, link, pengumuman, musik, kas, kelompok) diatur lewat panel admin, bukan lewat kode.
