import { JADWAL } from '../data/kelas'

export function Matkul() {
  const map = new Map<string, { sks: number; bagian: string[] }>()
  for (const h of JADWAL) {
    for (const s of h.sesi) {
      const cur = map.get(s.matkul) ?? { sks: 0, bagian: [] }
      cur.sks += s.sks
      cur.bagian.push(s.jenis ? `${s.jenis.toLowerCase()} ${h.nama.toLowerCase()}` : h.nama.toLowerCase())
      map.set(s.matkul, cur)
    }
  }
  const daftar = [...map.entries()].sort((a, b) => b[1].sks - a[1].sks)
  const total = daftar.reduce((n, [, v]) => n + v.sks, 0)

  return (
    <section className="block" id="matkul" aria-labelledby="matkul-judul">
      <h2 id="matkul-judul" className="block__title">
        {daftar.length} matkul <small>/ {total} sks total</small>
      </h2>
      <ul className="matkul">
        {daftar.map(([nama, v]) => (
          <li key={nama} className="matkul__row">
            <span className="matkul__sks">{v.sks}</span>
            <span className="matkul__name">
              {nama}
              <span className="matkul__parts">{v.bagian.join(' + ')}</span>
            </span>
            <span className="matkul__bar" aria-hidden="true">
              <span style={{ width: `${(v.sks / total) * 100}%` }} />
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
