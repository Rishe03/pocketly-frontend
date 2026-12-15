import type { AppNotification } from '~/types/models'

// What the app can look up for a notification, so a tap opens the thing it is about.
export interface NotificationLinks {
  // The page of the slip, bank transfer or transfer with this reference code in the customer's
  // history (null: it is not there)
  receipt?: (reference: string) => string | null
  // The pocket a goal notification is about, when the server sent no pocket id (found by name)
  pocketFor?: (n: AppNotification) => string | null
}

// The detail page: the full message and, when the app can find it, the slip or pocket it is about
export const notificationDetail = (n: AppNotification) => `/notifications/${encodeURIComponent(n.id)}`

// Where tapping a notification goes: straight to the slip, pocket or screen it is about, or to
// its detail page when there is nothing to open (an unknown kind, or a slip no longer in History).
export function notificationTarget(n: AppNotification, links: NotificationLinks = {}): string {
  if (n.reference) {
    const page = links.receipt
      ? links.receipt(n.reference)
      : n.slipType ? `/${n.slipType}/${encodeURIComponent(n.reference)}` : null
    if (page) return page
  }
  switch (n.kind) {
    case 'goal': {
      const pocketId = n.pocketId ?? links.pocketFor?.(n)
      return pocketId ? `/pockets/${encodeURIComponent(pocketId)}#timeline` : notificationDetail(n)
    }
    case 'spending':
      return '/stats'
    case 'account':
      return '/account-status' // active accounts are sent on to Home by the route middleware
    case 'support':
      return '/support'
    default:
      return notificationDetail(n)
  }
}

// Icon and colours per notification icon
export const NOTIFICATION_ICONS = {
  received: { icon: 'i-lucide-arrow-left', cls: 'rounded-[10px] bg-[#e3f1ea] text-[#0f5132]' },
  blocked: { icon: 'i-lucide-ban', cls: 'rounded-full bg-[#fff4db] text-[#6b4300]' },
  goal: { icon: 'i-lucide-container', cls: 'rounded-[10px] bg-[#e3f1ea] text-[#0f5132]' },
  account: { icon: 'i-lucide-shield-alert', cls: 'rounded-full bg-[#dde7f2] text-[#123a63]' },
  support: { icon: 'i-lucide-life-buoy', cls: 'rounded-full bg-[#dde7f2] text-[#123a63]' },
  reminder: { icon: 'i-lucide-trending-up', cls: 'rounded-full bg-[#fff4db] text-[#6b4300]' }
} as const
