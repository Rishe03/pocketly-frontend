import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createHttpApi, LOGIN_FAILED, NOT_STAFF, SLIP_NOT_FOUND, TOO_MANY, WRONG_MPIN } from '~/services/httpApi'
import { ApiError } from '~/services/api'
import { BASE, fakeServer, jwt, memoryStorage, problem, wrap, type Sent } from './fakeServer'

const ME = { id: 'u1', full_name: 'Ana Santos', phone_number: '+639171234567', email: 'ana@school.edu.ph', role: 'customer' }

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 13, 10, 0))
})
afterEach(() => vi.useRealTimers())

// A backend with one customer (MPIN 1357) and a working refresh cookie
function backend(extra: (req: Sent) => ReturnType<Parameters<typeof fakeServer>[0]> = () => undefined) {
  let token = jwt()
  const server = fakeServer((req) => {
    const authed = req.headers.Authorization === `Bearer ${token}`
    if (req.method === 'POST' && req.path === '/auth/login') {
      if (req.body?.phone_number === '+639171234567' && req.body?.mpin === '1357') return { body: wrap({ access_token: token }) }
      return { status: 401, body: problem(401, 'Invalid credentials') }
    }
    if (req.method === 'POST' && req.path === '/auth/refresh') {
      token = jwt()
      return { body: wrap({ access_token: token }) }
    }
    if (req.path === '/auth/register') return extra(req) // public route
    if (!authed) return { status: 401, body: problem(401, 'Invalid or expired access token.') }
    if (req.path === '/users/me' && req.method === 'GET') return { body: wrap(ME) }
    return extra(req)
  })
  const storage = memoryStorage()
  const api = createHttpApi(`${BASE}/`, { fetch: server.fetch, storage, uuid: () => 'uuid-1' })
  const expire = () => {
    token = 'rotated'
  }
  return { api, server, storage, expire }
}

describe('login', () => {
  // A staff account on a server whose profile does not say the role in the usual place
  function staffServer(login: object, me: object) {
    const token = jwt(15, { role: 'CASHIER' })
    const server = fakeServer((req) => {
      if (req.path === '/auth/login') return { body: wrap({ access_token: token, ...login }) }
      if (req.path === '/users/me') return { body: wrap(me) }
      return undefined
    })
    return { api: createHttpApi(BASE, { fetch: server.fetch, storage: memoryStorage() }), server }
  }

  it('opens staff screens when the role comes as an object, a list, or only in the token', async () => {
    const nested = staffServer({ user: { full_name: 'Dana', role: { name: 'ADMIN' } } }, {})
    expect(await nested.api.login('9170000002', '2222')).toMatchObject({ ok: true, user: { role: 'admin' } })
    expect(nested.server.sent.map(s => s.path)).toEqual(['/auth/login'])

    const listed = staffServer({}, { full_name: 'Carlo', roles: ['ROLE_CASHIER'] })
    expect(await listed.api.login('9170000001', '1111')).toMatchObject({ ok: true, user: { name: 'Carlo', role: 'cashier' } })

    const tokenOnly = staffServer({}, { full_name: 'Carlo' })
    expect(await tokenOnly.api.login('9170000001', '1111')).toMatchObject({ ok: true, user: { role: 'cashier' } })
  })

  it('sends E.164 and the MPIN once, keeps the token out of storage, and returns the user', async () => {
    const { api, server, storage } = backend()
    const r = await api.login('9171234567', '1357')
    expect(r).toEqual({ ok: true, user: { name: 'Ana Santos', mobile: '9171234567', role: 'customer' } })
    expect(server.sent[0]).toMatchObject({ method: 'POST', path: '/auth/login', body: { phone_number: '+639171234567', mpin: '1357' } })
    expect(server.sent[0]!.headers.Authorization).toBeUndefined()
    expect(storage.map.get('pocketly_session')).toBe('1') // the "has a session" hint, never the token
    expect(JSON.stringify([...storage.map.values()])).not.toMatch(/eyJ|1357/)
    expect(JSON.stringify(r)).not.toMatch(/1357/)
  })

  it('uses one generic message, then waits 30 s after 3 wrong tries without asking the server', async () => {
    const { api, server } = backend()
    expect(await api.login('9171234567', '0000')).toEqual({ ok: false, message: LOGIN_FAILED })
    await api.login('9171234567', '0000')
    expect(await api.login('9171234567', '0000')).toEqual({ ok: false, message: LOGIN_FAILED, retryAfterSeconds: 30 })
    const calls = server.sent.length
    expect(await api.login('9171234567', '1357')).toMatchObject({ ok: false, retryAfterSeconds: 30 })
    expect(server.sent.length).toBe(calls)
    vi.advanceTimersByTime(30_000)
    expect((await api.login('9171234567', '1357')).ok).toBe(true)
  })

  it('keeps the wait after a reload (same tab)', async () => {
    const { api, server, storage } = backend()
    for (let i = 0; i < 3; i++) await api.login('9171234567', '0000')
    const reloaded = createHttpApi(BASE, { fetch: server.fetch, storage })
    expect(await reloaded.login('9171234567', '1357')).toMatchObject({ ok: false, retryAfterSeconds: 30 })
    expect([...storage.map.values()].join()).not.toMatch(/"(0000|1357)"/) // counts and times only
  })

  it('passes on the server lock (423) with its wait', async () => {
    const server = fakeServer(() => ({ status: 423, body: problem(423, 'Account temporarily locked'), headers: { 'Retry-After': '900' } }))
    const api = createHttpApi(BASE, { fetch: server.fetch, storage: memoryStorage() })
    expect(await api.login('9171234567', '1357')).toEqual({ ok: false, message: LOGIN_FAILED, retryAfterSeconds: 900 })
  })
})

