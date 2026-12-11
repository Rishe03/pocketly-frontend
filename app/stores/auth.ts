import { defineStore } from 'pinia'
import { findMockUser } from '~/mocks/users'
import { useAccountStore } from '~/stores/account'

export interface SessionUser {
  name: string
  mobile: string
  role: 'user' | 'admin'
}

type LoginResult = { ok: true } | { ok: false, message: string }

const MAX_ATTEMPTS = 3
const LOCK_SECONDS = 30

export const useAuthStore = defineStore('auth', () => {
  // The session keeps you logged in after a refresh.
  // It never contains the MPIN, and it expires after 30 minutes.
  const user = useCookie<SessionUser | null>('pocketly_session', {
    default: () => null,
    sameSite: 'strict',
    maxAge: 60 * 30,
    secure: !import.meta.dev
  })

  // The last number used on this device, so returning customers
  // only enter their MPIN. For the demo it starts as the test
  // customer, as if this phone had logged in before.
  const lastMobile = useCookie<string>('pocketly_last_mobile', {
    default: () => '9171234567',
    sameSite: 'strict',
    maxAge: 60 * 60 * 24 * 365,
    secure: !import.meta.dev
  })

  const failedAttempts = ref(0)
  const lockedUntil = ref(0)

  const isLoggedIn = computed(() => user.value !== null)
  const role = computed(() => user.value?.role ?? null)

  async function login(mobile: string, mpin: string): Promise<LoginResult> {
    const waitSeconds = Math.ceil((lockedUntil.value - Date.now()) / 1000)
    if (waitSeconds > 0) {
      return { ok: false, message: `Too many attempts. Try again in ${waitSeconds} seconds.` }
    }

    await new Promise(resolve => setTimeout(resolve, 600)) // pretend to call a server
    const found = findMockUser(mobile, mpin)

    if (!found) {
      useAccountStore().recordSignIn(mobile, false) // audit log, if the number belongs to someone
      failedAttempts.value += 1
      if (failedAttempts.value >= MAX_ATTEMPTS) {
        failedAttempts.value = 0
        lockedUntil.value = Date.now() + LOCK_SECONDS * 1000
        return { ok: false, message: `Too many attempts. Try again in ${LOCK_SECONDS} seconds.` }
      }
      return { ok: false, message: 'Incorrect mobile number or MPIN.' }
    }

    failedAttempts.value = 0
    user.value = { name: found.name, mobile: found.mobile, role: found.role }
    lastMobile.value = found.mobile
    useAccountStore().recordSignIn(found.mobile, true)
    return { ok: true }
  }

  // Used right after sign-up: the account was just created and the MPIN was
  // already confirmed, so there is nothing to check again. The session still
  // holds no MPIN. (In a real app the server would issue this session.)
  function startSession(newUser: SessionUser) {
    user.value = newUser
    lastMobile.value = newUser.mobile
  }

  async function logout(reason?: 'idle') {
    user.value = null // the remembered number stays, only the session ends
    await navigateTo(reason ? { path: '/login', query: { reason } } : '/login')
  }

  return { user, lastMobile, isLoggedIn, role, login, startSession, logout }
})
