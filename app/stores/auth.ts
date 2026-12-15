import { defineStore } from 'pinia'
import { useAccountStore } from '~/stores/account'
import { useCashierStore } from '~/stores/cashier'
import { useAdminStore } from '~/stores/admin'
import { useSupportStore } from '~/stores/support'
import { useApi } from '~/services'
import { ApiError, NETWORK_MESSAGE, type RegisterInput, type ResetMpinInput } from '~/services/api'
import type { OtpPurpose, SessionUser } from '~/types/models'

type LoginResult = { ok: true } | { ok: false, message: string, retryAfterSeconds?: number }
type Failure = { ok: false, message: string }

// A call that failed on the way (offline, server error) becomes an ordinary error message.
// Anything else is a bug: it is logged so it is not hidden behind that message.
// A lost session (only possible on Change MPIN) goes back to Log in.
async function guard<T>(run: () => Promise<T>): Promise<T | Failure> {
  try {
    return await run()
  } catch (e) {
    if (!(e instanceof ApiError)) console.error(e)
    else if (e.kind === 'session') {
      await useAuthStore().logout('expired')
      return { ok: false, message: e.message }
    }
    return { ok: false, message: NETWORK_MESSAGE }
  }
}

// Who is logged in. The server owns the session (services/httpApi.ts keeps its access token in
// memory); this store only remembers the answer. The MPIN is passed straight to the API and never kept.
export const useAuthStore = defineStore('auth', () => {
  const api = useApi()
  const user = ref<SessionUser | null>(null)
  const sessionChecked = ref(false)

  // The last number used on this device, so returning customers only enter their MPIN
  const lastMobile = useCookie<string>('pocketly_last_mobile', {
    default: () => '',
    sameSite: 'strict',
    maxAge: 60 * 60 * 24 * 365,
    secure: !import.meta.dev
  })

  const isLoggedIn = computed(() => user.value !== null)
  const role = computed(() => user.value?.role ?? null)

  // Once per app start: ask the server whether a session is still open (keeps you in after a reload)
  async function ensureSession() {
    if (sessionChecked.value) return
    try {
      user.value = await api.getSession()
    } catch {
      user.value = null
    }
    sessionChecked.value = true
  }

  // Wrong tries and the 30-second lockout are counted in the API layer (and by the server)
  async function login(mobile: string, mpin: string): Promise<LoginResult> {
    const result = await guard(() => api.login(mobile, mpin))
    if (!result.ok) return result
    user.value = result.user
    lastMobile.value = result.user.mobile
    // A customer's home page needs the account; if this fails, the route middleware tries again.
    // Cashiers and admins have no customer account to load.
    if (result.user.role === 'customer') await guard(() => useAccountStore().load())
    return { ok: true }
  }

  // Sign-up: creates the account and logs in on the server. The app shows the new
  // customer as logged in only at the end of the sign-up steps, with startSession.
  const register = (input: RegisterInput) => guard(() => api.register(input))

  // Change MPIN on Settings: the current MPIN is checked by the server in the same request
  const changeMpin = (currentMpin: string, newMpin: string) => guard(() => api.changeMpin(currentMpin, newMpin))

  // Server-backed one-time codes (send, verify) and the Forgot MPIN reset that follows one
  const sendOtp = (mobile: string, purpose: OtpPurpose) => guard(() => api.sendOtp(mobile, purpose))
  const verifyOtp = (mobile: string, code: string, purpose: OtpPurpose) => guard(() => api.verifyOtp(mobile, code, purpose))
  const resetMpin = (input: ResetMpinInput) => guard(() => api.resetMpin(input))

  function startSession(newUser: SessionUser) {
    user.value = newUser
    lastMobile.value = newUser.mobile
  }

  // After a name change on Personal Information
  function setName(name: string) {
    if (user.value) user.value = { ...user.value, name }
  }

  // Forget everything locally (the server session is already gone or being ended)
  function clear() {
    user.value = null
    useAccountStore().clear()
    useCashierStore().clear()
    useAdminStore().clear()
    useSupportStore().clear()
  }

  async function logout(reason?: 'idle' | 'expired') {
    try {
      await api.logout()
    } catch (e) {
      if (!(e instanceof ApiError)) throw e // still log out locally when offline
    }
    clear() // the remembered number stays, only the session ends
    await navigateTo(reason ? { path: '/login', query: { reason } } : '/login')
  }

  return { user, lastMobile, isLoggedIn, role, sessionChecked, ensureSession, login, register, changeMpin, startSession, setName, clear, logout, sendOtp, verifyOtp, resetMpin }
})
