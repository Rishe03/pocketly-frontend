<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import type { OtpPurpose } from '~/types/models'

// The one-time code step, shared by sign-up, Forgot MPIN and Cash-out.
// There is no SMS gateway yet: the server team seeds one demo code, and this screen says so.
// The code is checked by the server (POST /auth/verify-otp), or against the seeded code while that
// route is missing (services/httpApi.ts). 3 wrong codes -> 30-second wait.
const props = defineProps<{
  mobile: string // 10 digits
  purpose: OtpPurpose
  heading: string
  text?: string
}>()
const emit = defineEmits<{ verified: [token: string | undefined, code: string] }>()

const auth = useAuthStore()

const loading = ref(false)
const message = ref('')
const isError = ref(false)
const lockLeft = ref(0)
const resendLeft = ref(OTP_RESEND_SECONDS)
const locked = computed(() => lockLeft.value > 0)

const { pin: code, pressed, addDigit, deleteDigit, reset } = usePinInput({
  length: OTP_LENGTH,
  disabled: () => loading.value || locked.value,
  onComplete: () => submit()
})

const masked = computed(() => `+63 ${props.mobile.slice(0, 3)} ••• ${props.mobile.slice(6)}`)
const statusText = computed(() => (locked.value ? `Too many wrong codes. Try again in ${lockLeft.value} seconds.` : message.value))

function say(text: string, error = false) {
  message.value = text
  isError.value = error
}

watch(code, (v) => {
  if (v && isError.value && !locked.value) say('')
})

async function submit() {
  if (loading.value || locked.value) return
  if (!isOtpShape(code.value)) {
    say(`Enter the ${OTP_LENGTH}-digit code.`, true)
    return
  }
  loading.value = true
  const result = await auth.verifyOtp(props.mobile, code.value, props.purpose)
  if (result.ok) {
    say('Code accepted.')
    emit('verified', result.token, code.value)
    return // the page moves on; keep the keypad disabled
  }
  loading.value = false
  reset()
  if ('retryAfterSeconds' in result && result.retryAfterSeconds) {
    lockLeft.value = result.retryAfterSeconds
    say('', true)
  } else {
    say(result.message, true)
  }
}

function resend() {
  if (resendLeft.value > 0 || locked.value) return
  reset()
  resendLeft.value = OTP_RESEND_SECONDS
  say('Demo mode: no SMS is sent. Use the demo code shown below.')
}

let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  timer = setInterval(() => {
    if (resendLeft.value > 0) resendLeft.value--
    if (lockLeft.value > 0 && --lockLeft.value === 0) say('')
  }, 1000)
})
onBeforeUnmount(() => clearInterval(timer))
</script>

<template>
  <div class="flex flex-1 flex-col">
    <h1 class="mt-8.75 pl-8.25 pr-7 text-[25px] font-semibold text-brand-900 lg:text-[32px]">
      {{ heading }}
    </h1>
    <p class="mt-2.25 pl-9 pr-7 text-[11px] text-black/60 lg:text-sm">
      {{ text || 'Enter the 6-digit code sent to' }}
      <strong class="font-bold text-black">{{ masked }}</strong><span class="text-black">.</span>
    </p>

    <p
      class="mx-7 mt-3 flex items-center gap-2 rounded-[12px] bg-[#fff4db] px-3.5 py-2 text-[10px] text-[#6b4300] lg:text-xs"
      data-testid="otp-demo-hint"
    >
      <UIcon
        name="i-lucide-shield-alert"
        class="size-4 shrink-0"
        aria-hidden="true"
      />
      <span>Demo: no SMS is sent yet. Use the code <strong class="font-mono">{{ DEMO_OTP }}</strong>.</span>
    </p>

    <FeaturesOtpBoxes
      :value="code"
      :length="OTP_LENGTH"
      :invalid="isError || locked"
      class="mt-6"
    />

    <div class="mt-4 flex items-center justify-between pl-7 pr-6.25 text-[10px] lg:text-xs">
      <p class="text-black/60">
        {{ resendLeft > 0 ? `Resend code in 0:${String(resendLeft).padStart(2, '0')}` : 'You can ask for a new code now.' }}
      </p>
      <button
        type="button"
        :disabled="resendLeft > 0 || locked"
        class="rounded font-semibold text-black underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:cursor-not-allowed disabled:opacity-40"
        @click="resend"
      >
        Resend
      </button>
    </div>

    <p
      class="mt-3 min-h-4 px-7 text-[10px] font-medium lg:text-xs"
      :class="isError || locked ? 'text-[#b3261e]' : 'text-black/60'"
      aria-live="assertive"
      aria-atomic="true"
    >
      {{ statusText }}
    </p>

    <div class="mt-6 px-8.75">
      <FeaturesPinKeypad
        :disabled="locked || loading"
        :pressed="pressed"
        @digit="addDigit"
        @delete="deleteDigit"
      />
    </div>

    <div class="mt-auto px-14.5 pb-12 pt-8 lg:mt-0 lg:pb-0 lg:pt-8">
      <button
        type="button"
        :disabled="loading || locked"
        :aria-busy="loading"
        class="flex h-11.5 w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 lg:h-12 lg:text-sm"
        @click="submit"
      >
        {{ loading ? 'Checking…' : 'Verify code' }}
      </button>
    </div>
  </div>
</template>
