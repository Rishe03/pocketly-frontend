import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Transaction } from '~/types/models'
import { useValidation } from '~/composables/useValidation'
import { formatAmountText, parseAmountText } from '~/utils/amount'
import { computeOverview } from '~/utils/overview'
import { computeSavingsSeries, formatPesoCompact, niceTicks } from '~/utils/savings'
import { isPocketLocked } from '~/utils/pockets'

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 11, 10, 0))
})
afterEach(() => vi.useRealTimers())

describe('isWeakMpin', () => {
  const { isWeakMpin } = useValidation()
  it.each(['0000', '1111', '1234', '4321', '6789', '1212', '9090'])('rejects %s', pin => expect(isWeakMpin(pin)).toBe(true))
  it.each(['1357', '2468', '9024', '1123', '1221'])('allows %s', pin => expect(isWeakMpin(pin)).toBe(false))
})

describe('formatAmountText', () => {
  it.each([
    ['1500.5', '1,500.5'],
    ['1500.567', '1,500.56'],
    ['00012', '12'],
    ['.5', '0.5'],
    ['1.2.3', '1.23'],
    ['abc1,0x00', '1,000'],
    ['1234567890123', '123,456,789']
  ])('%s -> %s', (raw, out) => expect(formatAmountText(raw)).toBe(out))
  it('parses back', () => expect(parseAmountText('1,500.5')).toBe(1500.5))
})

describe('isPocketLocked', () => {
  const pocket = (lockUntil: string | null) => ({ id: 'p', name: 'Tuition', target: 1000, saved: 0, lockUntil, activity: [] })
  it('is locked until the unlock date', () => expect(isPocketLocked(pocket('2027-02-05'))).toBe(true))
  it('is open without a date or once the date has passed', () => {
    expect(isPocketLocked(pocket(null))).toBe(false)
    expect(isPocketLocked(pocket('2026-12-01'))).toBe(false)
  })
})

describe('computeOverview', () => {
  const tx = (t: Partial<Transaction>): Transaction => ({ id: 'x', category: 'cash-in', icon: 'in', title: 'Cash-in', amount: 0, sign: '+', status: 'completed', at: '2026-12-10T10:00', ...t })
  it('adds up the last 30 days only, completed only', () => {
    const o = computeOverview([
      tx({ amount: 1000 }),
      tx({ amount: 999, at: '2026-11-11T10:00' }), // 31 days ago: outside
      tx({ amount: 500, status: 'pending' }),
      tx({ category: 'pockets', icon: 'pocket', title: 'Pocket deposit', sign: '', amount: 300 }),
      tx({ category: 'pockets', icon: 'pocket', title: 'Pocket withdrawal', sign: '', amount: 50 }),
      tx({ category: 'transfers', icon: 'bank', sign: '-', amount: 200, fee: 10 })
    ], '2026-12-11')
    expect(o).toEqual({ acquired: 1000, savings: 300, spending: 210, spentPct: 21, savedPct: 30 })
  })
  it('never goes over 100% and handles an empty month', () => {
    expect(computeOverview([], '2026-12-11')).toEqual({ acquired: 0, savings: 0, spending: 0, spentPct: 0, savedPct: 0 })
    const o = computeOverview([tx({ sign: '-', amount: 101 }), tx({ category: 'pockets', title: 'Pocket deposit', sign: '', amount: 99 })], '2026-12-11')
    expect(o.spentPct + o.savedPct).toBe(100)
  })
})

describe('computeSavingsSeries', () => {
  it('rebuilds daily totals backwards from today', () => {
    const pockets = [{ id: 'a', name: 'A', target: 5000, saved: 1500, lockUntil: null, activity: [
      { id: '3', type: 'withdrawal' as const, amount: 100, date: '2026-12-11' },
      { id: '2', type: 'allocation' as const, amount: 600, date: '2026-12-09' },
      { id: '1', type: 'opening' as const, amount: 1000, date: '2026-12-01' }
    ] }]
    const s = computeSavingsSeries(pockets, '2026-12-11', 7)
    expect(s.points.map(p => p.date)).toEqual(['2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11'])
    expect(s.points.map(p => p.total)).toEqual([1000, 1000, 1000, 1000, 1600, 1600, 1500])
    expect(s).toMatchObject({ added: 600, bestDay: '2026-12-09' })
    expect(s.avgPerDay).toBeCloseTo(85.71, 2)
  })
  it('axis helpers', () => {
    expect(niceTicks(18000, 24000)).toEqual([18000, 20000, 22000, 24000])
    expect(niceTicks(0, 1500)).toEqual([0, 500, 1000, 1500])
    expect(formatPesoCompact(1500)).toBe('₱1.5k')
    expect(formatPesoCompact(500)).toBe('₱500')
  })
})
