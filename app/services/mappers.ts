import type {
  AccountStanding, AccountStatus, AdminAccount, AppNotification, AuditEntry, Bank, CashierSlip, NotificationKind, Pocket, PocketActivity,
  SessionUser, SupportRequest, SupportTopic, Transaction, UserRole
} from '~/types/models'
import { shortName } from '~/utils/names'
import { CAP_MAX } from '~/utils/limits'
import { roleOfRow, toRole } from '~/utils/roles'

// Turns the backend's JSON (snake_case, money as numbers or decimal strings, ISO dates in UTC)
// into the app's own shapes. Kept free of any network code so it can be unit-tested on its own.
// The backend does not publish its response bodies, so every reader is forgiving: a missing
// field gets a safe default instead of breaking the screen.

export type Row = Record<string, unknown>

export const str = (v: unknown) => (v === null || v === undefined ? '' : String(v))
export const num = (v: unknown) => {
  const n = typeof v === 'number' ? v : Number.parseFloat(str(v))
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0
}
const opt = (v: unknown) => (v === null || v === undefined || v === '' ? undefined : String(v))
const isRow = (v: unknown): v is Row => typeof v === 'object' && v !== null && !Array.isArray(v)

// The backend has no "no cap" value, so turning the cap off saves the largest cap the app allows
export const NO_CAP = CAP_MAX

// Successful responses come wrapped: { statusCode, message, data }. Older routes may answer bare.
export function unwrap(body: unknown): unknown {
  if (isRow(body) && 'data' in body && ('statusCode' in body || 'message' in body || 'success' in body)) return body.data
  return body
}

// Lists come as an array, or paginated as { items | data | rows | results: [...], meta }
export function listOf(v: unknown): Row[] {
  const inner = unwrap(v)
  if (Array.isArray(inner)) return inner.filter(isRow)
  if (isRow(inner)) {
    for (const key of ['items', 'data', 'rows', 'results', 'records']) {
      const list = inner[key]
      if (Array.isArray(list)) return list.filter(isRow)
    }
  }
  return []
}

export const rowOf = (v: unknown): Row => {
  const inner = unwrap(v)
  return isRow(inner) ? inner : {}
}

// "9171234567" <-> "+639171234567"
export const toE164 = (mobile: string) => `+63${mobile.replace(/\D/g, '').slice(-10)}`
export const fromE164 = (phone: unknown) => str(phone).replace(/\D/g, '').slice(-10)

// ISO time from the server (UTC) -> 'YYYY-MM-DDTHH:mm' in the phone's own time zone
export function toLocalMinute(iso: unknown): string {
  const d = new Date(str(iso))
  if (Number.isNaN(d.getTime())) return ''
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}
export const toDate = (v: unknown) => (v ? str(v).slice(0, 10) : null)

// Error bodies are RFC 7807 problem documents: { title, detail, message: string | string[] }
export function errorText(body: unknown): string {
  if (!isRow(body)) return ''
  const m = body.message
  if (Array.isArray(m) && m.length) return str(m[0])
  return str(body.detail) || (typeof m === 'string' ? m : '') || str(body.error) || str(body.title)
}

