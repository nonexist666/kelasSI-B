import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api, fileUrl, tanggalPendek, type Photo, type Video } from '../lib/api'
import { useStore } from '../lib/store'
import { VideoPendek } from './VideoPendek'

export function Galeri({ photos, videos }: { photos: Photo[]; videos: Video[] }) {
  const { user, muatUlang } = useStore()
  const [lihat, setLihat] = useState<Photo | null>(null)
  const [kirim, setKirim] = useState(false)
  const [pesan, setPesan] = useState('')

  async function upload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    setKirim(true)
    setPesan('')
    try {
      await api('/api/photos', { method: 'POST', body: new FormData(form) })
      form.reset()
      await muatUlang()
      setPesan('masuk. terima kasih sudah menyumbang kenangan.')
    } catch (err) {
      setPesan((err as Error).message)
    } finally {
      setKirim(false)
    }
  }

  async function hapus(p: Photo) {
    if (!confirm('hapus foto ini?')) return
    await api(`/api/photos/${p.id}`, { method: 'DELETE' })
    setLihat(null)
    await muatUlang()
  }

  const bolehHapus = (p: Photo) => user && (user.role === 'admin' || user.id === p.user_id)

  return (
    <section className="block" id="galeri" aria-labelledby="galeri-judul">
      <h2 id="galeri-judul" className="block__title">
        galeri <small>(bukti kita pernah sekelas)</small>
      </h2>

      {user ? (
        <form className="form-inline" onSubmit={upload}>
          <input type="file" name="file" accept="image/jpeg,image/png,image/webp,image/gif" required />
          <input type="text" name="caption" placeholder="caption (opsional)" maxLength={140} />
          <button type="submit" className="btn" disabled={kirim}>
            {kirim ? 'upload…' : 'upload foto'}
          </button>
          {pesan && <span className="form-msg">{pesan}</span>}
        </form>
      ) : (
        <p className="hint">
          <Link to="/login">login</Link> buat upload foto & video.
        </p>
      )}

      {photos.length === 0 ? (
        <p className="kosong">galeri masih kosong. jadilah yang pertama, atau tetap misterius.</p>
      ) : (
        <ul className="galeri">
          {photos.map((p, i) => (
            <li key={p.id} style={{ rotate: `${[-2, 1.5, -0.5, 2.2, -1.4][i % 5]}deg` }}>
              <button type="button" className="galeri__foto" onClick={() => setLihat(p)}>
                <img src={fileUrl(p.file)} alt={p.caption || `foto dari ${p.uploader ?? 'anonim'}`} loading="lazy" />
                <span className="galeri__cap">{p.caption || '\u00a0'}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <VideoPendek videos={videos} />

      {lihat && (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label="foto" onClick={() => setLihat(null)}>
          <figure onClick={(e) => e.stopPropagation()}>
            <img src={fileUrl(lihat.file)} alt={lihat.caption} />
            <figcaption>
              <span>{lihat.caption}</span>
              <span className="lightbox__meta">
                oleh {lihat.uploader ?? 'anonim'} · {tanggalPendek(lihat.created_at)}
              </span>
              <span className="lightbox__aksi">
                {bolehHapus(lihat) && (
                  <button type="button" className="btn btn--merah" onClick={() => hapus(lihat)}>
                    hapus
                  </button>
                )}
                <button type="button" className="btn" onClick={() => setLihat(null)}>
                  tutup
                </button>
              </span>
            </figcaption>
          </figure>
        </div>
      )}
    </section>
  )
}
