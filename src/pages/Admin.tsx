import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { JADWAL } from '../data/kelas'
import { api, hariIniISO, rupiah, tanggalPendek, type Akun, type KasData, type Link, type StatusAnggota, type Tugas } from '../lib/api'
import { useStore } from '../lib/store'

const TAB = ['kas', 'kelompok', 'musik', 'pengumuman', 'link', 'akun'] as const
type Tab = (typeof TAB)[number]

export function Admin() {
  const { user, siap, data } = useStore()
  const [tab, setTab] = useState<Tab>('kas')
  const antre = data?.tugas.flatMap((t) => t.kelompok.flatMap((k) => k.anggota)).filter((a) => a.status === 'menunggu').length ?? 0

  if (!siap) return null
  if (!user) return <Navigate to="/login" replace />
  if (user.role !== 'admin') return <Navigate to="/" replace />

  return (
    <main className="page">
      <header className="admin-head">
        <h1 className="block__title">panel admin</h1>
        <p className="scribble">kekuasaan besar, tanggung jawab kas.</p>
      </header>
      <div className="tabs" role="tablist">
        {TAB.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'is-aktif' : ''} onClick={() => setTab(t)}>
            {t}
            {t === 'kelompok' && antre > 0 && <span className="badge">{antre}</span>}
          </button>
        ))}
      </div>
      <div className="tab-isi" role="tabpanel">
        {tab === 'kas' && <AdminKas />}
        {tab === 'kelompok' && <AdminKelompok />}
        {tab === 'musik' && <AdminMusik />}
        {tab === 'pengumuman' && <AdminPengumuman />}
        {tab === 'link' && <AdminLink />}
        {tab === 'akun' && <AdminAkun />}
      </div>
    </main>
  )
}

function useAksi() {
  const [pesan, setPesan] = useState<{ ok: boolean; teks: string } | null>(null)
  const jalan = useCallback(async (fn: () => Promise<unknown>, sukses?: string) => {
    try {
      await fn()
      setPesan(sukses ? { ok: true, teks: sukses } : null)
      return true
    } catch (e) {
      setPesan({ ok: false, teks: (e as Error).message })
      return false
    }
  }, [])
  const tampil: ReactNode = pesan && <p className={`form-msg ${pesan.ok ? '' : 'form-msg--err'}`}>{pesan.teks}</p>
  return { jalan, tampil }
}

/* ---------- kas ---------- */

