import { useEffect, useRef, useState, type FormEvent } from 'react'
import { api, fileUrl, tanggalPendek, type Video } from '../lib/api'
import { useStore } from '../lib/store'

const MAKS = 30
const MAKS_MB = 200

const jam = (d: number) => {
  const t = Math.max(0, Math.floor(d))
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`
}
const bacaJam = (s: string) => {
  const [a, b] = s.trim().split(':')
  const n = b === undefined ? Number(a) : Number(a) * 60 + Number(b)
  return Number.isFinite(n) && n >= 0 ? n : 0
}

export function VideoPendek({ videos }: { videos: Video[] }) {
  const { user, muatUlang } = useStore()
  const bolehHapus = (v: Video) => user && (user.role === 'admin' || user.id === v.user_id)

  async function hapus(v: Video) {
    if (!confirm('hapus video ini?')) return
    await api(`/api/videos/${v.id}`, { method: 'DELETE' })
    await muatUlang()
  }

  return (
    <div className="vid" id="video">
      <h3 className="vid__judul">
        video pendek <small>maks {MAKS} detik. lebih dari itu, potong.</small>
      </h3>
      {user && <UploadVideo />}
      {videos.length === 0 ? (
        <p className="kosong">belum ada video. kamera hp kalian buat apa?</p>
      ) : (
        <ul className="vid__grid">
          {videos.map((v) => (
            <li key={v.id} className="vid__kartu">
              <video src={fileUrl(v.file)} poster={fileUrl(v.poster)} controls playsInline preload="none" />
              <div className="vid__info">
                <span className="vid__durasi">{jam(v.durasi)}</span>
                <span className="vid__cap">{v.caption || '\u00a0'}</span>
                <span className="vid__meta">
                  {v.uploader ?? 'anonim'} · {tanggalPendek(v.created_at)}
                </span>
                {bolehHapus(v) && (
                  <button type="button" className="x" aria-label="hapus video" onClick={() => hapus(v)}>
                    ×
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function UploadVideo() {
  const { muatUlang } = useStore()
  const ref = useRef<HTMLVideoElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [url, setUrl] = useState('')
  const [total, setTotal] = useState<number | null>(null)
  const [gagalPreview, setGagalPreview] = useState(false)
  const [mulai, setMulai] = useState(0)
  const [panjang, setPanjang] = useState(MAKS)
  const [kirim, setKirim] = useState(false)
  const [pesan, setPesan] = useState<{ ok: boolean; teks: string } | null>(null)

  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url])

  const perluPotong = total === null ? gagalPreview : total > MAKS
  const maksPanjang = total === null ? MAKS : Math.max(1, Math.min(MAKS, total - mulai))
  const akhir = mulai + Math.min(panjang, maksPanjang)

  function pilih(f: File | null) {
    setPesan(null)
    setTotal(null)
    setGagalPreview(false)
    setMulai(0)
    setPanjang(MAKS)
    if (f && f.size > MAKS_MB * 1024 * 1024) {
      setPesan({ ok: false, teks: `video maksimal ${MAKS_MB} MB` })
      f = null
    }
    setFile(f)
    setUrl(f ? URL.createObjectURL(f) : '')
  }

  function geserMulai(v: number) {
    setMulai(v)
    if (ref.current) {
      ref.current.pause()
      ref.current.currentTime = v
    }
  }

  function previewPotongan() {
    const el = ref.current
    if (!el) return
    el.currentTime = mulai
    void el.play()
  }

  function jagaBatas() {
    const el = ref.current
    if (el && perluPotong && !el.paused && el.currentTime >= akhir) {
      el.pause()
      el.currentTime = mulai
    }
  }

  async function upload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!file) return
    const form = e.currentTarget
    const fd = new FormData()
    fd.set('file', file)
    fd.set('caption', String(new FormData(form).get('caption') ?? ''))
    fd.set('mulai', String(perluPotong ? mulai : 0))
    fd.set('durasi', String(perluPotong ? akhir - mulai : MAKS))
    setKirim(true)
    setPesan(null)
    try {
      await api('/api/videos', { method: 'POST', body: fd })
      form.reset()
      pilih(null)
      await muatUlang()
      setPesan({ ok: true, teks: 'video masuk. sutradara kelas lahir hari ini.' })
    } catch (err) {
      setPesan({ ok: false, teks: (err as Error).message })
    } finally {
      setKirim(false)
    }
  }

  return (
    <form className="vid-up" onSubmit={upload}>
      <div className="form-inline">
        <input type="file" accept="video/*" onChange={(e) => pilih(e.target.files?.[0] ?? null)} disabled={kirim} required />
        <input type="text" name="caption" placeholder="caption (opsional)" maxLength={140} disabled={kirim} />
      </div>

      {file && (
        <div className="vid-up__editor">
          {!gagalPreview && (
            <video
              ref={ref}
              src={url}
              controls
              playsInline
              onLoadedMetadata={(e) => {
                const d = e.currentTarget.duration
                if (Number.isFinite(d)) {
                  setTotal(d)
                  setPanjang(Math.min(MAKS, d))
                }
              }}
              onError={() => setGagalPreview(true)}
              onTimeUpdate={jagaBatas}
            />
          )}

          {gagalPreview && (
            <div className="vid-up__manual">
              <p>browser tidak bisa preview format ini. tetap bisa upload, tulis saja menit mulainya.</p>
              <label>
                mulai dari (menit:detik)
                <input defaultValue="0:00" onChange={(e) => setMulai(bacaJam(e.target.value))} className="w-s" />
              </label>
            </div>
          )}

          {total !== null && total <= MAKS && <p className="vid-up__pas">durasi {jam(total)}. pas, tidak perlu dipotong.</p>}

          {total !== null && total > MAKS && (
            <div className="trim">
              <p className="trim__label">
                video {jam(total)}. pilih bagian maks {MAKS} detik:
                <b>
                  {jam(mulai)} – {jam(akhir)}
                </b>
                <span>({Math.round(akhir - mulai)} detik)</span>
              </p>
              <div className="trim__bar" aria-hidden="true">
                <span
                  className="trim__jendela"
                  style={{ left: `${(mulai / total) * 100}%`, width: `${((akhir - mulai) / total) * 100}%` }}
                />
              </div>
              <label>
                mulai
                <input
                  type="range"
                  min={0}
                  max={Math.max(0, total - 1)}
                  step={0.5}
                  value={mulai}
                  onChange={(e) => geserMulai(Number(e.target.value))}
                />
              </label>
              <label>
                panjang
                <input
                  type="range"
                  min={1}
                  max={maksPanjang}
                  step={0.5}
                  value={Math.min(panjang, maksPanjang)}
                  onChange={(e) => setPanjang(Number(e.target.value))}
                />
              </label>
              <button type="button" className="btn btn--ghost btn--kecil" onClick={previewPotongan}>
                ▶ preview potongan
              </button>
            </div>
          )}

          <button type="submit" className="btn" disabled={kirim || (!gagalPreview && total === null)}>
            {kirim ? 'memotong & upload… sabar' : 'upload video'}
          </button>
        </div>
      )}
      {pesan && <p className={`form-msg ${pesan.ok ? '' : 'form-msg--err'}`}>{pesan.teks}</p>}
    </form>
  )
}
