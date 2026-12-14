import { Link } from 'react-router-dom'
import type { Mahasiswa } from '../lib/api'

const ADLIB = ['(yeah)', '(skrrt)', '(ok)', '(uh)', '(what)', '(brr)', '(hah)', '(let\u2019s go)']

export function Anggota({ mahasiswa }: { mahasiswa: Mahasiswa[] }) {
  return (
    <section className="block" id="anggota" aria-labelledby="anggota-judul">
      <h2 id="anggota-judul" className="block__title">
        {mahasiswa.length} feat. <small>(anggota, urut absen)</small>
      </h2>
      <ol className="credits">
        {mahasiswa.map((m, i) => (
          <li key={m.id}>
            <span className="credits__no">{String(m.no_absen ?? i + 1).padStart(2, '0')}</span>
            <Link to={`/m/${m.username}`} className="credits__name">
              {m.nama}
            </Link>
            {m.jabatan ? (
              <span className="credits__role">{m.jabatan}</span>
            ) : (
              <span className="credits__adlib">{ADLIB[(i * 5) % ADLIB.length]}</span>
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}