describe('session', () => {
  it('has no session in a fresh tab, without calling the server', async () => {
    const { api, server } = backend()
    expect(await api.getSession()).toBeNull()
    expect(server.sent).toHaveLength(0)
  })

  it('after a reload, gets a new access token through the refresh cookie', async () => {
    const first = backend()
    await first.api.login('9171234567', '1357')
    // A new page load: new API object (no token in memory), same tab storage
    const reloaded = createHttpApi(BASE, { fetch: first.server.fetch, storage: first.storage })
    expect(await reloaded.getSession()).toMatchObject({ name: 'Ana Santos' })
    const refresh = first.server.sent.find(s => s.path === '/auth/refresh')!
    expect(refresh.method).toBe('POST')
  })

  it('renews a token that the server refused, once, then retries the request', async () => {
    const { api, server, expire } = backend()
    await api.login('9171234567', '1357')
    expire()
    expect(await api.getSession()).toMatchObject({ name: 'Ana Santos' })
    expect(server.sent.map(s => s.path)).toEqual(['/auth/login', '/users/me', '/users/me', '/auth/refresh', '/users/me'])
  })

  it('refreshes shortly before the 15 minutes run out', async () => {
    const { api, server } = backend()
    await api.login('9171234567', '1357')
    vi.advanceTimersByTime(14.75 * 60_000)
    await api.getSession()
    expect(server.sent.at(-2)!.path).toBe('/auth/refresh')
  })

  it('reports a lost session when the refresh cookie is gone, and forgets the hint', async () => {
    const server = fakeServer(req => (req.path === '/auth/refresh' ? { status: 401, body: problem(401, 'Missing refresh cookie') } : undefined))
    const storage = memoryStorage()
    storage.setItem('pocketly_session', '1')
    const api = createHttpApi(BASE, { fetch: server.fetch, storage })
    expect(await api.getSession()).toBeNull()
    await expect(api.getAccount()).rejects.toMatchObject({ kind: 'session' })
    expect(storage.map.size).toBe(0)
  })

  it('logout forgets the token', async () => {
    const { api } = backend()
    await api.login('9171234567', '1357')
    await api.logout()
    await expect(api.listBanks()).rejects.toBeInstanceOf(ApiError)
  })

  it('treats offline and 5xx as network trouble', async () => {
    const offline = createHttpApi(BASE, { fetch: (() => Promise.reject(new TypeError('Failed to fetch'))) as typeof fetch, storage: null })
    await expect(offline.login('9171234567', '1357')).rejects.toMatchObject({ kind: 'network' })
    const { api } = backend(() => ({ status: 502, body: null }))
    await api.login('9171234567', '1357')
    await expect(api.listBanks()).rejects.toMatchObject({ kind: 'network' })
  })
})

