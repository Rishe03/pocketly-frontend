import { describe, expect, it } from 'vitest'
import { ACCOUNT_NOT_FOUND, AUDIT_PAGE_SIZE, createHttpApi, NOT_ADMIN } from '~/services/httpApi'
import { accountsFromSlips, mapAuditEntry, mapCashierSlip, pageInfo } from '~/services/mappers'
import { bankError, cleanBankCode, isAccountId, isBankCode } from '~/stores/admin'
import { BASE, fakeServer, jwt, memoryStorage, problem, wrap, type Sent } from './fakeServer'

const ACC = '3f2b8c1e-9d4a-4b6e-8a1f-2c3d4e5f6a7b'

// An admin who is already logged in; each test answers the admin routes it needs
async function admin(handler: (req: Sent) => { status?: number, body?: unknown } | undefined) {
  const server = fakeServer((req) => {
    if (req.path === '/auth/login') return { body: wrap({ access_token: jwt(15, { role: 'admin' }), user: { full_name: 'Dana', role: 'admin' } }) }
    return handler(req)
  })
  const api = createHttpApi(BASE, { fetch: server.fetch, storage: memoryStorage() })
  await api.login('9170000002', '2222')
  return { api, server }
}

describe('admin: account status', () => {
  it('sends PATCH /admin/accounts/{id}/status with the new status', async () => {
    const { api, server } = await admin(req => (req.method === 'PATCH' ? { body: wrap({ id: ACC, status: 'frozen' }) } : undefined))
    expect(await api.setAccountStatus(` ${ACC} `, 'frozen')).toEqual({ ok: true })
    expect(server.sent.at(-1)).toMatchObject({ method: 'PATCH', path: `/admin/accounts/${ACC}/status`, body: { status: 'frozen' } })
  })

  it('explains an unknown account and a non-admin', async () => {
    let status = 404
    const { api } = await admin(req => (req.method === 'PATCH' ? { status, body: problem(status, 'x') } : undefined))
    expect(await api.setAccountStatus(ACC, 'active')).toEqual({ ok: false, message: ACCOUNT_NOT_FOUND })
    status = 403
    expect(await api.setAccountStatus(ACC, 'active')).toEqual({ ok: false, message: NOT_ADMIN })
  })

  it('finds the accounts on recent slips, once each, with their status', async () => {
    const slip = (id: string, acc: string, name: string, at: string, status?: string) => ({
      id, type: 'cash_in', amount: 100, status: 'pending', reference_code: `PK${id}`, created_at: at,
      account: { id: acc, account_number: `100000000${id}`, status, user: { full_name: name } }
    })
    const { api } = await admin(req => (req.path === '/cash-requests'
      ? { body: wrap([slip('1', 'a1', 'Ana', '2026-12-13T01:00:00Z', 'active'), slip('2', 'a2', 'Juan', '2026-12-13T03:00:00Z'), slip('3', 'a1', 'Ana', '2026-12-13T02:00:00Z')]) }
      : undefined))
    expect(await api.listKnownAccounts()).toEqual([
      { id: 'a2', accountNumber: '1000000002', customerName: 'Juan', status: undefined },
      { id: 'a1', accountNumber: '1000000003', customerName: 'Ana', status: 'active' }
    ])
  })

  it('reads the account id from flat or nested slips', () => {
    expect(mapCashierSlip({ account_id: 'x1', account_status: 'FROZEN' })).toMatchObject({ accountId: 'x1', accountStatus: 'frozen' })
    expect(accountsFromSlips([mapCashierSlip({ reference_code: 'A' })])).toEqual([])
  })
})

