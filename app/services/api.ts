import type { AccountData, AccountStatus, AdminAccount, AuditFilter, AuditPage, Bank, CashierSlip, SessionUser } from '~/types/models'

// The one seam between the app and the Pocketly backend (NestJS, see BACKEND-INTEGRATION.md).
// Every store talks to the server only through this interface; services/httpApi.ts implements it
// and maps the server's JSON into the app's own shapes (types/models.ts).
// Rules the implementation keeps:
// - The MPIN goes only to the server, inside the one request that needs it. It is never stored.
// - 3 wrong MPINs in a row -> refuse for 30 s and say so with retryAfterSeconds.
// - Login failures use one generic message ("Incorrect mobile number or MPIN.").

export type ActionResult = { ok: true } | { ok: false, message: string }
export type CreateResult = { ok: true, id: string } | { ok: false, message: string }
export type ReferenceResult = { ok: true, reference: string } | { ok: false, message: string }

// A failure that may come with a wait (3 wrong MPINs, or the server's own lock)
export type LockableFailure = { ok: false, message: string, retryAfterSeconds?: number }
export type LoginResult = { ok: true, user: SessionUser } | LockableFailure
export type RegisterResult = { ok: true, user: SessionUser } | { ok: false, message: string }
// For actions that carry the MPIN: a wrong MPIN counts toward the lockout
export type MpinActionResult = { ok: true } | LockableFailure
export type MpinReferenceResult = { ok: true, reference: string } | LockableFailure
// The cashier's answer on a slip. slip is the slip after processing, when the server sends it back.
export type ProcessAction = 'approve' | 'reject'
export type ProcessResult = { ok: true, slip: CashierSlip | null } | { ok: false, message: string }

// What the server reports about the logged-in customer
export interface AccountSnapshot extends AccountData {
  spentToday: number // pesos counted toward today's cap
}

export interface CreatePocketInput { name: string, target: number, lockUntil: string | null, deposit: number }
export interface UpdatePocketInput { name?: string, target?: number, lockUntil?: string | null }
// Cash-out: over the counter (cashier slip) from Main Balance or a pocket,
// or a bank transfer from Main Balance to someone's account at a partner bank
export interface CashOutInput {
  sourceId: string // 'main' or a pocket id (cashier only)
  amount: number
  mpin?: string // needed when "Ask for MPIN" is on
  bank?: { bankId: string, accountNo: string, accountName: string }
}
export interface TransferInput { accountNumber: string, amount: number, note?: string, mpin?: string }
export interface RegisterInput { fullName: string, mobile: string, email: string, mpin: string }
export interface ProfileChanges { name?: string, email?: string }
export interface BankInput { name: string, code: string, fee: number, active: boolean }
export interface BankChanges { name?: string, fee?: number, active?: boolean }

export interface PocketlyApi {
  // ---- Session ----
  getSession(): Promise<SessionUser | null> // who is logged in (null when the session ended)
  login(mobile: string, mpin: string): Promise<LoginResult>
  logout(): Promise<void>
  register(input: RegisterInput): Promise<RegisterResult> // creates the account, then logs in
  changeMpin(currentMpin: string, newMpin: string): Promise<MpinActionResult>

  // ---- Reads ----
  getAccount(): Promise<AccountSnapshot>
  listBanks(): Promise<Bank[]>

  // ---- Pockets ----
  createPocket(input: CreatePocketInput): Promise<CreateResult>
  updatePocket(pocketId: string, changes: UpdatePocketInput): Promise<ActionResult>
  deletePocket(pocketId: string): Promise<ActionResult> // only an empty (₱0.00) pocket
  allocate(pocketId: string, amount: number): Promise<ActionResult>
  withdraw(pocketId: string, amount: number): Promise<ActionResult> // back to Main Balance

  // ---- Cash-in / cash-out / bank / transfer ----
  requestCashIn(amount: number): Promise<ReferenceResult>
  cancelCashIn(reference: string): Promise<ActionResult>
  requestCashOut(input: CashOutInput): Promise<MpinReferenceResult>
  cancelCashOut(reference: string): Promise<ActionResult>
  sendTransfer(input: TransferInput): Promise<MpinReferenceResult>

  // ---- Settings / profile ----
  changeDailyCap(cap: number | null): Promise<ActionResult>
  setProfile(changes: ProfileChanges): Promise<ActionResult>
  setRequireMpin(on: boolean): Promise<ActionResult>

  // ---- Notifications ----
  markNotificationRead(id: string): Promise<void>
  markAllNotificationsRead(): Promise<void>

  // ---- Cashier counter (cashier and admin roles) ----
  findSlip(reference: string): Promise<CashierSlip | null> // null: no slip with that code is visible
  listSlips(status?: 'pending'): Promise<CashierSlip[]> // newest first
  processSlip(reference: string, action: ProcessAction, note?: string): Promise<ProcessResult>

  // ---- Admin (admin role only; the server checks it again) ----
  listKnownAccounts(): Promise<AdminAccount[]> // accounts seen on recent cash slips
  setAccountStatus(accountId: string, status: AccountStatus): Promise<ActionResult>
  listAllBanks(): Promise<Bank[]> // active and inactive
  createBank(input: BankInput): Promise<CreateResult>
  updateBank(bankId: string, changes: BankChanges): Promise<ActionResult>
  listAuditLogs(filter: AuditFilter): Promise<AuditPage>
}

// Thrown (not returned) when the call itself failed, as opposed to a business "no":
// - 'session': not logged in any more (expired or missing token). The app goes back to Log in.
// - 'network': the server could not be reached, or answered with an error page (5xx).
export class ApiError extends Error {
  constructor(public kind: 'session' | 'network', message: string) {
    super(message)
    this.name = 'ApiError'
  }
}
export const NETWORK_MESSAGE = 'We could not reach Pocketly. Check your connection and try again.'
export const SESSION_MESSAGE = 'Your session ended. Please log in again.'
