import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, type PublicData, type User } from './api'

type Store = {
  user: User | null
  siap: boolean
  data: PublicData | null
  muatUlang: () => Promise<void>
  cekUser: () => Promise<void>
  logout: () => Promise<void>
}

const Ctx = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [siap, setSiap] = useState(false)
  const [data, setData] = useState<PublicData | null>(null)

  const muatUlang = useCallback(async () => {
    setData(await api<PublicData>('/api/public'))
  }, [])
  const cekUser = useCallback(async () => {
    const r = await api<{ user: User | null }>('/api/auth/me')
    setUser(r.user)
    setSiap(true)
    await muatUlang()
  }, [muatUlang])
  const logout = useCallback(async () => {
    await api('/api/auth/logout', { method: 'POST' })
    setUser(null)
    await muatUlang()
  }, [muatUlang])

  useEffect(() => {
    cekUser().catch(() => {
      setSiap(true)
      muatUlang().catch(() => {})
    })
  }, [cekUser, muatUlang])

  return <Ctx.Provider value={{ user, siap, data, muatUlang, cekUser, logout }}>{children}</Ctx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useStore() {
  const s = useContext(Ctx)
  if (!s) throw new Error('StoreProvider hilang')
  return s
}
