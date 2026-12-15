import { useAccountStore } from '~/stores/account'
import { useAuthStore } from '~/stores/auth'
import { ApiError, NETWORK_MESSAGE } from '~/services/api'
import { areaOf, canOpen, homeFor } from '~/utils/roles'

// Open to everyone, logged in or not
const publicRoutes = ['/login', '/register', '/forgot-mpin', '/terms', '/security', '/welcome']
// What a frozen or closed customer can still open
const statusRoutes = ['/account-status', '/support']
const STATUS_MAX_AGE_MS = 20_000

export default defineNuxtRouteMiddleware(async (to) => {
  const auth = useAuthStore()
  await auth.ensureSession() // once per app start: is a server session still open?

  // A route is public if it matches exactly, or sits under a public route
  // (e.g. /register/mpin)
  const isPublic = publicRoutes.some(
    route => to.path === route || to.path.startsWith(`${route}/`)
  )

  // Logged out and trying to open a private page: go to login
  // (opening the app itself shows the Welcome splash first, which then goes to login)
  if (!auth.isLoggedIn && !isPublic) return navigateTo(to.path === '/' ? '/welcome' : '/login')

  // Already logged in: no need to see the login or welcome page again
  if (auth.isLoggedIn && (to.path === '/login' || to.path === '/welcome')) return navigateTo(homeFor(auth.role))

  if (isPublic || !auth.role) return

  // Each private page belongs to one area: customer pages (Home, pockets, cash-in…),
  // /cashier (cashiers and admins) or /admin (admins only). Anyone outside the area goes to their own home,
  // so a customer never sees the counter and a cashier never sees an empty customer Home.
  const area = areaOf(to.path)
  if (!canOpen(auth.role, area)) return navigateTo(homeFor(auth.role), { replace: true })

  // Customer pages need the customer's data before they render (page middleware may look things up)
  const account = useAccountStore()
  if (area === 'customer' && !account.loaded) {
    try {
      await account.load()
    } catch (e) {
      if (e instanceof ApiError && e.kind === 'session') {
        auth.clear()
        return navigateTo({ path: '/login', query: { reason: 'expired' } })
      }
      if (!(e instanceof ApiError)) console.error(e) // a bug, not the network: keep it visible
      throw createError({ statusCode: 503, statusMessage: NETWORK_MESSAGE, fatal: true })
    }
  }

  // Frozen or closed accounts see only the status screen (and Contact Support).
  // The status is read again on each page change, at most every 20 seconds.
  if (area === 'customer') {
    await account.checkStatus(STATUS_MAX_AGE_MS)
    const allowed = statusRoutes.includes(to.path)
    if (account.blocked && !allowed) return navigateTo('/account-status', { replace: true })
    if (!account.blocked && to.path === '/account-status') return navigateTo('/', { replace: true })
  }
})
