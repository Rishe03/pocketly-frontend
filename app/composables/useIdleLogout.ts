import { useAuthStore } from '~/stores/auth'

const IDLE_LIMIT_MS = 120_000 // 1 minute without activity
const CHECK_EVERY_MS = 1_000
const ACTIVITY_EVENTS = ['pointerdown', 'pointermove', 'keydown', 'touchstart', 'scroll'] as const

export const useIdleLogout = () => {
  const auth = useAuthStore()
  let lastActivity = Date.now()
  let timer: ReturnType<typeof setInterval> | undefined

  const markActive = () => {
    lastActivity = Date.now()
  }

  const checkIdle = async () => {
    if (!auth.isLoggedIn) return
    if (Date.now() - lastActivity >= IDLE_LIMIT_MS) {
      await auth.logout('idle')
    }
  }

  onMounted(() => {
    lastActivity = Date.now()
    ACTIVITY_EVENTS.forEach(name => window.addEventListener(name, markActive, { passive: true }))
    document.addEventListener('visibilitychange', checkIdle)
    timer = setInterval(checkIdle, CHECK_EVERY_MS)
  })

  onBeforeUnmount(() => {
    ACTIVITY_EVENTS.forEach(name => window.removeEventListener(name, markActive))
    document.removeEventListener('visibilitychange', checkIdle)
    clearInterval(timer)
  })
}
