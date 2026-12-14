import { Link } from 'react-router-dom'
import type { Projek } from '../lib/api'
import { useStore } from '../lib/store'
import { ProjekKartu } from './ProjekKartu'

export function Pameran({ projects }: { projects: Projek[] }) {
  const { user } = useStore()
  return (
    <section className="block" id="pameran" aria-labelledby="pameran-judul">
      <h2 id="pameran-judul" className="block__title">
        pameran <small>(projek anak SI/B, bukan tugas copas)</small>
      </h2>
      <p className="hint">
        {user?.role === 'mahasiswa' ? (
          <>
            punya projek? pamerkan di <Link to={`/m/${user.username}`}>profil kamu</Link>.
          </>
        ) : !user ? (
          <>
            <Link to="/login">login</Link> buat pamer projek.
          </>
        ) : null}
      </p>
      {projects.length === 0 ? (
        <p className="kosong">galeri projek masih kosong. semua lagi sibuk revisi.</p>
      ) : (
        <div className="pameran">
          {projects.map((p) => (
            <ProjekKartu key={p.id} p={p} />
          ))}
        </div>
      )}
    </section>
  )
}
