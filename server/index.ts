import { Hono, type Context, type Next } from 'hono'
import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { getCookie, setCookie, deleteCookie } from 'hono/cookie'
import { randomBytes, randomUUID } from 'node:crypto'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { writeFile, unlink } from 'node:fs/promises'
import { join, relative } from 'node:path'
import bcrypt from 'bcryptjs'
import { db, UPLOAD_DIR, TMP_DIR, DEFAULT_MHS_PASSWORD } from './db'

type User = { id: number; username: string; nama: string; role: 'admin' | 'mahasiswa' }
type Env = { Variables: { user: User | null } }

const app = new Hono<Env>()
const PROD = process.env.NODE_ENV === 'production'
const SESI_HARI = 30
const COOKIE = 'sib_sesi'

/* ---------- auth ---------- */

app.use('/api/*', async (c, next) => {
  const token = getCookie(c, COOKIE)
  let user: User | null = null
  if (token) {
    user =
      (db
        .prepare(
          `SELECT u.id, u.username, u.nama, u.role FROM sessions s JOIN users u ON u.id = s.user_id
           WHERE s.token = ? AND s.expires_at > ?`,
        )
        .get(token, Date.now()) as User | undefined) ?? null
  }
  c.set('user', user)
  await next()
})

const perluLogin = async (c: Context<Env>, next: Next) => {
  if (!c.get('user')) return c.json({ error: 'login dulu' }, 401)
  await next()
}
const perluAdmin = async (c: Context<Env>, next: Next) => {
  if (c.get('user')?.role !== 'admin') return c.json({ error: 'khusus admin' }, 403)
  await next()
}

const percobaan = new Map<string, { n: number; sampai: number }>()

app.post('/api/auth/login', async (c) => {
  const { username, password } = await c.req.json<{ username?: string; password?: string }>()
  const key = String(username ?? '').toLowerCase()
  const p = percobaan.get(key)
  if (p && p.n >= 5 && p.sampai > Date.now()) return c.json({ error: 'terlalu banyak percobaan, tunggu 5 menit' }, 429)

  const row = db.prepare('SELECT id, password_hash FROM users WHERE username = ?').get(key) as
    | { id: number; password_hash: string }
    | undefined
  if (!row || !bcrypt.compareSync(String(password ?? ''), row.password_hash)) {
    percobaan.set(key, { n: (p && p.sampai > Date.now() ? p.n : 0) + 1, sampai: Date.now() + 5 * 60_000 })
    return c.json({ error: 'username atau password salah' }, 401)
  }
  percobaan.delete(key)
  const token = randomBytes(32).toString('hex')
  db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(
    token,
    row.id,
    Date.now() + SESI_HARI * 86_400_000,
  )
  setCookie(c, COOKIE, token, { httpOnly: true, sameSite: 'Lax', secure: PROD, path: '/', maxAge: SESI_HARI * 86_400 })
  return c.json({ ok: true })
})

app.post('/api/auth/logout', (c) => {
  const token = getCookie(c, COOKIE)
  if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(token)
  deleteCookie(c, COOKIE, { path: '/' })
  return c.json({ ok: true })
})

app.get('/api/auth/me', (c) => c.json({ user: c.get('user') }))

app.post('/api/auth/password', perluLogin, async (c) => {
  const { lama, baru } = await c.req.json<{ lama?: string; baru?: string }>()
  const u = c.get('user')!
  const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(u.id) as { password_hash: string }
  if (!bcrypt.compareSync(String(lama ?? ''), row.password_hash)) return c.json({ error: 'password lama salah' }, 400)
  if (String(baru ?? '').length < 6) return c.json({ error: 'password baru minimal 6 karakter' }, 400)
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(bcrypt.hashSync(String(baru), 10), u.id)
  return c.json({ ok: true })
})

/* ---------- upload helper ---------- */

const EKSTENSI: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/ogg': 'ogg',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/aac': 'aac',
}

async function simpanFile(file: unknown, jenis: 'image' | 'audio', maksMB: number) {
  if (!(file instanceof File)) throw new Error('file wajib diisi')
  const izin = Object.entries(EKSTENSI).filter(([mime]) => mime.startsWith(`${jenis}/`))
  const dariNama = file.name.split('.').pop()?.toLowerCase().replace('jpeg', 'jpg')
  const ext = izin.find(([mime]) => mime === file.type)?.[1] ?? izin.find(([, e]) => e === dariNama)?.[1]
  if (!ext) throw new Error('format file tidak didukung')
  if (file.size > maksMB * 1024 * 1024) throw new Error(`maksimal ${maksMB} MB`)
  const nama = `${randomUUID()}.${ext}`
  await writeFile(join(UPLOAD_DIR, nama), Buffer.from(await file.arrayBuffer()))
  return nama
}

