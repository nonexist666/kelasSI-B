import { JADWAL, type Hari, type Sesi } from '../data/kelas'

export const keMenit = (jam: string) => {
  const [h, m] = jam.split(':').map(Number)
  return h * 60 + m
}

export const formatJam = (jam: string) => jam.replace(':', '.')

export type WaktuWIB = { hari: number; menit: number; detik: number; label: string }

export function sekarangWIB(d = new Date()): WaktuWIB {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jakarta',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(d)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '0'
  const hari = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'))
  const h = Number(get('hour'))
  const m = Number(get('minute'))
  const s = Number(get('second'))
  return {
    hari,
    menit: h * 60 + m,
    detik: s,
    label: `${String(h).padStart(2, '0')}.${String(m).padStart(2, '0')}.${String(s).padStart(2, '0')}`,
  }
}

export type Status =
  | { tipe: 'live'; hari: Hari; sesi: Sesi; progres: number; sisaMenit: number }
  | { tipe: 'next'; hari: Hari; sesi: Sesi; besok: boolean; menitLagi: number | null }

export function statusSekarang(w: WaktuWIB): Status {
  const hariIni = JADWAL.find((h) => h.index === w.hari)
  if (hariIni) {
    for (const sesi of hariIni.sesi) {
      const a = keMenit(sesi.mulai)
      const b = keMenit(sesi.selesai)
      if (w.menit >= a && w.menit < b) {
        const progres = (w.menit - a + w.detik / 60) / (b - a)
        return { tipe: 'live', hari: hariIni, sesi, progres, sisaMenit: b - w.menit }
      }
      if (w.menit < a) return { tipe: 'next', hari: hariIni, sesi, besok: false, menitLagi: a - w.menit }
    }
  }
  for (let i = 1; i <= 7; i++) {
    const idx = (w.hari + i) % 7
    const h = JADWAL.find((x) => x.index === idx)
    if (h) return { tipe: 'next', hari: h, sesi: h.sesi[0], besok: i === 1, menitLagi: null }
  }
  throw new Error('jadwal kosong')
}
