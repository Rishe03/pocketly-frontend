import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  NO_CAP, errorText, friendly, fromE164, listOf, mapAccount, mapCashRequest, mapHistoryRow, mapNotification,
  mapPocket, mapUser, toE164, toLocalMinute, tokenExpiry, unwrap
} from '~/services/mappers'

const ctx = {
  pocketName: (id: string) => ({ p1: 'Tuition' } as Record<string, string>)[id],
  bankName: (id: string) => ({ b1: 'BDO Unibank' } as Record<string, string>)[id]
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 13, 10, 0))
})
afterEach(() => vi.useRealTimers())

describe('envelopes', () => {
  it('unwraps { statusCode, message, data } and leaves bare bodies alone', () => {
    expect(unwrap({ statusCode: 200, message: 'ok', data: { a: 1 } })).toEqual({ a: 1 })
    expect(unwrap({ a: 1 })).toEqual({ a: 1 })
    expect(unwrap({ data: 'x' })).toEqual({ data: 'x' }) // a field named data, not an envelope
  })
  it('reads lists bare, wrapped or paginated', () => {
    expect(listOf([{ id: 1 }])).toEqual([{ id: 1 }])
    expect(listOf({ statusCode: 200, data: [{ id: 1 }] })).toEqual([{ id: 1 }])
    expect(listOf({ statusCode: 200, data: { items: [{ id: 2 }], meta: { total: 1 } } })).toEqual([{ id: 2 }])
    expect(listOf(null)).toEqual([])
  })
  it('reads problem documents', () => {
    expect(errorText({ message: ['amount must be positive', 'x'] })).toBe('amount must be positive')
    expect(errorText({ title: 'Unauthorized', detail: 'Invalid or expired access token.' })).toBe('Invalid or expired access token.')
    expect(friendly('DAILY_CAP_EXCEEDED', 'x')).toMatch(/daily spending cap/)
    expect(friendly('', 'Fallback')).toBe('Fallback')
  })
})

describe('people and numbers', () => {
  it('converts mobile numbers to and from E.164', () => {
    expect(toE164('9171234567')).toBe('+639171234567')
    expect(fromE164('+639171234567')).toBe('9171234567')
  })
  it('maps the user and keeps the staff roles', () => {
    expect(mapUser({ full_name: 'Ana Santos', phone_number: '+639171234567', role: 'customer' }))
      .toEqual({ name: 'Ana Santos', mobile: '9171234567', role: 'customer' })
    expect(mapUser({ full_name: 'A', phone_number: '+639170000000', role: 'admin' }).role).toBe('admin')
    expect(mapUser({ full_name: 'A', phone_number: '+639170000000', role: 'CASHIER' }).role).toBe('cashier')
    expect(mapUser({ full_name: 'A', phone_number: '+639170000000', role: 'superuser' }).role).toBe('customer')
    expect(mapUser({ full_name: 'A', phone_number: '+639170000000' }).role).toBe('customer')
  })
  it('turns UTC times into local minutes', () => {
    const local = toLocalMinute('2026-12-13T02:05:00.000Z')
    expect(local).toMatch(/^2026-12-1[23]T\d\d:05$/)
    expect(toLocalMinute('nonsense')).toBe('')
  })
})

describe('account', () => {
  it('reads money given as decimal strings', () => {
    expect(mapAccount({ account_number: '1000000001', balance: '1500.50', daily_cap: '500.00', spent_today: 120, req_pin_to_withdraw: false }))
      .toEqual({ accountNumber: '1000000001', status: 'active', frozenUntil: null, balance: 1500.5, dailyCap: 500, spentToday: 120, requireMpin: false })
  })
  it('shows the "cap off" value as no cap', () => {
    expect(mapAccount({ daily_cap: NO_CAP }).dailyCap).toBeNull()
    expect(mapAccount({}).requireMpin).toBe(true)
  })
})