describe('actions with an MPIN', () => {
  const wrongMpin = (req: Sent) =>
    req.path === '/transactions/transfer'
      ? req.body?.mpin === '1357'
        ? { status: 201, body: wrap({ reference_no: 'TRX-42' }, 201) }
        : { status: 401, body: problem(401, 'Invalid MPIN') }
      : undefined

  it('sends the transfer body the backend expects', async () => {
    const { api, server } = backend(wrongMpin)
    await api.login('9171234567', '1357')
    const r = await api.sendTransfer({ accountNumber: '1000000002', amount: 450, note: 'Lunch', mpin: '1357' })
    expect(r).toEqual({ ok: true, reference: 'TRX-42' })
    expect(server.sent.at(-1)!.body).toEqual({ counterparty_account_number: '1000000002', amount: 450, idempotency_key: 'uuid-1', note: 'Lunch', mpin: '1357' })
  })

  it('a wrong MPIN is not a lost session; 3 in a row lock every MPIN screen for 30 s', async () => {
    const { api, server } = backend(wrongMpin)
    await api.login('9171234567', '1357')
    const send = (mpin: string) => api.sendTransfer({ accountNumber: '1000000002', amount: 10, mpin })
    expect(await send('0000')).toEqual({ ok: false, message: WRONG_MPIN })
    expect(await send('0000')).toEqual({ ok: false, message: WRONG_MPIN })
    expect(await send('0000')).toEqual({ ok: false, message: TOO_MANY, retryAfterSeconds: 30 })
    const calls = server.sent.length
    expect(await api.changeMpin('1357', '2468')).toMatchObject({ ok: false, retryAfterSeconds: 30 })
    expect(server.sent.length).toBe(calls)
    vi.advanceTimersByTime(30_000)
    expect(await send('1357')).toEqual({ ok: true, reference: 'TRX-42' })
  })

  it('maps server codes to plain words', async () => {
    const { api } = backend(() => ({ status: 400, body: problem(400, 'DAILY_CAP_EXCEEDED') }))
    await api.login('9171234567', '1357')
    expect(await api.sendTransfer({ accountNumber: '1000000002', amount: 10 }))
      .toEqual({ ok: false, message: 'This is over your daily spending cap. It resets at 12:00 AM.' })
  })

  it('changes the MPIN with the current one in the same request', async () => {
    const { api, server } = backend(req => (req.method === 'PATCH' && req.path === '/users/me' ? { body: wrap(ME) } : undefined))
    await api.login('9171234567', '1357')
    expect(await api.changeMpin('1357', '2468')).toEqual({ ok: true })
    expect(server.sent.at(-1)!.body).toEqual({ current_mpin: '1357', new_mpin: '2468' })
  })
})

