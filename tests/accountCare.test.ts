import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createHttpApi, OTP_EXPIRED, RESET_OFFLINE, SUPPORT_OFFLINE, TOO_MANY, WRONG_OTP } from '~/services/httpApi'
import { mapCashRequest, mapNotification, mapStanding, mapSupportRequest, statusInMessage, toLocalMinute } from '~/services/mappers'
import { notificationTarget } from '~/utils/notifications'
import { formatCountdown } from '~/utils/dates'
import { mergeAccounts } from '~/stores/admin'
import { BASE, fakeServer, jwt, memoryStorage, problem, wrap, type Sent } from './fakeServer'

// Frozen / closed accounts, support requests, one-time codes, offline banks and notifications

const ME = { id: 'u1', full_name: 'Ana Santos', phone_number: '+639171234567', role: 'customer' }
const missing = (req: Sent) => ({ status: 404, body: problem(404, `Cannot ${req.method} /api${req.path}`) })

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 13, 10, 0))
})
afterEach(() => vi.useRealTimers())

function backend(extra: (req: Sent) => ReturnType<Parameters<typeof fakeServer>[0]> = () => undefined) {
  const token = jwt()
  const server = fakeServer((req) => {
    if (req.method === 'POST' && req.path === '/auth/login') return { body: wrap({ access_token: token }) }
    if (req.method === 'POST' && req.path === '/auth/refresh') return { body: wrap({ access_token: token }) }
    if (req.path.startsWith('/auth/')) return extra(req) ?? missing(req) // public routes
    if (req.headers.Authorization !== `Bearer ${token}`) return { status: 401, body: problem(401, 'Invalid or expired access token.') }
    if (req.path === '/users/me' && req.method === 'GET') return { body: wrap(ME) }
    return extra(req) ?? missing(req)
  })
  const api = createHttpApi(`${BASE}/`, { fetch: server.fetch, storage: memoryStorage(), uuid: () => 'uuid-1' })
  return { api, server }
}

describe('account status', () => {
  it('reads the status and a freeze end from /accounts/me, or the profile', () => {
    expect(mapStanding({ status: 'FROZEN', frozen_until: '2026-12-14T02:00:00Z' })).toEqual({ status: 'frozen', frozenUntil: toLocalMinute('2026-12-14T02:00:00Z') })
    expect(mapStanding({}, { account_status: 'closed' })).toEqual({ status: 'closed', frozenUntil: null })
    expect(mapStanding({ status: 'active', frozen_until: '2026-12-14T02:00:00Z' })).toEqual({ status: 'active', frozenUntil: null })
    expect(mapStanding({})).toEqual({ status: 'active', frozenUntil: null })
  })
  it('finds the status in a refusal message', () => {
    expect(statusInMessage('Account is frozen')).toBe('frozen')
    expect(statusInMessage('This account has been closed.')).toBe('closed')
    expect(statusInMessage('Insufficient balance')).toBeUndefined()
  })
  it('getAccount keeps working when a frozen account is refused its reads', async () => {
    const { api } = backend((req) => {
      if (req.path === '/accounts/me') return { status: 403, body: problem(403, 'Account is frozen') }
      if (['/pockets', '/transactions/history', '/cash-requests', '/notifications', '/partner-banks'].includes(req.path)) {
        return { status: 403, body: problem(403, 'Account is frozen') }
      }
      return undefined
    })
    await api.login('9171234567', '1357')
    const a = await api.getAccount()
    expect(a.status).toBe('frozen')
    expect(a.pockets).toEqual([])
    expect(await api.getAccountStatus()).toEqual({ status: 'frozen', frozenUntil: null })
  })
  it('counts down in words', () => {
    expect(formatCountdown(2 * 86_400_000 + 4 * 3_600_000)).toBe('2 days 4 hours')
    expect(formatCountdown(3_600_000 + 60_000)).toBe('1 hour 1 minute')
    expect(formatCountdown(30_000)).toBe('less than a minute')
  })
})

