import { MAHASISWA } from '../data/kelas'

const ADLIB = ['(yeah)', '(skrrt)', '(ok)', '(uh)', '(what)', '(brr)', '(hah)', '(let\u2019s go)']

export function Anggota() {
  return (
    <section className="block" id="anggota" aria-labelledby="anggota-judul">
      <h2 id="anggota-judul" className="block__title">
        {MAHASISWA.length} feat. <small>(anggota, urut absen)</small>
      </h2>
      <ol className="credits">
        {MAHASISWA.map((m, i) => (
          <li key={i}>
            <span className="credits__no">{String(i + 1).padStart(2, '0')}</span>
            <span className="credits__name">{m.nama}</span>
            {m.peran ? (
              <span className="credits__role">{m.peran}</span>
            ) : (
              <span className="credits__adlib">{ADLIB[(i * 5) % ADLIB.length]}</span>
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}
