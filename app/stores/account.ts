import { defineStore } from 'pinia'
import { useAuthStore } from '~/stores/auth'
import { useApi } from '~/services'
import {
  ApiError, NETWORK_MESSAGE,
  type AccountSnapshot, type CashOutInput, type CreatePocketInput,
  type ProfileChanges, type TransferInput, type UpdatePocketInput
} from '~/services/api'
import type { AccountStanding, AppNotification, Bank } from '~/types/models'
import { statusInMessage } from '~/services/mappers'

const round2 = (n: number) => Math.round(n * 100) / 100
const newestFirst = <T extends { at: string }>(list: T[]) => [...list].sort((a, b) => b.at.localeCompare(a.at))

const EMPTY: AccountSnapshot = {
  accountNumber: '',
  status: 'active',
  frozenUntil: null,
  balance: 0,
  dailyCap: null,
  profile: { email: '', requireMpin: true },
  pockets: [],
  transactions: [],
  notifications: [],
  auditLogs: [],
  spentToday: 0
}

type Failure = { ok: false, message: string }

// The logged-in customer's data, as last read from the server (services/).
// Pages read the getters below; every change goes to the server first, then the data is
// read again, so what the app shows is always what the server has.
export const useAccountStore = defineStore('account', () => {
  const api = useApi()
  const data = ref<AccountSnapshot | null>(null)
  const banks = ref<Bank[]>([])
  // Frozen / closed: the last status the server reported, and when it was read
  const standing = ref<AccountStanding | null>(null)
  const standingAt = ref(0)

  const loaded = computed(() => data.value !== null)
  const account = computed(() => data.value ?? EMPTY)

  const accountNumber = computed(() => account.value.accountNumber)
  const balance = computed(() => account.value.balance)
  const pockets = computed(() => account.value.pockets)
  const totalSaved = computed(() => round2(pockets.value.reduce((sum, p) => sum + p.saved, 0)))
  // History: ledger entries plus slips still waiting (a slip the cashier completed is already in the ledger)
  const transactions = computed(() =>
    newestFirst(account.value.transactions.filter(t => !(t.slip && t.status === 'completed'))))
  const notifications = computed(() => newestFirst(account.value.notifications))
  const auditLogs = computed(() => newestFirst(account.value.auditLogs))
  const unreadCount = computed(() => account.value.notifications.filter(n => !n.read).length)
  const dailyCap = computed(() => account.value.dailyCap)
  // Money that left (or is about to leave) Main Balance today counts toward the cap (amount + fee)
  const spentToday = computed(() => account.value.spentToday)
  const capLeft = computed(() => (dailyCap.value === null ? null : Math.max(0, round2(dailyCap.value - spentToday.value))))
  const profile = computed(() => account.value.profile)
  const requireMpin = computed(() => account.value.profile.requireMpin)
  const status = computed(() => standing.value?.status ?? account.value.status)
  const frozenUntil = computed(() => standing.value?.frozenUntil ?? account.value.frozenUntil)
  const blocked = computed(() => status.value !== 'active')

  // ---- Loading ----
  // Throws ApiError; the route middleware turns that into "log in again" or the error page
  async function load() {
    const [snapshot, bankList] = await Promise.all([
      api.getAccount(),
      banks.value.length ? Promise.resolve(banks.value) : api.listBanks()
    ])
    data.value = snapshot
    banks.value = bankList
    noteStanding(snapshot)
  }
  async function refresh() {
    try {
      data.value = await api.getAccount()
      noteStanding(data.value)
    } catch (e) {
      await handleFailure(e)
    }
  }
  function clear() {
    data.value = null
    standing.value = null
    standingAt.value = 0
  }

  function noteStanding(s: AccountStanding) {
    standing.value = { status: s.status, frozenUntil: s.frozenUntil }
    standingAt.value = Date.now()
  }
  // Asks the server again when the last answer is older than maxAgeMs (route changes and the
  // status screen use this, so an admin's freeze reaches the customer within seconds).
  // Network trouble keeps the last known status; a lost session goes to Log in.
  async function checkStatus(maxAgeMs = 0) {
    if (standing.value && Date.now() - standingAt.value < maxAgeMs) return standing.value
    try {
      noteStanding(await api.getAccountStatus())
    } catch (e) {
      await handleFailure(e)
    }
    return standing.value
  }
  // An action the server refused because of the account's status: re-read it and show the status screen
  async function onRefusal(message: string) {
    const named = statusInMessage(message)
    if (!named) return
    standing.value = { status: named, frozenUntil: standing.value?.frozenUntil ?? null }
    standingAt.value = 0 // read the details (freeze end) on the status screen
    await navigateTo('/account-status', { replace: true })
  }

  // A lost session sends the customer to Log in; other API failures are reported by the caller
  async function handleFailure(e: unknown) {
    if (!(e instanceof ApiError)) throw e
    if (e.kind === 'session') await useAuthStore().logout('expired')
  }
  const failureMessage = (e: unknown) => (e instanceof ApiError && e.kind === 'session' ? e.message : NETWORK_MESSAGE)

  // Runs one change on the server, then reads the account again.
  // Network trouble comes back as { ok: false } so every form can show it.
  async function change<T extends { ok: boolean }>(run: () => Promise<T>): Promise<T | Failure> {
    try {
      const result = await run()
      if (result.ok) await refresh()
      else if ('message' in result && typeof result.message === 'string') await onRefusal(result.message)
      return result
    } catch (e) {
      await handleFailure(e)
      return { ok: false, message: failureMessage(e) }
    }
  }
  // For changes with nothing to report back (marking notifications read)
  async function quietly(run: () => Promise<void>) {
    try {
      await run()
      await refresh()
    } catch (e) {
      await handleFailure(e)
    }
  }

  function markLocally(which: (n: AppNotification) => boolean) {
    if (!data.value) return
    data.value = { ...data.value, notifications: data.value.notifications.map(n => (which(n) ? { ...n, read: true } : n)) }
  }

  // ---- Lookups (read from the loaded data) ----
  const getPocket = (id: string) => pockets.value.find(p => p.id === id)
  function hasPocketNamed(name: string) {
    const wanted = name.trim().toLowerCase()
    return pockets.value.some(p => p.name.trim().toLowerCase() === wanted)
  }
  const all = () => account.value.transactions
  const getRequest = (reference: string) => all().find(t => t.reference === reference && t.slip && t.category === 'cash-in')
  // A cashier slip, or a bank transfer (straight from the ledger)
  const getCashOut = (reference: string) =>
    all().find(t => t.reference === reference && t.category === 'cash-out' && (t.slip || t.icon === 'bank'))
  const getTransfer = (reference: string) =>
    all().find(t => t.reference === reference && t.category === 'transfers' && t.sign === '-')
  const findBank = (id: string) => banks.value.find(b => b.id === id)

  return {
    loaded,
    load,
    accountNumber,
    refresh,
    clear,

    balance,
    dailyCap,
    spentToday,
    capLeft,
    pockets,
    totalSaved,
    transactions,
    notifications,
    auditLogs,
    unreadCount,
    profile,
    requireMpin,
    status,
    frozenUntil,
    blocked,
    checkStatus,
    banks,
    findBank,

    getPocket,
    hasPocketNamed,
    createPocket: (input: CreatePocketInput) => change(() => api.createPocket(input)),
    updatePocket: (pocketId: string, changes: UpdatePocketInput) => change(() => api.updatePocket(pocketId, changes)),
    deletePocket: (pocketId: string) => change(() => api.deletePocket(pocketId)),
    allocate: (pocketId: string, amount: number) => change(() => api.allocate(pocketId, amount)),
    withdraw: (pocketId: string, amount: number) => change(() => api.withdraw(pocketId, amount)),

    getRequest,
    requestCashIn: (amount: number) => change(() => api.requestCashIn(amount)),
    cancelCashIn: (reference: string) => change(() => api.cancelCashIn(reference)),

    getCashOut,
    requestCashOut: (input: CashOutInput) => change(() => api.requestCashOut(input)),
    cancelCashOut: (reference: string) => change(() => api.cancelCashOut(reference)),

    getTransfer,
    sendTransfer: (input: TransferInput) => change(() => api.sendTransfer(input)),

    changeDailyCap: (cap: number | null) => change(() => api.changeDailyCap(cap)),
    setProfile: (changes: ProfileChanges) => change(() => api.setProfile(changes)),
    setRequireMpin: (on: boolean) => change(() => api.setRequireMpin(on)),

    markNotificationRead: (id: string) => {
      markLocally(n => n.id === id) // the dot goes at once; the server catches up
      return quietly(() => api.markNotificationRead(id))
    },
    markAllNotificationsRead: () => {
      markLocally(() => true)
      return quietly(() => api.markAllNotificationsRead())
    }
  }
})
