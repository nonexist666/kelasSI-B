import { PENGUMUMAN } from '../data/kelas'

export function Papan() {
  return (
    <section className="block block--papan" id="papan" aria-labelledby="papan-judul">
      <h2 id="papan-judul" className="block__title">
        papan <small>(baca, jangan cuma di-read)</small>
      </h2>
      <ul className="papan">
        {PENGUMUMAN.map((p, i) => (
          <li key={i} className="papan__note" style={{ rotate: `${i % 2 ? 1.2 : -0.8}deg` }}>
            <span className="papan__date">{p.tanggal}</span>
            <p>{p.isi}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}
