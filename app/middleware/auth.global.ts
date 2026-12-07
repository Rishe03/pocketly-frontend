import { useAuthStore } from '~/stores/auth'

const publicRoutes = ['/login', '/register', '/forgot-mpin', '/terms', '/security']

export default defineNuxtRouteMiddleware((to) => {
  const auth = useAuthStore()

  // A route is public if it matches exactly, or sits under a public route
  // (e.g. /register/verify, /register/mpin)
  const isPublic = publicRoutes.some(
    route => to.path === route || to.path.startsWith(`${route}/`)
  )

  // Logged out and trying to open a private page: go to login
  if (!auth.isLoggedIn && !isPublic) return navigateTo('/login')

  // Already logged in: no need to see the login page again
  if (auth.isLoggedIn && to.path === '/login') return navigateTo('/')

  // Only admins can open /admin pages
  if (to.path.startsWith('/admin') && auth.role !== 'admin') return navigateTo('/')
})
