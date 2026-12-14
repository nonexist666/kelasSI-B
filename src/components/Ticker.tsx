const KATA = [
  'SI/B',
  '28 ORANG',
  '7 MATKUL',
  '22 SKS',
  'RUANG 210 SUDAH KAYAK RUMAH KEDUA',
  'TITIP ABSEN = DOSA BESAR',
  'LAB 2 WIFI-NYA NAIK TURUN KAYAK MOOD',
  'JUMAT BUKAN HARI SANTAI',
  'SKRRT',
]

export function Ticker() {
  const isi = KATA.join('  ✶  ') + '  ✶  '
  return (
    <div className="ticker" aria-hidden="true">
      <div className="ticker__track">
        <span>{isi}</span>
        <span>{isi}</span>
      </div>
    </div>
  )
}
