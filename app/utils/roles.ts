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
  return readRole(v) ?? 'customer'
}

const rank: Record<UserRole, number> = { customer: 0, cashier: 1, admin: 2 }

// Reads a role from any of the shapes a server may send: 'cashier', 'ADMIN', 'ROLE_ADMIN',
// { name: 'admin' }, or a list such as ['customer', 'cashier'] (the highest one wins).
// Returns null when nothing in it is a role the app knows, so callers can look elsewhere.
export function readRole(v: unknown): UserRole | null {
  if (Array.isArray(v)) {
    let best: UserRole | null = null
    for (const item of v) {
      const r = readRole(item)
      if (r && (!best || rank[r] > rank[best])) best = r
    }
    return best
  }
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>
    return readRole(o.name ?? o.code ?? o.slug ?? o.value ?? o.role ?? o.type)
  }
  if (typeof v !== 'string') return null
  const r = v.trim().toLowerCase().replace(/^role[_:-]/, '')
  if (r === 'admin' || r === 'administrator' || r === 'superadmin' || r === 'super_admin') return 'admin'
  if (r === 'cashier' || r === 'teller') return 'cashier'
  if (r === 'customer' || r === 'student' || r === 'user') return 'customer'
  return null
}

// The role inside a user record, wherever the server put it
export function roleOfRow(row: Record<string, unknown>): UserRole | null {
  for (const v of [row.role, row.user_role, row.userRole, row.roles, row.role_name, row.roleName]) {
    const r = readRole(v)
    if (r) return r
  }
  return null
}

export const roleLabel = (role: UserRole) => ({ customer: 'Customer', cashier: 'Cashier', admin: 'Admin' })[role]
