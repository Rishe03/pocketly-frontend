import type { LockableFailure } from '~/services/api'

type Failure = LockableFailure | { ok: false, message: string }

// Sends one action that carries the MPIN (the server checks it inside that same request).
// Wrong tries and the 30-second lockout are counted in the API layer, so they hold across
// screens; this only shows the message and counts the wait down. The MPIN is passed on, never kept.
export const useMpinCheck = () => {
  const lockLeft = ref(0)
  const message = ref('')
  const locked = computed(() => lockLeft.value > 0)
  const statusText = computed(() =>
    locked.value ? `Too many attempts. Try again in ${lockLeft.value} seconds.` : message.value
  )

  // Returns the action's success, or null when it was refused (the reason is in statusText)
  async function run<T extends { ok: true }>(action: () => Promise<T | Failure>): Promise<T | null> {
    message.value = ''
    const result = await action()
    if (result.ok) return result
    if ('retryAfterSeconds' in result && result.retryAfterSeconds) lockLeft.value = result.retryAfterSeconds
    else message.value = result.message
    return null
  }

  function clearMessage() {
    message.value = ''
  }

  let timer: ReturnType<typeof setInterval> | undefined
  onMounted(() => {
    timer = setInterval(() => {
      if (lockLeft.value > 0) lockLeft.value--
    }, 1000)
  })
  onBeforeUnmount(() => clearInterval(timer))

  return { run, locked, statusText, clearMessage }
}
