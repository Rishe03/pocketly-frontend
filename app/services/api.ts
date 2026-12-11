import type { AccountData } from '~/mocks/accounts'

// The seam between the stores and "the server" (handoff 3.11).
// Today the only implementation is mockApi (in-memory). A future httpApi implements the same
// actions against the REST endpoints; because a network call is async, the stores' actions will
// become async at that point (results already use the { ok, message } shape the server will return).

export type ActionResult = { ok: true } | { ok: false, message: string }
export type CreateResult = { ok: true, id: string } | { ok: false, message: string }
export type ReferenceResult = { ok: true, reference: string } | { ok: false, message: string }

export interface SessionUserInfo { name: string, mobile: string, role: 'user' | 'admin' }

export interface CreatePocketInput { name: string, target: number, lockUntil: string | null, deposit: number }
export interface UpdatePocketInput { name?: string, target?: number, lockUntil?: string | null }
export interface CashOutInput { sourceId: string, amount: number, bankId?: string }

export interface PocketlyApi {
  // Reads (GET /api/account and friends): the customer's data as the server has it
  getAccount(mobile: string): AccountData
  spentToday(mobile: string): number

  // Audit trail for sign-ins (a real server writes this itself inside POST /api/auth/login)
  recordSignIn(mobile: string, ok: boolean): void

  // Pockets
  createPocket(input: CreatePocketInput): CreateResult
  updatePocket(pocketId: string, changes: UpdatePocketInput): ActionResult
  allocate(pocketId: string, amount: number): ActionResult
  withdraw(pocketId: string, amount: number, to: 'balance' | 'cashier'): ActionResult

  // Cash-in / cash-out / bank / transfer
  requestCashIn(amount: number): ReferenceResult
  resolveCashIn(reference: string, outcome: 'confirm' | 'reject'): ActionResult
  cancelCashIn(reference: string): ActionResult
  requestCashOut(input: CashOutInput): ReferenceResult
  resolveCashOut(reference: string, outcome: 'confirm' | 'reject'): ActionResult
  cancelCashOut(reference: string): ActionResult
  sendTransfer(toMobile: string, amount: number): ReferenceResult

  // Settings / profile
  setDailyCap(cap: number | null): void
  changeDailyCap(cap: number | null): void
  setProfile(partial: Partial<AccountData['profile']>): void
  setRequireMpin(on: boolean): void
  recordMpinChanged(mobile: string): void
  closeAccount(): void

  // Notifications
  markNotificationRead(id: string): void
  markAllNotificationsRead(): void
}
