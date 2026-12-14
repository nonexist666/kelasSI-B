import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, type Tugas } from '../lib/api'
import { useStore } from '../lib/store'

const LABEL = { menunggu: 'nunggu acc', diterima: 'acc', ditolak: 'ditolak' } as const

export function Kelompok({ tugas }: { tugas: Tugas[] }) {
  const { user, muatUlang } = useStore()
  const [error, setError] = useState<{ id: number; teks: string } | null>(null)
  const mhs = user?.role === 'mahasiswa'

  async function aksi(tugasId: number, fn: () => Promise<unknown>) {
    setError(null)
    try {
      await fn()
    } catch (e) {
      setError({ id: tugasId, teks: (e as Error).message })
    }
    await muatUlang()
  }

  return (
    <section className="block" id="kelompok" aria-labelledby="kelompok-judul">
      <h2 id="kelompok-judul" className="block__title">
        kelompok <small>(pilih crew-mu, admin yang acc)</small>
      </h2>
      {!user && (
        <p className="kosong">
          <Link to="/login">login</Link> dulu buat masuk kelompok.
        </p>
      )}
      {tugas.length === 0 && <p className="kosong">belum ada tugas kelompok. nikmati selagi bisa.</p>}

      <div className="lineup-list">
        {tugas.map((t) => {
          const punyaku = t.kelompok.flatMap((k) => k.anggota.map((a) => ({ ...a, kelompok: k.nama }))).find((a) => a.user_id === user?.id)
          return (
            <article key={t.id} className={`lineup ${t.terbuka ? '' : 'lineup--tutup'}`}>
              <header className="lineup__head">
                <div>
                  {t.matkul && <span className="lineup__matkul">{t.matkul}</span>}
                  <h3>{t.judul}</h3>
                  {t.keterangan && <p className="lineup__ket">{t.keterangan}</p>}
                </div>
                <div className="lineup__meta">
                  <span className={`stempel ${t.terbuka ? '' : 'stempel--merah'}`}>{t.terbuka ? 'open mic' : 'sold out'}</span>
                  {t.kuota && <span>maks {t.kuota} orang / kelompok</span>}
                </div>
              </header>

              {mhs && punyaku && (
                <p className={`lineup__status lineup__status--${punyaku.status}`}>
                  <span>
                    {punyaku.status === 'diterima' && <>kamu resmi di <b>{punyaku.kelompok}</b>.</>}
                    {punyaku.status === 'menunggu' && <>kamu daftar ke <b>{punyaku.kelompok}</b>, nunggu admin acc.</>}
                    {punyaku.status === 'ditolak' && <>admin menolak kamu di <b>{punyaku.kelompok}</b>. pilih kelompok lain.</>}
                  </span>
                  {punyaku.status === 'menunggu' && t.terbuka && (
                    <button type="button" className="btn btn--kecil btn--ghost" onClick={() => aksi(t.id, () => api(`/api/tugas/${t.id}/gabung`, { method: 'DELETE' }))}>
                      batal
                    </button>
                  )}
                </p>
              )}
              {error?.id === t.id && <p className="form-msg form-msg--err">{error.teks}</p>}

              <ol className="lineup__grid">
                {t.kelompok.map((k) => {
                  const resmi = k.anggota.filter((a) => a.status === 'diterima').length
                  const penuh = t.kuota !== null && resmi >= t.kuota
                  const disini = punyaku?.kelompok === k.nama && punyaku.status !== 'ditolak'
                  const bisaGabung = mhs && t.terbuka && !penuh && !disini && punyaku?.status !== 'diterima'
                  return (
                    <li key={k.id} className={`crew ${disini ? 'crew--aku' : ''}`}>
                      <div className="crew__head">
                        <h4>{k.nama}</h4>
                        <span>
                          {resmi}
                          {t.kuota ? `/${t.kuota}` : ''}
                        </span>
                      </div>
                      <ul className="crew__anggota">
                        {k.anggota.length === 0 && <li className="crew__kosong">masih sepi…</li>}
                        {k.anggota.map((a) => (
                          <li key={a.id} className={`crew__org crew__org--${a.status}`}>
                            {a.nama}
                            {a.status !== 'diterima' && <em> ({LABEL[a.status]})</em>}
                          </li>
                        ))}
                      </ul>
                      {bisaGabung && (
                        <button type="button" className="btn btn--kecil" onClick={() => aksi(t.id, () => api(`/api/kelompok/${k.id}/gabung`, { method: 'POST' }))}>
                          {punyaku ? 'pindah ke sini' : 'masuk sini'}
                        </button>
                      )}
                      {penuh && <span className="crew__penuh">penuh</span>}
                    </li>
                  )
                })}
              </ol>
            </article>
          )
        })}
      </div>
    </section>
  )
}