async function hapusFile(nama: string) {
  const path = join(UPLOAD_DIR, nama)
  if (relative(UPLOAD_DIR, path).startsWith('..')) return
  await unlink(path).catch(() => {})
}

const gagal = (c: Context, e: unknown) => c.json({ error: e instanceof Error ? e.message : 'gagal' }, 400)
const idParam = (c: Context) => Number(c.req.param('id'))

/* ---------- public ---------- */

app.get('/api/public', (c) => {
  return c.json({
    mahasiswa: db
      .prepare(
        `SELECT u.id, u.username, u.nama, u.no_absen, u.jabatan, p.avatar FROM users u
         LEFT JOIN profil p ON p.user_id = u.id WHERE u.role = 'mahasiswa' ORDER BY u.no_absen, u.id`,
      )
      .all(),
    projects: db.prepare(`${SQL_PROJEK} ORDER BY pr.id DESC`).all(),
    tracks: db.prepare('SELECT id, judul, artis, file FROM tracks ORDER BY urutan, id').all(),
    videos: db
      .prepare(
        `SELECT v.id, v.file, v.poster, v.caption, v.durasi, v.created_at, v.user_id, u.nama AS uploader
         FROM videos v LEFT JOIN users u ON u.id = v.user_id ORDER BY v.id DESC`,
      )
      .all(),
    photos: db
      .prepare(
        `SELECT p.id, p.file, p.caption, p.created_at, p.user_id, u.nama AS uploader
         FROM photos p LEFT JOIN users u ON u.id = p.user_id ORDER BY p.id DESC`,
      )
      .all(),
    links: db.prepare('SELECT id, label, url, keterangan FROM links ORDER BY urutan, id').all(),
    announcements: db.prepare('SELECT id, isi, created_at FROM announcements ORDER BY id DESC').all(),
    tugas: daftarTugas(c.get('user')),
  })
})

/* ---------- kas ---------- */

function iuran() {
  return Number((db.prepare("SELECT value FROM settings WHERE key = 'iuran'").get() as { value: string }).value)
}

app.get('/api/kas', perluLogin, (c) => {
  const transaksi = db
    .prepare(
      `SELECT k.id, k.tipe, k.jumlah, k.keterangan, k.tanggal, k.user_id, u.nama
       FROM kas k LEFT JOIN users u ON u.id = k.user_id ORDER BY k.tanggal DESC, k.id DESC`,
    )
    .all()
  const r = db
    .prepare(
      `SELECT COALESCE(SUM(CASE WHEN tipe='masuk' THEN jumlah END),0) AS masuk,
              COALESCE(SUM(CASE WHEN tipe='keluar' THEN jumlah END),0) AS keluar FROM kas`,
    )
    .get() as { masuk: number; keluar: number }
  const perMahasiswa = db
    .prepare(
      `SELECT u.id, u.nama, u.no_absen, COALESCE(SUM(k.jumlah),0) AS total
       FROM users u LEFT JOIN kas k ON k.user_id = u.id AND k.tipe = 'masuk'
       WHERE u.role = 'mahasiswa' GROUP BY u.id ORDER BY u.no_absen, u.id`,
    )
    .all()
  return c.json({ transaksi, ringkasan: { ...r, saldo: r.masuk - r.keluar }, perMahasiswa, iuran: iuran() })
})

app.post('/api/kas', perluAdmin, async (c) => {
  const b = await c.req.json<{ tipe?: string; jumlah?: number; keterangan?: string; user_id?: number | null; tanggal?: string }>()
  const jumlah = Math.round(Number(b.jumlah))
  if (b.tipe !== 'masuk' && b.tipe !== 'keluar') return c.json({ error: 'tipe tidak valid' }, 400)
  if (!Number.isFinite(jumlah) || jumlah <= 0) return c.json({ error: 'jumlah harus lebih dari 0' }, 400)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(b.tanggal))) return c.json({ error: 'tanggal tidak valid' }, 400)
  db.prepare('INSERT INTO kas (tipe, jumlah, keterangan, user_id, tanggal) VALUES (?, ?, ?, ?, ?)').run(
    b.tipe,
    jumlah,
    String(b.keterangan ?? '').slice(0, 200),
    b.tipe === 'masuk' && b.user_id ? Number(b.user_id) : null,
    String(b.tanggal),
  )
  return c.json({ ok: true })
})

app.delete('/api/kas/:id', perluAdmin, (c) => {
  db.prepare('DELETE FROM kas WHERE id = ?').run(idParam(c))
  return c.json({ ok: true })
})

app.put('/api/kas/iuran', perluAdmin, async (c) => {
  const { iuran: v } = await c.req.json<{ iuran?: number }>()
  const n = Math.round(Number(v))
  if (!Number.isFinite(n) || n < 0) return c.json({ error: 'iuran tidak valid' }, 400)
  db.prepare("UPDATE settings SET value = ? WHERE key = 'iuran'").run(String(n))
  return c.json({ ok: true })
})

