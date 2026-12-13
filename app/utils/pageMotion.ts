// Which way a page change should animate (the CSS lives in assets/css/main.css):
// - 'page-forward': going deeper into a flow (Home → Cash-in → slip). The new page slides in from the right.
// - 'page-back': returning (a back link, the browser's Back, or Done to Home). It slides in from the left.
// - 'page-fade': switching between the main tabs (Home, Pockets, Insights, Profile, or the staff tabs).
//   Tabs are siblings, not steps, so they cross-fade instead of sliding.
export type PageMotion = 'page-forward' | 'page-back' | 'page-fade'

// The bottom-nav and staff-tab destinations
export const TAB_ROOTS: readonly string[] = ['/', '/pockets', '/stats', '/settings', '/history', '/cashier', '/cashier/queue', '/admin']

export const depthOf = (path: string) => path.split('/').filter(Boolean).length

// previous: the page visited before `from` in this tab, if any (the one a "back" would return to)
export function motionFor(to: string, from: string, previous?: string): PageMotion {
  if (to === from) return 'page-fade'
  if (TAB_ROOTS.includes(to) && TAB_ROOTS.includes(from)) return 'page-fade'
  if (previous !== undefined && to === previous) return 'page-back'
  const d = depthOf(to) - depthOf(from)
  if (d < 0) return 'page-back'
  return 'page-forward'
}

// The pages visited in this tab, oldest first, so "back" can be recognised. Kept short.
export function nextTrail(trail: readonly string[], to: string, motion: PageMotion, max = 30): string[] {
  if (motion === 'page-back' && trail.at(-2) === to) return trail.slice(0, -1)
  if (trail.at(-1) === to) return [...trail]
  return [...trail, to].slice(-max)
}
