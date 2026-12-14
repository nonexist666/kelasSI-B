import { KELAS } from '../data/kelas'

export function Hero() {
  return (
    <header className="hero">
      <p className="hero__kicker">{KELAS.nama} presents</p>
      <h1 className="hero__title" aria-label={KELAS.kode}>
        <span data-text="SI/B">SI/B</span>
      </h1>
      <p className="hero__sub">
        the mixtape semester ini. 10 track, 5 hari, 1 kelas yang masih bertahan.
      </p>

      <div className="advisory" aria-label="parental advisory: explicit deadlines">
        <span className="advisory__top">PARENTAL</span>
        <span className="advisory__mid">ADVISORY</span>
        <span className="advisory__bot">EXPLICIT DEADLINES</span>
      </div>

      <p className="scribble scribble--hero">dibuat jam 3 pagi.<br />jangan tanya kenapa.</p>
      <span className="tape tape--a" aria-hidden="true" />
    </header>
  )
}