describe('one-time codes', () => {
  it('requests a code via POST /auth/send-otp and honors 429 cooldown Retry-After', async () => {
    const { api, server } = backend((req) => {
      if (req.path === '/auth/send-otp') {
        if (server.sent.filter(s => s.path === '/auth/send-otp').length === 1) {
          return { body: wrap({ sent: true, cooldown_seconds: 30, expires_in_seconds: 300, dev_code: '482913' }) }
        }
        return { status: 429, headers: { 'Retry-After': '25' }, body: problem(429, 'Please wait 25 seconds.') }
      }
      return undefined
    })
    expect(await api.sendOtp('9171234567', 'register')).toEqual({ ok: true, cooldownSeconds: 30, expiresInSeconds: 300, devCode: '482913' })
    expect(server.sent.at(-1)!.body).toEqual({ phone_number: '+639171234567', purpose: 'register' })
    expect(await api.sendOtp('9171234567', 'register')).toMatchObject({ ok: false, retryAfterSeconds: 25 })
  })
  it('treats a missing /auth/send-otp route as "no SMS yet", not as an error', async () => {
    const { api } = backend()
    expect(await api.sendOtp('9171234567', 'forgot_mpin')).toEqual({ ok: true, cooldownSeconds: 30, expiresInSeconds: 300, noSms: true })
  })
  it('tells a number that is already registered to log in instead', async () => {
    const { api } = backend(req => (req.path === '/auth/send-otp' ? { status: 409, body: problem(409, 'Phone number already registered') } : undefined))
    expect(await api.sendOtp('9171234567', 'register')).toMatchObject({ ok: false, message: expect.stringContaining('already registered') })
  })
  it('verifies strictly on the server (no demo fallback), locks on 429, and returns verification_token', async () => {
    const { api } = backend((req) => {
      if (req.path === '/auth/verify-otp') {
        if (req.body?.code === '654321') return { body: wrap({ verified: true, verification_token: 'vt-1' }) }
        if (req.body?.code === '999999') return { status: 429, headers: { 'Retry-After': '30' }, body: problem(429, 'Too many attempts.') }
        return { status: 400, body: problem(400, 'Invalid verification code.') }
      }
      return undefined
    })
    expect(await api.verifyOtp('9171234567', '123456', 'forgot_mpin')).toEqual({ ok: false, message: WRONG_OTP })
    expect(await api.verifyOtp('9171234567', '654321', 'forgot_mpin')).toEqual({ ok: true, token: 'vt-1' })
    expect(await api.verifyOtp('9171234567', '999999', 'forgot_mpin')).toMatchObject({ ok: false, message: TOO_MANY, retryAfterSeconds: 30 })
  })
  it('never accepts a code on its own when /auth/verify-otp is missing', async () => {
    const { api } = backend()
    expect((await api.verifyOtp('9171234567', '123456', 'register')).ok).toBe(false)
  })
  it('locks after 3 wrong codes and sends nothing while locked', async () => {
    const { api, server } = backend(req => (req.path === '/auth/verify-otp' ? { status: 400, body: problem(400, 'Invalid verification code.') } : undefined))
    await api.verifyOtp('9171234567', '000000', 'register')
    await api.verifyOtp('9171234567', '000001', 'register')
    expect(await api.verifyOtp('9171234567', '000002', 'register')).toMatchObject({ ok: false, message: TOO_MANY, retryAfterSeconds: 30 })
    const calls = server.sent.length
    expect(await api.verifyOtp('9171234567', '000003', 'register')).toMatchObject({ ok: false, retryAfterSeconds: 30 })
    expect(server.sent.length).toBe(calls)
  })
  it('says the code expired, without counting it as a wrong try', async () => {
    const { api } = backend(req => (req.path === '/auth/verify-otp' ? { status: 400, body: problem(400, 'Verification code expired or not requested.') } : undefined))
    for (let i = 0; i < 4; i++) expect(await api.verifyOtp('9171234567', '111111', 'register')).toEqual({ ok: false, message: OTP_EXPIRED })
  })
  it('says honestly when the MPIN reset route is missing', async () => {
    const { api } = backend()
    expect(await api.resetMpin({ mobile: '9171234567', code: '482913', newMpin: '2580' })).toEqual({ ok: false, message: RESET_OFFLINE })
  })
  it('sends the reset with the code and token', async () => {
    const { api, server } = backend(req => (req.path === '/auth/reset-mpin' ? { body: wrap({ ok: true }) } : undefined))
    expect(await api.resetMpin({ mobile: '9171234567', code: '482913', token: 'vt-1', newMpin: '2580' })).toEqual({ ok: true })
    expect(server.sent.at(-1)!.body).toEqual({ phone_number: '+639171234567', code: '482913', verification_token: 'vt-1', new_mpin: '2580' })
  })
})

