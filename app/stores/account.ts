import { defineStore } from 'pinia'
import { useAuthStore } from '~/stores/auth'
import { useApi } from '~/services'
import {
  ApiError, NETWORK_MESSAGE,
  type AccountSnapshot, type CashOutInput, type CreatePocketInput,
  type ProfileChanges, type TransferInput, type UpdatePocketInput
} from '~/services/api'
import type { Bank } from '~/types/models'

const round2 = (n: number) => Math.round(n * 100) / 100
const newestFirst = <T extends { at: string }>(list: T[]) => [...list].sort((a, b) => b.at.localeCompare(a.at))

const EMPTY: AccountSnapshot = {
  accountNumber: '',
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

  // ---- Loading ----
  // Throws ApiError; the route middleware turns that into "log in again" or the error page
  async function load() {
    const [snapshot, bankList] = await Promise.all([
      api.getAccount(),
      banks.value.length ? Promise.resolve(banks.value) : api.listBanks()
    ])
    data.value = snapshot
    banks.value = bankList
  }
  async function refresh() {
    try {
      data.value = await api.getAccount()
    } catch (e) {
      await handleFailure(e)
    }
  }
  function clear() {
    data.value = null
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

    markNotificationRead: (id: string) => quietly(() => api.markNotificationRead(id)),
    markAllNotificationsRead: () => quietly(() => api.markAllNotificationsRead())
  }
})
