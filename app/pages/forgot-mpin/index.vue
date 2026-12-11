<script setup lang="ts">
import { DEMO_OTP } from '~/mocks/otp'
import { findMockUserByMobile } from '~/mocks/users'
import { useAuthStore } from '~/stores/auth'

definePageMeta({
  layout: 'auth',
  // No account to reset (for example a closed one): back to Log in
  middleware: () => {
    const auth = useAuthStore()
    if (!findMockUserByMobile(auth.user?.mobile ?? auth.lastMobile)) return navigateTo('/login')
  }
})

const CODE_LENGTH = 6
const MAX_ATTEMPTS = 3
const LOCK_SECONDS = 30
const RESEND_SECONDS = 30

const auth = useAuthStore()
const verified = useState<string>('forgot-verified', () => '')

const mobile = computed(() => auth.user?.mobile ?? auth.lastMobile)
const masked = computed(() => `+63 ${mobile.value.slice(0, 3)} ••• ${mobile.value.slice(6)}`)

const busy = ref(false)
const attempts = ref(0)
const lockLeft = ref(0)
const resendLeft = ref(RESEND_SECONDS)
const message = ref('')
const messageIsError = ref(false)

const locked = computed(() => lockLeft.value > 0)
const hasError = computed(() => locked.value || messageIsError.value)
const statusText = computed(() =>
  locked.value ? `Too many attempts. Try again in ${lockLeft.value} seconds.` : message.value
)
const resendLabel = computed(() => `0:${String(resendLeft.value).padStart(2, '0')}`)

function setMessage(text: string, isError = false) {
  message.value = text
  messageIsError.value = isError
}

const { pin, pressed, addDigit, deleteDigit, reset } = usePinInput({
  length: CODE_LENGTH,
  disabled: () => busy.value || locked.value,
  onComplete: () => undefined // the Verify code button submits
})

function resend() {
  if (resendLeft.value > 0 || locked.value) return
  reset()
  resendLeft.value = RESEND_SECONDS
  setMessage('A new code was sent.')
}

async function submit() {
  if (busy.value || locked.value) return
  if (pin.value.length < CODE_LENGTH) {
    setMessage('Enter the 6-digit code we sent you.', true)
    return
  }
  busy.value = true
  await new Promise(resolve => setTimeout(resolve, 600)) // simulated check
  if (pin.value === DEMO_OTP) {
    verified.value = mobile.value
    await navigateTo('/forgot-mpin/new')
    return
  }
  busy.value = false
  reset()
  attempts.value++
  if (attempts.value >= MAX_ATTEMPTS) {
    attempts.value = 0
    lockLeft.value = LOCK_SECONDS
    setMessage('')
  } else {
    setMessage('That code is not right. Please try again.', true)
  }
}

let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  timer = setInterval(() => {
    if (resendLeft.value > 0) resendLeft.value--
    if (lockLeft.value > 0) {
      lockLeft.value--
      if (lockLeft.value === 0) setMessage('')
    }
  }, 1000)
})
onBeforeUnmount(() => clearInterval(timer))
</script>

<template>
  <div class="flex min-h-dvh w-full flex-col lg:min-h-0 lg:max-w-[460px] lg:py-12">
    <FeaturesScreenHeader
      title="Forgot MPIN"
      :back-to="auth.isLoggedIn ? '/settings' : '/login'"
      :back-label="auth.isLoggedIn ? 'Back to Settings' : 'Back to Log in'"
    >
      <span class="text-[9px] font-medium text-black/60">Step 1 of 2</span>
    </FeaturesScreenHeader>

    <h1 class="mt-[41px] pl-[33px] text-[25px] font-semibold text-[#0b153b] lg:text-[32px]">
      Enter the code.
    </h1>
    <p class="mt-[9px] pl-[36px] pr-[28px] text-[11px] text-black/60 lg:text-sm">
      We sent a 6-digit code to <strong class="font-bold text-black">{{ masked }}</strong><span class="text-black">.</span>
    </p>

    <FeaturesOtpBoxes
      :value="pin"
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
        :disabled="busy || locked"
        :pressed="pressed"
        @digit="addDigit"
        @delete="deleteDigit"
      />
    </div>

    <div class="mt-auto px-[58px] pb-[76px] pt-[75px] lg:mt-0 lg:pb-0 lg:pt-10">
      <button
        type="button"
        :disabled="busy || locked"
        class="flex h-[46px] w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 lg:h-12 lg:text-sm"
        @click="submit"
      >
        {{ busy ? 'Verifying…' : 'Verify code' }}
      </button>
    </div>
  </div>
</template>