// Server codes that are not meant for people
const FRIENDLY: [RegExp, string][] = [
  [/DAILY_CAP_EXCEEDED/i, 'This is over your daily spending cap. It resets at 12:00 AM.'],
  [/INSUFFICIENT/i, 'You do not have enough money for this.'],
  [/self.?transfer|own account/i, 'You cannot send money to your own account.'],
  [/recipient.*not found|account not found/i, 'We could not find a Pocketly account with that number.'],
  [/locked until|pocket.*locked/i, 'This pocket is locked until its unlock date.']
]
export function friendly(text: string, fallback: string): string {
  if (!text) return fallback
  for (const [pattern, message] of FRIENDLY) if (pattern.test(text)) return message
  // Validation messages name fields ("amount must be a positive number"): show them as a sentence
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function mapUser(row: Row, fallbackRole?: UserRole | null): SessionUser {
  // Some servers wrap the profile: { user: { ... } } or { profile: { ... } }
  const inner = [row.user, row.profile].find(v => v && typeof v === 'object') as Row | undefined
  const r = inner ? { ...inner, ...row } : row
  return {
    name: str(r.full_name ?? r.fullName ?? r.name),
    mobile: fromE164(r.phone_number ?? r.phoneNumber),
    role: roleOfRow(row) ?? (inner ? roleOfRow(inner) : null) ?? toRole(fallbackRole)
  }
}

export function mapBank(row: Row): Bank {
  return {
    id: str(row.id),
    code: str(row.code),
    name: str(row.name),
    fee: num(row.fee),
    online: row.is_active === undefined ? true : Boolean(row.is_active)
  }
}

// Facts the server may attach to a notification: top-level, or inside metadata / data
// Slip reference codes as the server makes them (PKT and 9 letters or digits)
const SLIP_CODE = /\bPKT[A-Z0-9]{6,17}\b/

function notificationFacts(row: Row): Row {
  const inner = [row.metadata, row.meta, row.data, row.payload].find(isRow) ?? {}
  return { ...inner, ...row }
}

function notificationKind(type: string, text: string): NotificationKind {
  if (/support|ticket|request_resolved/.test(type)) return 'support'
  if (/account|frozen|closed|unfrozen|reactivat|status/.test(type)) return 'account'
  if (/cap|spend|budget/.test(type)) return 'spending'
  if (/goal|pocket/.test(type)) return 'goal'
  if (/cash|slip/.test(type)) return 'slip'
  if (/transfer|received|sent/.test(type)) return 'transfer'
  // No type: guess from the words
  if (/support request|ticket/i.test(text)) return 'support'
  if (/account (is|was|has been) (frozen|closed|reactivated|active)/i.test(text)) return 'account'
  if (/daily cap|spending/i.test(text)) return 'spending'
  if (/\bgoals?\b|\bpockets?\b/i.test(text)) return 'goal' // not "Pocketly"
  if (/cash-?in|cash-?out|slip/i.test(text)) return 'slip'
  return 'other'
}

export function mapNotification(row: Row): AppNotification {
  const r = notificationFacts(row)
  const type = str(r.type ?? r.kind ?? r.category).toLowerCase()
  const body = str(r.message ?? r.body)
  const kind = notificationKind(type, `${str(r.title)} ${body}`)
  const humanized = type.replace(/_/g, ' ').replace(/^\w/, c => c.toUpperCase())
  const TITLES: Record<string, string> = {
    cap_warning: 'Almost at your daily cap',
    cap_reached: 'Daily cap reached',
    spending_alert: 'You are spending faster than you save',
    goal_hit: 'Goal reached',
    pocket_goal_hit: 'Goal reached',
    goal_progress: 'Goal progress',
    transfer_received: 'You received money',
    transfer_in: 'You received money',
    cash_in: 'Cash-in received',
    account_frozen: 'Your account is frozen',
    account_closed: 'Your account is closed',
    account_active: 'Your account is active again',
    support_resolved: 'Support request resolved',
    support_request_resolved: 'Support request resolved'
  }
  // The slip code, from the row or else from the words ("Your cash-in PKT9X2K4M8P1 expired")
  const reference = opt(r.reference_code ?? r.referenceCode ?? r.reference ?? r.slip_reference)
    ?? `${str(r.title)} ${body}`.match(SLIP_CODE)?.[0]
  const slipText = `${type} ${body}`.toLowerCase()
  const slipType = /cash_?-?out/.test(slipText) ? 'cash-out' : /cash_?-?in/.test(slipText) ? 'cash-in' : undefined
  const failed = /cap_reached|block|reject|fail|frozen|closed|expired/.test(type)
  return {
    id: str(r.id),
    group: kind === 'goal' ? 'pockets' : kind === 'account' || kind === 'support' ? 'account' : 'money',
    kind,
    icon: kind === 'account' ? 'account' : kind === 'support' ? 'support' : failed || kind === 'spending' ? 'blocked' : kind === 'goal' ? 'goal' : 'received',
    title: str(r.title) || TITLES[type] || humanized || 'Pocketly',
    body,
    at: toLocalMinute(r.created_at ?? r.createdAt),
    read: Boolean(r.is_read ?? r.read),
    reference,
    slipType: reference || kind === 'slip' ? slipType : undefined,
    pocketId: opt(r.pocket_id ?? r.pocketId)
  }
}

// Ledger types that move money between Main Balance and a pocket
const isPocketMove = (type: string) => type.includes('pocket')
const isPocketOut = (type: string) => /withdraw|_out$|release/.test(type)

export interface MapContext {
  pocketName: (id: string) => string | undefined
  bankName: (id: string) => string | undefined
}

// One row of GET /transactions/history
export function mapHistoryRow(row: Row, ctx: MapContext): Transaction {
  const type = str(row.type).toLowerCase()
  const pocketId = opt(row.pocket_id)
  const pocketName = pocketId ? ctx.pocketName(pocketId) : undefined
  const base = {
    id: str(row.id),
    amount: num(row.amount),
    status: mapStatus(row.status, 'completed'),
    at: toLocalMinute(row.created_at),
    reference: opt(row.reference_no ?? row.reference_code ?? row.reference),
    balanceAfter: row.balance_after === undefined || row.balance_after === null ? undefined : num(row.balance_after),
    note: opt(row.note)
  }
  const peerName = opt(row.counterparty_name ?? row.recipient_name ?? row.sender_name)
  const peerAccount = opt(row.counterparty_account_number ?? row.recipient_account_no ?? row.counterparty_account_no)

  if (isPocketMove(type)) {
    const out = isPocketOut(type)
    return { ...base, category: 'pockets', icon: 'pocket', title: out ? 'Pocket withdrawal' : 'Pocket deposit', detail: pocketName, sign: '', sourceId: pocketId }
  }
  switch (type) {
    case 'cash_in':
      return { ...base, category: 'cash-in', icon: 'in', title: 'Cash-in', detail: 'Partner Cashier', sign: '+' }
    case 'cash_out':
      return {
        ...base, category: 'cash-out', icon: 'out', title: 'Cash-out',
        detail: pocketName ? `${pocketName} Pocket` : 'Partner Cashier', sign: '-',
        sourceId: pocketId ?? 'main', fromMain: !pocketId
      }
    case 'transfer_in':
      return {
        ...base, category: 'transfers', icon: 'transfer', sign: '+',
        title: peerName ? `From ${shortName(peerName)}` : 'Transfer received', peerName, peerAccount
      }
    case 'transfer_out':
      return {
        ...base, category: 'transfers', icon: 'transfer', sign: '-', fromMain: true,
        title: peerName ? `To ${shortName(peerName)}` : peerAccount ? `To account ${peerAccount}` : 'Transfer sent',
        peerName, peerAccount: peerAccount ?? ''
      }
    case 'external_transfer_out':
    case 'external_transfer': {
      const bankId = opt(row.partner_bank_id)
      return {
        ...base, category: 'cash-out', icon: 'bank', title: 'Bank transfer', sign: '-', fromMain: true,
        detail: (bankId && ctx.bankName(bankId)) || 'Partner bank',
        sourceId: 'main', bankId: bankId ?? 'bank', fee: num(row.fee), peerName, peerAccount
      }
    }
    default: {
      const out = /out|debit|fee/.test(type)
      return {
        ...base, category: out ? 'cash-out' : 'cash-in', icon: out ? 'out' : 'in', sign: out ? '-' : '+',
        title: type ? type.replace(/_/g, ' ').replace(/^\w/, c => c.toUpperCase()) : 'Transaction'
      }
    }
  }
}

// One cash-in / cash-out slip from GET /cash-requests (what the customer shows a cashier)
export function mapCashRequest(row: Row, ctx: MapContext): Transaction {
  const isIn = str(row.type).toLowerCase() === 'cash_in'
  const pocketId = opt(row.pocket_id)
  const pocketName = pocketId ? ctx.pocketName(pocketId) : undefined
  // The server can leave a slip "pending" after its 24 hours; no cashier can take it then
  const status = mapStatus(row.status, 'pending')
  const end = row.expires_at ? new Date(str(row.expires_at)).getTime() : Number.NaN
  const base = {
    id: str(row.id),
    slip: true,
    amount: num(row.amount),
    status: status === 'pending' && end <= Date.now() ? 'expired' as const : status,
    at: toLocalMinute(row.created_at),
    expiresAt: row.expires_at ? toLocalMinute(row.expires_at) : undefined,
    reference: str(row.reference_code)
  }
  return isIn
    ? { ...base, category: 'cash-in', icon: 'in', title: 'Cash-in', detail: 'Partner Cashier', sign: '+' }
    : {
        ...base, category: 'cash-out', icon: 'out', title: 'Cash-out',
        detail: pocketName ? `${pocketName} Pocket` : 'Partner Cashier', sign: '-',
        sourceId: pocketId ?? 'main', fromMain: !pocketId
      }
}

// A slip as the cashier sees it. The backend does not document which customer fields come with
// a slip, so the usual spellings are tried: flat (full_name, account_number) or nested
// (account.account_number, account.user.full_name, user.full_name).
export function mapCashierSlip(row: Row): CashierSlip {
  const account = isRow(row.account) ? row.account : {}
  const user = isRow(row.user) ? row.user : isRow(account.user) ? account.user : isRow(row.customer) ? row.customer : {}
  const pocket = isRow(row.pocket) ? row.pocket : {}
  return {
    id: str(row.id),
    reference: str(row.reference_code ?? row.referenceCode ?? row.reference),
    type: str(row.type).toLowerCase() === 'cash_out' ? 'cash-out' : 'cash-in',
    amount: num(row.amount),
    status: mapStatus(row.status, 'pending'),
    createdAt: toLocalMinute(row.created_at ?? row.createdAt),
    expiresAt: opt(row.expires_at ?? row.expiresAt) ? toLocalMinute(row.expires_at ?? row.expiresAt) : undefined,
    customerName: opt(row.full_name ?? row.customer_name ?? user.full_name ?? user.fullName ?? user.name),
    accountNumber: opt(row.account_number ?? account.account_number ?? account.accountNumber),
    accountId: opt(row.account_id ?? row.accountId ?? account.id),
    accountStatus: toAccountStatus(row.account_status ?? account.status),
    pocketName: opt(row.pocket_name ?? pocket.name),
    note: opt(row.note ?? row.cashier_note ?? row.remarks)
  }
}

export function mapStatus(v: unknown, fallback: Transaction['status']): Transaction['status'] {
  switch (str(v).toLowerCase()) {
    case 'pending':
    case 'processing':
      return 'pending'
    case 'completed':
    case 'approved':
    case 'processed':
    case 'success':
      return 'completed'
    case 'rejected':
    case 'failed':
      return 'failed'
    case 'cancelled':
    case 'canceled':
      return 'cancelled'
    case 'expired':
      return 'expired'
    case 'reversed':
      return 'reversed'
    default:
      return fallback
  }
}

// A Goal Pocket, with its moves taken from the ledger (newest first)
export function mapPocket(row: Row, moves: Transaction[]): Pocket {
  const id = str(row.id)
  const activity: PocketActivity[] = moves
    .filter(t => t.sourceId === id && t.status === 'completed')
    .map(t => ({
      id: t.id,
      type: t.category === 'pockets' && t.title === 'Pocket deposit' ? 'allocation' : 'withdrawal',
      amount: t.amount,
      date: t.at.slice(0, 10),
      ...(t.category === 'pockets' && t.title === 'Pocket deposit' ? {} : { to: t.category === 'cash-out' ? 'cashier' as const : 'balance' as const })
    }))
  return {
    id,
    name: str(row.name),
    target: num(row.target_amount),
    saved: num(row.balance ?? row.current_amount ?? row.saved_amount),
    lockUntil: toDate(row.locked_until),
    activity
  }
}

// GET /accounts/me
export function mapAccount(row: Row) {
  const cap = row.daily_cap === null || row.daily_cap === undefined ? null : num(row.daily_cap)
  return {
    accountNumber: str(row.account_number),
    ...mapStanding(row),
    balance: num(row.balance),
    dailyCap: cap === null || cap >= NO_CAP ? null : cap,
    spentToday: num(row.spent_today),
    requireMpin: row.req_pin_to_withdraw === undefined ? true : Boolean(row.req_pin_to_withdraw)
  }
}

// The access token's own expiry (JWT "exp", seconds), read without checking the signature:
// only used to refresh it a little before it runs out
function tokenClaims(token: string): Row | null {
  try {
    const part = token.split('.')[1]
    if (!part) return null
    const json: unknown = JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '=')))
    return json && typeof json === 'object' ? json as Row : null
  } catch {
    return null
  }
}

