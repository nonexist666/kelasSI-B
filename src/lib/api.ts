export type Role = 'admin' | 'mahasiswa'
export type User = { id: number; username: string; nama: string; role: Role }
export type Mahasiswa = { id: number; nama: string; no_absen: number | null; jabatan: string | null }
export type Track = { id: number; judul: string; artis: string; file: string }
export type Photo = { id: number; file: string; caption: string; created_at: string; user_id: number | null; uploader: string | null }
export type Video = { id: number; file: string; poster: string; caption: string; durasi: number; created_at: string; user_id: number | null; uploader: string | null }
export type Link = { id: number; label: string; url: string; keterangan: string }
export type Pengumuman = { id: number; isi: string; created_at: string }
export type StatusAnggota = 'menunggu' | 'diterima' | 'ditolak'
export type AnggotaKelompok = { id: number; user_id: number; nama: string; no_absen: number | null; status: StatusAnggota }
export type Kelompok = { id: number; nama: string; anggota: AnggotaKelompok[] }
export type Tugas = {
  id: number
  judul: string
  matkul: string
  keterangan: string
  kuota: number | null
  terbuka: boolean
  created_at: string
  kelompok: Kelompok[]
}
export type PublicData = {
  mahasiswa: Mahasiswa[]
  tracks: Track[]
  photos: Photo[]
  videos: Video[]
  links: Link[]
  announcements: Pengumuman[]
  tugas: Tugas[]
}
export type Transaksi = { id: number; tipe: 'masuk' | 'keluar'; jumlah: number; keterangan: string; tanggal: string; user_id: number | null; nama: string | null }
export type KasData = {
  transaksi: Transaksi[]
  ringkasan: { masuk: number; keluar: number; saldo: number }
  perMahasiswa: { id: number; nama: string; no_absen: number | null; total: number }[]
  iuran: number
}
export type Akun = { id: number; username: string; nama: string; role: Role; no_absen: number | null; jabatan: string | null }

export async function api<T = { ok: true }>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, ...rest } = init
  const res = await fetch(path, {
    credentials: 'same-origin',
    ...rest,
    headers: json !== undefined ? { 'content-type': 'application/json', ...rest.headers } : rest.headers,
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `error ${res.status}`)
  return data as T
}

export const fileUrl = (f: string) => `/uploads/${f}`

export const rupiah = (n: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n)

export const tanggalPendek = (iso: string) =>
  new Date(iso.length === 10 ? `${iso}T00:00:00` : `${iso.replace(' ', 'T')}Z`).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

export const hariIniISO = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date())
