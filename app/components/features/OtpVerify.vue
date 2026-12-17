<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import type { OtpPurpose } from '~/types/models'

// Shared 6-digit OTP verification step for Create Account (register), Forgot MPIN (forgot_mpin),
// and Cash-Out / Bank Transfer (cash_out). Calls POST /auth/send-otp on mount and on Resend,
// then verifies via POST /auth/verify-otp and emits the single-use verification_token.
// The code and the token are never stored or logged here; the page that receives them decides
// how long they live. 3 wrong codes -> 30-second wait.
const props = defineProps<{
  mobile: string // 10 digits
  purpose: OtpPurpose
  heading: string
  text?: string
}>()
const emit = defineEmits<{ verified: [token: string | undefined, code: string] }>()

const auth = useAuthStore()

const loading = ref(false)
const sending = ref(false)
const message = ref('')
const isError = ref(false)
const lockLeft = ref(0)
const resendLeft = ref(0)
const devCode = ref('')
const noSms = ref(false) // the server has no send-otp route yet, so no SMS goes out
const locked = computed(() => lockLeft.value > 0)

const { pin: code, pressed, addDigit, deleteDigit, reset } = usePinInput({
  length: OTP_LENGTH,
  // Typing stays open while the first code is on its way; only a re-send clears the boxes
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

async function requestCode(isResend = false) {
  if (sending.value || !props.mobile) return
  // Coming back to this screen: the code already sent is still good, so do not send another
  // (a second SMS would expire the first one)
  if (!isResend) {
    const age = otpAgeSeconds(props.mobile, props.purpose)
    if (age !== null) {
      resendLeft.value = Math.max(0, OTP_RESEND_SECONDS - age)
      return
    }
  }
  sending.value = true
  if (isResend) {
    reset()
    say('Sending a new code…')
  }
  const result = await auth.sendOtp(props.mobile, props.purpose)
  sending.value = false

  if (result.ok) {
    noteOtpSent(props.mobile, props.purpose)
    resendLeft.value = result.cooldownSeconds || OTP_RESEND_SECONDS
    devCode.value = result.devCode ?? ''
    noSms.value = !!result.noSms
    say(isResend && !result.noSms ? 'A new 6-digit code was sent.' : '')
    return
  }

  if ('retryAfterSeconds' in result && result.retryAfterSeconds) {
    resendLeft.value = result.retryAfterSeconds
    // Opening the screen right after a send: a code is already on its way, so this is not an error
    if (!isResend) {
      say('A code was sent a moment ago. Check your messages.')
      return
    }
  }
  say(result.message, true)
}

async function submit() {
  if (loading.value || locked.value) return
  if (!isOtpShape(code.value)) {
    say(`Enter the ${OTP_LENGTH}-digit code.`, true)
    return
  }
  loading.value = true
  const result = await auth.verifyOtp(props.mobile, code.value, props.purpose)
  if (result.ok) {
    forgetOtpSent(props.mobile, props.purpose) // the code is single-use now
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
    if (/expired|not requested/i.test(result.message)) forgetOtpSent(props.mobile, props.purpose)
    say(result.message, true)
  }
}

async function resend() {
  if (resendLeft.value > 0 || locked.value || sending.value) return
  await requestCode(true)
}

let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  timer = setInterval(() => {
    if (resendLeft.value > 0) resendLeft.value--
    if (lockLeft.value > 0 && --lockLeft.value === 0) say('')
  }, 1000)
  void requestCode(false)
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

    <!-- Shown ONLY when the backend explicitly returns dev_code in non-SMS dev/staging mode -->
    <p
      v-if="devCode"
      class="mx-7 mt-3 flex items-center gap-2 rounded-[12px] bg-[#fff4db] px-3.5 py-2 text-[10px] text-[#6b4300] lg:text-xs"
      data-testid="otp-dev-code"
    >
      <UIcon
        name="i-lucide-shield-alert"
        class="size-4 shrink-0"
        aria-hidden="true"
      />
      <span>Dev mode (console SMS): your generated code is <strong class="font-mono">{{ devCode }}</strong>.</span>
    </p>
    <!-- The server cannot send SMS yet: say so, and point to the team's seeded code -->
    <p
      v-else-if="noSms"
      class="mx-7 mt-3 flex items-center gap-2 rounded-[12px] bg-[#fff4db] px-3.5 py-2 text-[10px] text-[#6b4300] lg:text-xs"
      data-testid="otp-no-sms"
    >
      <UIcon
        name="i-lucide-shield-alert"
        class="size-4 shrink-0"
        aria-hidden="true"
      />
      <span>No SMS is sent yet. Ask your team for the demo code.</span>
    </p>

    <FeaturesOtpBoxes
      :value="code"
      :length="OTP_LENGTH"
      :invalid="isError || locked"
      class="mt-6"
    />

    <div class="mt-4 flex items-center justify-between pl-7 pr-6.25 text-[10px] lg:text-xs">
      <p class="text-black/60">
        {{
          sending
            ? 'Sending code…'
            : resendLeft > 0
              ? `Resend code in 0:${String(resendLeft).padStart(2, '0')}`
              : 'You can ask for a new code now.'
        }}
      </p>
      <button
        type="button"
        :disabled="resendLeft > 0 || locked || sending"
        class="rounded font-semibold text-black underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:cursor-not-allowed disabled:opacity-40"
        @click="resend"
      >
        {{ sending ? 'Sending…' : 'Resend' }}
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
        class="flex h-11.5 w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:cursor-not-allowed disabled:opacity-60 lg:h-12 lg:text-sm"
        @click="submit"
      >
        {{ loading ? 'Checking…' : 'Verify code' }}
      </button>
    </div>
  </div>
</template>
