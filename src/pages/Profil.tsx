import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ProjekKartu } from '../components/ProjekKartu'
import { api, fileUrl, pisahTag, sosmedLabel, sosmedUrl, type Profil as TProfil, type ProfilData, type Projek } from '../lib/api'
import { useStore } from '../lib/store'

const SOSMED = [
  ['instagram', 'instagram'],
  ['tiktok', 'tiktok'],
  ['x', 'x / twitter'],
  ['linkedin', 'linkedin'],
  ['github', 'github'],
] as const

export function Profil() {
  const { username = '' } = useParams()
  const { user, muatUlang } = useStore()
  const [d, setD] = useState<ProfilData | null>(null)
  const [error, setError] = useState('')
  const [edit, setEdit] = useState(false)
  const [projekEdit, setProjekEdit] = useState<Projek | 'baru' | null>(null)

  const muat = useCallback(
    () =>
      api<ProfilData>(`/api/profil/${encodeURIComponent(username)}`)
        .then((r) => (setD(r), setError('')))
        .catch((e: Error) => setError(e.message)),
    [username],
  )
  useEffect(() => {
    window.scrollTo(0, 0)
    muat()
  }, [muat])

  if (error) {
    return (
      <main className="page page--narrow">
        <h1 className="block__title">404</h1>
        <p>{error}. mungkin dia pindah kelas.</p>
      </main>
    )
  }
  if (!d) return <main className="page page--narrow">memuat…</main>

  const { user: u, profil: p, projects } = d
  const punyaku = !!user && (user.role === 'admin' || user.id === u.id)
  const sosmed = SOSMED.filter(([k]) => p[k])
  const segarkan = async () => {
    await muat()
    await muatUlang()
  }

  async function hapusProjek(pr: Projek) {
    if (!confirm(`hapus projek "${pr.judul}"?`)) return
    await api(`/api/projects/${pr.id}`, { method: 'DELETE' })
    await segarkan()
  }

  return (
    <main className="page profil-page">
      <Link to="/#anggota" className="balik">
        ← 28 feat.
      </Link>

      <header className="profil">
        <div className="profil__foto">
          {p.avatar ? <img src={fileUrl(p.avatar)} alt={u.nama} /> : <span>{u.nama.slice(0, 1)}</span>}
          {u.no_absen && <b className="profil__no">#{String(u.no_absen).padStart(2, '0')}</b>}
        </div>
        <div className="profil__teks">
          <p className="profil__pre">SI/B presents</p>
          <h1>{u.nama}</h1>
          <p className="profil__meta">
            @{u.username}
            {p.nim && <> · NIM {p.nim}</>}
            {u.jabatan && <span className="credits__role">{u.jabatan}</span>}
          </p>
          {p.bio ? <p className="profil__bio">{p.bio}</p> : <p className="kosong">belum nulis bio. misterius.</p>}
          {p.skill && (
            <ul className="tag-list">
              {pisahTag(p.skill).map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          )}
          {(sosmed.length > 0 || p.website) && (
            <ul className="sosmed">
              {sosmed.map(([k, label]) => (
                <li key={k}>
                  <a href={sosmedUrl(k, p[k])} target="_blank" rel="noreferrer">
                    <span>{label}</span>
                    {sosmedLabel(p[k])}
                  </a>
                </li>
              ))}
              {p.website && (
                <li>
                  <a href={p.website} target="_blank" rel="noreferrer">
                    <span>web</span>
                    {sosmedLabel(p.website)}
                  </a>
                </li>
              )}
            </ul>
          )}
          {punyaku && (
            <div className="profil__aksi">
              <button type="button" className="btn btn--kecil" onClick={() => setEdit((v) => !v)}>
                {edit ? 'tutup editor' : 'edit profil'}
              </button>
              {user?.id === u.id && (
                <Link to="/akun" className="btn btn--kecil btn--ghost">
                  ganti password
                </Link>
              )}
            </div>
          )}
        </div>
      </header>

      {edit && punyaku && <EditProfil username={u.username} p={p} selesai={() => (setEdit(false), segarkan())} />}

      <section className="block" aria-labelledby="projek-judul">
        <h2 id="projek-judul" className="block__title">
          discography <small>({projects.length} projek)</small>
        </h2>
        {punyaku && projekEdit === null && (
          <button type="button" className="btn" onClick={() => setProjekEdit('baru')}>
            + tambah projek
          </button>
        )}
        {projekEdit !== null && (
          <FormProjek p={projekEdit === 'baru' ? null : projekEdit} selesai={(ok) => (setProjekEdit(null), ok && segarkan())} />
        )}
        {projects.length === 0 ? (
          <p className="kosong">{punyaku ? 'belum ada projek. tidak apa-apa, debut itu butuh waktu.' : 'belum ada projek.'}</p>
        ) : (
          <div className="pameran">
            {projects.map((pr) => (
              <ProjekKartu
                key={pr.id}
                p={pr}
                pemilik={false}
                aksi={
                  punyaku && (
                    <>
                      <button type="button" className="btn btn--kecil btn--ghost" onClick={() => setProjekEdit(pr)}>
                        edit
                      </button>
                      <button type="button" className="btn btn--kecil btn--merah" onClick={() => hapusProjek(pr)}>
                        hapus
                      </button>
                    </>
                  )
                }
              />
            ))}
          </div>
        )}
      </section>
    </main>
  )
}

function EditProfil({ username, p, selesai }: { username: string; p: TProfil; selesai: () => void }) {
  const [pesan, setPesan] = useState('')
  const [kirim, setKirim] = useState(false)

  async function simpan(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const foto = fd.get('foto')
    fd.delete('foto')
    setKirim(true)
    setPesan('')
    try {
      if (foto instanceof File && foto.size > 0) {
        const f = new FormData()
        f.set('file', foto)
        await api(`/api/profil/${username}/avatar`, { method: 'POST', body: f })
      }
      await api(`/api/profil/${username}`, { method: 'PUT', json: Object.fromEntries(fd) })
      selesai()
    } catch (err) {
      setPesan((err as Error).message)
    } finally {
      setKirim(false)
    }
  }

  return (
    <form className="panel profil-edit" onSubmit={simpan}>
      <h2 className="sub">edit profil</h2>
      <div className="form-2">
        <label>
          foto profil
          <input type="file" name="foto" accept="image/jpeg,image/png,image/webp,image/gif" />
        </label>
        <label>
          NIM (opsional)
          <input name="nim" defaultValue={p.nim} maxLength={30} />
        </label>
      </div>
      <label>
        bio
        <textarea name="bio" rows={3} maxLength={600} defaultValue={p.bio} placeholder="ceritakan dirimu dalam 3 baris. atau 1 lirik." />
      </label>
      <label>
        skill / minat (pisahkan koma)
        <input name="skill" defaultValue={p.skill} maxLength={200} placeholder="laravel, ui design, begadang" />
      </label>
      <div className="form-2">
        {SOSMED.map(([k, label]) => (
          <label key={k}>
            {label}
            <input name={k} defaultValue={p[k]} maxLength={120} placeholder="username atau link" />
          </label>
        ))}
        <label>
          website
          <input name="website" type="url" defaultValue={p.website} maxLength={200} placeholder="https://…" />
        </label>
      </div>
      <button className="btn" disabled={kirim}>
        {kirim ? 'menyimpan…' : 'simpan profil'}
      </button>
      {pesan && <p className="form-msg form-msg--err">{pesan}</p>}
    </form>
  )
}

function FormProjek({ p, selesai }: { p: Projek | null; selesai: (ok: boolean) => void }) {
  const [pesan, setPesan] = useState('')
  const [kirim, setKirim] = useState(false)

  async function simpan(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setKirim(true)
    setPesan('')
    try {
      await api(p ? `/api/projects/${p.id}` : '/api/projects', { method: p ? 'PUT' : 'POST', body: new FormData(e.currentTarget) })
      selesai(true)
    } catch (err) {
      setPesan((err as Error).message)
      setKirim(false)
    }
  }

  return (
    <form className="panel profil-edit" onSubmit={simpan}>
      <h2 className="sub">{p ? 'edit projek' : 'projek baru'}</h2>
      <label>
        judul
        <input name="judul" defaultValue={p?.judul} maxLength={100} required />
      </label>
      <label>
        deskripsi
        <textarea name="deskripsi" rows={3} maxLength={1000} defaultValue={p?.deskripsi} placeholder="apa, kenapa, buat siapa" />
      </label>
      <label>
        tech stack (pisahkan koma)
        <input name="tech" defaultValue={p?.tech} maxLength={200} placeholder="react, laravel, mysql" />
      </label>
      <div className="form-2">
        <label>
          link demo
          <input name="demo_url" type="url" defaultValue={p?.demo_url} maxLength={300} placeholder="https://…" />
        </label>
        <label>
          link repo (github)
          <input name="repo_url" type="url" defaultValue={p?.repo_url} maxLength={300} placeholder="https://github.com/…" />
        </label>
      </div>
      <label>
        cover / screenshot {p?.cover && '(kosongkan kalau tidak diganti)'}
        <input type="file" name="cover" accept="image/jpeg,image/png,image/webp,image/gif" />
      </label>
      <div className="profil__aksi">
        <button className="btn" disabled={kirim}>
          {kirim ? 'menyimpan…' : 'simpan'}
        </button>
        <button type="button" className="btn btn--ghost" onClick={() => selesai(false)}>
          batal
        </button>
      </div>
      {pesan && <p className="form-msg form-msg--err">{pesan}</p>}
    </form>
  )
}
