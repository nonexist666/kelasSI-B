import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { useStore } from '../lib/store'

export function Login() {
  const { user, cekUser } = useStore()
  const nav = useNavigate()
  const [error, setError] = useState('')
  const [proses, setProses] = useState(false)

  if (user) return <Navigate to={user.role === 'admin' ? '/admin' : '/'} replace />

  async function masuk(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setProses(true)
    setError('')
    try {
      await api('/api/auth/login', { method: 'POST', json: { username: f.get('username'), password: f.get('password') } })
      await cekUser()
      nav('/')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setProses(false)
    }
  }

  return (
    <main className="page page--narrow">
      <form className="panel login" onSubmit={masuk}>
        <h1 className="block__title">masuk</h1>
        <p className="hint">admin atau mahasiswa SI/B. akun mahasiswa: mhs01 s/d mhs28.</p>
        <label>
          username
          <input name="username" autoComplete="username" required autoFocus />
        </label>
        <label>
          password
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        {error && <p className="form-msg form-msg--err">{error}</p>}
        <button className="btn btn--besar" disabled={proses}>
          {proses ? 'sebentar…' : 'masuk'}
        </button>
        <p className="scribble">lupa password? bilang admin. jangan nangis.</p>
      </form>
    </main>
  )
}