/* ---------- musik ---------- */

app.post('/api/tracks', perluAdmin, async (c) => {
  try {
    const body = await c.req.parseBody()
    const judul = String(body.judul ?? '').trim()
    if (!judul) throw new Error('judul wajib diisi')
    const file = await simpanFile(body.file, 'audio', 25)
    const max = db.prepare('SELECT COALESCE(MAX(urutan),0) AS m FROM tracks').get() as { m: number }
    db.prepare('INSERT INTO tracks (judul, artis, file, urutan) VALUES (?, ?, ?, ?)').run(
      judul.slice(0, 120),
      String(body.artis ?? '').trim().slice(0, 120),
      file,
      max.m + 1,
    )
    return c.json({ ok: true })
  } catch (e) {
    return gagal(c, e)
  }
})

app.post('/api/tracks/:id/geser', perluAdmin, async (c) => {
  const { arah } = await c.req.json<{ arah: 'naik' | 'turun' }>()
  const list = db.prepare('SELECT id FROM tracks ORDER BY urutan, id').all() as { id: number }[]
  const i = list.findIndex((t) => t.id === idParam(c))
  const j = arah === 'naik' ? i - 1 : i + 1
  if (i < 0 || j < 0 || j >= list.length) return c.json({ ok: true })
  ;[list[i], list[j]] = [list[j], list[i]]
  const up = db.prepare('UPDATE tracks SET urutan = ? WHERE id = ?')
  list.forEach((t, k) => up.run(k + 1, t.id))
  return c.json({ ok: true })
})

app.delete('/api/tracks/:id', perluAdmin, async (c) => {
  const t = db.prepare('SELECT file FROM tracks WHERE id = ?').get(idParam(c)) as { file: string } | undefined
  if (t) {
    db.prepare('DELETE FROM tracks WHERE id = ?').run(idParam(c))
    await hapusFile(t.file)
  }
  return c.json({ ok: true })
})

/* ---------- galeri ---------- */

app.post('/api/photos', perluLogin, async (c) => {
  try {
    const body = await c.req.parseBody()
    const file = await simpanFile(body.file, 'image', 8)
    db.prepare('INSERT INTO photos (file, caption, user_id) VALUES (?, ?, ?)').run(
      file,
      String(body.caption ?? '').trim().slice(0, 140),
      c.get('user')!.id,
    )
    return c.json({ ok: true })
  } catch (e) {
    return gagal(c, e)
  }
})

app.delete('/api/photos/:id', perluLogin, async (c) => {
  const u = c.get('user')!
  const p = db.prepare('SELECT file, user_id FROM photos WHERE id = ?').get(idParam(c)) as
    | { file: string; user_id: number | null }
    | undefined
  if (!p) return c.json({ ok: true })
  if (u.role !== 'admin' && p.user_id !== u.id) return c.json({ error: 'bukan foto kamu' }, 403)
  db.prepare('DELETE FROM photos WHERE id = ?').run(idParam(c))
  await hapusFile(p.file)
  return c.json({ ok: true })
})

/* ---------- video pendek ---------- */

const MAKS_DETIK = 30
const MAKS_VIDEO_MB = 200
const FFMPEG = process.env.FFMPEG_PATH ?? 'ffmpeg'
const FFPROBE = process.env.FFPROBE_PATH ?? 'ffprobe'
const exec = promisify(execFile)
const EKSTENSI_VIDEO = ['mp4', 'webm', 'mov', 'mkv', 'm4v', '3gp', 'avi']

let antrianFfmpeg: Promise<unknown> = Promise.resolve()
function antre<T>(fn: () => Promise<T>): Promise<T> {
  const jalan = antrianFfmpeg.then(fn, fn)
  antrianFfmpeg = jalan.catch(() => {})
  return jalan
}

