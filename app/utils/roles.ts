import type { UserRole } from '~/types/models'

// Which part of the app a page belongs to, and who may open it.
// - customer: everything that is not public and not under /cashier or /admin (Home, pockets, cash-in…)
// - cashier: /cashier/** (the counter and the slip queue), for cashiers and admins
// - admin: /admin/**, for admins only
export type AppArea = 'customer' | 'cashier' | 'admin'

const under = (path: string, root: string) => path === root || path.startsWith(`${root}/`)

export function areaOf(path: string): AppArea {
  if (under(path, '/admin')) return 'admin'
  if (under(path, '/cashier')) return 'cashier'
  return 'customer'
}

const allowed: Record<AppArea, readonly UserRole[]> = {
  customer: ['customer'],
  cashier: ['cashier', 'admin'],
  admin: ['admin']
}

export const canOpen = (role: UserRole, area: AppArea) => allowed[area].includes(role)

// Where each role lands after logging in (and when it opens a page it may not use)
export function homeFor(role: UserRole | null | undefined): string {
  switch (role) {
    case 'cashier':
      return '/cashier'
    case 'admin':
      return '/admin'
    default:
      return '/'
  }
}

export const isStaff = (role: UserRole | null | undefined) => role === 'cashier' || role === 'admin'

// What the server calls the role -> the app's role. Anything unknown is treated as a customer,
// the role with the least access to staff tools.
export function toRole(v: unknown): UserRole {
  const r = String(v ?? '').toLowerCase()
  return r === 'cashier' || r === 'admin' ? r : 'customer'
}

export const roleLabel = (role: UserRole) => ({ customer: 'Customer', cashier: 'Cashier', admin: 'Admin' })[role]
