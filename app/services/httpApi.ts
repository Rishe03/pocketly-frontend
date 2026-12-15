import {
  ApiError, NETWORK_MESSAGE, SESSION_MESSAGE,
  type AccountSnapshot, type ActionResult, type CashOutInput, type CreatePocketInput, type CreateResult,
  type LockableFailure, type LoginResult, type MpinActionResult, type MpinReferenceResult, type PocketlyApi,
  type ProcessAction, type ProcessResult, type ProfileChanges, type ReferenceResult, type RegisterInput, type RegisterResult, type TransferInput,
  type UpdatePocketInput, type BankInput, type BankChanges, type OtpResult, type ResetMpinInput, type SendOtpResult, type SupportInput, type SupportResult
} from '~/services/api'
import {
  NO_CAP, errorText, friendly, listOf, mapAccount, mapBank, mapCashRequest, mapCashierSlip, mapHistoryRow, mapNotification,
  mapPocket, mapUser, num, rowOf, str, toE164, tokenExpiry, tokenRole, type MapContext, type Row,
  accountsFromSlips, mapAuditEntry, pageInfo, mapStanding, mapSupportRequest, statusInMessage
} from '~/services/mappers'
import type { AccountStanding, AccountStatus, AuditFilter, OtpPurpose, SessionUser, SupportStatus } from '~/types/models'
import { OTP_RESEND_SECONDS } from '~/utils/otp'
import { roleOfRow } from '~/utils/roles'

// The real backend (NestJS on Railway, OpenAPI at <apiBase>/docs).
// Sessions: POST /auth/login returns a short-lived access token (15 min) and sets an HTTP-only
// refresh cookie (7 days) that only POST /auth/refresh can read. The access token is kept in this
// module's memory only (never in a cookie or storage, so page scripts cannot leak it), and is
// renewed through the refresh cookie a little before it runs out, or after a reload.

export const LOGIN_FAILED = 'Incorrect mobile number or MPIN.'
export const WRONG_MPIN = 'Incorrect MPIN. Try again.'
export const TOO_MANY = 'Too many attempts.'
const GENERIC = 'Something went wrong. Please try again.'
export const NOT_STAFF = 'Only cashiers and admins can do this. Log in with a staff account.'
export const NOT_ADMIN = 'Only admins can do this. Log in with an admin account.'
export const ACCOUNT_NOT_FOUND = 'No account has that ID. Check it and try again.'
export const AUDIT_PAGE_SIZE = 20
export const WRONG_OTP = 'That code is not right. Check it and try again.'
export const OTP_EXPIRED = 'That code expired. Tap Resend to get a new one.'
export const SUPPORT_OFFLINE = 'Online support requests are not available yet. Call (02) 8888 7625 or email help@pocketly.example.'
export const RESET_OFFLINE = 'Resetting your MPIN in the app is not available yet. Visit any Pocketly cashier with a valid ID.'
export const SUPPORT_OFFLINE_ADMIN = 'The server has no support-request routes yet (GET /admin/support-requests). See BACKEND-INTEGRATION.md.'
export const SLIP_NOT_FOUND = 'No slip has that reference code. Check the code on the customer\'s screen.'
const MAX_TRIES = 3
const LOCK_SECONDS = 30
const REFRESH_EARLY_MS = 30_000
// Set while this tab has a session, so a reload knows to ask for a new access token.
// sessionStorage: it ends with the tab, and holds no secret (only "1").
const HINT_KEY = 'pocketly_session'
// Wrong-try counts and lock end times (no MPINs), so a reload does not reset the 30-second wait
const LOCKS_KEY = 'pocketly_locks'

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE'
interface CallOptions {
  body?: Row
  query?: Record<string, string | number | boolean | undefined>
  auth?: boolean // send the access token (default true)
  mpin?: boolean // the body carries the MPIN: a 401 that is not about the token means "wrong MPIN"
}
interface Reply { status: number, ok: boolean, body: unknown, retryAfter?: number }

export interface HttpDeps {
  fetch?: typeof fetch
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null
  now?: () => number
  uuid?: () => string
}