describe('verification token on sign-up and cash-out', () => {
  it('sends verification_token with the sign-up request', async () => {
    const { api, server } = backend(req => (req.path === '/auth/register' ? { status: 201, body: wrap({ id: 'u1' }, 201) } : undefined))
    await api.register({ fullName: 'Ana Santos', mobile: '9171234567', email: '', mpin: '1357', verificationToken: 'vt-9' })
    const sent = server.sent.find(s => s.path === '/auth/register')!
    expect(sent.body).toEqual({ full_name: 'Ana Santos', phone_number: '+639171234567', mpin: '1357', verification_token: 'vt-9' })
  })
  it('retries sign-up once without the token when a strict server refuses that field', async () => {
    const { api, server } = backend((req) => {
      if (req.path !== '/auth/register') return undefined
      return req.body && 'verification_token' in req.body
        ? { status: 400, body: problem(400, 'property verification_token should not exist') }
        : { status: 201, body: wrap({ id: 'u1' }, 201) }
    })
    expect((await api.register({ fullName: 'Ana Santos', mobile: '9171234567', email: '', mpin: '1357', verificationToken: 'vt-9' })).ok).toBe(true)
    const tries = server.sent.filter(s => s.path === '/auth/register')
    expect(tries).toHaveLength(2)
    expect(tries[1]!.body).not.toHaveProperty('verification_token')
  })
  it('does not retry a different 400', async () => {
    const { api, server } = backend(req => (req.path === '/auth/register' ? { status: 400, body: problem(400, 'mpin is too short') } : undefined))
    expect((await api.register({ fullName: 'Ana Santos', mobile: '9171234567', email: '', mpin: '1357', verificationToken: 'vt-9' })).ok).toBe(false)
    expect(server.sent.filter(s => s.path === '/auth/register')).toHaveLength(1)
  })
  it('forwards the token on cash-out slips and bank transfers (once, same idempotency key on retry)', async () => {
    const { api, server } = backend((req) => {
      if (req.method !== 'POST') return undefined
      if (req.path === '/cash-requests') return { status: 201, body: wrap({ id: 's1', reference_code: 'PKO123456' }, 201) }
      if (req.path === '/external-transfers') {
        return req.body && 'verification_token' in req.body
          ? { status: 400, body: problem(400, 'property verification_token should not exist') }
          : { status: 201, body: wrap({ id: 't1', reference_code: 'EXT777' }, 201) }
      }
      return undefined
    })
    expect(await api.requestCashOut({ sourceId: 'main', amount: 300, verificationToken: 'vt-2' })).toEqual({ ok: true, reference: 'PKO123456' })
    expect(server.sent.find(s => s.path === '/cash-requests')!.body).toMatchObject({ type: 'cash_out', amount: 300, verification_token: 'vt-2' })
    const bank = { bankId: 'b1', accountNo: '001234567890', accountName: 'Pedro Penduko' }
    expect(await api.requestCashOut({ sourceId: 'main', amount: 300, verificationToken: 'vt-2', bank })).toEqual({ ok: true, reference: 'EXT777' })
    const tries = server.sent.filter(s => s.path === '/external-transfers')
    expect(tries).toHaveLength(2)
    expect(tries[1]!.body).not.toHaveProperty('verification_token')
    expect(tries[1]!.body!.idempotency_key).toBe(tries[0]!.body!.idempotency_key)
  })
  it('calls POST /auth/logout and still forgets the session when it fails', async () => {
    const { api, server } = backend(req => (req.path === '/auth/logout' ? { status: 200, body: wrap({}) } : undefined))
    await api.logout()
    expect(server.sent.at(-1)).toMatchObject({ method: 'POST', path: '/auth/logout' })
    expect(await api.getSession()).toBeNull()
  })
})