describe('money requests', () => {
  it('cash-out from a pocket and bank transfers use the right routes', async () => {
    const { api, server } = backend((req) => {
      if (req.path === '/cash-requests' && req.method === 'POST') return { status: 201, body: wrap({ id: 's1', reference_code: 'PKO123456' }, 201) }
      if (req.path === '/external-transfers') return { status: 201, body: wrap({ reference_no: 'EXT-9' }, 201) }
      return undefined
    })
    await api.login('9171234567', '1357')
    expect(await api.requestCashOut({ sourceId: 'p1', amount: 500 })).toEqual({ ok: true, reference: 'PKO123456' })
    expect(server.sent.at(-1)!.body).toEqual({ type: 'cash_out', amount: 500, pocket_id: 'p1' })
    expect(await api.requestCashOut({ sourceId: 'main', amount: 300, mpin: '1357', bank: { bankId: 'b1', accountNo: '001234567890', accountName: 'Pedro Penduko' } }))
      .toEqual({ ok: true, reference: 'EXT-9' })
    expect(server.sent.at(-1)!.body).toEqual({ partner_bank_id: 'b1', recipient_account_no: '001234567890', recipient_name: 'Pedro Penduko', amount: 300, idempotency_key: 'uuid-1', mpin: '1357' })
  })

  it('cancels a slip by looking up its id from the reference', async () => {
    const { api, server } = backend((req) => {
      if (req.path === '/cash-requests' && req.method === 'GET') return { body: wrap({ items: [{ id: 's1', reference_code: req.query.get('reference_code') }] }) }
      if (req.path === '/cash-requests/s1' && req.method === 'DELETE') return { body: wrap(null) }
      return undefined
    })
    await api.login('9171234567', '1357')
    expect(await api.cancelCashIn('PKT9X2K4M8P1')).toEqual({ ok: true })
    expect(server.sent.slice(-2).map(s => `${s.method} ${s.path}`)).toEqual(['GET /cash-requests', 'DELETE /cash-requests/s1'])
  })

  it('deletes an empty pocket and passes on the server refusal for one with money', async () => {
    const { api, server } = backend((req) => {
      if (req.method !== 'DELETE') return undefined
      return req.path === '/pockets/p-empty' ? { body: wrap(null) } : { status: 400, body: problem(400, 'Pocket has non-zero balance') }
    })
    await api.login('9171234567', '1357')
    expect(await api.deletePocket('p-empty')).toEqual({ ok: true })
    expect(`${server.sent.at(-1)!.method} ${server.sent.at(-1)!.path}`).toBe('DELETE /pockets/p-empty')
    const refused = await api.deletePocket('p-full')
    expect(refused.ok).toBe(false)
  })

  it('turning the cap off saves the highest cap', async () => {
    const { api, server } = backend(req => (req.path === '/accounts/me/daily-cap' ? { body: wrap({}) } : undefined))
    await api.login('9171234567', '1357')
    await api.changeDailyCap(null)
    expect(server.sent.at(-1)!.body).toEqual({ daily_cap: 50_000 })
  })
})

describe('register', () => {
  it('creates the account and logs in', async () => {
    const { api, server } = backend(req => (req.path === '/auth/register' ? { status: 201, body: wrap({ id: 'u1' }, 201) } : undefined))
    const r = await api.register({ fullName: 'Ana Santos', mobile: '9171234567', email: '', mpin: '1357' })
    expect(r).toMatchObject({ ok: true, user: { name: 'Ana Santos' } })
    expect(server.sent[0]!.body).toEqual({ full_name: 'Ana Santos', phone_number: '+639171234567', mpin: '1357' })
  })
  it('explains a number that is already registered', async () => {
    const server = fakeServer(() => ({ status: 409, body: problem(409, 'Phone or email already registered') }))
    const api = createHttpApi(BASE, { fetch: server.fetch, storage: null })
    expect(await api.register({ fullName: 'A B', mobile: '9171234567', email: 'a@b.co', mpin: '1357' }))
      .toEqual({ ok: false, message: 'That mobile number or email is already registered.' })
  })
})

describe('getAccount', () => {
  it('reads everything in parallel and builds one snapshot', async () => {
    const { api } = backend((req) => {
      switch (req.path) {
        case '/accounts/me': return { body: wrap({ account_number: '1000000001', balance: '1200.00', daily_cap: 500, spent_today: '100', req_pin_to_withdraw: true }) }
        case '/pockets': return { body: wrap([{ id: 'p1', name: 'Tuition', target_amount: 5000, balance: 250 }]) }
        case '/transactions/history': return { body: wrap({ items: [{ id: 't1', type: 'pocket_deposit', amount: 250, pocket_id: 'p1', status: 'completed', created_at: '2026-12-13T01:00:00Z' }], meta: {} }) }
        case '/cash-requests': return { body: wrap([{ id: 's1', type: 'cash_in', amount: 500, status: 'pending', reference_code: 'PKT1', created_at: '2026-12-13T01:30:00Z' }]) }
        case '/notifications': return { body: wrap([]) }
        case '/partner-banks': return { body: wrap([]) }
      }
      return undefined
    })
    await api.login('9171234567', '1357')
    const a = await api.getAccount()
    expect(a).toMatchObject({ accountNumber: '1000000001', balance: 1200, dailyCap: 500, spentToday: 100, profile: { email: 'ana@school.edu.ph', requireMpin: true } })
    expect(a.pockets[0]).toMatchObject({ name: 'Tuition', saved: 250, activity: [{ type: 'allocation', amount: 250 }] })
    expect(a.transactions.map(t => t.reference)).toEqual(['PKT1', undefined])
  })
})

