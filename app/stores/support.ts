import { defineStore } from 'pinia'
import { useAuthStore } from '~/stores/auth'
import { useApi } from '~/services'
import { ApiError, NETWORK_MESSAGE, type SupportInput, type SupportResult } from '~/services/api'
import type { SupportRequest } from '~/types/models'

// The customer's own support requests (Contact support, and "Close my account" in Settings).
// Sending saves the request on the server, where admins see it on /admin/support.
export const useSupportStore = defineStore('support', () => {
  const api = useApi()
  const mine = ref<SupportRequest[]>([])
  const loaded = ref(false)

  const openCloseRequest = computed(() => mine.value.find(r => r.kind === 'close_account' && r.status === 'pending') ?? null)

  async function load() {
    try {
      mine.value = await api.listMySupportRequests()
      loaded.value = true
    } catch (e) {
      if (e instanceof ApiError && e.kind === 'session') await useAuthStore().logout('expired')
      else if (!(e instanceof ApiError)) console.error(e)
    }
  }

  async function send(input: SupportInput): Promise<SupportResult> {
    try {
      const result = await api.sendSupportRequest(input)
      if (result.ok) mine.value = [result.request, ...mine.value.filter(r => r.id !== result.request.id)]
      return result
    } catch (e) {
      if (!(e instanceof ApiError)) console.error(e)
      else if (e.kind === 'session') {
        await useAuthStore().logout('expired')
        return { ok: false, message: e.message }
      }
      return { ok: false, message: NETWORK_MESSAGE }
    }
  }

  function clear() {
    mine.value = []
    loaded.value = false
  }

  return { mine, loaded, openCloseRequest, load, send, clear }
})
