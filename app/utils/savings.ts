import type { Pocket } from '~/mocks/accounts'
import { addDaysISO } from '~/utils/dates'

export interface SavingsPoint {
  date: string // 'YYYY-MM-DD'
  total: number // money in all pockets at the end of that day
  added: number // money put into pockets that day (opening deposits and allocations)
}

export interface SavingsSeries {
  points: SavingsPoint[] // oldest first, ends today
  added: number // total added in the window
  avgPerDay: number
  bestDay: string | null // the day with the most added; null when nothing was added
}

const round2 = (n: number) => Math.round(n * 100) / 100

// Insights chart: rebuilds each day's pocket total by walking back from today's balances
export function computeSavingsSeries(pockets: Pocket[], today: string, days: number): SavingsSeries {
  const from = addDaysISO(today, -(days - 1))
  const addedOn = new Map<string, number>()
  const netAfter = new Map<string, number>() // net change per day (adds minus withdrawals)
  for (const p of pockets) {
    for (const a of p.activity) {
      const signed = a.type === 'withdrawal' ? -a.amount : a.amount
      netAfter.set(a.date, round2((netAfter.get(a.date) ?? 0) + signed))
      if (a.type !== 'withdrawal') addedOn.set(a.date, round2((addedOn.get(a.date) ?? 0) + a.amount))
    }
  }

  let total = round2(pockets.reduce((sum, p) => sum + p.saved, 0))
  // anything dated after today (should not happen) is already in the balance
  const points: SavingsPoint[] = []
  for (let i = 0; i < days; i++) {
    const date = addDaysISO(today, -i)
    points.unshift({ date, total: Math.max(0, total), added: addedOn.get(date) ?? 0 })
    total = round2(total - (netAfter.get(date) ?? 0))
  }

  const added = round2(points.reduce((sum, p) => sum + p.added, 0))
  let bestDay: string | null = null
  let best = 0
  for (const p of points) {
    if (p.added > best) {
      best = p.added
      bestDay = p.date
    }
  }
  return { points: points.filter(p => p.date >= from), added, avgPerDay: round2(added / days), bestDay }
}

// Chart axis: 4 evenly spaced "nice" ticks (e.g. 18k, 20k, 22k, 24k) that cover lo..hi
export function niceTicks(lo: number, hi: number, count = 4): number[] {
  if (hi <= lo) {
    hi = lo === 0 ? 100 : lo * 1.1
    lo = lo === 0 ? 0 : lo * 0.9
  }
  const raw = (hi - lo) / (count - 1)
  const magnitude = 10 ** Math.floor(Math.log10(raw))
  const steps = [1, 2, 2.5, 5, 10].map(s => s * magnitude)
  for (const step of [...steps, 20 * magnitude, 50 * magnitude]) {
    const start = Math.floor(lo / step) * step
    if (start + step * (count - 1) >= hi) return Array.from({ length: count }, (_, i) => round2(start + step * i))
  }
  const step = 100 * magnitude
  const start = Math.floor(lo / step) * step
  return Array.from({ length: count }, (_, i) => round2(start + step * i))
}

// ₱0, ₱500, ₱1k, ₱1.5k, ₱24k (axis labels)
export function formatPesoCompact(n: number) {
  if (Math.abs(n) >= 1_000_000) return `₱${round2(n / 1_000_000).toString().replace(/(\.\d)\d$/, '$1')}M`
  if (Math.abs(n) >= 1000) return `₱${(Math.round(n / 100) / 10).toString()}k`
  return `₱${Math.round(n)}`
}
