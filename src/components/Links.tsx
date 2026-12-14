import type { Link } from '../lib/api'

export function Links({ links }: { links: Link[] }) {
  return (
    <section className="block" id="link" aria-labelledby="link-judul">
      <h2 id="link-judul" className="block__title">
        direct link <small>(bookmark ini, jangan nanya lagi di grup)</small>
      </h2>
      <ul className="links">
        {links.map((l, i) => {
          const kosong = l.url === '#'
          return (
            <li key={l.id}>
              <a
                className={`links__item ${kosong ? 'is-kosong' : ''}`}
                href={kosong ? undefined : l.url}
                target="_blank"
                rel="noreferrer noopener"
                aria-disabled={kosong || undefined}
              >
                <span className="links__no">{String(i + 1).padStart(2, '0')}</span>
                <span className="links__label">{l.label}</span>
                <span className="links__ket">{kosong ? 'link belum diisi admin' : l.keterangan}</span>
                <span className="links__arrow" aria-hidden="true">
                  ↗
                </span>
              </a>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
