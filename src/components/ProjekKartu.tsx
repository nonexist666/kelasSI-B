import { Link } from 'react-router-dom'
import { fileUrl, pisahTag, type Projek } from '../lib/api'

export function ProjekKartu({ p, pemilik = true, aksi }: { p: Projek; pemilik?: boolean; aksi?: React.ReactNode }) {
  return (
    <article className="projek">
      <div className="projek__cover">
        {p.cover ? <img src={fileUrl(p.cover)} alt="" loading="lazy" /> : <span aria-hidden="true">{p.judul}</span>}
      </div>
      <div className="projek__isi">
        <h3>{p.judul}</h3>
        {pemilik && (
          <Link to={`/m/${p.username}`} className="projek__oleh">
            prod. by {p.nama}
          </Link>
        )}
        {p.deskripsi && <p className="projek__desk">{p.deskripsi}</p>}
        {p.tech && (
          <ul className="tag-list">
            {pisahTag(p.tech).map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        )}
        <div className="projek__link">
          {p.demo_url && (
            <a href={p.demo_url} target="_blank" rel="noreferrer" className="btn btn--kecil">
              demo ↗
            </a>
          )}
          {p.repo_url && (
            <a href={p.repo_url} target="_blank" rel="noreferrer" className="btn btn--kecil btn--ghost">
              repo ↗
            </a>
          )}
          {aksi}
        </div>
      </div>
    </article>
  )
}
