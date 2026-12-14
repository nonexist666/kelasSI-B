import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { api } from '../lib/api'
import { useStore } from '../lib/store'

export function Akun() {
  const { user, siap } = useStore()
  const [pesan, setPesan] = useState<{ ok: boolean; teks: string } | null>(null)

  if (!siap) return null
  if (!user) return <Navigate to="/login" replace />

  async function ganti(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const f = new FormData(form)
    if (f.get('baru') !== f.get('ulang')) return setPesan({ ok: false, teks: 'password baru tidak sama' })
    try {
      await api('/api/auth/password', { method: 'POST', json: { lama: f.get('lama'), baru: f.get('baru') } })
      form.reset()
      setPesan({ ok: true, teks: 'password diganti.' })
    } catch (err) {
      setPesan({ ok: false, teks: (err as Error).message })
    }
  }

  return (
    <main className="page page--narrow">
      <form className="panel" onSubmit={ganti}>
        <h1 className="block__title">akun</h1>
        <p>
          <strong>{user.nama}</strong> · @{user.username} · {user.role}
        </p>
        <h2 className="sub">ganti password</h2>
        <label>
          password lama
          <input name="lama" type="password" autoComplete="current-password" required />
        </label>
        <label>
          password baru
          <input name="baru" type="password" autoComplete="new-password" minLength={6} required />
        </label>
        <label>
          ulangi password baru
          <input name="ulang" type="password" autoComplete="new-password" minLength={6} required />
        </label>
        {pesan && <p className={`form-msg ${pesan.ok ? '' : 'form-msg--err'}`}>{pesan.teks}</p>}
        <button className="btn">simpan</button>
      </form>
    </main>
  )
}
