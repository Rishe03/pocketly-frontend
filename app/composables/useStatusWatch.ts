import { useAccountStore } from '~/stores/account'
import { useAuthStore } from '~/stores/auth'

const WATCH_EVERY_MS = 30_000

// While a customer is on a customer page, ask for the account's status every 30 seconds, so a
// freeze or closure from an admin takes over the screen without waiting for the next tap.
export const useStatusWatch = () => {
  const account = useAccountStore()
  const auth = useAuthStore()
  let timer: ReturnType<typeof setInterval> | undefined

  const check = async () => {
    if (auth.role !== 'customer' || document.hidden) return
    await account.checkStatus()
    if (account.blocked) await navigateTo('/account-status', { replace: true })
  }

  onMounted(() => {
    timer = setInterval(check, WATCH_EVERY_MS)
  })
  onBeforeUnmount(() => clearInterval(timer))
}
