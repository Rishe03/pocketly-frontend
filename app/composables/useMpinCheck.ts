import { findMockUser } from '~/mocks/users'
import { useAuthStore } from '~/stores/auth'

const MAX_TRIES = 3
const LOCK_SECONDS = 30

export const useMpinCheck = () => {
  const auth = useAuthStore()
  const attempts = ref(0)
  const lockLeft = ref(0)
  const message = ref('')
  const locked = computed(() => lockLeft.value > 0)
  const statusText = computed(() =>
    locked.value ? `Too many attempts. Try again in ${lockLeft.value} seconds.` : message.value
  )

  // Returns true when the MPIN is right
  async function check(entered: string) {
    await new Promise(resolve => setTimeout(resolve, 400)) // pretend to check with a server
    if (findMockUser(auth.user?.mobile ?? '', entered)) {
      attempts.value = 0
      message.value = ''
      return true
    }
    attempts.value++
    if (attempts.value >= MAX_TRIES) {
      attempts.value = 0
      lockLeft.value = LOCK_SECONDS
      message.value = ''
    } else {
      message.value = 'Incorrect MPIN. Please try again.'
    }
    return false
  }

  let timer: ReturnType<typeof setInterval> | undefined
  onMounted(() => {
    timer = setInterval(() => {
      if (lockLeft.value > 0) lockLeft.value--
    }, 1000)
  })
  onBeforeUnmount(() => clearInterval(timer))

  return { check, locked, statusText }
}
