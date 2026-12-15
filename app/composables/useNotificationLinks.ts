import { useAccountStore } from '~/stores/account'
import type { NotificationLinks } from '~/utils/notifications'

// Look-ups for notificationTarget: which receipt page has a reference code, and which pocket a goal
// notification names when the server sent no pocket id
export const useNotificationLinks = (): NotificationLinks => {
  const account = useAccountStore()
  return {
    receipt: (reference) => {
      const code = encodeURIComponent(reference)
      if (account.getRequest(reference)) return `/cash-in/${code}`
      if (account.getCashOut(reference)) return `/cash-out/${code}`
      if (account.getTransfer(reference)) return `/transfer/${code}`
      return null
    },
    pocketFor: (n) => {
      const text = `${n.title} ${n.body}`.toLowerCase()
      // The longest matching name wins ("Phone" vs "Phone case")
      const named = account.pockets
        .filter(p => p.name.trim() && text.includes(p.name.trim().toLowerCase()))
        .sort((a, b) => b.name.length - a.name.length)
      return named[0]?.id ?? null
    }
  }
}
