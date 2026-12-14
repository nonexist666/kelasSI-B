import { tanggalPendek, type Pengumuman } from '../lib/api'

export function Papan({ items }: { items: Pengumuman[] }) {
  return (
    <section className="block block--papan" id="papan" aria-labelledby="papan-judul">
      <h2 id="papan-judul" className="block__title">
        papan <small>(baca, jangan cuma di-read)</small>
      </h2>
      {items.length === 0 && <p className="kosong">belum ada pengumuman.</p>}
      <ul className="papan">
        {items.slice(0, 5).map((p, i) => (
          <li key={p.id} className="papan__note" style={{ rotate: `${i % 2 ? 1.2 : -0.8}deg` }}>
            <span className="papan__date">{tanggalPendek(p.created_at)}</span>
            <p>{p.isi}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}
