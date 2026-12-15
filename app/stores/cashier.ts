import { defineStore } from 'pinia'
import { useAuthStore } from '~/stores/auth'
import { useApi } from '~/services'
import { ApiError, NETWORK_MESSAGE, type ProcessAction } from '~/services/api'
import type { CashierSlip } from '~/types/models'

type Failure = { ok: false, message: string }

// Slip reference codes are 12 letters and digits (e.g. PKT9X2K4M8P1). Cashiers may type them with
// spaces, dashes or in lower case, so those are cleaned up before the lookup.
export const cleanReference = (text: string) => text.toUpperCase().replace(/[^A-Z0-9]/g, '')
export const isReference = (code: string) => /^[A-Z0-9]{6,20}$/.test(code)

// A pending slip whose 24 hours have passed can no longer be processed, even if the server
// has not marked it yet
export const isPastExpiry = (slip: CashierSlip, now = new Date()) => {
  if (!slip.expiresAt) return false
  const end = new Date(slip.expiresAt)
  return !Number.isNaN(end.getTime()) && end.getTime() <= now.getTime()
}

// The cashier counter: look up a slip by its code, approve or reject it, and the list of pending slips.
// Only cashiers and admins reach these screens (middleware/auth.global.ts); the server checks the role again.
export const useCashierStore = defineStore('cashier', () => {
  const api = useApi()
  const pending = ref<CashierSlip[]>([]) // as the server sent it
  const queueLoaded = ref(false)
  // Expired slips the cashier cleared from the list. The server cannot process them any more but
  // still lists them as pending, so they are hidden on this device (codes only, nothing secret).
  const cleared = useCookie<string[]>('pocketly_cleared_slips', {
    default: () => [],
    sameSite: 'strict',
    maxAge: 60 * 60 * 24 * 30,
    secure: !import.meta.dev
  })
  const queue = computed(() => {
    const hidden = new Set(cleared.value)
    return pending.value.filter(s => !hidden.has(s.reference))
  })
  const expiredInQueue = computed(() => queue.value.filter(s => isPastExpiry(s)))
  // Slips processed on this device in this session, newest first (shown on the counter as "Just processed")
  const recent = ref<CashierSlip[]>([])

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

  async function lookup(reference: string): Promise<{ ok: true, slip: CashierSlip | null } | Failure> {
    return guard(async () => ({ ok: true as const, slip: await api.findSlip(cleanReference(reference)) }))
  }

  async function loadQueue(): Promise<{ ok: true } | Failure> {
    return guard(async () => {
      pending.value = await api.listSlips('pending')
      // Forget cleared codes the server no longer lists, so the cookie stays small
      const listed = new Set(pending.value.map(s => s.reference))
      if (cleared.value.some(code => !listed.has(code))) cleared.value = cleared.value.filter(code => listed.has(code))
      queueLoaded.value = true
      return { ok: true as const }
    })
  }

  // known: the slip as looked up, used for "Just processed" when the server answers without the slip
  async function process(reference: string, action: ProcessAction, note?: string, known?: CashierSlip | null) {
    const code = cleanReference(reference)
    const result = await guard(() => api.processSlip(code, action, note))
    if (!result.ok) return result
    pending.value = pending.value.filter(s => s.reference !== code)
    // The server's answer wins, but it may leave out the customer details the lookup had
    const fromServer = result.slip
      ? Object.fromEntries(Object.entries(result.slip).filter(([, v]) => v !== undefined && v !== '')) as Partial<CashierSlip>
      : { status: action === 'approve' ? 'completed' as const : 'failed' as const, note: note?.trim() || undefined }
    const done = known ? { ...known, ...fromServer } : result.slip
    if (done) recent.value = [done, ...recent.value.filter(s => s.reference !== code)].slice(0, 10)
    return { ok: true as const, slip: done }
  }

  // Hides every expired slip in the list; returns their codes so the screen can offer Undo
  function clearExpired(): string[] {
    const codes = expiredInQueue.value.map(s => s.reference)
    if (codes.length) cleared.value = [...new Set([...cleared.value, ...codes])].slice(-200)
    return codes
  }
  function restore(codes: string[]) {
    const back = new Set(codes)
    cleared.value = cleared.value.filter(code => !back.has(code))
  }

  function clear() {
    pending.value = []
    queueLoaded.value = false
    recent.value = []
  }

  return { queue, queueLoaded, expiredInQueue, recent, lookup, loadQueue, process, clearExpired, restore, clear }
})
