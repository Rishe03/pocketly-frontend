import type { Ref } from 'vue'
import { seedAccount, type AccountData, type AppNotification, type AuditLog, type Transaction } from '~/mocks/accounts'
import { findBank } from '~/mocks/banks'
import { findMockUserByMobile, removeMockUser } from '~/mocks/users'
import type { PocketlyApi, ActionResult, CreateResult, ReferenceResult, SessionUserInfo } from '~/services/api'
import { formatPesoExact } from '~/utils/amount'
import { formatLongDate, nowISO, todayISO } from '~/utils/dates'
import { formatPesoTrim } from '~/utils/formatPesoTrim'
import {
  CASH_IN_MAX, CASH_IN_MIN, CASH_OUT_MAX, CASH_OUT_MIN,
  POCKET_NAME_MAX, POCKET_TARGET_MAX, POCKET_TARGET_MIN, TRANSFER_MAX, TRANSFER_MIN
} from '~/utils/limits'
import { shortName } from '~/utils/names'
import { POCKET_NAME_PATTERN, cleanPocketName, isPocketLocked } from '~/utils/pockets'

// In-memory "server": all business rules for money, pockets and settings (moved here from
// stores/account.ts unchanged, so the store only caches and exposes state).
// Each customer's data lives in db.accounts[mobile], copied from the seed on first change.

const IP = '192.168.254.100'
const round2 = (n: number) => Math.round(n * 100) / 100
const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
const fail = (message: string) => ({ ok: false as const, message })
const part = () => Math.floor(1000 + Math.random() * 9000)

export interface MockDb {
  accounts: Ref<Record<string, AccountData>>
  session: () => SessionUserInfo | null
}