export function tokenExpiry(token: string): number | null {
  const exp = tokenClaims(token)?.exp
  return typeof exp === 'number' ? exp * 1000 : null
}

// The role written into the access token (a JWT "role" or "roles" claim), read without checking
// the signature. Only a fallback for showing the right screens when the profile has no role:
// the server still checks the real token on every staff request.
export function tokenRole(token: string | null): UserRole | null {
  const claims = token ? tokenClaims(token) : null
  if (!claims) return null
  const nested = claims.user && typeof claims.user === 'object' ? roleOfRow(claims.user as Row) : null
  return roleOfRow(claims) ?? nested
}

// ---- Admin ----
export function toAccountStatus(v: unknown): AccountStatus | undefined {
  const s = str(v).toLowerCase()
  return s === 'active' || s === 'frozen' || s === 'closed' ? s : undefined
}

// The accounts on a list of cash slips, one entry per account, in the order first seen
export function accountsFromSlips(slips: CashierSlip[]): AdminAccount[] {
  const seen = new Map<string, AdminAccount>()
  for (const s of slips) {
    if (!s.accountId) continue
    const had = seen.get(s.accountId)
    // The first (newest) slip wins; older ones only fill in what it left out
    seen.set(s.accountId, {
      id: s.accountId,
      accountNumber: had?.accountNumber ?? s.accountNumber,
      customerName: had?.customerName ?? s.customerName,
      status: had?.status ?? s.accountStatus
    })
  }
  return [...seen.values()]
}

