import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, rupiah, tanggalPendek, type KasData } from '../lib/api'
import { useStore } from '../lib/store'

export function Kas() {
  const { user } = useStore()
  const [kas, setKas] = useState<KasData | null>(null)

  useEffect(() => {
    if (!user) return
    api<KasData>('/api/kas').then(setKas).catch(() => setKas(null))
  }, [user])

  return (
    <section className="block" id="kas" aria-labelledby="kas-judul">
      <h2 id="kas-judul" className="block__title">
        uang kas <small>(transparan, kayak plastik)</small>
      </h2>

      {!user || !kas ? (
        <div className="kas-kunci">
          <p className="kas-kunci__angka" aria-hidden="true">
            Rp ██.███
          </p>
          <p>
            {user ? 'memuat…' : (
              <>
                <Link to="/login">login</Link> dulu buat lihat saldo kas. orang luar tidak perlu tahu kita miskin.
              </>
            )}
          </p>
        </div>
      ) : (
        <>
          <div className="kas-ringkas">
            <div className="kas-ringkas__saldo">
              <span>saldo</span>
              <strong>{rupiah(kas.ringkasan.saldo)}</strong>
            </div>
            <dl>
              <div>
                <dt>masuk</dt>
                <dd>{rupiah(kas.ringkasan.masuk)}</dd>
              </div>
              <div>
                <dt>keluar</dt>
                <dd>{rupiah(kas.ringkasan.keluar)}</dd>
              </div>
              <div>
                <dt>iuran / minggu</dt>
                <dd>{rupiah(kas.iuran)}</dd>
              </div>
            </dl>
          </div>

          <div className="kas-grid">
            <div>
              <h3 className="sub">setoran per orang</h3>
              <ol className="setoran">
                {kas.perMahasiswa.map((m) => (
                  <li key={m.id} className={m.id === user.id ? 'is-saya' : ''}>
                    <span className="setoran__nama">{m.nama}</span>
                    <span className={`setoran__total ${m.total === 0 ? 'is-nol' : ''}`}>{rupiah(m.total)}</span>
                  </li>
                ))}
              </ol>
            </div>
            <div>
              <h3 className="sub">mutasi terakhir</h3>
              {kas.transaksi.length === 0 && <p className="kosong">belum ada transaksi.</p>}
              <ul className="mutasi">
                {kas.transaksi.slice(0, 12).map((t) => (
                  <li key={t.id}>
                    <span className="mutasi__tgl">{tanggalPendek(t.tanggal)}</span>
                    <span className="mutasi__ket">
                      {t.keterangan || (t.tipe === 'masuk' ? 'setoran' : 'pengeluaran')}
                      {t.nama && <em> · {t.nama}</em>}
                    </span>
                    <span className={`mutasi__jml is-${t.tipe}`}>
                      {t.tipe === 'masuk' ? '+' : '−'}
                      {rupiah(t.jumlah)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </>
      )}
    </section>
  )
}
