import { Route, Routes } from 'react-router-dom'
import { Ticker } from './components/Ticker'
import { Topbar } from './components/Topbar'
import { Admin } from './pages/Admin'
import { Akun } from './pages/Akun'
import { Home } from './pages/Home'
import { Login } from './pages/Login'
import { Profil } from './pages/Profil'

export default function App() {
  return (
    <>
      <Ticker />
      <Topbar />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/akun" element={<Akun />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/m/:username" element={<Profil />} />
        <Route path="*" element={<main className="page page--narrow"><h1 className="block__title">404</h1><p>halaman ini tidak pernah ada. seperti absen kamu minggu lalu.</p></main>} />
      </Routes>
      <footer className="foot">
        <span>© SI/B. bukan label rekaman.</span>
        <span>semua jam dalam WIB. dosen telat bukan tanggung jawab website.</span>
      </footer>
    </>
  )
}
