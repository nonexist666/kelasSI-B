import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { Anggota } from '../components/Anggota'
import { Galeri } from '../components/Galeri'
import { Hero } from '../components/Hero'
import { Kas } from '../components/Kas'
import { Kelompok } from '../components/Kelompok'
import { Links } from '../components/Links'
import { Matkul } from '../components/Matkul'
import { NowPlaying } from '../components/NowPlaying'
import { Pameran } from '../components/Pameran'
import { Papan } from '../components/Papan'
import { Player } from '../components/Player'
import { Tracklist } from '../components/Tracklist'
import { sekarangWIB } from '../lib/waktu'
import { useStore } from '../lib/store'

export function Home() {
  const { data } = useStore()
  const { hash } = useLocation()
  const hariIni = sekarangWIB().hari

  useEffect(() => {
    if (hash && data) document.getElementById(hash.slice(1))?.scrollIntoView()
  }, [hash, data])

  return (
    <>
      <main className="page page--home">
        <Hero />
        <NowPlaying />
        <Tracklist hariIni={hariIni} />
        {data && (
          <>
            <Links links={data.links} />
            <div className="split">
              <Matkul />
              <Papan items={data.announcements} />
            </div>
            <Kelompok tugas={data.tugas} />
            <Galeri photos={data.photos} videos={data.videos} />
            <Pameran projects={data.projects} />
            <Kas />
            <Anggota mahasiswa={data.mahasiswa} />
          </>
        )}
      </main>
      {data && <Player tracks={data.tracks} />}
    </>
  )
}
