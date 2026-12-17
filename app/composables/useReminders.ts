import { useAccountStore } from '~/stores/account'

// Reminders read on this device; kept so they stay read after a reload (ids only, nothing secret)
const SEEN_MAX = 40

// Reminders the app works out on the device (utils/reminders.ts): spending ahead of the daily cap,
// goals that are almost reached, and goals that are behind their date. They sit above the server's
// notifications in the bell and on Notifications, count as new until tapped, hidden from a banner
// or marked read, and go away by themselves once the situation passes. A changed situation gets a
// new id, so it shows up as unread again.
export const useReminders = () => {
  const account = useAccountStore()
  const { goalDateFor } = useGoalDates()
  const seen = useCookie<string[]>('pocketly_seen_reminders', {
    default: () => [],
    sameSite: 'strict',
    maxAge: 60 * 60 * 24 * 90,
    secure: !import.meta.dev
  })

  const list = computed(() => buildReminders({
    pockets: account.pockets,
    today: todayISO(),
    goalDateFor,
    dailyCap: account.dailyCap,
    spentToday: account.spentToday
  }, seen.value))

  const unread = computed(() => list.value.filter(r => !r.read).length)
  // The unread ones shown as banners on Home, Pockets and Cash-out
  const banners = computed(() => bannerReminders(list.value))

  function markRead(ids: string[]) {
    seen.value = withRead(seen.value, ids, SEEN_MAX)
  }

  return {
    list,
    unread,
    banners,
    markRead: (id: string) => markRead([id]),
    markAllRead: () => markRead(list.value.map(r => r.id))
  }
}
