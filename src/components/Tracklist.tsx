import { JADWAL } from '../data/kelas'
import { formatJam } from '../lib/waktu'

const SIDE = ['A', 'B', 'C', 'D', 'E']

export function Tracklist({ hariIni }: { hariIni: number }) {
  const awal = JADWAL.map((_, i) => JADWAL.slice(0, i).reduce((n, h) => n + h.sesi.length, 0))
  return (
    <section className="block" id="jadwal" aria-labelledby="jadwal-judul">
      <h2 id="jadwal-judul" className="block__title">
        tracklist <small>(a.k.a. jadwal)</small>
      </h2>

      {JADWAL.map((hari, i) => (
        <div key={hari.nama} className={`side ${hari.index === hariIni ? 'is-today' : ''}`}>
          <div className="side__label">
            <span className="side__letter">{SIDE[i]}</span>
            <span className="side__day">{hari.nama}</span>
            {hari.index === hariIni && <span className="side__today">← hari ini</span>}
          </div>
          <ol className="tracks">
            {hari.sesi.map((s, j) => {
              const no = awal[i] + j + 1
              return (
                <li key={`${s.matkul}-${s.mulai}`} className="track">
                  <span className="track__no">{String(no).padStart(2, '0')}</span>
                  <span className="track__name">
                    {s.matkul}
                    {s.jenis && <em> ({s.jenis.toLowerCase()})</em>}
                    <span className="track__feat">feat. {s.ruang}</span>
                  </span>
                  <span className="track__time">
                    {formatJam(s.mulai)}–{formatJam(s.selesai)}
                  </span>
                  <span className="track__sks">{s.sks} sks</span>
                </li>
              )
            })}
          </ol>
        </div>
      ))}
    </section>
  )
}
