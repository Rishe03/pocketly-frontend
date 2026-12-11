import { defineStore } from 'pinia'
import { useAuthStore } from '~/stores/auth'
import type { AccountData, Transaction } from '~/mocks/accounts'
import type { PocketlyApi } from '~/services/api'
import { createMockApi } from '~/services/mockApi'

const round2 = (n: number) => Math.round(n * 100) / 100
const newestFirst = <T extends { at: string }>(list: T[]) => [...list].sort((a, b) => b.at.localeCompare(a.at))

// Each customer has their own balance, pockets and history, kept in memory only (a refresh resets them).
// The business rules live in the API layer (services/mockApi.ts today, an HTTP API later);
// this store holds the data and exposes it to the pages. Its public members are unchanged.
export const useAccountStore = defineStore('account', () => {
  const auth = useAuthStore()
  const accounts = ref<Record<string, AccountData>>({})
  const api: PocketlyApi = createMockApi({ accounts, session: () => auth.user })

  const mobile = computed(() => auth.user?.mobile ?? '')
  const account = computed(() => api.getAccount(mobile.value))

  const balance = computed(() => account.value.balance)
  const pockets = computed(() => account.value.pockets)
  const totalSaved = computed(() => round2(pockets.value.reduce((sum, p) => sum + p.saved, 0)))
  const transactions = computed(() => newestFirst(account.value.transactions))
  const notifications = computed(() => newestFirst(account.value.notifications))
  const auditLogs = computed(() => newestFirst(account.value.auditLogs))
  const unreadCount = computed(() => account.value.notifications.filter(n => !n.read).length)
  const dailyCap = computed(() => account.value.dailyCap)
  // Money that left (or is about to leave) Main Balance today counts toward the cap (amount + fee)
  const spentToday = computed(() => api.spentToday(mobile.value))
  const capLeft = computed(() => (dailyCap.value === null ? null : Math.max(0, round2(dailyCap.value - spentToday.value))))
  const profile = computed(() => account.value.profile)
  const requireMpin = computed(() => account.value.profile.requireMpin)

  // ---- Lookups (read from cached state) ----
  const getPocket = (id: string) => pockets.value.find(p => p.id === id)
  function hasPocketNamed(name: string) {
    const wanted = name.trim().toLowerCase()
    return pockets.value.some(p => p.name.trim().toLowerCase() === wanted)
  }
  const isOutRequest = (t: Transaction) => t.sourceId !== undefined
  const getRequest = (reference: string) => account.value.transactions.find(t => t.reference === reference && t.category === 'cash-in')
  const getCashOut = (reference: string) => account.value.transactions.find(t => t.reference === reference && isOutRequest(t))
  const getTransfer = (reference: string) =>
    account.value.transactions.find(t => t.reference === reference && t.peerMobile !== undefined && t.sign === '-')

  return {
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

    getPocket,
    hasPocketNamed,
    createPocket: api.createPocket,
    updatePocket: api.updatePocket,
    allocate: api.allocate,
    withdraw: api.withdraw,

    getRequest,
    requestCashIn: api.requestCashIn,
    resolveCashIn: api.resolveCashIn,
    cancelCashIn: api.cancelCashIn,

    getCashOut,
    requestCashOut: api.requestCashOut,
    resolveCashOut: api.resolveCashOut,
    cancelCashOut: api.cancelCashOut,

    getTransfer,
    sendTransfer: api.sendTransfer,

    setDailyCap: api.setDailyCap,
    changeDailyCap: api.changeDailyCap,
    setProfile: api.setProfile,
    setRequireMpin: api.setRequireMpin,
    recordMpinChanged: api.recordMpinChanged,
    recordSignIn: api.recordSignIn,
    closeAccount: api.closeAccount,

    markNotificationRead: api.markNotificationRead,
    markAllNotificationsRead: api.markAllNotificationsRead
  }
})