// Audit "details" may be an object, a JSON string or plain text: turn it into one short line
function detailsLine(v: unknown): string | undefined {
  let value = v
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value)
    } catch {
      return opt(value)
    }
  }
  if (!isRow(value)) return opt(value)
  const parts = Object.entries(value)
    .filter(([, x]) => x !== null && x !== undefined && x !== '' && typeof x !== 'object')
    .map(([k, x]) => `${k.replace(/_/g, ' ')}: ${String(x)}`)
  return parts.length ? parts.join(' · ') : undefined
}

export function mapAuditEntry(row: Row): AuditEntry {
  const user = isRow(row.user) ? row.user : isRow(row.actor) ? row.actor : {}
  return {
    id: str(row.id),
    action: str(row.action ?? row.event ?? row.type).toUpperCase() || 'EVENT',
    entity: opt(row.entity ?? row.entity_type ?? row.entityType),
    entityId: opt(row.entity_id ?? row.entityId),
    actor: opt(user.full_name ?? user.name ?? row.actor_name ?? row.user_id ?? row.userId ?? row.actor_id),
    details: detailsLine(row.details ?? row.metadata ?? row.meta ?? row.payload ?? row.description),
    ip: opt(row.ip_address ?? row.ipAddress ?? row.ip),
    createdAt: toLocalMinute(row.created_at ?? row.createdAt ?? row.timestamp)
  }
}

