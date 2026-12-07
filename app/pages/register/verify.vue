<script setup lang="ts">
import { useRegistrationStore } from '~/stores/registration'
import { DEMO_OTP } from '~/mocks/otp'

definePageMeta({
  layout: 'auth',
  // No number yet (for example the page was refreshed): start from Create Account
  middleware: () => {
    if (!useRegistrationStore().mobile) return navigateTo('/register')
  }
})

const CODE_LENGTH = 6
const MAX_ATTEMPTS = 3
const LOCK_SECONDS = 30
const RESEND_SECONDS = 30

const registration = useRegistrationStore()

const code = ref('')
const pressed = ref<string[]>([])
const attempts = ref(0)
const lockLeft = ref(0)
const resendLeft = ref(RESEND_SECONDS)
const loading = ref(false)
const message = ref('')
const messageIsError = ref(false)

const locked = computed(() => lockLeft.value > 0)
const hasError = computed(() => locked.value || messageIsError.value)
const statusText = computed(() =>
  locked.value ? `Too many attempts. Try again in ${lockLeft.value} seconds.` : message.value
)
const masked = computed(() => {
  const d = registration.mobile
  return `+63 ${d.slice(0, 3)} ••• ${d.slice(6)}`
})
const resendLabel = computed(() => `0:${String(resendLeft.value).padStart(2, '0')}`)

function setMessage(text: string, isError = false) {
  message.value = text
  messageIsError.value = isError
}

function addDigit(digit: string) {
  if (locked.value || loading.value || code.value.length >= CODE_LENGTH) return
  if (message.value) setMessage('')
  code.value += digit
}

function deleteDigit() {
  if (locked.value || loading.value) return
  code.value = code.value.slice(0, -1)
}

function resend() {
  if (resendLeft.value > 0 || locked.value) return
  code.value = ''
  resendLeft.value = RESEND_SECONDS
  setMessage('A new code was sent.')
}

async function submit() {
  if (loading.value || locked.value) return
  if (code.value.length < CODE_LENGTH) {
    setMessage('Enter the 6-digit code we sent you.', true)
    return
  }
  loading.value = true
  await new Promise(resolve => setTimeout(resolve, 600)) // simulated check
  if (code.value === DEMO_OTP) {
    registration.setVerified()
    await navigateTo('/register/mpin')
    return
  }
  loading.value = false
  code.value = ''
  attempts.value++
  if (attempts.value >= MAX_ATTEMPTS) {
    lockLeft.value = LOCK_SECONDS
    setMessage('')
  } else {
    setMessage('That code is not right. Please try again.', true)
  }
}

// Computer keyboard: digits, Backspace and Enter, with key highlights on the keypad
function press(key: string) {
  if (!pressed.value.includes(key)) pressed.value.push(key)
}
function release(key: string) {
  pressed.value = pressed.value.filter(k => k !== key)
}
function onKeyDown(e: KeyboardEvent) {
  if (e.ctrlKey || e.metaKey || e.altKey) return
  if (/^\d$/.test(e.key)) {
    e.preventDefault()
    if (e.repeat) return
    press(e.key)
    addDigit(e.key)
  } else if (e.key === 'Backspace') {
    e.preventDefault()
    press('Backspace')
    deleteDigit()
  } else if (e.key === 'Enter') {
    if ((e.target as HTMLElement).closest('button, a')) return // let focused buttons act normally
    e.preventDefault()
    submit()
  }
}
function onKeyUp(e: KeyboardEvent) {
  release(e.key)
}
function clearPressed() {
  pressed.value = []
}

let timer: ReturnType<typeof setInterval> | undefined
function tick() {
  if (resendLeft.value > 0) resendLeft.value--
  if (lockLeft.value > 0) {
    lockLeft.value--
    if (lockLeft.value === 0) {
      attempts.value = 0
      setMessage('')
    }
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  window.addEventListener('blur', clearPressed)
  timer = setInterval(tick, 1000)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeyDown)
  window.removeEventListener('keyup', onKeyUp)
  window.removeEventListener('blur', clearPressed)
  clearInterval(timer)
})
</script>

<template>
  <div class="flex min-h-dvh w-full flex-col lg:min-h-0 lg:max-w-[460px] lg:py-12">
    <FeaturesAuthStepHeader
      title="Verify"
      :step="2"
      back-to="/register"
      back-label="Back to create account"
    />

    <h1 class="mt-[35px] pl-[33px] text-[25px] font-semibold text-[#0b153b] lg:text-[32px]">
      Verify your number
    </h1>
    <p class="mt-[9px] pl-[36px] pr-[28px] text-[11px] text-black/60 lg:text-sm">
      We sent a 6-digit code to
      <strong class="font-bold text-black">{{ masked }}</strong><span class="text-black">.</span>
    </p>

    <FeaturesOtpBoxes
      :value="code"
      :invalid="hasError"
      class="mt-[37px]"
    />

    <div class="mt-[21px] flex items-center justify-between pl-[28px] pr-[25px] text-[10px] lg:text-xs">
      <p class="text-black/60">
        {{ resendLeft > 0 ? `Resend code in ${resendLabel}` : 'You can request a new code now.' }}
      </p>
      <button
        type="button"
        :disabled="resendLeft > 0 || locked"
        class="rounded font-semibold text-black underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e] disabled:cursor-not-allowed disabled:opacity-40"
        @click="resend"
      >
        Resend
      </button>
    </div>

    <p
      class="mt-[14px] min-h-[16px] px-[28px] text-[9px] font-medium lg:text-xs"
      :class="hasError ? 'text-[#b3261e]' : 'text-black/60'"
      aria-live="assertive"
      aria-atomic="true"
    >
      {{ statusText }}
    </p>

    <div class="mt-[50px] px-[35px]">
      <FeaturesPinKeypad
        :disabled="locked || loading"
        :pressed="pressed"
        @digit="addDigit"
        @delete="deleteDigit"
      />
    </div>

    <div class="mt-auto px-[58px] pb-[76px] pt-[75px] lg:mt-0 lg:pb-0 lg:pt-10">
      <button
        type="button"
        :disabled="loading || locked"
        class="flex h-[46px] w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 lg:h-12 lg:text-sm"
        @click="submit"
      >
        {{ loading ? 'Verifying…' : 'Verify code' }}
      </button>
    </div>
  </div>
</template>
