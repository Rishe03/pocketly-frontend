import { defineStore } from 'pinia'
import { useAuthStore } from '~/stores/auth'
import { useApi } from '~/services'
import { ApiError, NETWORK_MESSAGE, type BankChanges, type BankInput } from '~/services/api'
import type { AccountStatus, AdminAccount, AuditEntry, AuditFilter, Bank, SupportRequest, SupportStatus } from '~/types/models'

type Failure = { ok: false, message: string }

// ---- Input rules (the same ones the backend checks) ----
// Account IDs are UUIDs: 8-4-4-4-12 hex digits
export const isAccountId = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v.trim())
// Bank routing codes: 2 to 10 capital letters or digits (e.g. LBP, BDO)
export const cleanBankCode = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, '')
export const isBankCode = (v: string) => /^[A-Z0-9]{2,10}$/.test(v)
export const BANK_NAME_MAX = 80
export const BANK_FEE_MAX = 1000

export function bankError(input: { name: string, code?: string, fee: number | null }): string {
  const name = input.name.trim()
  if (!name) return 'Enter the bank\'s name.'
  if (name.length > BANK_NAME_MAX) return `Keep the name to ${BANK_NAME_MAX} characters.`
  if (input.code !== undefined && !isBankCode(input.code)) return 'The code is 2 to 10 letters or digits, e.g. LBP.'
  if (input.fee === null || !Number.isFinite(input.fee)) return 'Enter the transfer fee in pesos (0 for free).'
  if (input.fee < 0 || input.fee > BANK_FEE_MAX) return `The fee is ₱0 to ₱${BANK_FEE_MAX.toLocaleString('en-PH')}.`
  return ''
}

export const statusLabel = (s: AccountStatus) => ({ active: 'Active', frozen: 'Frozen', closed: 'Closed' })[s]
export const RESOLUTION_MAX = 280

// Accounts named on support requests, added to the ones from cash slips (slips win: they are newer facts)
export function mergeAccounts(fromSlips: AdminAccount[], requests: SupportRequest[]): AdminAccount[] {
  const seen = new Set(fromSlips.map(a => a.id))
  const extra: AdminAccount[] = []
  for (const r of requests) {
    if (!r.accountId || seen.has(r.accountId)) continue
    seen.add(r.accountId)
    extra.push({ id: r.accountId, accountNumber: r.accountNumber, customerName: r.customerName })
  }
  return [...fromSlips, ...extra]
}

// Admin tools: account status, partner banks and the audit log.
// Only admins reach these screens (middleware/auth.global.ts); the server checks the role again.
export const useAdminStore = defineStore('admin', () => {
  const api = useApi()
  const accounts = ref<AdminAccount[]>([])
  const accountsLoaded = ref(false)
  const banks = ref<Bank[]>([])
  const banksLoaded = ref(false)
  const audit = ref<AuditEntry[]>([])
  const auditPage = ref(1)
  const auditHasMore = ref(false)
  const auditTotal = ref<number | undefined>(undefined)
  const auditLoaded = ref(false)
  const support = ref<SupportRequest[]>([])
  const supportLoaded = ref(false)
  const pendingSupport = computed(() => support.value.filter(r => r.status === 'pending').length)

  // A lost session goes back to Log in; other call failures become a message
  async function guard<T>(run: () => Promise<T>): Promise<T | Failure> {
    try {
      return await run()
    } catch (e) {
      if (!(e instanceof ApiError)) {
        console.error(e)
        return { ok: false, message: NETWORK_MESSAGE }
      }
      if (e.kind === 'session') await useAuthStore().logout('expired')
      return { ok: false, message: e.message }
    }
  }

  // ---- Accounts ----
  async function loadAccounts() {
    return guard(async () => {
      const [slips, requests] = await Promise.all([
        api.listKnownAccounts(),
        api.listSupportRequests().catch(() => support.value) // no support routes yet: slips alone
      ])
      const found = mergeAccounts(slips, requests)
      // Keep statuses changed on this device when the slips do not carry one
      const known = new Map(accounts.value.map(a => [a.id, a]))
      accounts.value = found.map(a => ({ ...a, status: a.status ?? known.get(a.id)?.status }))
      accountsLoaded.value = true
      return { ok: true as const }
    })
  }

  async function setStatus(accountId: string, status: AccountStatus) {
    const id = accountId.trim().toLowerCase()
    const result = await guard(() => api.setAccountStatus(id, status))
    if (!result.ok) return result
    const i = accounts.value.findIndex(a => a.id.toLowerCase() === id)
    if (i >= 0) accounts.value[i] = { ...accounts.value[i]!, status }
    else accounts.value = [{ id, status }, ...accounts.value]
    return result
  }

  // ---- Partner banks ----
  async function loadBanks() {
    return guard(async () => {
      banks.value = (await api.listAllBanks()).sort((a, b) => a.name.localeCompare(b.name))
      banksLoaded.value = true
      return { ok: true as const }
    })
  }

  async function addBank(input: BankInput) {
    const result = await guard(() => api.createBank(input))
    if (result.ok) await loadBanks()
    return result
  }

  async function changeBank(bankId: string, changes: BankChanges) {
    const result = await guard(() => api.updateBank(bankId, changes))
    if (!result.ok) return result
    banks.value = banks.value.map(b => (b.id === bankId
      ? {
          ...b,
          name: changes.name?.trim() || b.name,
          fee: changes.fee ?? b.fee,
          online: changes.active ?? b.online
        }
      : b))
    return result
  }

  // ---- Audit log ----
  async function loadAudit(filter: AuditFilter) {
    return guard(async () => {
      const page = await api.listAuditLogs(filter)
      audit.value = page.entries
      auditPage.value = page.page
      auditHasMore.value = page.hasMore
      auditTotal.value = page.total
      auditLoaded.value = true
      return { ok: true as const }
    })
  }

  // ---- Support requests ----
  async function loadSupport(status?: SupportStatus) {
    return guard(async () => {
      support.value = await api.listSupportRequests(status)
      supportLoaded.value = true
      return { ok: true as const }
    })
  }

  async function resolveSupport(id: string, note?: string) {
    const result = await guard(() => api.resolveSupportRequest(id, note?.trim().slice(0, RESOLUTION_MAX)))
    if (result.ok) {
      support.value = support.value.map(r => (r.id === id
        ? { ...r, status: 'resolved' as const, resolvedAt: nowISO(), resolutionNote: note?.trim() || r.resolutionNote }
        : r))
    }
    return result
  }

  function clear() {
    accounts.value = []
    accountsLoaded.value = false
    banks.value = []
    banksLoaded.value = false
    audit.value = []
    auditPage.value = 1
    auditHasMore.value = false
    auditTotal.value = undefined
    auditLoaded.value = false
    support.value = []
    supportLoaded.value = false
  }

  return {
    accounts, accountsLoaded, banks, banksLoaded, audit, auditPage, auditHasMore, auditTotal, auditLoaded,
    support, supportLoaded, pendingSupport,
    loadAccounts, setStatus, loadBanks, addBank, changeBank, loadAudit, loadSupport, resolveSupport, clear
  }
})
