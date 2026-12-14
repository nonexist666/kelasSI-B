import { Link, useLocation } from 'react-router-dom'
import { useStore } from '../lib/store'

export function Topbar() {
  const { user, logout } = useStore()
  const { pathname } = useLocation()
  const home = pathname === '/'
  const h = (id: string) => (home ? `#${id}` : `/#${id}`)

  return (
    <nav className="nav" aria-label="navigasi">
      <Link to="/" className="nav__logo">
        SI/B
      </Link>
      <div className="nav__links">
        <a href={h('jadwal')}>jadwal</a>
        <a href={h('link')}>link</a>
        <a href={h('kelompok')}>kelompok</a>
        <a href={h('galeri')}>galeri</a>
        <a href={h('pameran')}>pameran</a>
        <a href={h('kas')}>kas</a>
        <a href={h('anggota')}>anggota</a>
      </div>
      <div className="nav__user">
        {user ? (
          <>
            {user.role === 'admin' && (
              <Link to="/admin" className="nav__admin">
                panel admin
              </Link>
            )}
            <Link to={user.role === 'mahasiswa' ? `/m/${user.username}` : '/akun'} title="profil & akun">
              {user.nama.toLowerCase()}
            </Link>
            <button type="button" onClick={() => logout()}>
              keluar
            </button>
          </>
        ) : (
          <Link to="/login">login</Link>
        )}
      </div>
    </nav>
  )
}
