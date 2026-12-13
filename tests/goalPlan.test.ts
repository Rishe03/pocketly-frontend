import { describe, expect, it } from 'vitest'
import type { Pocket, PocketActivity } from '~/types/models'
import { goalOutlook, isOverspending, projectDate, weeklyNeeded, weeklyPace, weeksBetween } from '~/utils/goalPlan'

const TODAY = '2026-12-13'
const add = (date: string, amount: number, type: PocketActivity['type'] = 'allocation'): PocketActivity => ({ id: date + amount, type, amount, date })
const pocket = (saved: number, target: number, activity: PocketActivity[], lockUntil: string | null = null): Pocket =>
  ({ id: 'p', name: 'Tuition', saved, target, lockUntil, activity })

describe('weeklyPace', () => {
  it('averages the last 8 weeks, minus withdrawals', () => {
    const p = pocket(1500, 5000, [add('2026-12-10', 800), add('2026-11-01', 1000), add('2026-11-20', 300, 'withdrawal'), add('2026-09-01', 5000)])
    expect(weeklyPace(p, TODAY)).toBe(187.5) // (800 + 1000 − 300) / 8, the September deposit is too old
  })
  it('measures a new pocket from its first deposit, at least one week', () => {
    expect(weeklyPace(pocket(300, 5000, [add('2026-12-11', 300)]), TODAY)).toBe(300)
    expect(weeklyPace(pocket(400, 5000, [add('2026-11-29', 400)]), TODAY)).toBe(186.67) // 15 days = 2.14 weeks
  })
  it('does not inflate the pace of an older pocket that was quiet for a while', () => {
    expect(weeklyPace(pocket(1400, 5000, [add('2026-12-12', 400), add('2026-08-01', 1000, 'opening')]), TODAY)).toBe(50)
  })
  it('is 0 without recent activity and never negative', () => {
    expect(weeklyPace(pocket(0, 5000, []), TODAY)).toBe(0)
    expect(weeklyPace(pocket(0, 5000, [add('2026-12-01', 500), add('2026-12-02', 900, 'withdrawal')]), TODAY)).toBe(0)
  })
})

describe('projectDate and weeklyNeeded', () => {
  it('projects the finish date from a weekly amount', () => {
    expect(projectDate(1000, 250, TODAY)).toBe('2027-01-10') // 4 weeks
    expect(projectDate(0, 0, TODAY)).toBe(TODAY)
    expect(projectDate(1000, 0, TODAY)).toBeNull()
    expect(projectDate(1_000_000, 1, TODAY)).toBeNull() // more than 10 years away
  })
  it('works out the weekly amount for a date, rounded up', () => {
    expect(weeklyNeeded(1000, TODAY, '2027-01-10')).toBe(250)
    expect(weeklyNeeded(1000, TODAY, '2027-01-09')).toBe(260) // 27 days
    expect(weeklyNeeded(1000, TODAY, TODAY)).toBeNull()
  })
  it('counts weeks either way', () => expect(weeksBetween('2027-01-10', '2026-12-13')).toBe(4))
})

describe('goalOutlook', () => {
  const steady = [add('2026-12-12', 200), add('2026-12-05', 200), add('2026-11-28', 200), add('2026-11-21', 200), add('2026-11-14', 200), add('2026-11-07', 200), add('2026-10-31', 200), add('2026-10-24', 200), add('2026-09-01', 0, 'opening')]
  it('is on track when the projection is before the goal date', () => {
    const o = goalOutlook(pocket(4000, 5000, steady), TODAY, '2027-03-01')
    expect(o).toMatchObject({ status: 'on-track', toGo: 1000, pace: 200, projected: '2027-01-17' })
  })
  it('is behind when the projection is after the goal date, with the weekly amount needed', () => {
    const o = goalOutlook(pocket(4000, 5000, steady), TODAY, '2026-12-27')
    expect(o).toMatchObject({ status: 'behind', needed: 500, lateWeeks: 3 })
  })
  it('is behind when nothing is being saved and there is a date, stalled without one', () => {
    expect(goalOutlook(pocket(100, 5000, []), TODAY, '2027-06-01').status).toBe('behind')
    expect(goalOutlook(pocket(100, 5000, []), TODAY, null).status).toBe('stalled')
  })
  it('ignores a goal date that has passed, and reports complete pockets', () => {
    expect(goalOutlook(pocket(4000, 5000, steady), TODAY, '2026-12-01')).toMatchObject({ status: 'no-goal-date', goalDate: null })
    expect(goalOutlook(pocket(5000, 5000, steady), TODAY, null).status).toBe('complete')
  })
})

describe('isOverspending', () => {
  it('flags spending more than came in, or 80% of the daily cap', () => {
    expect(isOverspending({ acquired: 1000, spending: 1200 }, null, 0)).toBe(true)
    expect(isOverspending({ acquired: 1000, spending: 600 }, 500, 400)).toBe(true)
    expect(isOverspending({ acquired: 1000, spending: 600 }, 500, 100)).toBe(false)
    expect(isOverspending({ acquired: 0, spending: 0 }, null, 0)).toBe(false)
  })
})
