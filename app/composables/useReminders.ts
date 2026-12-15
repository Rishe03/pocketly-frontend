import { useAccountStore } from '~/stores/account'
import type { Pocket } from '~/types/models'

export interface Reminder { id: string, title: string, body: string, to: string, read: boolean }

// A goal counts as "almost reached" from this share of its target
export const NEAR_GOAL = 0.8
// Reminders read on this device; kept so they stay read after a reload (ids only, nothing secret)
const SEEN_MAX = 40

// Reminders the app works out from the customer's own pockets. First: goals that are almost
// reached (80% or more saved), closest first. Then a goal that is behind its date. They sit above
// the server's notifications in the bell and on Notifications, count as new until tapped or
// marked read, and go away by themselves once the goal is reached.
export const useReminders = () => {
  const account = useAccountStore()
  const { goalDateFor } = useGoalDates()
  const seen = useCookie<string[]>('pocketly_seen_reminders', {
    default: () => [],
    sameSite: 'strict',
    maxAge: 60 * 60 * 24 * 90,
    secure: !import.meta.dev
  })

  const share = (p: Pocket) => (p.target > 0 ? p.saved / p.target : 0)
  const linkTo = (p: Pocket) => `/pockets/${encodeURIComponent(p.id)}#timeline`

  const list = computed<Reminder[]>(() => {
    const today = todayISO()
    const open = account.pockets.filter(p => p.target > 0 && p.saved < p.target)
    const read = new Set(seen.value)
    const out: Omit<Reminder, 'read'>[] = []

    const near = open.filter(p => share(p) >= NEAR_GOAL).sort((a, b) => share(b) - share(a))
    for (const p of near) {
      const pct = Math.floor(share(p) * 100)
      const o = goalOutlook(p, today, goalDateFor(p))
      out.push({
        // A new step (80%, 90%) is a new reminder, even if the last one was read
        id: `near-${p.id}-${Math.floor(pct / 10) * 10}`,
        title: `${p.name} is almost there`,
        body: `${pct}% saved. Only ${formatPesoTrim(o.toGo)} to go to reach ${formatPesoTrim(p.target)}.`
          + (o.projected ? ` At your pace it fills on ${formatLongDate(o.projected)}.` : ''),
        to: linkTo(p)
      })
    }

    const behind = open
      .filter(p => share(p) < NEAR_GOAL)
      .map(p => ({ p, o: goalOutlook(p, today, goalDateFor(p)) }))
      .find(x => x.o.status === 'behind')
    if (behind) {
      const { p, o } = behind
      out.push({
        id: `behind-${p.id}-${o.goalDate ?? ''}`,
        title: `${p.name} is behind`,
        body: o.projected
          ? `At your pace it fills on ${formatLongDate(o.projected)}, after your goal date (${formatLongDate(o.goalDate!)}). Save ${formatPesoTrim(o.needed ?? 0)} a week to catch up.`
          : `Nothing went in lately. Save ${formatPesoTrim(o.needed ?? 0)} a week to finish by ${formatLongDate(o.goalDate!)}.`,
        to: linkTo(p)
      })
    }
    return out.map(r => ({ ...r, read: read.has(r.id) }))
  })

  const unread = computed(() => list.value.filter(r => !r.read).length)

  function markRead(ids: string[]) {
    const fresh = ids.filter(id => !seen.value.includes(id))
    if (fresh.length) seen.value = [...fresh, ...seen.value].slice(0, SEEN_MAX)
  }

  return {
    list,
    unread,
    markRead: (id: string) => markRead([id]),
    markAllRead: () => markRead(list.value.map(r => r.id))
  }
}