export function createHttpApi(apiBase: string, deps: HttpDeps = {}): PocketlyApi {
  const base = apiBase.replace(/\/+$/, '')
  const doFetch = deps.fetch ?? ((...args: Parameters<typeof fetch>) => fetch(...args))
  const storage = deps.storage === undefined ? (typeof sessionStorage === 'undefined' ? null : sessionStorage) : deps.storage
  const now = deps.now ?? (() => Date.now())
  const uuid = deps.uuid ?? (() => crypto.randomUUID())

  let accessToken: string | null = null
  let tokenExpires: number | null = null
  let refreshing: Promise<boolean> | null = null

  // ---- Session token ----
  function setToken(token: string) {
    accessToken = token
    tokenExpires = tokenExpiry(token)
    try {
      storage?.setItem(HINT_KEY, '1')
    } catch { /* private mode: a reload will just ask to log in */ }
  }
  function dropSession() {
    accessToken = null
    tokenExpires = null
    try {
      storage?.removeItem(HINT_KEY)
    } catch { /* nothing to clear */ }
  }
  const hasHint = () => {
    try {
      return storage?.getItem(HINT_KEY) === '1'
    } catch {
      return false
    }
  }
  const pickToken = (data: Row) => str(data.access_token ?? data.accessToken ?? data.token)

  // One refresh at a time; true when a new access token arrived
  function refresh(): Promise<boolean> {
    refreshing ??= (async () => {
      try {
        const reply = await send('POST', '/auth/refresh', {}, null)
        const token = reply.ok ? pickToken(rowOf(reply.body)) : ''
        if (!token) {
          dropSession()
          return false
        }
        setToken(token)
        return true
      } finally {
        refreshing = null
      }
    })()
    return refreshing
  }

  async function freshToken(): Promise<string> {
    const nearEnd = tokenExpires !== null && tokenExpires - now() < REFRESH_EARLY_MS
    if (!accessToken || nearEnd) {
      const stillValid = accessToken && tokenExpires !== null && tokenExpires > now()
      if (!(await refresh()) && !stillValid) throw new ApiError('session', SESSION_MESSAGE)
    }
    if (!accessToken) throw new ApiError('session', SESSION_MESSAGE)
    return accessToken
  }

  // ---- HTTP ----
  async function send(method: Method, path: string, opts: CallOptions, token: string | null): Promise<Reply> {
    const query = new URLSearchParams()
    for (const [k, v] of Object.entries(opts.query ?? {})) if (v !== undefined) query.set(k, String(v))
    const url = `${base}${path}${query.size ? `?${query}` : ''}`
    let res: Response
    try {
      res = await doFetch(url, {
        method,
        credentials: 'include', // the refresh cookie
        headers: {
          Accept: 'application/json',
          ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: opts.body ? JSON.stringify(opts.body) : undefined
      })
    } catch {
      throw new ApiError('network', NETWORK_MESSAGE)
    }
    let body: unknown
    try {
      const text = await res.text()
      body = text ? JSON.parse(text) : null
    } catch {
      body = null // not JSON (an HTML error page): the status code says enough
    }
    const wait = Number.parseInt(res.headers.get('Retry-After') ?? '', 10)
    return { status: res.status, ok: res.ok, body, retryAfter: Number.isFinite(wait) && wait > 0 ? wait : undefined }
  }

  // A 401 is about the access token unless the request carried an MPIN and the server says something else
  const isTokenProblem = (reply: Reply, opts: CallOptions) =>
    reply.status === 401 && (!opts.mpin || /token|jwt|session/i.test(errorText(reply.body)))

  async function call(method: Method, path: string, opts: CallOptions = {}): Promise<Reply> {
    const auth = opts.auth ?? true
    let reply = await send(method, path, opts, auth ? await freshToken() : null)
    if (auth && isTokenProblem(reply, opts)) {
      // The token was refused before the request ran: renew it once and try again
      if (await refresh()) reply = await send(method, path, opts, accessToken)
      if (isTokenProblem(reply, opts)) {
        dropSession()
        throw new ApiError('session', SESSION_MESSAGE)
      }
    }
    if (reply.status >= 500) throw new ApiError('network', NETWORK_MESSAGE)
    return reply
  }

  // Reads must succeed; anything else is reported like a network problem
  async function read(path: string, query?: CallOptions['query']): Promise<unknown> {
    const reply = await call('GET', path, { query })
    if (!reply.ok) throw new ApiError('network', NETWORK_MESSAGE)
    return reply.body
  }

  const failure = (reply: Reply, fallback = GENERIC) => ({ ok: false as const, message: friendly(errorText(reply.body), fallback) })
  // The server has no such route (yet): NestJS answers "Cannot POST /api/…". Other 404s are "not found" answers.
  const routeMissing = (reply: Reply) =>
    reply.status === 404 && (!errorText(reply.body) || /^cannot (get|post|patch|put|delete) /i.test(errorText(reply.body)))

  // ---- Wrong-try counting: kept in sessionStorage so it holds across reloads in this tab ----
  type Tries = { fails: number, until: number }
  const locks: { mpin: Tries, otp: Tries, login: Record<string, Tries> } = (() => {
    try {
      const saved = JSON.parse(storage?.getItem(LOCKS_KEY) ?? 'null')
      if (saved && typeof saved === 'object' && saved.mpin && saved.login) return { otp: { fails: 0, until: 0 }, ...saved }
    } catch { /* start fresh */ }
    return { mpin: { fails: 0, until: 0 }, otp: { fails: 0, until: 0 }, login: {} }
  })()
  const saveLocks = () => {
    try {
      storage?.setItem(LOCKS_KEY, JSON.stringify(locks))
    } catch { /* private mode: counts last until the next reload */ }
  }

  // ---- Wrong-MPIN counting (3 in a row -> 30 s), shared by every screen that asks for the MPIN ----
  const lockLeft = (until: number) => Math.max(0, Math.ceil((until - now()) / 1000))
  const lockedOut = (until: number): LockableFailure => ({ ok: false, message: TOO_MANY, retryAfterSeconds: lockLeft(until) })

  // Sends the OTP verification_token with a request. The live DTOs for register, cash-out and bank
  // transfer do not list that field yet, and a strict server answers 400 "property verification_token
  // should not exist". Only that exact refusal is retried once without it, so a server that accepts
  // the field gets it, and one that does not still works.
  async function withTokenFallback(hasToken: boolean, run: (withToken: boolean) => Promise<Reply>): Promise<Reply> {
    const reply = await run(hasToken)
    if (hasToken && reply.status === 400 && /verification_token/i.test(errorText(reply.body))) return run(false)
    return reply
  }

  async function withMpin<T extends { ok: true }>(
    hasMpin: boolean,
    run: () => Promise<Reply>,
    onSuccess: (reply: Reply) => T,
    fallback?: string
  ): Promise<T | LockableFailure> {
    const tries = locks.mpin
    if (hasMpin && lockLeft(tries.until) > 0) return lockedOut(tries.until)
    const reply = await run()
    if (reply.ok) {
      if (hasMpin && tries.fails) {
        tries.fails = 0
        saveLocks()
      }
      return onSuccess(reply)
    }
    if (reply.status === 423 || reply.status === 429) {
      // The server's own lock (it counts wrong MPINs too)
      tries.fails = 0
      if (reply.retryAfter) tries.until = now() + reply.retryAfter * 1000
      saveLocks()
      return { ok: false, message: friendly(errorText(reply.body), 'Your account is locked for now. Try again later.'), retryAfterSeconds: reply.retryAfter }
    }
    if (reply.status === 401 && hasMpin) {
      tries.fails++
      if (tries.fails >= MAX_TRIES) {
        tries.fails = 0
        tries.until = now() + LOCK_SECONDS * 1000
      }
      saveLocks()
      return tries.until > now() ? lockedOut(tries.until) : { ok: false, message: WRONG_MPIN }
    }
    return failure(reply, fallback)
  }

  // ---- Login (counted per mobile number, as the server does) ----
  async function login(mobile: string, mpin: string): Promise<LoginResult> {
    const tries = locks.login[mobile] ?? { fails: 0, until: 0 }
    if (lockLeft(tries.until) > 0) return { ok: false, message: LOGIN_FAILED, retryAfterSeconds: lockLeft(tries.until) }
    const setTries = (t: Tries | null) => {
      const others = Object.entries(locks.login).filter(([m]) => m !== mobile)
      locks.login = Object.fromEntries(t ? [...others, [mobile, t]] : others)
      saveLocks()
    }

    const reply = await call('POST', '/auth/login', { auth: false, body: { phone_number: toE164(mobile), mpin } })
    if (reply.ok) {
      const data = rowOf(reply.body)
      const token = pickToken(data)
      if (!token) throw new ApiError('network', NETWORK_MESSAGE)
      setToken(token)
      setTries(null)
      // Use the user in the reply when it says who they are; otherwise ask /users/me
      const inReply = data.user && typeof data.user === 'object' ? data.user as Row : null
      const user = inReply && (roleOfRow(inReply) || tokenRole(token)) ? mapUser(inReply, tokenRole(token)) : await me()
      return { ok: true, user: user.mobile ? user : { ...user, mobile } }
    }
    if (reply.status === 423 || reply.status === 429) {
      const wait = reply.retryAfter ?? LOCK_SECONDS
      setTries({ fails: 0, until: now() + wait * 1000 })
      return { ok: false, message: LOGIN_FAILED, retryAfterSeconds: wait }
    }
    const fails = tries.fails + 1
    if (fails >= MAX_TRIES) {
      setTries({ fails: 0, until: now() + LOCK_SECONDS * 1000 })
      return { ok: false, message: LOGIN_FAILED, retryAfterSeconds: LOCK_SECONDS }
    }
    setTries({ fails, until: 0 })
    return { ok: false, message: LOGIN_FAILED }
  }

  async function me(): Promise<SessionUser> {
    return mapUser(rowOf(await read('/users/me')), tokenRole(accessToken))
  }

  // ---- One-time codes ----
  // POST /auth/send-otp generates and dispatches a real 6-digit OTP; POST /auth/verify-otp verifies
  // it on the server and issues a short-lived single-use verification_token.
  // The live server has no send-otp route yet: that reads as "no SMS" (ok + noSms), not as an error,
  // so the code screen still works with the code the backend team seeded.
  async function sendOtp(mobile: string, purpose: OtpPurpose): Promise<SendOtpResult> {
    const reply = await call('POST', '/auth/send-otp', {
      auth: purpose === 'cash_out',
      body: { phone_number: toE164(mobile), purpose }
    })
    if (routeMissing(reply)) {
      return { ok: true, cooldownSeconds: OTP_RESEND_SECONDS, expiresInSeconds: 300, noSms: true }
    }
    if (reply.ok) {
      const data = rowOf(reply.body)
      const cooldownSeconds = num(data.cooldown_seconds) || OTP_RESEND_SECONDS
      const expiresInSeconds = num(data.expires_in_seconds) || 300
      const devCode = str(data.dev_code) || undefined
      return { ok: true, cooldownSeconds, expiresInSeconds, ...(devCode ? { devCode } : {}) }
    }
    if (reply.status === 409) {
      return { ok: false, message: 'That mobile number is already registered. Please log in instead.' }
    }
    if (reply.status === 423 || reply.status === 429) {
      const wait = reply.retryAfter ?? OTP_RESEND_SECONDS
      return {
        ok: false,
        message: friendly(errorText(reply.body), `Please wait ${wait} seconds before requesting a new code.`),
        retryAfterSeconds: wait
      }
    }
    return failure(reply, 'We could not send a verification code right now. Please try again.')
  }

  // The server checks the code (no local fallback). Wrong codes count like wrong MPINs.
  async function verifyOtp(mobile: string, code: string, purpose: OtpPurpose): Promise<OtpResult> {
    const tries = locks.otp
    if (lockLeft(tries.until) > 0) return lockedOut(tries.until)
    const reply = await call('POST', '/auth/verify-otp', {
      auth: purpose === 'cash_out', // sign-up and Forgot MPIN happen before logging in
      body: { phone_number: toE164(mobile), code, purpose }
    })

    if (reply.ok) {
      const data = rowOf(reply.body)
      const passed = data.valid === undefined && data.verified === undefined ? true : Boolean(data.valid ?? data.verified)
      const token = str(data.verification_token ?? data.otp_token ?? data.token) || undefined
      if (passed) {
        tries.fails = 0
        tries.until = 0
        saveLocks()
        return { ok: true, token }
      }
    } else if (reply.status === 423 || reply.status === 429) {
      tries.fails = 0
      tries.until = now() + (reply.retryAfter ?? LOCK_SECONDS) * 1000
      saveLocks()
      return {
        ok: false,
        message: friendly(errorText(reply.body), TOO_MANY),
        retryAfterSeconds: lockLeft(tries.until)
      }
    } else if (reply.status === 400 || reply.status === 401 || reply.status === 422) {
      const raw = errorText(reply.body)
      if (/expired|not requested/i.test(raw)) {
        return { ok: false, message: OTP_EXPIRED }
      }
    } else {
      return failure(reply)
    }

    tries.fails++
    if (tries.fails >= MAX_TRIES) {
      tries.fails = 0
      tries.until = now() + LOCK_SECONDS * 1000
    }
    saveLocks()
    return tries.until > now() ? lockedOut(tries.until) : { ok: false, message: WRONG_OTP }
  }

  // ---- Account status ----
  // /accounts/me carries the status; a frozen account may instead be refused with "Account is frozen"
  async function standing(): Promise<AccountStanding> {
    const [acct, user] = await Promise.all([call('GET', '/accounts/me'), call('GET', '/users/me')])
    if (acct.ok) return mapStanding(rowOf(acct.body), user.ok ? rowOf(user.body) : undefined)
    const named = statusInMessage(errorText(acct.body))
    if (named) return { status: named, frozenUntil: null }
    if (user.ok) return mapStanding({}, rowOf(user.body))
    throw new ApiError('network', NETWORK_MESSAGE)
  }
  // Customer reads a frozen account may be refused: an empty list, not a broken Home
  async function readOrEmpty(path: string, query?: CallOptions['query']): Promise<unknown> {
    const reply = await call('GET', path, { query })
    if (reply.status === 403) return []
    if (!reply.ok) throw new ApiError('network', NETWORK_MESSAGE)
    return reply.body
  }

  // Slips are cancelled by id; the app knows them by their reference code
  async function cancelSlip(reference: string): Promise<ActionResult> {
    const slip = listOf(await read('/cash-requests', { reference_code: reference }))
      .find(r => str(r.reference_code) === reference)
    if (!slip) return { ok: false, message: 'We could not find that request.' }
    const reply = await call('DELETE', `/cash-requests/${encodeURIComponent(str(slip.id))}`)
    return reply.ok ? { ok: true } : failure(reply, 'This request can no longer be cancelled.')
  }

  const referenceOf = (reply: Reply) => {
    const data = rowOf(reply.body)
    return str(data.reference_code ?? data.reference_no ?? data.reference ?? data.id)
  }
  const pocketPath = (id: string, action = '') => `/pockets/${encodeURIComponent(id)}${action}`

  // ---- Cashier counter ----
  // Staff reads are not fatal: a refusal (403) or a missing route becomes a message on the counter screen
  async function staffRead(query: CallOptions['query']): Promise<Row[]> {
    const reply = await call('GET', '/cash-requests', { query })
    if (reply.status === 403) throw new ApiError('network', NOT_STAFF)
    if (!reply.ok) throw new ApiError('network', NETWORK_MESSAGE)
    return listOf(reply.body)
  }
  const newestFirst = (a: { createdAt: string }, b: { createdAt: string }) => b.createdAt.localeCompare(a.createdAt)

  // ---- Admin ----
  // Like staffRead: a refusal becomes a message on the admin screen, not a broken page
  async function adminRead(path: string, query?: CallOptions['query']): Promise<unknown> {
    const reply = await call('GET', path, { query })
    if (reply.status === 403) throw new ApiError('network', NOT_ADMIN)
    if (!reply.ok) throw new ApiError('network', NETWORK_MESSAGE)
    return reply.body
  }
  const adminFailure = (reply: Reply, fallback: string) => (reply.status === 403 ? { ok: false as const, message: NOT_ADMIN } : failure(reply, fallback))

  return {
    // ---- Session ----
    async getSession() {
      if (!accessToken && !hasHint()) return null
      try {
        return await me()
      } catch (e) {
        if (e instanceof ApiError && e.kind === 'session') return null
        throw e
      }
    },

    login,

    async logout() {
      // POST /auth/logout clears the HTTP-only refresh cookie. The local session is dropped
      // either way, so a network error never leaves the user logged in on this device.
      try {
        await call('POST', '/auth/logout', { auth: false })
      } finally {
        dropSession()
      }
    },

    async register(input: RegisterInput): Promise<RegisterResult> {
      const reply = await withTokenFallback(!!input.verificationToken, withToken => call('POST', '/auth/register', {
        auth: false,
        body: {
          full_name: input.fullName,
          phone_number: toE164(input.mobile),
          ...(input.email ? { email: input.email } : {}),
          mpin: input.mpin,
          ...(withToken && input.verificationToken ? { verification_token: input.verificationToken } : {})
        }
      }))
      if (reply.status === 409) return { ok: false, message: 'That mobile number or email is already registered.' }
      if (!reply.ok) return failure(reply, 'We could not create your account. Please try again.')
      const session = await login(input.mobile, input.mpin)
      return session.ok ? session : { ok: false, message: 'Your account was created. Please log in.' }
    },

    changeMpin(currentMpin: string, newMpin: string): Promise<MpinActionResult> {
      return withMpin(
        true,
        () => call('PATCH', '/users/me', { mpin: true, body: { current_mpin: currentMpin, new_mpin: newMpin } }),
        () => ({ ok: true as const })
      )
    },

    sendOtp,
    verifyOtp,

    async resetMpin(input: ResetMpinInput) {
      const reply = await call('POST', '/auth/reset-mpin', {
        auth: false,
        body: {
          phone_number: toE164(input.mobile),
          code: input.code,
          ...(input.token ? { verification_token: input.token } : {}),
          new_mpin: input.newMpin
        }
      })
      if (reply.ok) return { ok: true as const }
      if (routeMissing(reply)) return { ok: false as const, message: RESET_OFFLINE }
      return failure(reply, 'We could not reset your MPIN. Please try again.')
    },

    // ---- Reads ----
    async getAccount(): Promise<AccountSnapshot> {
      const [user, acctReply, pocketRows, historyRows, slipRows, notificationRows, bankRows] = await Promise.all([
        read('/users/me').then(rowOf),
        call('GET', '/accounts/me'),
        readOrEmpty('/pockets').then(listOf),
        readOrEmpty('/transactions/history', { limit: 100 }).then(listOf),
        readOrEmpty('/cash-requests', { limit: 100 }).then(listOf),
        readOrEmpty('/notifications', { limit: 100 }).then(listOf),
        readOrEmpty('/partner-banks').then(listOf)
      ])
      // A frozen or closed account may be refused here: keep what is known and show the status screen
      const refused = acctReply.ok ? undefined : statusInMessage(errorText(acctReply.body))
      if (!acctReply.ok && !refused) throw new ApiError('network', NETWORK_MESSAGE)
      const acct = acctReply.ok ? rowOf(acctReply.body) : { status: refused }
      const ctx: MapContext = {
        pocketName: id => str(pocketRows.find(p => str(p.id) === id)?.name) || undefined,
        bankName: id => str(bankRows.find(b => str(b.id) === id)?.name) || undefined
      }
      const ledger = historyRows.map(r => mapHistoryRow(r, ctx))
      const slips = slipRows.map(r => mapCashRequest(r, ctx))
      const account = mapAccount(acct)
      return {
        accountNumber: account.accountNumber,
        ...mapStanding(acct, user),
        balance: account.balance,
        dailyCap: account.dailyCap,
        spentToday: account.spentToday,
        profile: { email: str(user.email), requireMpin: account.requireMpin },
        pockets: pocketRows.map(r => mapPocket(r, ledger)),
        transactions: [...slips, ...ledger],
        notifications: notificationRows.map(mapNotification),
        auditLogs: []
      }
    },

    getAccountStatus: standing,

    // Offline banks are listed too (marked offline), so customers can see why a bank is missing.
    // include_inactive is an admin flag on the server: when a customer is refused it, ask without it.
    async listBanks() {
      const all = await call('GET', '/partner-banks', { query: { include_inactive: true } })
      if (all.ok) return listOf(all.body).map(mapBank)
      return listOf(await read('/partner-banks')).map(mapBank)
    },

    // ---- Pockets ----
    async createPocket(input: CreatePocketInput): Promise<CreateResult> {
      const reply = await call('POST', '/pockets', {
        body: { name: input.name, target_amount: input.target, ...(input.lockUntil ? { locked_until: input.lockUntil } : {}) }
      })
      if (reply.status === 409) return { ok: false, message: 'You already have a pocket with that name.' }
      if (!reply.ok) return failure(reply)
      const id = str(rowOf(reply.body).id)
      if (input.deposit > 0) {
        const first = await call('POST', pocketPath(id, '/deposit'), { body: { amount: input.deposit, idempotency_key: uuid() } })
        if (!first.ok) return { ok: false, message: `Your pocket was made, but the first deposit did not go through: ${failure(first).message}` }
      }
      return { ok: true, id }
    },

    async updatePocket(pocketId: string, changes: UpdatePocketInput): Promise<ActionResult> {
      const body: Row = {}
      if (changes.name !== undefined) body.name = changes.name
      if (changes.target !== undefined) body.target_amount = changes.target
      if (changes.lockUntil !== undefined) body.locked_until = changes.lockUntil
      const reply = await call('PATCH', pocketPath(pocketId), { body })
      return reply.ok ? { ok: true } : failure(reply)
    },

    // The server closes the pocket only when its balance is exactly 0.00 (400 otherwise)
    async deletePocket(pocketId: string): Promise<ActionResult> {
      const reply = await call('DELETE', pocketPath(pocketId))
      return reply.ok ? { ok: true } : failure(reply)
    },

    async allocate(pocketId: string, amount: number): Promise<ActionResult> {
      const reply = await call('POST', pocketPath(pocketId, '/deposit'), { body: { amount, idempotency_key: uuid() } })
      return reply.ok ? { ok: true } : failure(reply)
    },

    async withdraw(pocketId: string, amount: number): Promise<ActionResult> {
      const reply = await call('POST', pocketPath(pocketId, '/withdraw'), { body: { amount, idempotency_key: uuid() } })
      return reply.ok ? { ok: true } : failure(reply)
    },

    // ---- Money in and out ----
    async requestCashIn(amount: number): Promise<ReferenceResult> {
      const reply = await call('POST', '/cash-requests', { body: { type: 'cash_in', amount } })
      return reply.ok ? { ok: true, reference: referenceOf(reply) } : failure(reply)
    },
    cancelCashIn: cancelSlip,

    requestCashOut(input: CashOutInput): Promise<MpinReferenceResult> {
      const mpin = input.mpin ? { mpin: input.mpin } : {}
      const key = uuid()
      const otp = (withToken: boolean) => (withToken && input.verificationToken ? { verification_token: input.verificationToken } : {})
      const run = input.bank
        ? () => withTokenFallback(!!input.verificationToken, withToken => call('POST', '/external-transfers', {
            mpin: !!input.mpin,
            body: {
              partner_bank_id: input.bank!.bankId,
              recipient_account_no: input.bank!.accountNo,
              recipient_name: input.bank!.accountName,
              amount: input.amount,
              idempotency_key: key,
              ...mpin,
              ...otp(withToken)
            }
          }))
        : () => withTokenFallback(!!input.verificationToken, withToken => call('POST', '/cash-requests', {
            mpin: !!input.mpin,
            body: {
              type: 'cash_out',
              amount: input.amount,
              ...(input.sourceId !== 'main' ? { pocket_id: input.sourceId } : {}),
              ...mpin,
              ...otp(withToken)
            }
          }))
      return withMpin(!!input.mpin, run, reply => ({ ok: true as const, reference: referenceOf(reply) }))
    },
    cancelCashOut: cancelSlip,

    sendTransfer(input: TransferInput): Promise<MpinReferenceResult> {
      return withMpin(
        !!input.mpin,
        () => call('POST', '/transactions/transfer', {
          mpin: !!input.mpin,
          body: {
            counterparty_account_number: input.accountNumber,
            amount: input.amount,
            idempotency_key: uuid(),
            ...(input.note ? { note: input.note } : {}),
            ...(input.mpin ? { mpin: input.mpin } : {})
          }
        }),
        reply => ({ ok: true as const, reference: referenceOf(reply) }),
        'We could not send this transfer.'
      )
    },

    // ---- Settings ----
    async changeDailyCap(cap: number | null): Promise<ActionResult> {
      const reply = await call('PATCH', '/accounts/me/daily-cap', { body: { daily_cap: cap ?? NO_CAP } })
      return reply.ok ? { ok: true } : failure(reply)
    },

    async setProfile(changes: ProfileChanges): Promise<ActionResult> {
      const body: Row = {}
      if (changes.name !== undefined) body.full_name = changes.name
      if (changes.email !== undefined) body.email = changes.email
      const reply = await call('PATCH', '/users/me', { body })
      if (reply.status === 409) return { ok: false, message: 'That email is already used by another account.' }
      return reply.ok ? { ok: true } : failure(reply)
    },

    async setRequireMpin(on: boolean): Promise<ActionResult> {
      const reply = await call('PATCH', '/accounts/me/security-settings', { body: { req_pin_to_withdraw: on } })
      return reply.ok ? { ok: true } : failure(reply)
    },

    // ---- Notifications ----
    async markNotificationRead(id: string) {
      await call('PATCH', `/notifications/${encodeURIComponent(id)}/read`)
    },

    async markAllNotificationsRead() {
      const unread = listOf(await read('/notifications', { is_read: false, limit: 100 }))
      await Promise.all(unread.map(n => call('PATCH', `/notifications/${encodeURIComponent(str(n.id))}/read`)))
    },

    // ---- Support requests ----
    // POST /support-requests (proposed route, see BACKEND-INTEGRATION.md). No route yet: say so, and
    // show the hotline. No ticket is made up.
    async sendSupportRequest(input: SupportInput): Promise<SupportResult> {
      const reply = await call('POST', '/support-requests', {
        body: {
          type: input.kind,
          topic: input.topic.replace(/-/g, '_'),
          message: input.message.trim(),
          ...(input.reference ? { related_reference: input.reference } : {})
        }
      })
      if (reply.ok) return { ok: true, request: mapSupportRequest(rowOf(reply.body)) }
      if (routeMissing(reply)) return { ok: false, message: SUPPORT_OFFLINE, unavailable: true }
      if (reply.status === 409) return { ok: false, message: friendly(errorText(reply.body), 'You already have an open request like this one.') }
      return failure(reply, 'Your request could not be sent. Please try again.')
    },

    async listMySupportRequests() {
      const reply = await call('GET', '/support-requests', { query: { limit: 50 } })
      if (routeMissing(reply) || reply.status === 403) return []
      if (!reply.ok) throw new ApiError('network', NETWORK_MESSAGE)
      return listOf(reply.body).map(mapSupportRequest).sort(newestFirst)
    },

    // ---- Cashier counter ----
    async findSlip(reference: string) {
      const code = reference.trim().toUpperCase()
      const row = (await staffRead({ reference_code: code })).find(r => str(r.reference_code).toUpperCase() === code)
      return row ? mapCashierSlip(row) : null
    },

    async listSlips(status?: 'pending') {
      const rows = await staffRead({ status, limit: 100 })
      return rows.map(mapCashierSlip).filter(s => !status || s.status === status).sort(newestFirst)
    },

    async processSlip(reference: string, action: ProcessAction, note?: string): Promise<ProcessResult> {
      const body: Row = { reference_code: reference.trim().toUpperCase(), action }
      if (note?.trim()) body.note = note.trim().slice(0, 140)
      const reply = await call('POST', '/cashier/cash-requests/process', { body })
      if (reply.ok) {
        const data = rowOf(reply.body)
        return { ok: true, slip: data.reference_code || data.id ? mapCashierSlip(data) : null }
      }
      if (reply.status === 403) return { ok: false, message: NOT_STAFF }
      if (reply.status === 404) return { ok: false, message: SLIP_NOT_FOUND }
      return failure(reply, 'This slip can no longer be processed.')
    },

    // ---- Admin ----
    async listKnownAccounts() {
      return accountsFromSlips((await staffRead({ limit: 100 })).map(mapCashierSlip).sort(newestFirst))
    },

    async setAccountStatus(accountId: string, status: AccountStatus): Promise<ActionResult> {
      const reply = await call('PATCH', `/admin/accounts/${encodeURIComponent(accountId.trim())}/status`, { body: { status } })
      if (reply.ok) return { ok: true }
      if (reply.status === 404 || reply.status === 400) return { ok: false, message: ACCOUNT_NOT_FOUND }
      return adminFailure(reply, 'The account status could not be changed.')
    },

    async listAllBanks() {
      return listOf(await adminRead('/partner-banks', { include_inactive: true })).map(mapBank)
    },

    async createBank(input: BankInput): Promise<CreateResult> {
      const body = { name: input.name.trim(), code: input.code.trim().toUpperCase(), fee: input.fee, is_active: input.active }
      const reply = await call('POST', '/admin/partner-banks', { body })
      if (reply.ok) return { ok: true, id: str(rowOf(reply.body).id) }
      if (reply.status === 409) return { ok: false, message: `A partner bank already uses the code ${body.code}.` }
      return adminFailure(reply, 'The partner bank could not be added.')
    },

    async updateBank(bankId: string, changes: BankChanges): Promise<ActionResult> {
      const body: Row = {}
      if (changes.name !== undefined) body.name = changes.name.trim()
      if (changes.fee !== undefined) body.fee = changes.fee
      if (changes.active !== undefined) body.is_active = changes.active
      const reply = await call('PATCH', `/admin/partner-banks/${encodeURIComponent(bankId)}`, { body })
      if (reply.ok) return { ok: true }
      if (reply.status === 404) return { ok: false, message: 'That partner bank no longer exists. Refresh the list.' }
      return adminFailure(reply, 'The partner bank could not be changed.')
    },

    async listAuditLogs(filter: AuditFilter) {
      const page = Math.max(1, filter.page ?? 1)
      const body = await adminRead('/admin/audit-logs', {
        page,
        limit: AUDIT_PAGE_SIZE,
        action: filter.action?.trim().toUpperCase() || undefined,
        entity: filter.entity?.trim().toLowerCase() || undefined,
        from: filter.from || undefined,
        to: filter.to || undefined
      })
      const entries = listOf(body).map(mapAuditEntry)
      return { entries, page, ...pageInfo(body, page, AUDIT_PAGE_SIZE, entries.length) }
    },

    async listSupportRequests(status?: SupportStatus) {
      const reply = await call('GET', '/admin/support-requests', { query: { status, limit: 100 } })
      if (routeMissing(reply)) throw new ApiError('network', SUPPORT_OFFLINE_ADMIN)
      if (reply.status === 403) throw new ApiError('network', NOT_ADMIN)
      if (!reply.ok) throw new ApiError('network', NETWORK_MESSAGE)
      return listOf(reply.body).map(mapSupportRequest).filter(r => !status || r.status === status).sort(newestFirst)
    },

    async resolveSupportRequest(id: string, note?: string): Promise<ActionResult> {
      const body: Row = { status: 'resolved' }
      if (note?.trim()) body.resolution_note = note.trim().slice(0, 280)
      const reply = await call('PATCH', `/admin/support-requests/${encodeURIComponent(id)}`, { body })
      if (reply.ok) return { ok: true }
      if (reply.status === 404 && !routeMissing(reply)) return { ok: false, message: 'That request no longer exists. Refresh the list.' }
      if (routeMissing(reply)) return { ok: false, message: SUPPORT_OFFLINE_ADMIN }
      return adminFailure(reply, 'The request could not be marked resolved.')
    }
  }
}