async function durasiVideo(path: string) {
  const { stdout } = await exec(FFPROBE, ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=codec_type:format=duration', '-of', 'json', path])
  const info = JSON.parse(stdout) as { streams?: unknown[]; format?: { duration?: string } }
  const d = Number(info.format?.duration)
  if (!info.streams?.length || !Number.isFinite(d) || d <= 0) throw new Error('file ini bukan video')
  return d
}

app.post('/api/videos', perluLogin, async (c) => {
  const body = await c.req.parseBody()
  const file = body.file
  if (!(file instanceof File)) return c.json({ error: 'file wajib diisi' }, 400)
  const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
  if (!file.type.startsWith('video/') && !EKSTENSI_VIDEO.includes(ext)) return c.json({ error: 'format video tidak didukung' }, 400)
  if (file.size > MAKS_VIDEO_MB * 1024 * 1024) return c.json({ error: `video maksimal ${MAKS_VIDEO_MB} MB` }, 400)

  const id = randomUUID()
  const mentah = join(TMP_DIR, `${id}.${EKSTENSI_VIDEO.includes(ext) ? ext : 'bin'}`)
  const hasil = `${id}.mp4`
  const poster = `${id}.jpg`
  try {
    await writeFile(mentah, Buffer.from(await file.arrayBuffer()))
    const total = await durasiVideo(mentah).catch(() => {
      throw new Error('file ini bukan video atau rusak')
    })
    const mulai = Math.max(0, Number(body.mulai) || 0)
    if (mulai >= total) throw new Error('menit mulai melebihi panjang video')
    const minta = Number(body.durasi) || MAKS_DETIK
    const durasi = Math.min(MAKS_DETIK, Math.max(1, minta), total - mulai)

    await antre(async () => {
      await exec(
        FFMPEG,
        ['-y', '-v', 'error', '-ss', mulai.toFixed(2), '-i', mentah, '-t', durasi.toFixed(2),
          '-map', '0:v:0', '-map', '0:a:0?',
          '-vf', "scale='min(1280,iw)':'min(1280,ih)':force_original_aspect_ratio=decrease,scale=trunc(iw/2)*2:trunc(ih/2)*2",
          '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26', '-pix_fmt', 'yuv420p',
          '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', join(UPLOAD_DIR, hasil)],
        { timeout: 180_000 },
      )
      await exec(
        FFMPEG,
        ['-y', '-v', 'error', '-ss', Math.min(1, durasi / 2).toFixed(2), '-i', join(UPLOAD_DIR, hasil), '-frames:v', '1', '-vf', 'scale=480:-2', join(UPLOAD_DIR, poster)],
        { timeout: 60_000 },
      )
    })
    const durasiAkhir = await durasiVideo(join(UPLOAD_DIR, hasil))
    db.prepare('INSERT INTO videos (file, poster, caption, durasi, user_id) VALUES (?, ?, ?, ?, ?)').run(
      hasil,
      poster,
      String(body.caption ?? '').trim().slice(0, 140),
      Math.round(durasiAkhir * 10) / 10,
      c.get('user')!.id,
    )
    return c.json({ ok: true })
  } catch (e) {
    await hapusFile(hasil)
    await hapusFile(poster)
    const pesan = e instanceof Error && !('code' in e) ? e.message : 'gagal memproses video'
    return c.json({ error: pesan }, 400)
  } finally {
    await unlink(mentah).catch(() => {})
  }
})

app.delete('/api/videos/:id', perluLogin, async (c) => {
  const u = c.get('user')!
  const v = db.prepare('SELECT file, poster, user_id FROM videos WHERE id = ?').get(idParam(c)) as
    | { file: string; poster: string; user_id: number | null }
    | undefined
  if (!v) return c.json({ ok: true })
  if (u.role !== 'admin' && v.user_id !== u.id) return c.json({ error: 'bukan video kamu' }, 403)
  db.prepare('DELETE FROM videos WHERE id = ?').run(idParam(c))
  await hapusFile(v.file)
  await hapusFile(v.poster)
  return c.json({ ok: true })
})

/* ---------- profil & pameran ---------- */

const SQL_PROJEK = `SELECT pr.id, pr.judul, pr.deskripsi, pr.tech, pr.demo_url, pr.repo_url, pr.cover, pr.created_at,
  pr.user_id, u.nama, u.username FROM projects pr JOIN users u ON u.id = pr.user_id`
const SOSMED = ['instagram', 'tiktok', 'x', 'linkedin', 'github'] as const
const httpUrl = (u: string) => u === '' || /^https?:\/\/[^\s<>"]+$/i.test(u)

function cariUser(username: string) {
  return db.prepare('SELECT id, username, nama, role, no_absen, jabatan FROM users WHERE username = ?').get(username) as
    | { id: number; username: string; nama: string; role: string; no_absen: number | null; jabatan: string | null }
    | undefined
}

const bolehUbah = (c: Context<Env>, userId: number) => {
  const u = c.get('user')
  return !!u && (u.role === 'admin' || u.id === userId)
}

function pastikanProfil(userId: number) {
  db.prepare('INSERT OR IGNORE INTO profil (user_id) VALUES (?)').run(userId)
}

app.get('/api/profil/:username', (c) => {
  const u = cariUser(c.req.param('username') ?? '')
  if (!u) return c.json({ error: 'mahasiswa tidak ditemukan' }, 404)
  const profil = db
    .prepare('SELECT bio, nim, skill, avatar, instagram, tiktok, x, linkedin, github, website FROM profil WHERE user_id = ?')
    .get(u.id)
  const projects = db.prepare(`${SQL_PROJEK} WHERE pr.user_id = ? ORDER BY pr.id DESC`).all(u.id)
  return c.json({
    user: u,
    profil: profil ?? { bio: '', nim: '', skill: '', avatar: null, instagram: '', tiktok: '', x: '', linkedin: '', github: '', website: '' },
    projects,
  })
})

app.put('/api/profil/:username', perluLogin, async (c) => {
  const u = cariUser(c.req.param('username') ?? '')
  if (!u) return c.json({ error: 'mahasiswa tidak ditemukan' }, 404)
  if (!bolehUbah(c, u.id)) return c.json({ error: 'bukan profil kamu' }, 403)
  const b = await c.req.json<Record<string, unknown>>()
  const teks = (k: string, maks: number) => String(b[k] ?? '').trim().slice(0, maks)
  const sos = Object.fromEntries(SOSMED.map((k) => [k, teks(k, 120)]))
  for (const [k, v] of Object.entries(sos)) {
    if (/\s|[<>"]/.test(v) || (v.includes('://') && !httpUrl(v))) return c.json({ error: `${k} tidak valid` }, 400)
  }
  const website = teks('website', 200)
  if (!httpUrl(website)) return c.json({ error: 'website harus diawali https://' }, 400)
  pastikanProfil(u.id)
  db.prepare(
    `UPDATE profil SET bio = ?, nim = ?, skill = ?, instagram = ?, tiktok = ?, x = ?, linkedin = ?, github = ?, website = ?
     WHERE user_id = ?`,
  ).run(teks('bio', 600), teks('nim', 30), teks('skill', 200), sos.instagram, sos.tiktok, sos.x, sos.linkedin, sos.github, website, u.id)
  return c.json({ ok: true })
})

app.post('/api/profil/:username/avatar', perluLogin, async (c) => {
  const u = cariUser(c.req.param('username') ?? '')
  if (!u) return c.json({ error: 'mahasiswa tidak ditemukan' }, 404)
  if (!bolehUbah(c, u.id)) return c.json({ error: 'bukan profil kamu' }, 403)
  try {
    const file = await simpanFile((await c.req.parseBody()).file, 'image', 5)
    pastikanProfil(u.id)
    const lama = db.prepare('SELECT avatar FROM profil WHERE user_id = ?').get(u.id) as { avatar: string | null }
    db.prepare('UPDATE profil SET avatar = ? WHERE user_id = ?').run(file, u.id)
    if (lama.avatar) await hapusFile(lama.avatar)
    return c.json({ ok: true })
  } catch (e) {
    return gagal(c, e)
  }
})

function bacaProjek(b: Record<string, unknown>) {
  const teks = (k: string, maks: number) => String(b[k] ?? '').trim().slice(0, maks)
  const p = {
    judul: teks('judul', 100),
    deskripsi: teks('deskripsi', 1000),
    tech: teks('tech', 200),
    demo_url: teks('demo_url', 300),
    repo_url: teks('repo_url', 300),
  }
  if (!p.judul) throw new Error('judul projek wajib diisi')
  if (!httpUrl(p.demo_url) || !httpUrl(p.repo_url)) throw new Error('link harus diawali https://')
  return p
}

app.post('/api/projects', perluLogin, async (c) => {
  try {
    const b = await c.req.parseBody()
    const p = bacaProjek(b)
    const cover = b.cover instanceof File && b.cover.size > 0 ? await simpanFile(b.cover, 'image', 8) : null
    db.prepare('INSERT INTO projects (user_id, judul, deskripsi, tech, demo_url, repo_url, cover) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
      c.get('user')!.id, p.judul, p.deskripsi, p.tech, p.demo_url, p.repo_url, cover,
    )
    return c.json({ ok: true })
  } catch (e) {
    return gagal(c, e)
  }
})

app.put('/api/projects/:id', perluLogin, async (c) => {
  const lama = db.prepare('SELECT user_id, cover FROM projects WHERE id = ?').get(idParam(c)) as
    | { user_id: number; cover: string | null }
    | undefined
  if (!lama) return c.json({ error: 'projek tidak ada' }, 404)
  if (!bolehUbah(c, lama.user_id)) return c.json({ error: 'bukan projek kamu' }, 403)
  try {
    const b = await c.req.parseBody()
    const p = bacaProjek(b)
    const cover = b.cover instanceof File && b.cover.size > 0 ? await simpanFile(b.cover, 'image', 8) : lama.cover
    db.prepare('UPDATE projects SET judul = ?, deskripsi = ?, tech = ?, demo_url = ?, repo_url = ?, cover = ? WHERE id = ?').run(
      p.judul, p.deskripsi, p.tech, p.demo_url, p.repo_url, cover, idParam(c),
    )
    if (lama.cover && cover !== lama.cover) await hapusFile(lama.cover)
    return c.json({ ok: true })
  } catch (e) {
    return gagal(c, e)
  }
})

app.delete('/api/projects/:id', perluLogin, async (c) => {
  const lama = db.prepare('SELECT user_id, cover FROM projects WHERE id = ?').get(idParam(c)) as
    | { user_id: number; cover: string | null }
    | undefined
  if (!lama) return c.json({ ok: true })
  if (!bolehUbah(c, lama.user_id)) return c.json({ error: 'bukan projek kamu' }, 403)
  db.prepare('DELETE FROM projects WHERE id = ?').run(idParam(c))
  if (lama.cover) await hapusFile(lama.cover)
  return c.json({ ok: true })
})

/* ---------- links & pengumuman ---------- */

const urlValid = (u: string) => u === '#' || /^https?:\/\/\S+$/i.test(u)

app.post('/api/links', perluAdmin, async (c) => {
  const b = await c.req.json<{ label?: string; url?: string; keterangan?: string }>()
  if (!b.label?.trim() || !urlValid(String(b.url ?? ''))) return c.json({ error: 'label/url tidak valid' }, 400)
  const max = db.prepare('SELECT COALESCE(MAX(urutan),0) AS m FROM links').get() as { m: number }
  db.prepare('INSERT INTO links (label, url, keterangan, urutan) VALUES (?, ?, ?, ?)').run(
    b.label.trim(),
    String(b.url),
    String(b.keterangan ?? ''),
    max.m + 1,
  )
  return c.json({ ok: true })
})

app.put('/api/links/:id', perluAdmin, async (c) => {
  const b = await c.req.json<{ label?: string; url?: string; keterangan?: string }>()
  if (!b.label?.trim() || !urlValid(String(b.url ?? ''))) return c.json({ error: 'label/url tidak valid' }, 400)
  db.prepare('UPDATE links SET label = ?, url = ?, keterangan = ? WHERE id = ?').run(
    b.label.trim(),
    String(b.url),
    String(b.keterangan ?? ''),
    idParam(c),
  )
  return c.json({ ok: true })
})

app.delete('/api/links/:id', perluAdmin, (c) => {
  db.prepare('DELETE FROM links WHERE id = ?').run(idParam(c))
  return c.json({ ok: true })
})

app.post('/api/announcements', perluAdmin, async (c) => {
  const { isi } = await c.req.json<{ isi?: string }>()
  if (!isi?.trim()) return c.json({ error: 'isi wajib diisi' }, 400)
  db.prepare('INSERT INTO announcements (isi) VALUES (?)').run(isi.trim().slice(0, 500))
  return c.json({ ok: true })
})

app.delete('/api/announcements/:id', perluAdmin, (c) => {
  db.prepare('DELETE FROM announcements WHERE id = ?').run(idParam(c))
  return c.json({ ok: true })
})

/* ---------- kelompok ---------- */

type Tugas = { id: number; judul: string; matkul: string; keterangan: string; kuota: number | null; terbuka: number }
type Kelompok = { id: number; tugas_id: number; nama: string }
type Anggota = { id: number; kelompok_id: number; user_id: number; nama: string; no_absen: number | null; status: string }

function daftarTugas(user: User | null) {
  const tugas = db
    .prepare('SELECT id, judul, matkul, keterangan, kuota, terbuka, created_at FROM tugas ORDER BY id DESC')
    .all() as Tugas[]
  const kelompok = db.prepare('SELECT id, tugas_id, nama FROM kelompok ORDER BY id').all() as Kelompok[]
  const anggota = (
    db
      .prepare(
        `SELECT a.id, a.kelompok_id, a.user_id, a.status, u.nama, u.no_absen
         FROM anggota_kelompok a JOIN users u ON u.id = a.user_id ORDER BY a.status = 'diterima' DESC, a.id`,
      )
      .all() as Anggota[]
  ).filter((a) => a.status !== 'ditolak' || user?.role === 'admin' || a.user_id === user?.id)
  return tugas.map((t) => ({
    ...t,
    terbuka: !!t.terbuka,
    kelompok: kelompok
      .filter((k) => k.tugas_id === t.id)
      .map((k) => ({ id: k.id, nama: k.nama, anggota: anggota.filter((a) => a.kelompok_id === k.id) })),
  }))
}

const jumlahDiterima = (kelompokId: number) =>
  (db.prepare("SELECT COUNT(*) AS n FROM anggota_kelompok WHERE kelompok_id = ? AND status = 'diterima'").get(kelompokId) as { n: number }).n

function bacaTugas(b: { judul?: string; matkul?: string; keterangan?: string; kuota?: number | string | null }) {
  const judul = String(b.judul ?? '').trim().slice(0, 120)
  if (!judul) throw new Error('judul tugas wajib diisi')
  const kuota = b.kuota === null || b.kuota === '' || b.kuota === undefined ? null : Math.round(Number(b.kuota))
  if (kuota !== null && (!Number.isFinite(kuota) || kuota < 1 || kuota > 28)) throw new Error('kuota 1–28 orang')
  return { judul, matkul: String(b.matkul ?? '').slice(0, 80), keterangan: String(b.keterangan ?? '').slice(0, 500), kuota }
}

app.post('/api/tugas', perluAdmin, async (c) => {
  try {
    const b = await c.req.json<{ judul?: string; matkul?: string; keterangan?: string; kuota?: number | null; kelompok?: string[] }>()
    const t = bacaTugas(b)
    const nama = (b.kelompok ?? []).map((n) => String(n).trim().slice(0, 60)).filter(Boolean)
    if (nama.length === 0) throw new Error('minimal 1 kelompok')
    if (nama.length > 28) throw new Error('maksimal 28 kelompok')
    const { lastInsertRowid } = db
      .prepare('INSERT INTO tugas (judul, matkul, keterangan, kuota) VALUES (?, ?, ?, ?)')
      .run(t.judul, t.matkul, t.keterangan, t.kuota)
    const ins = db.prepare('INSERT INTO kelompok (tugas_id, nama) VALUES (?, ?)')
    for (const n of nama) ins.run(lastInsertRowid, n)
    return c.json({ ok: true })
  } catch (e) {
    return gagal(c, e)
  }
})

app.put('/api/tugas/:id', perluAdmin, async (c) => {
  try {
    const b = await c.req.json<{ judul?: string; matkul?: string; keterangan?: string; kuota?: number | null; terbuka?: boolean }>()
    const id = idParam(c)
    if (b.judul === undefined && typeof b.terbuka === 'boolean') {
      db.prepare('UPDATE tugas SET terbuka = ? WHERE id = ?').run(b.terbuka ? 1 : 0, id)
    } else {
      const t = bacaTugas(b)
      db.prepare('UPDATE tugas SET judul = ?, matkul = ?, keterangan = ?, kuota = ? WHERE id = ?').run(t.judul, t.matkul, t.keterangan, t.kuota, id)
    }
    return c.json({ ok: true })
  } catch (e) {
    return gagal(c, e)
  }
})

app.delete('/api/tugas/:id', perluAdmin, (c) => {
  db.prepare('DELETE FROM tugas WHERE id = ?').run(idParam(c))
  return c.json({ ok: true })
})

app.post('/api/tugas/:id/kelompok', perluAdmin, async (c) => {
  const { nama } = await c.req.json<{ nama?: string }>()
  const n = String(nama ?? '').trim().slice(0, 60)
  if (!n) return c.json({ error: 'nama kelompok wajib diisi' }, 400)
  if (!db.prepare('SELECT 1 FROM tugas WHERE id = ?').get(idParam(c))) return c.json({ error: 'tugas tidak ada' }, 404)
  db.prepare('INSERT INTO kelompok (tugas_id, nama) VALUES (?, ?)').run(idParam(c), n)
  return c.json({ ok: true })
})

app.put('/api/kelompok/:id', perluAdmin, async (c) => {
  const { nama } = await c.req.json<{ nama?: string }>()
  const n = String(nama ?? '').trim().slice(0, 60)
  if (!n) return c.json({ error: 'nama kelompok wajib diisi' }, 400)
  db.prepare('UPDATE kelompok SET nama = ? WHERE id = ?').run(n, idParam(c))
  return c.json({ ok: true })
})

app.delete('/api/kelompok/:id', perluAdmin, (c) => {
  db.prepare('DELETE FROM kelompok WHERE id = ?').run(idParam(c))
  return c.json({ ok: true })
})

app.post('/api/kelompok/:id/gabung', perluLogin, (c) => {
  const user = c.get('user')!
  if (user.role !== 'mahasiswa') return c.json({ error: 'khusus mahasiswa' }, 403)
  const k = db
    .prepare('SELECT k.id, k.tugas_id, t.kuota, t.terbuka FROM kelompok k JOIN tugas t ON t.id = k.tugas_id WHERE k.id = ?')
    .get(idParam(c)) as { id: number; tugas_id: number; kuota: number | null; terbuka: number } | undefined
  if (!k) return c.json({ error: 'kelompok tidak ada' }, 404)
  if (!k.terbuka) return c.json({ error: 'pendaftaran sudah ditutup admin' }, 400)
  if (k.kuota !== null && jumlahDiterima(k.id) >= k.kuota) return c.json({ error: 'kelompok sudah penuh' }, 400)
  const lama = db
    .prepare('SELECT id, status FROM anggota_kelompok WHERE tugas_id = ? AND user_id = ?')
    .get(k.tugas_id, user.id) as { id: number; status: string } | undefined
  if (lama?.status === 'diterima') return c.json({ error: 'kamu sudah diterima di kelompok lain. minta admin kalau mau pindah' }, 400)
  if (lama) {
    db.prepare("UPDATE anggota_kelompok SET kelompok_id = ?, status = 'menunggu', created_at = datetime('now') WHERE id = ?").run(k.id, lama.id)
  } else {
    db.prepare('INSERT INTO anggota_kelompok (tugas_id, kelompok_id, user_id) VALUES (?, ?, ?)').run(k.tugas_id, k.id, user.id)
  }
  return c.json({ ok: true })
})

app.delete('/api/tugas/:id/gabung', perluLogin, (c) => {
  const r = db
    .prepare("DELETE FROM anggota_kelompok WHERE tugas_id = ? AND user_id = ? AND status != 'diterima'")
    .run(idParam(c), c.get('user')!.id)
  if (!r.changes) return c.json({ error: 'tidak bisa dibatalkan, sudah diterima admin' }, 400)
  return c.json({ ok: true })
})

app.put('/api/anggota/:id', perluAdmin, async (c) => {
  const { status } = await c.req.json<{ status?: string }>()
  if (status !== 'diterima' && status !== 'ditolak' && status !== 'menunggu') return c.json({ error: 'status tidak valid' }, 400)
  const a = db.prepare('SELECT kelompok_id, status FROM anggota_kelompok WHERE id = ?').get(idParam(c)) as
    | { kelompok_id: number; status: string }
    | undefined
  if (!a) return c.json({ error: 'data tidak ada' }, 404)
  if (status === 'diterima' && a.status !== 'diterima') {
    const kuota = (db.prepare('SELECT t.kuota FROM kelompok k JOIN tugas t ON t.id = k.tugas_id WHERE k.id = ?').get(a.kelompok_id) as { kuota: number | null }).kuota
    if (kuota !== null && jumlahDiterima(a.kelompok_id) >= kuota) return c.json({ error: 'kelompok sudah penuh' }, 400)
  }
  db.prepare('UPDATE anggota_kelompok SET status = ? WHERE id = ?').run(status, idParam(c))
  return c.json({ ok: true })
})

app.delete('/api/anggota/:id', perluAdmin, (c) => {
  db.prepare('DELETE FROM anggota_kelompok WHERE id = ?').run(idParam(c))
  return c.json({ ok: true })
})

/* ---------- akun ---------- */

app.get('/api/users', perluAdmin, (c) =>
  c.json(
    db
      .prepare('SELECT id, username, nama, role, no_absen, jabatan FROM users ORDER BY role, no_absen, id')
      .all(),
  ),
)

app.post('/api/users', perluAdmin, async (c) => {
  const b = await c.req.json<{ username?: string; nama?: string; no_absen?: number }>()
  const username = String(b.username ?? '').trim().toLowerCase()
  if (!/^[a-z0-9._-]{3,32}$/.test(username) || !b.nama?.trim()) return c.json({ error: 'username/nama tidak valid' }, 400)
  try {
    db.prepare(
      "INSERT INTO users (username, nama, role, password_hash, no_absen) VALUES (?, ?, 'mahasiswa', ?, ?)",
    ).run(username, b.nama.trim(), bcrypt.hashSync(DEFAULT_MHS_PASSWORD, 10), b.no_absen ? Number(b.no_absen) : null)
  } catch {
    return c.json({ error: 'username sudah dipakai' }, 400)
  }
  return c.json({ ok: true })
})

app.put('/api/users/:id', perluAdmin, async (c) => {
  const b = await c.req.json<{ nama?: string; no_absen?: number | null; jabatan?: string | null }>()
  if (!b.nama?.trim()) return c.json({ error: 'nama wajib diisi' }, 400)
  db.prepare('UPDATE users SET nama = ?, no_absen = ?, jabatan = ? WHERE id = ?').run(
    b.nama.trim(),
    b.no_absen ? Number(b.no_absen) : null,
    b.jabatan?.trim() || null,
    idParam(c),
  )
  return c.json({ ok: true })
})

app.post('/api/users/:id/reset', perluAdmin, (c) => {
  db.prepare("UPDATE users SET password_hash = ? WHERE id = ? AND role = 'mahasiswa'").run(
    bcrypt.hashSync(DEFAULT_MHS_PASSWORD, 10),
    idParam(c),
  )
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(idParam(c))
  return c.json({ ok: true, password: DEFAULT_MHS_PASSWORD })
})

app.delete('/api/users/:id', perluAdmin, (c) => {
  db.prepare("DELETE FROM users WHERE id = ? AND role = 'mahasiswa'").run(idParam(c))
  return c.json({ ok: true })
})

app.all('/api/*', (c) => c.json({ error: 'tidak ditemukan' }, 404))

/* ---------- static ---------- */

const uploadRoot = relative(process.cwd(), UPLOAD_DIR) || '.'
app.use('/uploads/*', serveStatic({ root: uploadRoot, rewriteRequestPath: (p) => p.replace(/^\/uploads/, '') }))

if (PROD) {
  app.use('/*', serveStatic({ root: 'dist' }))
  app.get('*', serveStatic({ path: 'dist/index.html' }))
}

const port = Number(process.env.PORT ?? 3001)
serve({ fetch: app.fetch, port, hostname: '0.0.0.0' }, () => console.log(`SI/B server di :${port}`))