// Paging facts, wherever the server put them: { meta: { page, limit, total } }, top-level, or none
export function pageInfo(body: unknown, page: number, limit: number, count: number): { hasMore: boolean, total?: number } {
  const outer = isRow(body) ? body : {}
  const data = isRow(outer.data) ? outer.data : {}
  const meta = [outer.meta, data.meta, outer.pagination, data.pagination].find(isRow) ?? { ...data, ...outer }
  const total = Number(meta.total ?? meta.total_count ?? meta.totalItems ?? meta.count)
  const pages = Number(meta.total_pages ?? meta.totalPages ?? meta.last_page ?? meta.lastPage)
  if (Number.isFinite(pages) && pages > 0) return { hasMore: page < pages, total: Number.isFinite(total) ? total : undefined }
  if (Number.isFinite(total) && total >= 0) return { hasMore: page * limit < total, total }
  return { hasMore: count >= limit }
}

// ---- Account status ----
// Where a freeze ends, if the server says: frozen_until / status_until / unfreeze_at
export function mapStanding(row: Row, fallback?: Row): AccountStanding {
  const inner = isRow(row.account) ? row.account : {}
  const status = toAccountStatus(row.status ?? row.account_status ?? inner.status)
    ?? toAccountStatus(fallback?.account_status ?? (isRow(fallback?.account) ? fallback.account.status : undefined))
    ?? 'active'
  const until = row.frozen_until ?? row.status_until ?? row.unfreeze_at ?? inner.frozen_until ?? fallback?.frozen_until
  return { status, frozenUntil: status === 'frozen' && until ? toLocalMinute(until) || null : null }
}