describe('support requests', () => {
  it('saves a close-account request and maps the server reply', async () => {
    const { api, server } = backend(req => (req.path === '/support-requests' && req.method === 'POST'
      ? { body: wrap({ id: 'sr-1', ticket_code: 'PKH-1234-5678', type: 'close_account', topic: 'account', message: req.body?.message, status: 'pending', created_at: '2026-12-13T02:00:00Z' }) }
      : undefined))
    await api.login('9171234567', '1357')
    const r = await api.sendSupportRequest({ kind: 'close_account', topic: 'account', message: ' Please close my account. ' })
    expect(server.sent.at(-1)!.body).toEqual({ type: 'close_account', topic: 'account', message: 'Please close my account.' })
    expect(r).toMatchObject({ ok: true, request: { ticket: 'PKH-1234-5678', kind: 'close_account', status: 'pending', createdAt: toLocalMinute('2026-12-13T02:00:00Z') } })
  })
  it('makes up no ticket when the route is missing', async () => {
    const { api } = backend()
    await api.login('9171234567', '1357')
    expect(await api.sendSupportRequest({ kind: 'general', topic: 'cash-in', reference: 'PKT1ABCDEF', message: 'Where is my cash-in?' }))
      .toEqual({ ok: false, message: SUPPORT_OFFLINE, unavailable: true })
    expect(await api.listMySupportRequests()).toEqual([])
  })
  it('admin: lists pending requests with the customer and resolves one with a note', async () => {
    const { api, server } = backend((req) => {
      if (req.path === '/admin/support-requests') {
        return { body: wrap([
          { id: 'a', type: 'general', topic: 'cash_out', message: 'Old', status: 'resolved', created_at: '2026-12-12T02:00:00Z' },
          { id: 'b', type: 'close_account', message: 'Close it', status: 'pending', created_at: '2026-12-13T02:00:00Z', user: { full_name: 'Ana Santos', phone_number: '+639171234567' }, account: { id: 'acc-1', account_number: '1000000001' } }
        ]) }
      }
      if (req.path === '/admin/support-requests/b' && req.method === 'PATCH') return { body: wrap({ id: 'b', status: 'resolved' }) }
      return undefined
    })
    await api.login('9171234567', '1357')
    const list = await api.listSupportRequests('pending')
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({ kind: 'close_account', topic: 'account', customerName: 'Ana Santos', mobile: '9171234567', accountNumber: '1000000001', accountId: 'acc-1' })
    expect(await api.resolveSupportRequest('b', '  Closed.  ')).toEqual({ ok: true })
    expect(server.sent.at(-1)!.body).toEqual({ status: 'resolved', resolution_note: 'Closed.' })
  })
  it('maps loose request rows', () => {
    expect(mapSupportRequest({ id: 'abcdef1234', topic: 'weird', status: 'open', message: 'Hi' })).toMatchObject({ ticket: 'ABCDEF12', topic: 'other', status: 'pending', kind: 'general' })
  })
  it('adds accounts named on support requests to the admin list', () => {
    const merged = mergeAccounts([{ id: 'acc-1', customerName: 'Ana' }], [
      { id: 'r1', ticket: 'T', kind: 'close_account', topic: 'account', message: '', status: 'pending', createdAt: '', accountId: 'acc-1' },
      { id: 'r2', ticket: 'T', kind: 'general', topic: 'other', message: '', status: 'pending', createdAt: '', accountId: 'acc-2', customerName: 'Ben' }
    ])
    expect(merged.map(a => a.id)).toEqual(['acc-1', 'acc-2'])
  })
})

