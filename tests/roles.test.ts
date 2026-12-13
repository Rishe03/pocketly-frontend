import { describe, expect, it } from 'vitest'
import { areaOf, canOpen, homeFor, isStaff, toRole } from '~/utils/roles'
import { mapCashierSlip } from '~/services/mappers'
import { cleanReference, isPastExpiry, isReference } from '~/stores/cashier'
import type { UserRole } from '~/types/models'

describe('role routing', () => {
  it('sends each role to its own home', () => {
    expect(homeFor('customer')).toBe('/')
    expect(homeFor('cashier')).toBe('/cashier')
    expect(homeFor('admin')).toBe('/admin')
    expect(homeFor(null)).toBe('/')
  })

  it('puts pages in areas by path, without matching look-alike paths', () => {
    expect(areaOf('/')).toBe('customer')
    expect(areaOf('/cash-in/PK123')).toBe('customer')
    expect(areaOf('/cashier')).toBe('cashier')
    expect(areaOf('/cashier/queue')).toBe('cashier')
    expect(areaOf('/cashiers')).toBe('customer')
    expect(areaOf('/admin')).toBe('admin')
    expect(areaOf('/admin/audit')).toBe('admin')
  })

  it('lets customers use only customer pages, cashiers only the counter, admins the counter and admin pages', () => {
    const table: [UserRole, boolean, boolean, boolean][] = [
      // role, customer area, cashier area, admin area
      ['customer', true, false, false],
      ['cashier', false, true, false],
      ['admin', false, true, true]
    ]
    for (const [role, customer, cashier, admin] of table) {
      expect([canOpen(role, 'customer'), canOpen(role, 'cashier'), canOpen(role, 'admin')]).toEqual([customer, cashier, admin])
    }
    // every role's home is a page that role may open
    for (const [role] of table) expect(canOpen(role, areaOf(homeFor(role)))).toBe(true)
  })

  it('reads the server role safely', () => {
    expect(toRole('cashier')).toBe('cashier')
    expect(toRole('Admin')).toBe('admin')
    expect(toRole('customer')).toBe('customer')
    expect(toRole(undefined)).toBe('customer')
    expect(toRole('root')).toBe('customer')
    expect(isStaff('cashier')).toBe(true)
    expect(isStaff('customer')).toBe(false)
  })
})

describe('cashier slips', () => {
  it('cleans typed codes', () => {
    expect(cleanReference(' pkt9-x2k4 m8p1 ')).toBe('PKT9X2K4M8P1')
    expect(isReference('PKT9X2K4M8P1')).toBe(true)
    expect(isReference('PK1')).toBe(false)
  })

  it('maps flat and nested customer fields, and cash-outs from a pocket', () => {
    expect(mapCashierSlip({
      id: 's1', type: 'cash_out', amount: '250.5', status: 'pending', reference_code: 'PK1234567890',
      full_name: 'Krischelle Mernilo', account_number: '1000000002', pocket: { name: 'Tuition' }
    })).toMatchObject({
      type: 'cash-out', amount: 250.5, customerName: 'Krischelle Mernilo', accountNumber: '1000000002', pocketName: 'Tuition'
    })
    const bare = mapCashierSlip({ id: 's2', type: 'cash_in', amount: 100, status: 'approved', reference_code: 'PK0000000000' })
    expect(bare).toMatchObject({ type: 'cash-in', status: 'completed' })
    expect(bare.customerName).toBeUndefined()
    expect(bare.expiresAt).toBeUndefined()
  })

  it('knows when a pending slip is past its 24 hours', () => {
    const slip = mapCashierSlip({ id: 's', type: 'cash_in', amount: 1, status: 'pending', reference_code: 'X', expires_at: '2026-12-14T01:00:00Z' })
    expect(isPastExpiry(slip, new Date('2026-12-14T00:59:00Z'))).toBe(false)
    expect(isPastExpiry(slip, new Date('2026-12-14T01:00:00Z'))).toBe(true)
    expect(isPastExpiry({ ...slip, expiresAt: undefined })).toBe(false)
  })
})
