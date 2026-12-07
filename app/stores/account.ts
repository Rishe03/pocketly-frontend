import { defineStore } from 'pinia'
import { useAuthStore } from '~/stores/auth'
import { seedAccount, type AccountData, type AppNotification, type Transaction } from '~/mocks/accounts'

const round2 = (n: number) => Math.round(n * 100) / 100
const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
const newestFirst = <T extends { at: string }>(list: T[]) => [...list].sort((a, b) => b.at.localeCompare(a.at))

type CreateResult = { ok: true, id: string } | { ok: false, message: string }
type ActionResult = { ok: true } | { ok: false, message: string }
type RequestResult = { ok: true, reference: string } | { ok: false, message: string }

// Each customer has their own balance, pockets and history, kept in memory only
// (a refresh resets them).
export const useAccountStore = defineStore('account', () => {
  const auth = useAuthStore()
  const accounts = ref<Record<string, AccountData>>({})

  const account = computed(() => {
    const mobile = auth.user?.mobile ?? ''
    return accounts.value[mobile] ?? seedAccount(mobile)
  })

  const balance = computed(() => account.value.balance)
  const pockets = computed(() => account.value.pockets)
  const totalSaved = computed(() => pockets.value.reduce((sum, p) => sum + p.saved, 0))
  const transactions = computed(() => newestFirst(account.value.transactions))
  const notifications = computed(() => newestFirst(account.value.notifications))
  const auditLogs = computed(() => newestFirst(account.value.auditLogs))
  const unreadCount = computed(() => account.value.notifications.filter(n => !n.read).length)

  // The first change copies the starting data into the store, then edits that copy
  function ensureAccount(): AccountData {
    const mobile = auth.user?.mobile ?? ''
    accounts.value[mobile] ??= seedAccount(mobile)
    return accounts.value[mobile]
  }

  function pushTransaction(acct: AccountData, tx: Omit<Transaction, 'id' | 'at'>) {
    acct.transactions.unshift({ id: newId('x'), at: nowISO(), ...tx })
  }

  function pushNotification(acct: AccountData, n: Omit<AppNotification, 'id' | 'at' | 'read'>) {
    acct.notifications.unshift({ id: newId('n'), at: nowISO(), read: false, ...n })
  }

  // History entry for money moving from Main Balance into a pocket, plus the goal alert
  function recordDeposit(acct: AccountData, name: string, amount: number, saved: number, target: number) {
    pushTransaction(acct, {
      category: 'pockets',
      icon: 'pocket',
      title: 'Pocket deposit',
      detail: name,
      amount: round2(amount),
      sign: '',
      status: 'completed'
    })
    if (saved >= target) {
      pushNotification(acct, {
        group: 'pockets',
        icon: 'goal',
        title: 'Goal reached',
        body: `Your ${name} pocket reached its ${formatPesoExact(target)} goal.`
      })
    }
  }

  function getPocket(id: string) {
    return pockets.value.find(p => p.id === id)
  }

  function hasPocketNamed(name: string) {
    const wanted = name.trim().toLowerCase()
    return pockets.value.some(p => p.name.trim().toLowerCase() === wanted)
  }

  function createPocket(input: {
    name: string
    target: number
    lockUntil: string | null
    deposit: number
  }): CreateResult {
    const acct = ensureAccount()
    const name = input.name.trim().replace(/\s+/g, ' ')

    if (hasPocketNamed(name)) {
      return {
        ok: false,
        message: `You already have a pocket named “${name}”. Pocket names must be different. Try a new name.`
      }
    }
    if (input.deposit > acct.balance) {
      return { ok: false, message: 'Your Main Balance is not enough for that deposit.' }
    }

    const id = newId('p')
    const target = round2(input.target)
    const deposit = round2(input.deposit)
    acct.pockets.push({
      id,
      name,
      target,
      saved: deposit,
      lockUntil: input.lockUntil,
      activity: [{ id: newId('a'), type: 'opening', amount: deposit, date: todayISO() }]
    })
    acct.balance = round2(acct.balance - deposit)
    if (deposit > 0) recordDeposit(acct, name, deposit, deposit, target)
    return { ok: true, id }
  }

  // Main Balance to a pocket
  function allocate(pocketId: string, amount: number): ActionResult {
    const acct = ensureAccount()
    const pocket = acct.pockets.find(p => p.id === pocketId)
    if (!pocket) return { ok: false, message: 'That pocket could not be found.' }
    if (!(amount > 0)) return { ok: false, message: 'Enter an amount to move.' }
    if (amount > acct.balance) return { ok: false, message: 'Your Main Balance is not enough for that.' }
    if (amount > round2(pocket.target - pocket.saved)) {
      return { ok: false, message: 'That is more than this pocket needs to reach its goal.' }
    }

    pocket.saved = round2(pocket.saved + amount)
    acct.balance = round2(acct.balance - amount)
    pocket.activity.unshift({ id: newId('a'), type: 'allocation', amount: round2(amount), date: todayISO() })
    recordDeposit(acct, pocket.name, amount, pocket.saved, pocket.target)
    return { ok: true }
  }

  // Pocket to Main Balance, or out as cash. Refused while the pocket is locked.
  function withdraw(pocketId: string, amount: number, to: 'balance' | 'cashier'): ActionResult {
    const acct = ensureAccount()
    const pocket = acct.pockets.find(p => p.id === pocketId)
    if (!pocket) return { ok: false, message: 'That pocket could not be found.' }
    if (isPocketLocked(pocket)) {
      return { ok: false, message: `This pocket is locked until ${formatLongDate(pocket.lockUntil!)}.` }
    }
    if (!(amount > 0)) return { ok: false, message: 'Enter an amount to withdraw.' }
    if (amount > pocket.saved) return { ok: false, message: 'You cannot withdraw more than is in this pocket.' }

    pocket.saved = round2(pocket.saved - amount)
    if (to === 'balance') acct.balance = round2(acct.balance + amount)
    pocket.activity.unshift({
      id: newId('a'),
      type: 'withdrawal',
      amount: round2(amount),
      date: todayISO(),
      to
    })
    pushTransaction(
      acct,
      to === 'balance'
        ? { category: 'pockets', icon: 'pocket', title: 'Pocket withdrawal', detail: pocket.name, amount: round2(amount), sign: '', status: 'completed' }
        : { category: 'cash-out', icon: 'out', title: 'Cash-out', detail: `${pocket.name} Pocket`, amount: round2(amount), sign: '-', status: 'completed' }
    )
    return { ok: true }
  }

  // Cash-in: a request that waits for the cashier, then is confirmed, rejected or cancelled
  function getRequest(reference: string) {
    return account.value.transactions.find(t => t.reference === reference && t.category === 'cash-in')
  }

  function requestCashIn(amount: number): RequestResult {
    if (!(amount >= CASH_IN_MIN) || amount > CASH_IN_MAX) {
      return { ok: false, message: `Enter an amount from ${formatPesoTrim(CASH_IN_MIN)} to ${formatPesoTrim(CASH_IN_MAX)}.` }
    }
    const acct = ensureAccount()
    const mobile = auth.user?.mobile ?? ''
    const makeReference = () => `PKT-${Math.floor(1000 + Math.random() * 9000)}-${mobile.slice(-4)}`
    let reference = makeReference()
    while (acct.transactions.some(t => t.reference === reference)) reference = makeReference()

    pushTransaction(acct, {
      category: 'cash-in',
      icon: 'in',
      title: 'Cash-in',
      detail: 'Partner Cashier',
      amount: round2(amount),
      sign: '+',
      status: 'pending',
      reference,
      mobile
    })
    return { ok: true, reference }
  }

  // Stands in for the partner cashier (there is no backend)
  function resolveCashIn(reference: string, outcome: 'confirm' | 'reject'): ActionResult {
    const acct = ensureAccount()
    const tx = acct.transactions.find(t => t.reference === reference && t.category === 'cash-in')
    if (!tx) return { ok: false, message: 'That request could not be found.' }
    if (tx.status !== 'pending') return { ok: false, message: 'This request is already closed.' }

    if (outcome === 'confirm') {
      acct.balance = round2(acct.balance + tx.amount)
      tx.status = 'completed'
      tx.balanceAfter = acct.balance
      pushNotification(acct, {
        group: 'money',
        icon: 'received',
        title: 'Cash-in received',
        body: `You cashed in ${formatPesoExact(tx.amount)}. It is now in your Main Balance.`
      })
    } else {
      tx.status = 'failed'
      pushNotification(acct, {
        group: 'money',
        icon: 'blocked',
        title: 'Cash-in rejected',
        body: `The cashier could not process your ${formatPesoExact(tx.amount)} request. No money was added.`
      })
    }
    return { ok: true }
  }

  function cancelCashIn(reference: string): ActionResult {
    const acct = ensureAccount()
    const tx = acct.transactions.find(t => t.reference === reference && t.category === 'cash-in')
    if (!tx || tx.status !== 'pending') return { ok: false, message: 'This request is already closed.' }
    tx.status = 'cancelled'
    return { ok: true }
  }

  function markNotificationRead(id: string) {
    const n = ensureAccount().notifications.find(item => item.id === id)
    if (n) n.read = true
  }

  function markAllNotificationsRead() {
    ensureAccount().notifications.forEach((n) => {
      n.read = true
    })
  }

  return {
    balance,
    pockets,
    totalSaved,
    transactions,
    notifications,
    auditLogs,
    unreadCount,
    getPocket,
    hasPocketNamed,
    createPocket,
    allocate,
    withdraw,
    getRequest,
    requestCashIn,
    resolveCashIn,
    cancelCashIn,
    markNotificationRead,
    markAllNotificationsRead
  }
})
