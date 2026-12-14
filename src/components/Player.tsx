import { useEffect, useRef, useState } from 'react'
import { fileUrl, type Track } from '../lib/api'

const mmss = (s: number) =>
  Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00'

export function Player({ tracks }: { tracks: Track[] }) {
  const audio = useRef<HTMLAudioElement>(null)
  const [idx, setIdx] = useState(0)
  const [main, setMain] = useState(false)
  const [waktu, setWaktu] = useState(0)
  const [durasi, setDurasi] = useState(0)
  const [buka, setBuka] = useState(false)

  const aktif = tracks.length ? tracks[Math.min(idx, tracks.length - 1)] : null

  useEffect(() => {
    const a = audio.current
    if (!a || !aktif) return
    if (main) a.play().catch(() => setMain(false))
  }, [aktif, main])

  if (!aktif) {
    return (
      <div className="player player--kosong" role="region" aria-label="pemutar musik">
        <span className="player__onair">OFF AIR</span>
        <span>admin belum upload lagu. sunyi itu juga genre.</span>
      </div>
    )
  }

  const toggle = () => {
    const a = audio.current!
    if (a.paused) {
      a.play().then(() => setMain(true)).catch(() => setMain(false))
    } else {
      a.pause()
      setMain(false)
    }
  }
  const pindah = (d: number) => setIdx((i) => (i + d + tracks.length) % tracks.length)

  return (
    <div className="player" role="region" aria-label="pemutar musik">
      <audio
        ref={audio}
        src={fileUrl(aktif.file)}
        preload="metadata"
        onTimeUpdate={(e) => setWaktu(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDurasi(e.currentTarget.duration)}
        onEnded={() => pindah(1)}
      />
      <span className={`player__onair ${main ? 'is-on' : ''}`}>{main ? 'ON AIR' : 'PAUSE'}</span>
      <div className="player__btns">
        <button type="button" onClick={() => pindah(-1)} aria-label="lagu sebelumnya">
          ◂◂
        </button>
        <button type="button" className="player__play" onClick={toggle} aria-label={main ? 'jeda' : 'putar'}>
          {main ? '❚❚' : '▶'}
        </button>
        <button type="button" onClick={() => pindah(1)} aria-label="lagu berikutnya">
          ▸▸
        </button>
      </div>
      <div className="player__info">
        <span className="player__judul">
          {aktif.judul}
          {aktif.artis && <span className="player__artis"> — {aktif.artis}</span>}
        </span>
        <div className="player__seek">
          <span>{mmss(waktu)}</span>
          <input
            type="range"
            min={0}
            max={durasi || 0}
            step={0.1}
            value={waktu}
            aria-label="posisi lagu"
            onChange={(e) => {
              audio.current!.currentTime = Number(e.target.value)
              setWaktu(Number(e.target.value))
            }}
          />
          <span>{mmss(durasi)}</span>
        </div>
      </div>
      <button type="button" className="player__list-btn" onClick={() => setBuka((b) => !b)} aria-expanded={buka}>
        {idx + 1}/{tracks.length} ≡
      </button>
      {buka && (
        <ol className="player__list">
          {tracks.map((t, i) => (
            <li key={t.id}>
              <button
                type="button"
                className={i === idx ? 'is-aktif' : ''}
                onClick={() => {
                  setIdx(i)
                  setMain(true)
                  setBuka(false)
                }}
              >
                {String(i + 1).padStart(2, '0')} {t.judul}
                {t.artis && <em> — {t.artis}</em>}
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