function AdminKas() {
  const { data } = useStore()
  const [kas, setKas] = useState<KasData | null>(null)
  const [tipe, setTipe] = useState<'masuk' | 'keluar'>('masuk')
  const { jalan, tampil } = useAksi()
  const muat = useCallback(() => api<KasData>('/api/kas').then(setKas), [])
  useEffect(() => {
    muat()
  }, [muat])

  if (!kas) return <p>memuat…</p>

  async function tambah(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const f = Object.fromEntries(new FormData(form))
    const ok = await jalan(
      () => api('/api/kas', { method: 'POST', json: { ...f, tipe, jumlah: Number(f.jumlah), user_id: f.user_id ? Number(f.user_id) : null } }),
      'tercatat.',
    )
    if (ok) {
      form.reset()
      muat()
    }
  }

  async function setIuran(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const v = Number(new FormData(e.currentTarget).get('iuran'))
    if (await jalan(() => api('/api/kas/iuran', { method: 'PUT', json: { iuran: v } }), 'iuran disimpan.')) muat()
  }

  return (
    <div className="admin-grid">
      <div>
        <form className="panel" onSubmit={tambah} key={tipe}>
          <h2 className="sub">catat transaksi</h2>
          <div className="seg">
            <button type="button" className={tipe === 'masuk' ? 'is-aktif' : ''} onClick={() => setTipe('masuk')}>
              + masuk
            </button>
            <button type="button" className={tipe === 'keluar' ? 'is-aktif' : ''} onClick={() => setTipe('keluar')}>
              − keluar
            </button>
          </div>
          {tipe === 'masuk' && (
            <label>
              dari mahasiswa
              <select name="user_id" defaultValue="">
                <option value="">— bukan dari mahasiswa —</option>
                {data?.mahasiswa.map((m) => (
                  <option key={m.id} value={m.id}>
                    {String(m.no_absen ?? '').padStart(2, '0')} {m.nama}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            jumlah (Rp)
            <input name="jumlah" type="number" min={1} step={500} defaultValue={tipe === 'masuk' ? kas.iuran : ''} required />
          </label>
          <label>
            keterangan
            <input name="keterangan" maxLength={200} placeholder={tipe === 'masuk' ? 'iuran minggu ke-…' : 'fotokopi modul, dll'} />
          </label>
          <label>
            tanggal
            <input name="tanggal" type="date" defaultValue={hariIniISO()} required />
          </label>
          <button className="btn">simpan</button>
          {tampil}
        </form>

        <form className="panel" onSubmit={setIuran}>
          <h2 className="sub">iuran per minggu</h2>
          <div className="form-inline">
            <input name="iuran" type="number" min={0} step={500} defaultValue={kas.iuran} />
            <button className="btn">simpan</button>
          </div>
        </form>
      </div>

      <div className="panel">
        <h2 className="sub">
          mutasi · saldo {rupiah(kas.ringkasan.saldo)}
        </h2>
        {kas.transaksi.length === 0 && <p className="kosong">belum ada transaksi.</p>}
        <ul className="mutasi">
          {kas.transaksi.map((t) => (
            <li key={t.id}>
              <span className="mutasi__tgl">{tanggalPendek(t.tanggal)}</span>
              <span className="mutasi__ket">
                {t.keterangan || (t.tipe === 'masuk' ? 'setoran' : 'pengeluaran')}
                {t.nama && <em> · {t.nama}</em>}
              </span>
              <span className={`mutasi__jml is-${t.tipe}`}>
                {t.tipe === 'masuk' ? '+' : '−'}
                {rupiah(t.jumlah)}
              </span>
              <button
                type="button"
                className="x"
                aria-label="hapus transaksi"
                onClick={async () => {
                  if (confirm('hapus transaksi ini?') && (await jalan(() => api(`/api/kas/${t.id}`, { method: 'DELETE' })))) muat()
                }}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

/* ---------- musik ---------- */

function AdminMusik() {
  const { data, muatUlang } = useStore()
  const { jalan, tampil } = useAksi()
  const [proses, setProses] = useState(false)

  async function upload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    setProses(true)
    const ok = await jalan(() => api('/api/tracks', { method: 'POST', body: new FormData(form) }), 'lagu ditambahkan.')
    setProses(false)
    if (ok) {
      form.reset()
      muatUlang()
    }
  }

  const aksi = async (fn: () => Promise<unknown>) => {
    if (await jalan(fn)) muatUlang()
  }

  return (
    <div className="admin-grid">
      <form className="panel" onSubmit={upload}>
        <h2 className="sub">upload lagu</h2>
        <p className="hint">diputar di beranda. mp3/m4a/ogg/wav, maks 25 MB.</p>
        <label>
          file
          <input type="file" name="file" accept="audio/*" required />
        </label>
        <label>
          judul
          <input name="judul" required maxLength={120} />
        </label>
        <label>
          artis
          <input name="artis" maxLength={120} />
        </label>
        <button className="btn" disabled={proses}>
          {proses ? 'upload…' : 'upload'}
        </button>
        {tampil}
      </form>

      <div className="panel">
        <h2 className="sub">playlist beranda</h2>
        {data?.tracks.length === 0 && <p className="kosong">kosong. beranda sunyi.</p>}
        <ol className="baris-list">
          {data?.tracks.map((t, i) => (
            <li key={t.id}>
              <span className="baris-list__no">{String(i + 1).padStart(2, '0')}</span>
              <span className="baris-list__isi">
                {t.judul}
                {t.artis && <em> — {t.artis}</em>}
              </span>
              <button type="button" className="x" aria-label="naik" disabled={i === 0} onClick={() => aksi(() => api(`/api/tracks/${t.id}/geser`, { method: 'POST', json: { arah: 'naik' } }))}>
                ↑
              </button>
              <button
                type="button"
                className="x"
                aria-label="turun"
                disabled={i === data.tracks.length - 1}
                onClick={() => aksi(() => api(`/api/tracks/${t.id}/geser`, { method: 'POST', json: { arah: 'turun' } }))}
              >
                ↓
              </button>
              <button type="button" className="x" aria-label="hapus" onClick={() => confirm(`hapus "${t.judul}"?`) && aksi(() => api(`/api/tracks/${t.id}`, { method: 'DELETE' }))}>
                ×
              </button>
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}

/* ---------- kelompok ---------- */

const MATKUL = [...new Set(JADWAL.flatMap((h) => h.sesi.map((s) => s.matkul)))]

function AdminKelompok() {
  const { data, muatUlang } = useStore()
  const { jalan, tampil } = useAksi()
  const tugas = data?.tugas ?? []
  const antrian = tugas.flatMap((t) =>
    t.kelompok.flatMap((k) => k.anggota.filter((a) => a.status === 'menunggu').map((a) => ({ ...a, kelompok: k.nama, tugas: t.judul }))),
  )

  const ubah = (fn: () => Promise<unknown>, sukses?: string) => jalan(fn, sukses).then((ok) => (muatUlang(), ok))
  const status = (id: number, s: StatusAnggota) => ubah(() => api(`/api/anggota/${id}`, { method: 'PUT', json: { status: s } }))

  async function buat(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const f = Object.fromEntries(new FormData(form)) as Record<string, string>
    const ditulis = f.nama.split('\n').map((n) => n.trim()).filter(Boolean)
    const kelompok = ditulis.length ? ditulis : Array.from({ length: Number(f.jumlah) || 0 }, (_, i) => `Kelompok ${i + 1}`)
    const ok = await ubah(
      () => api('/api/tugas', { method: 'POST', json: { judul: f.judul, matkul: f.matkul, keterangan: f.keterangan, kuota: f.kuota || null, kelompok } }),
      'tugas kelompok dibuat.',
    )
    if (ok) form.reset()
  }

  return (
    <div className="admin-grid">
      <div>
        <form className="panel" onSubmit={buat}>
          <h2 className="sub">bikin tugas kelompok</h2>
          <label>
            judul tugas
            <input name="judul" maxLength={120} placeholder="makalah, presentasi, project…" required />
          </label>
          <label>
            matkul
            <select name="matkul" defaultValue="">
              <option value="">—</option>
              {MATKUL.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
          <label>
            keterangan
            <textarea name="keterangan" rows={2} maxLength={500} placeholder="deadline, format, dll" />
          </label>
          <div className="form-2">
            <label>
              jumlah kelompok
              <input name="jumlah" type="number" min={1} max={28} defaultValue={5} />
            </label>
            <label>
              maks orang / kelompok
              <input name="kuota" type="number" min={1} max={28} placeholder="bebas" />
            </label>
          </div>
          <label>
            nama kelompok (opsional, satu per baris)
            <textarea name="nama" rows={3} placeholder={'kosongkan = Kelompok 1, Kelompok 2, …'} />
          </label>
          <button className="btn">buat</button>
          {tampil}
        </form>

        <div className="panel">
          <h2 className="sub">antrian validasi ({antrian.length})</h2>
          {antrian.length === 0 && <p className="kosong">bersih. tidak ada yang nunggu.</p>}
          <ul className="baris-list">
            {antrian.map((a) => (
              <li key={a.id}>
                <span className="baris-list__isi">
                  <b>{a.nama}</b> → {a.kelompok} <em>· {a.tugas}</em>
                </span>
                <button type="button" className="btn btn--kecil" onClick={() => status(a.id, 'diterima')}>
                  acc
                </button>
                <button type="button" className="btn btn--kecil btn--merah" onClick={() => status(a.id, 'ditolak')}>
                  tolak
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div>
        {tugas.length === 0 && <p className="kosong">belum ada tugas kelompok.</p>}
        {tugas.map((t) => (
          <AdminTugas key={t.id} t={t} ubah={ubah} status={status} />
        ))}
      </div>
    </div>
  )
}

function AdminTugas({
  t,
  ubah,
  status,
}: {
  t: Tugas
  ubah: (fn: () => Promise<unknown>, sukses?: string) => Promise<boolean>
  status: (id: number, s: StatusAnggota) => Promise<boolean>
}) {
  const { data } = useStore()
  const terdaftar = new Set(t.kelompok.flatMap((k) => k.anggota.filter((a) => a.status !== 'ditolak').map((a) => a.user_id)))
  const belum = data?.mahasiswa.filter((m) => !terdaftar.has(m.id)) ?? []

  async function tambahKelompok(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const nama = new FormData(form).get('nama')
    if (await ubah(() => api(`/api/tugas/${t.id}/kelompok`, { method: 'POST', json: { nama } }))) form.reset()
  }

  return (
    <section className="panel tugas-admin">
      <header className="tugas-admin__head">
        <div>
          <h2 className="sub">{t.judul}</h2>
          <small>
            {[t.matkul, t.kuota ? `maks ${t.kuota}/kelompok` : 'tanpa batas', tanggalPendek(t.created_at)].filter(Boolean).join(' · ')}
          </small>
        </div>
        <div className="tugas-admin__aksi">
          <button type="button" className="btn btn--kecil btn--ghost" onClick={() => ubah(() => api(`/api/tugas/${t.id}`, { method: 'PUT', json: { terbuka: !t.terbuka } }))}>
            {t.terbuka ? 'tutup pendaftaran' : 'buka lagi'}
          </button>
          <button
            type="button"
            className="btn btn--kecil btn--merah"
            onClick={() => confirm(`hapus "${t.judul}" beserta semua kelompoknya?`) && ubah(() => api(`/api/tugas/${t.id}`, { method: 'DELETE' }))}
          >
            hapus
          </button>
        </div>
      </header>

      {t.kelompok.map((k) => (
        <div key={k.id} className="tugas-admin__kelompok">
          <div className="tugas-admin__knama">
            <b>{k.nama}</b>
            <span>{k.anggota.filter((a) => a.status === 'diterima').length} acc</span>
            <button
              type="button"
              className="x"
              aria-label={`hapus ${k.nama}`}
              onClick={() => confirm(`hapus ${k.nama}?`) && ubah(() => api(`/api/kelompok/${k.id}`, { method: 'DELETE' }))}
            >
              ×
            </button>
          </div>
          <ul className="baris-list">
            {k.anggota.length === 0 && <li className="kosong">kosong</li>}
            {k.anggota.map((a) => (
              <li key={a.id}>
                <span className="baris-list__isi">
                  {a.nama} <em className={`st st--${a.status}`}>{a.status}</em>
                </span>
                {a.status !== 'diterima' && (
                  <button type="button" className="btn btn--kecil" onClick={() => status(a.id, 'diterima')}>
                    acc
                  </button>
                )}
                {a.status === 'menunggu' && (
                  <button type="button" className="btn btn--kecil btn--merah" onClick={() => status(a.id, 'ditolak')}>
                    tolak
                  </button>
                )}
                <button
                  type="button"
                  className="x"
                  aria-label={`keluarkan ${a.nama}`}
                  onClick={() => confirm(`keluarkan ${a.nama} dari ${k.nama}?`) && ubah(() => api(`/api/anggota/${a.id}`, { method: 'DELETE' }))}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}

      <form className="form-inline" onSubmit={tambahKelompok}>
        <input name="nama" maxLength={60} placeholder="nama kelompok baru" required />
        <button className="btn btn--kecil">+ kelompok</button>
      </form>

      {belum.length > 0 && (
        <p className="tugas-admin__belum">
          <b>belum punya kelompok ({belum.length}):</b> {belum.map((m) => m.nama).join(', ')}
        </p>
      )}
    </section>
  )
}

/* ---------- pengumuman ---------- */

function AdminPengumuman() {
  const { data, muatUlang } = useStore()
  const { jalan, tampil } = useAksi()

  async function tambah(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const isi = new FormData(form).get('isi')
    if (await jalan(() => api('/api/announcements', { method: 'POST', json: { isi } }), 'ditempel.')) {
      form.reset()
      muatUlang()
    }
  }

  return (
    <div className="admin-grid">
      <form className="panel" onSubmit={tambah}>
        <h2 className="sub">tempel pengumuman</h2>
        <label>
          isi
          <textarea name="isi" rows={4} maxLength={500} required />
        </label>
        <button className="btn">tempel</button>
        {tampil}
      </form>
      <div className="panel">
        <h2 className="sub">di papan</h2>
        <ul className="baris-list">
          {data?.announcements.map((p) => (
            <li key={p.id}>
              <span className="baris-list__no">{tanggalPendek(p.created_at)}</span>
              <span className="baris-list__isi">{p.isi}</span>
              <button
                type="button"
                className="x"
                aria-label="hapus"
                onClick={async () => confirm('cabut pengumuman ini?') && (await jalan(() => api(`/api/announcements/${p.id}`, { method: 'DELETE' }))) && muatUlang()}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

/* ---------- link ---------- */

function AdminLink() {
  const { data, muatUlang } = useStore()
  const { jalan, tampil } = useAksi()
  const [edit, setEdit] = useState<Link | null>(null)

  async function simpan(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const json = Object.fromEntries(new FormData(form))
    const ok = await jalan(
      () => (edit ? api(`/api/links/${edit.id}`, { method: 'PUT', json }) : api('/api/links', { method: 'POST', json })),
      'tersimpan.',
    )
    if (ok) {
      form.reset()
      setEdit(null)
      muatUlang()
    }
  }

  return (
    <div className="admin-grid">
      <form className="panel" onSubmit={simpan} key={edit?.id ?? 'baru'}>
        <h2 className="sub">{edit ? `edit: ${edit.label}` : 'tambah link'}</h2>
        <label>
          label
          <input name="label" defaultValue={edit?.label} required />
        </label>
        <label>
          url
          <input name="url" defaultValue={edit?.url} placeholder="https://…" required />
        </label>
        <label>
          keterangan
          <input name="keterangan" defaultValue={edit?.keterangan} />
        </label>
        <div className="form-inline">
          <button className="btn">simpan</button>
          {edit && (
            <button type="button" className="btn btn--ghost" onClick={() => setEdit(null)}>
              batal
            </button>
          )}
        </div>
        {tampil}
      </form>
      <div className="panel">
        <h2 className="sub">semua link</h2>
        <ul className="baris-list">
          {data?.links.map((l) => (
            <li key={l.id}>
              <span className="baris-list__isi">
                {l.label}
                <em> {l.url}</em>
              </span>
              <button type="button" className="x" aria-label="edit" onClick={() => setEdit(l)}>
                ✎
              </button>
              <button
                type="button"
                className="x"
                aria-label="hapus"
                onClick={async () => confirm(`hapus ${l.label}?`) && (await jalan(() => api(`/api/links/${l.id}`, { method: 'DELETE' }))) && muatUlang()}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

/* ---------- akun ---------- */

function AdminAkun() {
  const { muatUlang } = useStore()
  const [akun, setAkun] = useState<Akun[]>([])
  const { jalan, tampil } = useAksi()
  const muat = useCallback(() => api<Akun[]>('/api/users').then(setAkun), [])
  useEffect(() => {
    muat()
  }, [muat])

  const segar = () => {
    muat()
    muatUlang()
  }

  async function simpan(a: Akun, e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget))
    if (await jalan(() => api(`/api/users/${a.id}`, { method: 'PUT', json: { ...f, no_absen: Number(f.no_absen) || null } }), `${f.nama} disimpan.`)) segar()
  }

  async function tambah(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const f = Object.fromEntries(new FormData(form))
    if (await jalan(() => api('/api/users', { method: 'POST', json: { ...f, no_absen: Number(f.no_absen) || null } }), 'akun dibuat.')) {
      form.reset()
      segar()
    }
  }

  const mhs = akun.filter((a) => a.role === 'mahasiswa')

  return (
    <div>
      <p className="hint">
        ubah nama asli, nomor absen, dan jabatan. reset mengembalikan password ke default (lihat README).
      </p>
      {tampil}
      <div className="panel tabel-wrap">
        <div className="tabel">
          <div className="tabel__form tabel__head">
            <span>absen</span>
            <span>username</span>
            <span>nama</span>
            <span>jabatan</span>
            <span />
          </div>
            {mhs.map((a) => (
                  <form key={a.id} className="tabel__form" onSubmit={(e) => simpan(a, e)}>
                    <input name="no_absen" type="number" min={1} defaultValue={a.no_absen ?? ''} aria-label="nomor absen" className="w-s" />
                    <span className="tabel__user">@{a.username}</span>
                    <input name="nama" defaultValue={a.nama} required aria-label="nama" />
                    <input name="jabatan" defaultValue={a.jabatan ?? ''} placeholder="—" aria-label="jabatan" />
                    <span className="tabel__aksi">
                      <button className="btn btn--kecil">simpan</button>
                      <button
                        type="button"
                        className="btn btn--kecil btn--ghost"
                        onClick={async () => {
                          if (!confirm(`reset password @${a.username}?`)) return
                          await jalan(() => api(`/api/users/${a.id}/reset`, { method: 'POST' }), `password @${a.username} direset.`)
                        }}
                      >
                        reset pw
                      </button>
                      <button
                        type="button"
                        className="x"
                        aria-label="hapus akun"
                        onClick={async () => confirm(`hapus akun @${a.username}?`) && (await jalan(() => api(`/api/users/${a.id}`, { method: 'DELETE' }))) && segar()}
                      >
                        ×
                      </button>
                    </span>
                  </form>
            ))}
        </div>
      </div>

      <form className="panel" onSubmit={tambah}>
        <h2 className="sub">tambah mahasiswa</h2>
        <div className="form-inline">
          <input name="no_absen" type="number" min={1} placeholder="absen" className="w-s" />
          <input name="username" placeholder="username" required pattern="[a-zA-Z0-9._\-]{3,32}" />
          <input name="nama" placeholder="nama" required />
          <button className="btn">tambah</button>
        </div>
      </form>
    </div>
  )
}