describe('partner banks', () => {
  it('lists offline banks too, and asks without the admin flag when it is refused', async () => {
    const rows = [{ id: 'b1', name: 'BDO', fee: 10, is_active: true }, { id: 'b2', name: 'LBP', fee: 10, is_active: false }]
    const allowed = backend(req => (req.path === '/partner-banks' ? { body: wrap(rows) } : undefined))
    await allowed.api.login('9171234567', '1357')
    expect((await allowed.api.listBanks()).map(b => b.online)).toEqual([true, false])
    expect(allowed.server.sent.at(-1)!.query.get('include_inactive')).toBe('true')

    const refused = backend(req => (req.path === '/partner-banks'
      ? req.query.get('include_inactive') ? { status: 403, body: problem(403, 'Admins only') } : { body: wrap(rows.slice(0, 1)) }
      : undefined))
    await refused.api.login('9171234567', '1357')
    expect((await refused.api.listBanks()).map(b => b.id)).toEqual(['b1'])
  })
})

describe('notifications', () => {
  it('sorts notifications into kinds and opens the page each is about', () => {
    const slip = mapNotification({ id: '1', type: 'cash_out_processed', message: 'Slip processed', reference_code: 'PKX1' })
    expect(slip).toMatchObject({ kind: 'slip', slipType: 'cash-out', reference: 'PKX1', group: 'money' })
    expect(notificationTarget(slip)).toBe('/cash-out/PKX1')
    // Not in History any more: its detail page
    expect(notificationTarget(slip, { receipt: () => null })).toBe('/notifications/1')
    expect(notificationTarget(slip, { receipt: ref => `/cash-out/${ref}` })).toBe('/cash-out/PKX1')

    // A slip code only in the words, and an unknown type: the receipt, else the detail page
    const expired = mapNotification({ id: '9', type: 'slip_expired', message: 'Your cash-in PKTGPFFGRN3K expired.' })
    expect(expired.reference).toBe('PKTGPFFGRN3K')
    expect(notificationTarget(expired, { receipt: ref => (ref === 'PKTGPFFGRN3K' ? '/cash-in/PKTGPFFGRN3K' : null) })).toBe('/cash-in/PKTGPFFGRN3K')
    expect(notificationTarget(mapNotification({ id: '10', type: 'promo', message: 'Hello' }))).toBe('/notifications/10')
    expect(mapNotification({ id: '12', message: 'Pocketly will be down on Sunday.' }).kind).toBe('other')

    // A slip still "pending" on the server after its expiry shows as expired
    const ctx = { pocketName: () => undefined, bankName: () => undefined }
    const late = mapCashRequest({ id: 's1', type: 'cash_in', amount: '1000.00', status: 'pending', reference_code: 'PKTGPFFGRN3K', created_at: '2026-12-12T08:00:00Z', expires_at: '2026-12-13T01:00:00Z' }, ctx)
    expect(late.status).toBe('expired')
    const open = mapCashRequest({ id: 's2', type: 'cash_in', amount: '1000.00', status: 'pending', reference_code: 'PKTOPEN00001', created_at: '2026-12-13T01:00:00Z', expires_at: '2026-12-14T01:00:00Z' }, ctx)
    expect(open.status).toBe('pending')

    // A goal with no pocket id: the pocket named in the message
    const near = mapNotification({ id: '11', type: 'goal_progress', message: 'Laptop is 90% there' })
    expect(notificationTarget(near, { pocketFor: () => 'p9' })).toBe('/pockets/p9#timeline')
    expect(notificationTarget(near, { pocketFor: () => null })).toBe('/notifications/11')

    const goal = mapNotification({ id: '2', type: 'goal_hit', metadata: { pocket_id: 'p1' } })
    expect(notificationTarget(goal)).toBe('/pockets/p1#timeline')
    expect(notificationTarget(mapNotification({ id: '3', type: 'cap_warning' }))).toBe('/stats')
    const frozen = mapNotification({ id: '4', type: 'account_frozen', message: 'Your account is frozen.' })
    expect(frozen).toMatchObject({ kind: 'account', group: 'account', icon: 'account', title: 'Your account is frozen' })
    expect(notificationTarget(frozen)).toBe('/account-status')
    expect(notificationTarget(mapNotification({ id: '5', type: 'support_request_resolved' }))).toBe('/support')
  })
})
