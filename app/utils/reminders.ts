import type { Pocket } from '~/types/models'
import { formatLongDate } from '~/utils/dates'
import { formatPesoTrim } from '~/utils/formatPesoTrim'
import { goalOutlook } from '~/utils/goalPlan'

// The reminders the app works out on the device from data it already loads (pockets, the daily cap,
// today's spending). Pure functions: no store, no cookie, no network. useReminders adds the read state.

export type ReminderKind = 'cap' | 'near' | 'behind'
export interface Reminder { id: string, kind: ReminderKind, title: string, body: string, to: string, read: boolean }

// A goal counts as "almost reached" from this share of its target
export const NEAR_GOAL = 0.8
// Today's Main Balance spending counts as "ahead of plan" from this share of the daily cap
export const CAP_WARN = 0.8
// Most banners shown at once on Home, Pockets and Cash-out; the rest wait in the bell
export const BANNER_MAX = 2

const share = (p: Pocket) => (p.target > 0 ? p.saved / p.target : 0)
const linkTo = (p: Pocket) => `/pockets/${encodeURIComponent(p.id)}#timeline`

// Spending ahead of plan: today's Main Balance spending against the customer's own daily cap.
// The id carries the day and the 10% step, so a new day or a higher step is a new reminder.
export function capReminder(dailyCap: number | null, spentToday: number, today: string): Omit<Reminder, 'read'> | null {
  if (dailyCap === null || dailyCap <= 0 || spentToday <= 0) return null
  const used = spentToday / dailyCap
  if (used < CAP_WARN) return null
  const pct = Math.floor(used * 100)
  const left = Math.max(0, Math.round((dailyCap - spentToday) * 100) / 100)
  const reached = spentToday >= dailyCap
  return {
    id: `cap-${today}-${reached ? 'reached' : Math.floor(pct / 10) * 10}`,
    kind: 'cap',
    title: reached ? 'You reached today’s spending cap' : 'You are spending ahead of your plan',
    body: reached
      ? `Today’s ${formatPesoTrim(dailyCap)} cap is used up. Spending from Main Balance opens again at 12:00 AM, so your goals can catch their breath.`
      : `You have used ${pct}% of today’s ${formatPesoTrim(dailyCap)} cap, with ${formatPesoTrim(left)} left. A lighter day keeps your goals on track.`,
    to: '/stats'
  }
}

export interface ReminderInput {
  pockets: Pocket[]
  today: string
  goalDateFor: (pocket: Pocket) => string | null
  dailyCap: number | null
  spentToday: number
}

// Order: spending ahead of plan, then goals that are almost reached (closest first), then every
// pocket that is behind its goal date. Goals that are reached produce nothing.
export function buildReminders(input: ReminderInput, readIds: Iterable<string> = []): Reminder[] {
  const { pockets, today, goalDateFor } = input
  const read = new Set(readIds)
  const open = pockets.filter(p => p.target > 0 && p.saved < p.target)
  const out: Omit<Reminder, 'read'>[] = []

  const cap = capReminder(input.dailyCap, input.spentToday, today)
  if (cap) out.push(cap)

  const near = open.filter(p => share(p) >= NEAR_GOAL).sort((a, b) => share(b) - share(a))
  for (const p of near) {
    const pct = Math.floor(share(p) * 100)
    const o = goalOutlook(p, today, goalDateFor(p))
    out.push({
      // A new step (80%, 90%) is a new reminder, even if the last one was read
      id: `near-${p.id}-${Math.floor(pct / 10) * 10}`,
      kind: 'near',
      title: `${p.name} is almost there`,
      body: `${pct}% saved. Only ${formatPesoTrim(o.toGo)} to go to reach ${formatPesoTrim(p.target)}.`
        + (o.projected ? ` At your pace it fills on ${formatLongDate(o.projected)}.` : ''),
      to: linkTo(p)
    })
  }

  for (const p of open.filter(x => share(x) < NEAR_GOAL)) {
    const o = goalOutlook(p, today, goalDateFor(p))
    if (o.status !== 'behind') continue
    out.push({
      id: `behind-${p.id}-${o.goalDate ?? ''}`,
      kind: 'behind',
      title: `${p.name} is behind`,
      body: o.projected
        ? `At your pace it fills on ${formatLongDate(o.projected)}, after your goal date (${formatLongDate(o.goalDate!)}). Save ${formatPesoTrim(o.needed ?? 0)} a week to catch up.`
        : `Nothing went in lately. Save ${formatPesoTrim(o.needed ?? 0)} a week to finish by ${formatLongDate(o.goalDate!)}.`,
      to: linkTo(p)
    })
  }

  return out.map(r => ({ ...r, read: read.has(r.id) }))
}

// The unread reminders shown as banners (at most BANNER_MAX)
export const bannerReminders = (list: Reminder[]) => list.filter(r => !r.read).slice(0, BANNER_MAX)

// Read and unread look different on Notifications: unread keeps the amber card, read turns white
export const reminderTone = (r: Pick<Reminder, 'read'>) => (r.read ? 'read' : 'unread') as 'read' | 'unread'

// Ids kept as "read" on this device: newest first, never more than `max`
export const withRead = (seen: string[], ids: string[], max: number) => {
  const fresh = ids.filter(id => !seen.includes(id))
  return fresh.length ? [...fresh, ...seen].slice(0, max) : seen
}