describe('admin: partner banks', () => {
  it('lists active and inactive banks', async () => {
    const { api, server } = await admin(req => (req.path === '/partner-banks'
      ? { body: wrap([{ id: 'b1', code: 'LBP', name: 'Land Bank', fee: '15.00', is_active: false }]) }
      : undefined))
    expect(await api.listAllBanks()).toEqual([{ id: 'b1', code: 'LBP', name: 'Land Bank', fee: 15, online: false }])
    expect(server.sent.at(-1)!.query.get('include_inactive')).toBe('true')
  })

  it('adds a bank with a cleaned code, and explains a duplicate code', async () => {
    let dup = false
    const { api, server } = await admin(req => (req.method === 'POST' && req.path === '/admin/partner-banks'
      ? (dup ? { status: 409, body: problem(409, 'Duplicate') } : { status: 201, body: wrap({ id: 'b9' }) })
      : undefined))
    expect(await api.createBank({ name: ' Land Bank ', code: 'lbp', fee: 15, active: true })).toEqual({ ok: true, id: 'b9' })
    expect(server.sent.at(-1)!.body).toEqual({ name: 'Land Bank', code: 'LBP', fee: 15, is_active: true })
    dup = true
    expect(await api.createBank({ name: 'Land Bank', code: 'LBP', fee: 15, active: true }))
      .toEqual({ ok: false, message: 'A partner bank already uses the code LBP.' })
  })

  it('changes only the fields given', async () => {
    const { api, server } = await admin(req => (req.method === 'PATCH' ? { body: wrap({}) } : undefined))
    expect(await api.updateBank('b1', { active: false })).toEqual({ ok: true })
    expect(server.sent.at(-1)).toMatchObject({ path: '/admin/partner-banks/b1', body: { is_active: false } })
    await api.updateBank('b1', { fee: 12, name: ' BDO ' })
    expect(server.sent.at(-1)!.body).toEqual({ fee: 12, name: 'BDO' })
  })

  it('checks bank input the way the backend does', () => {
    expect(cleanBankCode(' l-b p ')).toBe('LBP')
    expect(isBankCode('L')).toBe(false)
    expect(isBankCode('LBP')).toBe(true)
    expect(bankError({ name: '', code: 'LBP', fee: 1 })).toMatch(/name/)
    expect(bankError({ name: 'X', code: 'L', fee: 1 })).toMatch(/2 to 10/)
    expect(bankError({ name: 'X', code: 'LBP', fee: null })).toMatch(/fee/)
    expect(bankError({ name: 'X', code: 'LBP', fee: -1 })).toMatch(/₱0/)
    expect(bankError({ name: 'X', fee: 0 })).toBe('')
    expect(isAccountId(ACC)).toBe(true)
    expect(isAccountId('1000000001')).toBe(false)
  })
})

describe('admin: audit log', () => {
  it('asks for one page with the filters, and maps the entries', async () => {
    const row = {
      id: 'l1', action: 'auth_lockout', entity: 'user', entity_id: 'u7', user_id: 'u7',
      metadata: { phone_number: '+639171234567', attempts: 3, nested: { x: 1 } }, ip_address: '10.0.0.1', created_at: '2026-12-13T01:05:00Z'
    }
    const { api, server } = await admin(req => (req.path === '/admin/audit-logs'
      ? { body: wrap({ items: [row], meta: { page: 2, limit: 20, total: 45 } }) }
      : undefined))
    const page = await api.listAuditLogs({ page: 2, action: ' auth_lockout ', entity: 'User', from: '2026-12-01', to: '' })
    const q = server.sent.at(-1)!.query
    expect(Object.fromEntries(q)).toEqual({ page: '2', limit: String(AUDIT_PAGE_SIZE), action: 'AUTH_LOCKOUT', entity: 'user', from: '2026-12-01' })
    expect(page).toMatchObject({ page: 2, hasMore: true, total: 45 })
    expect(page.entries[0]).toMatchObject({
      action: 'AUTH_LOCKOUT', entity: 'user', entityId: 'u7', actor: 'u7', ip: '10.0.0.1',
      details: 'phone number: +639171234567 · attempts: 3'
    })
  })

  it('refuses non-admins with a clear message', async () => {
    const { api } = await admin(() => ({ status: 403, body: problem(403, 'Forbidden') }))
    await expect(api.listAuditLogs({})).rejects.toMatchObject({ kind: 'network', message: NOT_ADMIN })
  })

  it('reads paging facts in several shapes', () => {
    expect(pageInfo({ data: { items: [], meta: { total_pages: 3 } } }, 3, 20, 0)).toEqual({ hasMore: false, total: undefined })
    expect(pageInfo({ data: [], total: 40 }, 1, 20, 20)).toEqual({ hasMore: true, total: 40 })
    expect(pageInfo([], 1, 20, 20)).toEqual({ hasMore: true })
    expect(pageInfo([], 1, 20, 5)).toEqual({ hasMore: false })
    expect(mapAuditEntry({ event: 'login', details: 'plain text', created_at: 'bad' })).toMatchObject({ action: 'LOGIN', details: 'plain text', createdAt: '' })
  })
})
