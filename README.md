# SI/B

Website kelas Sistem Informasi B. Vite + React + TypeScript di frontend, Hono + SQLite (`node:sqlite`) di backend. Butuh Node.js 24+ dan `ffmpeg` (untuk memotong video pendek; path bisa diatur lewat env `FFMPEG_PATH` / `FFPROBE_PATH`).

```bash
npm install
npm run dev     # web http://localhost:5173, api :3001
npm run build && npm start   # production, satu server di PORT (default 3001)
```

## Akun

Dibuat otomatis saat database pertama kali dibuat:

| role | username | password default |
| --- | --- | --- |
| admin | `admin` | `admin-sib` (atau env `ADMIN_PASSWORD`) |
| mahasiswa | `mhs01` … `mhs28` | `sib12345` (atau env `DEFAULT_MHS_PASSWORD`) |

Ganti password setelah login (menu nama di kanan atas). Nama asli mahasiswa diubah admin di Panel admin → akun.

## Hak akses

- **Admin:** musik beranda, uang kas, tugas kelompok (buat kelompok, acc/tolak anggota), pengumuman, direct link, akun mahasiswa, hapus foto galeri, edit/hapus profil & projek siapa saja.
- **Mahasiswa:** punya halaman profil sendiri di `/m/<username>` (foto, bio, skill, sosmed, GitHub, projek yang tampil juga di section pameran), pilih kelompok (menunggu acc admin), upload/hapus foto & video pendek (maks 30 detik, video panjang dipotong) sendiri di galeri, lihat uang kas, ganti password.
- **Tamu:** jadwal, link, kelompok, galeri, pameran, profil mahasiswa, musik. Uang kas hanya untuk yang login.

## Data

Database dan file upload ada di `data/` (atau env `DATA_DIR`). Jadwal kuliah ada di `src/data/kelas.ts`.