// A refusal that names the account's status ("Account is frozen")
export function statusInMessage(text: string): AccountStatus | undefined {
  const m = /account (?:is |has been |was )?(frozen|closed)/i.exec(text) ?? /\b(frozen|closed) account/i.exec(text)
  return m ? toAccountStatus(m[1]) : undefined
}

// ---- Support requests ----
const TOPICS: SupportTopic[] = ['cash-in', 'cash-out', 'transfer', 'pockets', 'account', 'other']
export function toSupportTopic(v: unknown): SupportTopic {
  const t = str(v).toLowerCase().replace(/_/g, '-')
  return (TOPICS as string[]).includes(t) ? t as SupportTopic : 'other'
}

export function mapSupportRequest(row: Row): SupportRequest {
  const user = isRow(row.user) ? row.user : {}
  const account = isRow(row.account) ? row.account : {}
  const kind = /close/.test(str(row.type ?? row.kind).toLowerCase()) ? 'close_account' : 'general'
  const status = /resolv|closed|done/.test(str(row.status).toLowerCase()) ? 'resolved' : 'pending'
  const id = str(row.id)
  return {
    id,
    ticket: str(row.ticket_code ?? row.ticket) || id.slice(0, 8).toUpperCase(),
    kind,
    topic: kind === 'close_account' ? 'account' : toSupportTopic(row.topic),
    reference: opt(row.related_reference ?? row.slip_reference),
    message: str(row.message ?? row.body ?? row.description),
    status,
    createdAt: toLocalMinute(row.created_at ?? row.createdAt),
    resolvedAt: row.resolved_at ? toLocalMinute(row.resolved_at) : undefined,
    resolutionNote: opt(row.resolution_note ?? row.resolutionNote ?? row.admin_note),
    customerName: opt(user.full_name ?? row.customer_name ?? row.full_name),
    mobile: opt(user.phone_number ?? row.phone_number) ? fromE164(user.phone_number ?? row.phone_number) : undefined,
    accountNumber: opt(account.account_number ?? row.account_number),
    accountId: opt(account.id ?? row.account_id)
  }
}
