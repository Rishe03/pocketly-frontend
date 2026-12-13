// The data the frontend works with. The API layer (services/) returns these shapes,
// whatever the backend's own JSON looks like: services/mappers.ts turns server responses into them.

export interface PocketActivity {
  id: string
  type: 'opening' | 'allocation' | 'withdrawal'
  amount: number // pesos, always positive
  date: string // 'YYYY-MM-DD'
  to?: 'balance' | 'cashier' // withdrawals only
}

export interface Pocket {
  id: string
  name: string
  target: number // pesos
  saved: number // pesos
  lockUntil: string | null // 'YYYY-MM-DD'; no withdrawals before this date
  activity: PocketActivity[] // newest first
}

export interface Transaction {
  id: string
  category: 'cash-in' | 'cash-out' | 'transfers' | 'pockets'
  icon: 'in' | 'out' | 'transfer' | 'bank' | 'pocket'
  title: string
  detail?: string // shown after a bullet, e.g. "Partner Cashier"
  amount: number // pesos, always positive
  sign: '+' | '-' | '' // '' for moves between your own balance and pockets
  status: 'completed' | 'pending' | 'failed' | 'reversed' | 'cancelled' | 'expired'
  at: string // 'YYYY-MM-DDTHH:mm', local time
  reference?: string // slip code (cash-in / cash-out) or the ledger's reference number
  slip?: boolean // a cash-in / cash-out request slip, not a ledger entry
  expiresAt?: string // slips: 'YYYY-MM-DDTHH:mm', when the cashier stops accepting it
  note?: string // the sender's note (transfers)
  balanceAfter?: number // Main Balance right after a completed cash-in
  sourceId?: string // cash-out: 'main' or a pocket id
  fromMain?: boolean // counts toward the daily cap
  bankId?: string // bank transfers: the partner bank
  fee?: number // pesos taken on top of the amount (bank fee)
  peerName?: string // transfers: the other person's full name (when the server sends it)
  peerAccount?: string // transfers: the other person's 10-digit account number
}

export interface AppNotification {
  id: string
  group: 'money' | 'pockets'
  icon: 'received' | 'blocked' | 'goal'
  title: string
  body: string
  at: string
  read: boolean
}

export interface AuditLog {
  id: string
  kind: 'signed-in' | 'security' | 'warning'
  title: string
  ip: string
  at: string
}

export interface AccountData {
  accountNumber: string // 10 digits, from the server
  balance: number
  dailyCap: number | null // pesos, null = no cap
  profile: { email: string, requireMpin: boolean }
  pockets: Pocket[]
  transactions: Transaction[]
  notifications: AppNotification[]
  auditLogs: AuditLog[] // only admins can read the audit log, so customers get none
}

export interface Bank {
  id: string
  code: string
  name: string
  fee: number // pesos per transfer
  online: boolean
}

// Who is using the app. Customers have an account and pockets; cashiers process cash slips at
// the counter; admins can do what cashiers do (and run the admin tools later).
export type UserRole = 'customer' | 'cashier' | 'admin'

export interface SessionUser {
  name: string
  mobile: string // 10 digits, without +63
  role: UserRole
}

// A cash-in or cash-out slip as the cashier sees it at the counter
export interface CashierSlip {
  id: string
  reference: string // the 12-character code the customer shows
  type: 'cash-in' | 'cash-out'
  amount: number
  status: Transaction['status']
  createdAt: string // 'YYYY-MM-DDTHH:mm', local time
  expiresAt?: string
  customerName?: string // when the server includes it
  accountNumber?: string
  accountId?: string // the account's UUID (admins act on it)
  accountStatus?: AccountStatus
  pocketName?: string // a cash-out taken from a pocket
  note?: string // the cashier's note, once processed
}

// ---- Admin ----
export type AccountStatus = 'active' | 'frozen' | 'closed'

// A customer account the admin can act on. The backend has no "list accounts" route, so these
// come from cash slips (which carry the account) or from an account ID the admin types.
export interface AdminAccount {
  id: string // the account's UUID, used by PATCH /admin/accounts/{id}/status
  accountNumber?: string
  customerName?: string
  status?: AccountStatus // when the server includes it
}

// One line of the append-only audit log
export interface AuditEntry {
  id: string
  action: string // e.g. AUTH_LOCKOUT, ACCOUNT_STATUS_CHANGED
  entity?: string // e.g. account, partner_bank
  entityId?: string
  actor?: string // who did it: a name, or the user ID when that is all the server sends
  details?: string // extra facts, as one readable line
  ip?: string
  createdAt: string // 'YYYY-MM-DDTHH:mm', local time
}
export interface AuditPage { entries: AuditEntry[], page: number, hasMore: boolean, total?: number }
export interface AuditFilter { action?: string, entity?: string, from?: string, to?: string, page?: number }
