import { Anggota } from './components/Anggota'
import { Hero } from './components/Hero'
import { Matkul } from './components/Matkul'
import { NowPlaying } from './components/NowPlaying'
import { Papan } from './components/Papan'
import { Ticker } from './components/Ticker'
import { Tracklist } from './components/Tracklist'
import { sekarangWIB } from './lib/waktu'

export default function App() {
  const hariIni = sekarangWIB().hari

  return (
    <>
      <Ticker />
      <nav className="nav" aria-label="navigasi">
        <a href="#jadwal">jadwal</a>
        <a href="#matkul">matkul</a>
        <a href="#anggota">anggota</a>
        <a href="#papan">papan</a>
      </nav>
      <main className="page">
        <Hero />
        <NowPlaying />
        <Tracklist hariIni={hariIni} />
        <div className="split">
          <Matkul />
          <Papan />
        </div>
        <Anggota />
      </main>
      <footer className="foot">
        <span>© SI/B. bukan label rekaman.</span>
        <span>semua jam dalam WIB. dosen telat bukan tanggung jawab website.</span>
      </footer>
    </>
  )
}
