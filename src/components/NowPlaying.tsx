import { useEffect, useMemo, useState } from 'react'
import { formatJam, sekarangWIB, statusSekarang } from '../lib/waktu'

const BAR = 72

function tinggiBar(seed: number) {
  let x = seed
  return Array.from({ length: BAR }, (_, i) => {
    x = (x * 9301 + 49297) % 233280
    const acak = x / 233280
    const gelombang = Math.sin(i / 5) * 0.25 + 0.55
    return Math.max(0.12, Math.min(1, gelombang * 0.6 + acak * 0.55))
  })
}

export function NowPlaying() {
  const [waktu, setWaktu] = useState(() => sekarangWIB())
  useEffect(() => {
    const t = setInterval(() => setWaktu(sekarangWIB()), 1000)
    return () => clearInterval(t)
  }, [])

  const status = statusSekarang(waktu)
  const seed = status.sesi.matkul.length * 131 + status.hari.index * 17
  const bars = useMemo(() => tinggiBar(seed), [seed])
  const progres = status.tipe === 'live' ? status.progres : 0
  const judul = status.sesi.matkul + (status.sesi.jenis ? ` (${status.sesi.jenis.toLowerCase()})` : '')

  let keterangan: string
  if (status.tipe === 'live') {
    keterangan = `sisa ${status.sisaMenit} menit. tahan.`
  } else if (status.menitLagi !== null) {
    const j = Math.floor(status.menitLagi / 60)
    const m = status.menitLagi % 60
    keterangan = `mulai ${j ? `${j} jam ` : ''}${m} menit lagi`
  } else {
    keterangan = status.besok ? 'besok pagi. tidur dulu.' : `hari ${status.hari.nama.toLowerCase()}. masih jauh.`
  }

  return (
    <section className="np" aria-labelledby="np-judul">
      <div className="np__head">
        <span className={`np__dot ${status.tipe === 'live' ? 'is-live' : ''}`} />
        <span>{status.tipe === 'live' ? 'NOW PLAYING' : 'UP NEXT'}</span>
        <span className="np__clock">{waktu.label} WIB</span>
      </div>

      <h2 id="np-judul" className="np__title">{judul}</h2>
      <p className="np__meta">
        feat. {status.sesi.ruang} · {status.hari.nama} {formatJam(status.sesi.mulai)}–{formatJam(status.sesi.selesai)} · {keterangan}
      </p>

      <div
        className="wave"
        role="progressbar"
        aria-label="progres kelas"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progres * 100)}
      >
        {bars.map((h, i) => (
          <span
            key={i}
            className={i / BAR < progres ? 'is-played' : ''}
            style={{ height: `${h * 100}%` }}
          />
        ))}
      </div>
      <div className="np__times">
        <span>{formatJam(status.sesi.mulai)}</span>
        <span>{formatJam(status.sesi.selesai)}</span>
      </div>
    </section>
  )
}
