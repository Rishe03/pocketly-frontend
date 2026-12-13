import type { Pocket } from '~/types/models'
import { addDaysISO, daysBetweenISO } from '~/utils/dates'

// Goal timeline: how fast a pocket is growing, when it will reach its target at that pace,
// and what it takes to finish sooner or by a chosen date. Pure functions, no store access.

export const PACE_WEEKS = 8 // the pace is measured over (up to) the last 8 weeks
export const PLAN_STEP = 50 // the − / + buttons move the weekly amount by ₱50
export const PLAN_MAX_WEEKS = 520 // projections further out than 10 years are not shown

const round2 = (n: number) => Math.round(n * 100) / 100

// Net amount put into the pocket per week recently (deposits minus withdrawals).
// New pockets are measured from their first activity (at least one week), so a pocket made
// three days ago with ₱300 in it is not reported as saving ₱37.50 a week.
export function weeklyPace(pocket: Pocket, today: string, weeks = PACE_WEEKS): number {
  const from = addDaysISO(today, -(weeks * 7 - 1))
  let net = 0
  let recent = false
  let first: string | null = null // the pocket's first activity ever, not just in the window
  for (const a of pocket.activity) {
    if (!first || a.date < first) first = a.date
    if (a.date < from || a.date > today) continue
    net += a.type === 'withdrawal' ? -a.amount : a.amount
    recent = true
  }
  if (!first || !recent) return 0
  const spanWeeks = Math.min(weeks, Math.max(1, (daysBetweenISO(first, today) + 1) / 7))
  return Math.max(0, round2(net / spanWeeks))
}

// The day the goal is reached when saving `weekly` pesos a week, or null when that never happens
export function projectDate(toGo: number, weekly: number, today: string): string | null {
  if (toGo <= 0) return today
  if (weekly <= 0) return null
  const days = Math.ceil((toGo / weekly) * 7)
  if (days > PLAN_MAX_WEEKS * 7) return null
  return addDaysISO(today, days)
}

// Pesos a week needed to finish by `goalDate` (rounded up to the peso), or null when the date is not in the future
export function weeklyNeeded(toGo: number, today: string, goalDate: string): number | null {
  const days = daysBetweenISO(today, goalDate)
  if (days <= 0) return null
  if (toGo <= 0) return 0
  return Math.ceil((toGo / days) * 7)
}

// Whole weeks between two dates, rounded up (for "3 weeks sooner")
export const weeksBetween = (from: string, to: string) => Math.ceil(Math.abs(daysBetweenISO(from, to)) / 7)

export type GoalStatus = 'complete' | 'on-track' | 'behind' | 'stalled' | 'no-goal-date'

export interface GoalOutlook {
  status: GoalStatus
  toGo: number
  pace: number // pesos per week, recent
  projected: string | null // finish date at that pace
  goalDate: string | null // the date the customer wants to finish by
  needed: number | null // pesos per week to finish by goalDate
  lateWeeks: number // how many weeks after goalDate the projection lands (0 unless behind)
}

export function goalOutlook(pocket: Pocket, today: string, goalDate: string | null): GoalOutlook {
  const toGo = Math.max(0, round2(pocket.target - pocket.saved))
  const pace = weeklyPace(pocket, today)
  const projected = projectDate(toGo, pace, today)
  const date = goalDate && goalDate > today ? goalDate : null
  const needed = date ? weeklyNeeded(toGo, today, date) : null
  const base = { toGo, pace, projected, goalDate: date, needed, lateWeeks: 0 }

  if (toGo === 0) return { ...base, status: 'complete' }
  // Not saving at all: behind if there is a date to meet, otherwise simply stalled
  if (!projected) return { ...base, status: date ? 'behind' : 'stalled' }
  if (date && projected > date) return { ...base, status: 'behind', lateWeeks: weeksBetween(date, projected) }
  return { ...base, status: date ? 'on-track' : 'no-goal-date' }
}

// Overspending: in the last 30 days more money left the account than came in,
// or today's spending is already at 80% or more of the daily cap
export function isOverspending(o: { acquired: number, spending: number }, cap: number | null, spentToday: number): boolean {
  if (o.spending > 0 && o.spending > o.acquired) return true
  return cap !== null && cap > 0 && spentToday / cap >= 0.8
}