describe('ledger rows', () => {
  it('maps a sent transfer with its account number', () => {
    const t = mapHistoryRow({ id: 't1', type: 'transfer_out', amount: '450.00', status: 'completed', created_at: '2026-12-13T01:00:00Z', reference_no: 'TRX-1', counterparty_account_number: '1000000002', note: 'Project' }, ctx)
    expect(t).toMatchObject({ category: 'transfers', sign: '-', amount: 450, reference: 'TRX-1', peerAccount: '1000000002', title: 'To account 1000000002', note: 'Project', fromMain: true })
  })
  it('maps a bank transfer with its fee and bank name', () => {
    const t = mapHistoryRow({ id: 'e1', type: 'external_transfer_out', amount: 300, fee: 15, partner_bank_id: 'b1', recipient_name: 'Pedro Penduko', created_at: '2026-12-13T01:00:00Z' }, ctx)
    expect(t).toMatchObject({ category: 'cash-out', icon: 'bank', detail: 'BDO Unibank', fee: 15, bankId: 'b1', peerName: 'Pedro Penduko' })
  })
  it('maps pocket moves', () => {
    expect(mapHistoryRow({ id: 'd', type: 'pocket_deposit', amount: 250, pocket_id: 'p1', created_at: '2026-12-13T01:00:00Z' }, ctx))
      .toMatchObject({ category: 'pockets', title: 'Pocket deposit', detail: 'Tuition', sign: '', sourceId: 'p1' })
    expect(mapHistoryRow({ id: 'w', type: 'pocket_withdrawal', amount: 100, pocket_id: 'p1', created_at: '2026-12-13T01:00:00Z' }, ctx).title).toBe('Pocket withdrawal')
  })
  it('maps cash slips with their status', () => {
    const slip = mapCashRequest({ id: 's1', type: 'cash_out', amount: 500, status: 'expired', reference_code: 'PKT9X2K4M8P1', pocket_id: 'p1', created_at: '2026-12-13T01:00:00Z' }, ctx)
    expect(slip).toMatchObject({ slip: true, status: 'expired', reference: 'PKT9X2K4M8P1', sourceId: 'p1', fromMain: false, detail: 'Tuition Pocket' })
    expect(mapCashRequest({ type: 'cash_in', status: 'rejected' }, ctx)).toMatchObject({ category: 'cash-in', status: 'failed' })
  })
})

describe('pockets and notifications', () => {
  it('builds pocket activity from the ledger', () => {
    const moves = [mapHistoryRow({ id: 'd', type: 'pocket_deposit', amount: 250, pocket_id: 'p1', status: 'completed', created_at: '2026-12-13T01:00:00Z' }, ctx)]
    const p = mapPocket({ id: 'p1', name: 'Tuition', target_amount: '5000.00', balance: '250.00', locked_until: '2027-06-01T00:00:00.000Z' }, moves)
    expect(p).toMatchObject({ target: 5000, saved: 250, lockUntil: '2027-06-01' })
    expect(p.activity).toEqual([{ id: 'd', type: 'allocation', amount: 250, date: moves[0]!.at.slice(0, 10) }])
  })
  it('maps notification types to groups and icons', () => {
    expect(mapNotification({ id: 'n', type: 'cap_reached', message: 'Blocked', is_read: false, created_at: '2026-12-13T01:00:00Z' }))
      .toMatchObject({ group: 'money', icon: 'blocked', title: 'Daily cap reached', body: 'Blocked', read: false })
    expect(mapNotification({ id: 'n', type: 'pocket_goal_hit', message: 'Yay' })).toMatchObject({ group: 'pockets', icon: 'goal' })
  })
})

describe('tokenExpiry', () => {
  it('reads exp from a JWT and ignores junk', () => {
    const payload = btoa(JSON.stringify({ exp: 2_000_000_000 })).replace(/=+$/, '')
    expect(tokenExpiry(`x.${payload}.y`)).toBe(2_000_000_000_000)
    expect(tokenExpiry('not-a-jwt')).toBeNull()
  })
})