export function createMockApi(db: MockDb): PocketlyApi {
  const me = () => db.session()?.mobile ?? ''

  const getAccount = (mobile: string) => db.accounts.value[mobile] ?? seedAccount(mobile)

  // The first change copies the starting data into state, then edits that copy
  function ensure(mobile = me()): AccountData {
    db.accounts.value[mobile] ??= seedAccount(mobile)
    return db.accounts.value[mobile]
  }

  // Money that left (or is about to leave) Main Balance today counts toward the cap (amount + fee)
  const spentOf = (acct: AccountData) =>
    acct.transactions
      .filter(t => t.fromMain && (t.status === 'pending' || t.status === 'completed') && t.at.slice(0, 10) === todayISO())
      .reduce((sum, t) => round2(sum + t.amount + (t.fee ?? 0)), 0)

  function pushTransaction(acct: AccountData, tx: Omit<Transaction, 'id' | 'at'>) {
    acct.transactions.unshift({ id: newId('x'), at: nowISO(), ...tx })
  }
  function pushNotification(acct: AccountData, n: Omit<AppNotification, 'id' | 'at' | 'read'>) {
    acct.notifications.unshift({ id: newId('n'), at: nowISO(), read: false, ...n })
  }
  function logAudit(acct: AccountData, title: string, kind: AuditLog['kind'] = 'security') {
    acct.auditLogs.unshift({ id: newId('au'), kind, title, ip: IP, at: nowISO() })
  }
  const goalReached = (acct: AccountData, name: string, target: number) =>
    pushNotification(acct, { group: 'pockets', icon: 'goal', title: 'Goal reached', body: `Your ${name} pocket reached its ${formatPesoExact(target)} goal.` })

  // History entry for money moving from Main Balance into a pocket, plus the goal alert
  function recordDeposit(acct: AccountData, name: string, amount: number, saved: number, target: number) {
    pushTransaction(acct, { category: 'pockets', icon: 'pocket', title: 'Pocket deposit', detail: name, amount: round2(amount), sign: '', status: 'completed' })
    if (saved >= target) goalReached(acct, name, target)
  }

  // Shared by cash-out/bank and transfers: refuse what is over today's cap
  function capError(acct: AccountData, total: number): string | null {
    const cap = acct.dailyCap
    if (cap === null) return null
    const left = Math.max(0, round2(cap - spentOf(acct)))
    return total > left ? `This is over your ${formatPesoTrim(cap)} daily cap. You can spend ${formatPesoExact(left)} more today.` : null
  }
  // ...and warn at 80% / 100% after it goes through. `spentBefore` is today's spending before this one.
  function capNotifications(acct: AccountData, spentBefore: number, total: number) {
    const cap = acct.dailyCap
    if (cap === null) return
    const used = (spentBefore + total) / cap
    if (used >= 1) {
      pushNotification(acct, { group: 'money', icon: 'blocked', title: 'Daily cap reached', body: `You have reached your ${formatPesoExact(cap)} daily cap. Spending is blocked until 12:00 AM.` })
    } else if (used >= 0.8) {
      pushNotification(acct, { group: 'money', icon: 'blocked', title: 'Almost at your daily cap', body: `You have used ${Math.round(used * 100)}% of today’s ${formatPesoExact(cap)} cap.` })
    }
  }

  const uniqueReference = (acct: AccountData, make: () => string) => {
    let reference = make()
    while (acct.transactions.some(t => t.reference === reference)) reference = make()
    return reference
  }
  const isOutRequest = (t: Transaction) => t.sourceId !== undefined

  return {
    getAccount,
    spentToday: mobile => spentOf(getAccount(mobile)),

    recordSignIn(mobile, ok) {
      if (!findMockUserByMobile(mobile)) return // unknown numbers get no account
      const acct = ensure(mobile)
      if (ok) logAudit(acct, 'Signed in', 'signed-in')
      else logAudit(acct, 'Failed MPIN attempt', 'warning')
    },

    // ---- Pockets ----
    createPocket(input): CreateResult {
      const acct = ensure()
      const name = cleanPocketName(input.name)
      if (acct.pockets.some(p => p.name.trim().toLowerCase() === name.toLowerCase())) {
        return fail(`You already have a pocket named “${name}”. Pocket names must be different. Try a new name.`)
      }
      if (input.deposit > acct.balance) return fail('Your Main Balance is not enough for that deposit.')

      const id = newId('p')
      const target = round2(input.target)
      const deposit = round2(input.deposit)
      acct.pockets.push({ id, name, target, saved: deposit, lockUntil: input.lockUntil, activity: [{ id: newId('a'), type: 'opening', amount: deposit, date: todayISO() }] })
      acct.balance = round2(acct.balance - deposit)
      if (deposit > 0) recordDeposit(acct, name, deposit, deposit, target)
      return { ok: true, id }
    },

    // Rename, change the target, move or remove the lock date.
    // Rules: unique name (2-24 chars), target within limits and not below what is saved,
    // lock date after today, and while locked the date can only move later (not earlier, not off).
    updatePocket(pocketId, changes): ActionResult {
      const acct = ensure()
      const pocket = acct.pockets.find(p => p.id === pocketId)
      if (!pocket) return fail('That pocket could not be found.')

      const name = changes.name === undefined ? pocket.name : cleanPocketName(changes.name)
      const target = changes.target === undefined ? pocket.target : round2(changes.target)
      const lockUntil = changes.lockUntil === undefined ? pocket.lockUntil : changes.lockUntil

      if (name.length < 2 || name.length > POCKET_NAME_MAX || !POCKET_NAME_PATTERN.test(name)) {
        return fail(`Use 2 to ${POCKET_NAME_MAX} letters or numbers for the name.`)
      }
      if (acct.pockets.some(p => p.id !== pocket.id && p.name.trim().toLowerCase() === name.toLowerCase())) {
        return fail(`You already have a pocket named “${name}”. Pocket names must be different. Try a new name.`)
      }
      if (!(target >= POCKET_TARGET_MIN && target <= POCKET_TARGET_MAX)) {
        return fail(`Enter a target from ${formatPesoTrim(POCKET_TARGET_MIN)} to ${formatPesoTrim(POCKET_TARGET_MAX)}.`)
      }
      if (target < pocket.saved) return fail(`The target cannot be less than the ${formatPesoExact(pocket.saved)} already saved.`)
      if (lockUntil !== pocket.lockUntil) {
        if (isPocketLocked(pocket) && (lockUntil === null || lockUntil < pocket.lockUntil!)) {
          return fail(`This pocket is locked until ${formatLongDate(pocket.lockUntil!)}. You can move the date later, but not earlier or off.`)
        }
        if (lockUntil !== null && lockUntil <= todayISO()) return fail('Pick a lock date after today.')
      }

      const notes: string[] = []
      if (name !== pocket.name) notes.push(`renamed to “${name}”`)
      if (target !== pocket.target) notes.push(`target ${formatPesoTrim(target)}`)
      if (lockUntil !== pocket.lockUntil) notes.push(lockUntil ? `locked until ${formatLongDate(lockUntil)}` : 'lock removed')
      if (notes.length === 0) return { ok: true }

      const oldName = pocket.name
      const wasComplete = pocket.saved >= pocket.target
      pocket.name = name
      pocket.target = target
      pocket.lockUntil = lockUntil
      logAudit(acct, `Pocket “${oldName}” edited: ${notes.join(', ')}`)
      if (!wasComplete && pocket.saved >= pocket.target) goalReached(acct, pocket.name, pocket.target)
      return { ok: true }
    },

    // Main Balance to a pocket
    allocate(pocketId, amount): ActionResult {
      const acct = ensure()
      const pocket = acct.pockets.find(p => p.id === pocketId)
      if (!pocket) return fail('That pocket could not be found.')
      if (!(amount > 0)) return fail('Enter an amount to move.')
      if (amount > acct.balance) return fail('Your Main Balance is not enough for that.')
      if (amount > round2(pocket.target - pocket.saved)) return fail('That is more than this pocket needs to reach its goal.')

      pocket.saved = round2(pocket.saved + amount)
      acct.balance = round2(acct.balance - amount)
      pocket.activity.unshift({ id: newId('a'), type: 'allocation', amount: round2(amount), date: todayISO() })
      recordDeposit(acct, pocket.name, amount, pocket.saved, pocket.target)
      return { ok: true }
    },

    // Pocket to Main Balance, or out as cash. Refused while the pocket is locked.
    withdraw(pocketId, amount, to): ActionResult {
      const acct = ensure()
      const pocket = acct.pockets.find(p => p.id === pocketId)
      if (!pocket) return fail('That pocket could not be found.')
      if (isPocketLocked(pocket)) return fail(`This pocket is locked until ${formatLongDate(pocket.lockUntil!)}.`)
      if (!(amount > 0)) return fail('Enter an amount to withdraw.')
      if (amount > pocket.saved) return fail('You cannot withdraw more than is in this pocket.')

      pocket.saved = round2(pocket.saved - amount)
      if (to === 'balance') acct.balance = round2(acct.balance + amount)
      pocket.activity.unshift({ id: newId('a'), type: 'withdrawal', amount: round2(amount), date: todayISO(), to })
      pushTransaction(acct, to === 'balance'
        ? { category: 'pockets', icon: 'pocket', title: 'Pocket withdrawal', detail: pocket.name, amount: round2(amount), sign: '', status: 'completed' }
        : { category: 'cash-out', icon: 'out', title: 'Cash-out', detail: `${pocket.name} Pocket`, amount: round2(amount), sign: '-', status: 'completed' })
      return { ok: true }
    },

    // ---- Cash-in: a request that waits for the cashier, then is confirmed, rejected or cancelled ----
    requestCashIn(amount): ReferenceResult {
      if (!(amount >= CASH_IN_MIN) || amount > CASH_IN_MAX) {
        return fail(`Enter an amount from ${formatPesoTrim(CASH_IN_MIN)} to ${formatPesoTrim(CASH_IN_MAX)}.`)
      }
      const acct = ensure()
      const mobile = me()
      const reference = uniqueReference(acct, () => `PKT-${part()}-${mobile.slice(-4)}`)
      pushTransaction(acct, { category: 'cash-in', icon: 'in', title: 'Cash-in', detail: 'Partner Cashier', amount: round2(amount), sign: '+', status: 'pending', reference, mobile })
      return { ok: true, reference }
    },

    // Stands in for the partner cashier (there is no backend)
    resolveCashIn(reference, outcome): ActionResult {
      const acct = ensure()
      const tx = acct.transactions.find(t => t.reference === reference && t.category === 'cash-in')
      if (!tx) return fail('That request could not be found.')
      if (tx.status !== 'pending') return fail('This request is already closed.')
      if (outcome === 'confirm') {
        acct.balance = round2(acct.balance + tx.amount)
        tx.status = 'completed'
        tx.balanceAfter = acct.balance
        pushNotification(acct, { group: 'money', icon: 'received', title: 'Cash-in received', body: `You cashed in ${formatPesoExact(tx.amount)}. It is now in your Main Balance.` })
      } else {
        tx.status = 'failed'
        pushNotification(acct, { group: 'money', icon: 'blocked', title: 'Cash-in rejected', body: `The cashier could not process your ${formatPesoExact(tx.amount)} request. No money was added.` })
      }
      return { ok: true }
    },

    cancelCashIn(reference): ActionResult {
      const acct = ensure()
      const tx = acct.transactions.find(t => t.reference === reference && t.category === 'cash-in')
      if (!tx || tx.status !== 'pending') return fail('This request is already closed.')
      tx.status = 'cancelled'
      return { ok: true }
    },

    // ---- Cash-out and bank transfer: a request; money moves only when the cashier/bank confirms ----
    requestCashOut(input): ReferenceResult {
      const acct = ensure()
      const amount = round2(input.amount)
      const bank = input.bankId ? findBank(input.bankId) : undefined
      const fee = bank?.fee ?? 0
      const total = round2(amount + fee)
      const fromMain = input.sourceId === 'main'
      const pocket = fromMain ? undefined : acct.pockets.find(p => p.id === input.sourceId)

      if (input.bankId && !bank) return fail('That bank could not be found.')
      if (bank && !bank.online) return fail(`${bank.name} is offline right now. Try another bank.`)
      if (!fromMain && !pocket) return fail('That source could not be found.')
      if (pocket && isPocketLocked(pocket)) return fail(`${pocket.name} is locked until ${formatLongDate(pocket.lockUntil!)}.`)
      if (amount < CASH_OUT_MIN || amount > CASH_OUT_MAX) {
        return fail(`Enter an amount from ${formatPesoTrim(CASH_OUT_MIN)} to ${formatPesoTrim(CASH_OUT_MAX)}.`)
      }
      const available = pocket ? pocket.saved : acct.balance
      if (total > available) {
        return fail(fee > 0
          ? `You need ${formatPesoExact(total)} with the ${formatPesoExact(fee)} fee, but only have ${formatPesoExact(available)} available.`
          : `You only have ${formatPesoExact(available)} available.`)
      }
      const spentBefore = spentOf(acct)
      if (fromMain) {
        const over = capError(acct, total)
        if (over) return fail(over)
      }

      const prefix = bank ? 'PKB' : 'PKO'
      const reference = uniqueReference(acct, () => `${prefix}-${part()}-${part()}`)
      pushTransaction(acct, {
        category: bank ? 'transfers' : 'cash-out',
        icon: bank ? 'bank' : 'out',
        title: bank ? 'Bank transfer' : 'Cash-out',
        detail: bank ? bank.name : pocket ? `${pocket.name} Pocket` : 'Partner Cashier',
        amount, fee, sign: '-', status: 'pending', reference,
        sourceId: input.sourceId, bankId: input.bankId, fromMain, mobile: me()
      })
      if (fromMain) capNotifications(acct, spentBefore, total)
      return { ok: true, reference }
    },

    // Stands in for the partner cashier or bank (there is no backend)
    resolveCashOut(reference, outcome): ActionResult {
      const acct = ensure()
      const tx = acct.transactions.find(t => t.reference === reference && isOutRequest(t))
      if (!tx) return fail('That request could not be found.')
      if (tx.status !== 'pending') return fail('This request is already closed.')
      if (outcome === 'reject') {
        tx.status = 'failed'
        return { ok: true }
      }
      const total = round2(tx.amount + (tx.fee ?? 0))
      if (tx.sourceId === 'main') {
        if (total > acct.balance) return fail('Main Balance is not enough for this request.')
        acct.balance = round2(acct.balance - total)
        tx.balanceAfter = acct.balance
      } else {
        const pocket = acct.pockets.find(p => p.id === tx.sourceId)
        if (!pocket || total > pocket.saved) return fail('That pocket does not have enough money.')
        pocket.saved = round2(pocket.saved - total)
        pocket.activity.unshift({ id: newId('a'), type: 'withdrawal', amount: total, date: todayISO(), to: 'cashier' })
        tx.balanceAfter = pocket.saved
      }
      tx.status = 'completed'
      return { ok: true }
    },

    cancelCashOut(reference): ActionResult {
      const acct = ensure()
      const tx = acct.transactions.find(t => t.reference === reference && isOutRequest(t))
      if (!tx || tx.status !== 'pending') return fail('This request is already closed.')
      tx.status = 'cancelled'
      return { ok: true }
    },

    // ---- Transfers between Pocketly users: instant, free, Main Balance only, counts toward the cap ----
    sendTransfer(toMobile, amount): ReferenceResult {
      const sender = db.session()
      if (!sender) return fail('Please log in again.')
      const recipient = findMockUserByMobile(toMobile)
      if (!recipient || recipient.role !== 'user') return fail('We could not find a Pocketly account with that number.')
      if (recipient.mobile === sender.mobile) return fail('You cannot send money to yourself.')

      const sent = round2(amount)
      if (sent < TRANSFER_MIN || sent > TRANSFER_MAX) {
        return fail(`Enter an amount from ${formatPesoTrim(TRANSFER_MIN)} to ${formatPesoTrim(TRANSFER_MAX)}.`)
      }
      const acct = ensure()
      if (sent > acct.balance) return fail(`You only have ${formatPesoExact(acct.balance)} available.`)
      const spentBefore = spentOf(acct)
      const over = capError(acct, sent)
      if (over) return fail(over)

      const reference = uniqueReference(acct, () => `PKS-${part()}-${part()}`)
      acct.balance = round2(acct.balance - sent)
      pushTransaction(acct, {
        category: 'transfers', icon: 'transfer', title: `To ${shortName(recipient.name)}`, amount: sent, sign: '-', status: 'completed',
        reference, fromMain: true, peerName: recipient.name, peerMobile: recipient.mobile, balanceAfter: acct.balance, mobile: sender.mobile
      })
      capNotifications(acct, spentBefore, sent)

      // Recipient (their account is created here if they have not been opened yet)
      const other = ensure(recipient.mobile)
      other.balance = round2(other.balance + sent)
      pushTransaction(other, { category: 'transfers', icon: 'transfer', title: `From ${shortName(sender.name)}`, amount: sent, sign: '+', status: 'completed', peerName: sender.name, peerMobile: sender.mobile })
      pushNotification(other, { group: 'money', icon: 'received', title: 'You received money', body: `You received ${formatPesoExact(sent)} from ${shortName(sender.name)}. It is now in your Main Balance.` })
      return { ok: true, reference }
    },

    // ---- Settings / profile ----
    setDailyCap(cap) {
      ensure().dailyCap = cap // no audit log (used at sign-up)
    },
    changeDailyCap(cap) {
      const acct = ensure()
      acct.dailyCap = cap
      logAudit(acct, cap === null ? 'Daily cap turned off' : `Daily cap changed to ${formatPesoTrim(cap)}`)
    },
    setProfile(partial) {
      const acct = ensure()
      acct.profile = { ...acct.profile, ...partial }
    },
    setRequireMpin(on) {
      const acct = ensure()
      acct.profile.requireMpin = on
      logAudit(acct, `MPIN required for withdrawals: ${on ? 'on' : 'off'}`)
    },
    // Called after an MPIN change or reset. Works while logged out too (Forgot MPIN).
    recordMpinChanged(mobile) {
      const acct = ensure(mobile)
      acct.profile.mpinUpdated = todayISO()
      logAudit(acct, 'MPIN changed')
    },
    // Removes this customer's data and their login. The caller logs out afterwards.
    closeAccount() {
      const mobile = me()
      removeMockUser(mobile)
      // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
      delete db.accounts.value[mobile]
    },

    markNotificationRead(id) {
      const n = ensure().notifications.find(item => item.id === id)
      if (n) n.read = true
    },
    markAllNotificationsRead() {
      ensure().notifications.forEach((n) => {
        n.read = true
      })
    }
  }
}