describe('cashier counter', () => {
  const SLIP = {
    id: 's1', type: 'cash_in', amount: '500.00', status: 'pending', reference_code: 'PKT9X2K4M8P1',
    created_at: '2026-12-13T01:00:00Z', expires_at: '2026-12-14T01:00:00Z',
    account: { account_number: '1000000001', user: { full_name: 'Ana Santos' } }
  }

  it('looks a slip up by its code (cleaned to upper case) and maps the customer details', async () => {
    const { api, server } = backend(req => req.path === '/cash-requests' ? { body: wrap({ items: [SLIP] }) } : undefined)
    await api.login('9171234567', '1357')
    const slip = await api.findSlip(' pkt9x2k4m8p1 ')
    expect(server.sent.at(-1)!.query.get('reference_code')).toBe('PKT9X2K4M8P1')
    expect(slip).toMatchObject({ reference: 'PKT9X2K4M8P1', type: 'cash-in', amount: 500, status: 'pending', customerName: 'Ana Santos', accountNumber: '1000000001' })
  })

  it('returns null when no listed slip has that code, and refuses non-staff with a clear message', async () => {
    let forbid = false
    const { api } = backend(req => req.path === '/cash-requests'
      ? (forbid ? { status: 403, body: problem(403, 'Forbidden') } : { body: wrap([]) })
      : undefined)
    await api.login('9171234567', '1357')
    expect(await api.findSlip('PKT9X2K4M8P1')).toBeNull()
    forbid = true
    await expect(api.listSlips('pending')).rejects.toMatchObject({ kind: 'network', message: NOT_STAFF })
  })

  it('lists only pending slips, newest first', async () => {
    const rows = [
      { ...SLIP, id: 'a', reference_code: 'AAAAAAAAAAAA', created_at: '2026-12-13T01:00:00Z' },
      { ...SLIP, id: 'b', reference_code: 'BBBBBBBBBBBB', created_at: '2026-12-13T02:00:00Z' },
      { ...SLIP, id: 'c', reference_code: 'CCCCCCCCCCCC', status: 'completed' }
    ]
    const { api, server } = backend(req => req.path === '/cash-requests' ? { body: wrap({ items: rows }) } : undefined)
    await api.login('9171234567', '1357')
    const list = await api.listSlips('pending')
    expect(server.sent.at(-1)!.query.get('status')).toBe('pending')
    expect(list.map(s => s.reference)).toEqual(['BBBBBBBBBBBB', 'AAAAAAAAAAAA'])
  })

  it('approves with the code, action and trimmed note, and maps refusals', async () => {
    const replies = [
      { status: 201, body: wrap({ ...SLIP, status: 'approved' }, 201) },
      { status: 404, body: problem(404, 'Slip not found') },
      { status: 403, body: problem(403, 'Cashier or admin role required') },
      { status: 400, body: problem(400, 'Slip expired') }
    ]
    const { api, server } = backend(req => req.path === '/cashier/cash-requests/process' ? replies.shift() : undefined)
    await api.login('9171234567', '1357')
    const ok = await api.processSlip('pkt9x2k4m8p1', 'approve', '  Cash verified  ')
    expect(server.sent.at(-1)).toMatchObject({ method: 'POST', body: { reference_code: 'PKT9X2K4M8P1', action: 'approve', note: 'Cash verified' } })
    expect(ok).toMatchObject({ ok: true, slip: { status: 'completed', reference: 'PKT9X2K4M8P1' } })
    expect(await api.processSlip('PKT9X2K4M8P1', 'reject')).toEqual({ ok: false, message: SLIP_NOT_FOUND })
    expect(server.sent.at(-1)!.body).toEqual({ reference_code: 'PKT9X2K4M8P1', action: 'reject' })
    expect(await api.processSlip('PKT9X2K4M8P1', 'approve')).toEqual({ ok: false, message: NOT_STAFF })
    expect(await api.processSlip('PKT9X2K4M8P1', 'approve')).toEqual({ ok: false, message: 'Slip expired' })
  })
})
