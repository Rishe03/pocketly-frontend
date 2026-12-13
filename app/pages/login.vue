<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import { homeFor } from '~/utils/roles'

definePageMeta({ layout: 'auth' })

const auth = useAuthStore()
const route = useRoute()
const { formatMobile, isValidMobile, isValidMpin } = useValidation()

const mobile = ref(formatMobile(auth.lastMobile))
const mpin = ref('')
const error = ref('')
const loading = ref(false)

const notice = route.query.reason === 'idle'
  ? 'You were logged out because of inactivity. Please log in again.'
  : route.query.reason === 'expired'
    ? 'Your session ended. Please log in again.'
    : ''

const onMobileInput = (event: Event) => {
  mobile.value = formatMobile((event.target as HTMLInputElement).value)
}

const addDigit = (digit: string) => {
  if (!loading.value && mpin.value.length < 4) mpin.value += digit
}
const removeDigit = () => {
  mpin.value = mpin.value.slice(0, -1)
}

const canSubmit = computed(() => isValidMobile(mobile.value) && isValidMpin(mpin.value))

const onLogin = async () => {
  if (loading.value) return
  error.value = ''

  if (!canSubmit.value) {
    error.value = 'Enter your 10-digit mobile number and 4-digit MPIN.'
    return
  }

  loading.value = true
  const result = await auth.login(mobile.value.replace(/\D/g, ''), mpin.value)
  loading.value = false

  if (!result.ok) {
    error.value = result.message
    mpin.value = '' // always clear the MPIN after a failed try
    return
  }
  // Each role has its own home: customers -> Home, cashiers -> the counter, admins -> the admin page
  await navigateTo(homeFor(auth.role))
}

// ---- Keyboard highlights ----
// pressedKeys holds the keys being held right now: '0'-'9', 'Backspace', 'Enter'.
// The keypad and the Log in button read it to light up.
const pressedKeys = ref<string[]>([])
const timers = new Map<string, ReturnType<typeof setTimeout>>()

const press = (key: string) => {
  clearTimeout(timers.get(key))
  if (!pressedKeys.value.includes(key)) pressedKeys.value = [...pressedKeys.value, key]
}

// Keep the highlight for a moment after release so fast taps are still visible
const release = (key: string) => {
  clearTimeout(timers.get(key))
  timers.set(
    key,
    setTimeout(() => {
      pressedKeys.value = pressedKeys.value.filter(k => k !== key)
    }, 100)
  )
}

const releaseAll = () => {
  timers.forEach(timer => clearTimeout(timer))
  timers.clear()
  pressedKeys.value = []
}

const onKeydown = (event: KeyboardEvent) => {
  const target = event.target as HTMLElement
  if (target.closest('a')) return // let links work normally
  if (event.ctrlKey || event.metaKey || event.altKey) return // keep browser shortcuts

  if (event.key === 'Enter') {
    event.preventDefault()
    if (!event.repeat) {
      press('Enter')
      onLogin()
    }
    return
  }

  if (target.tagName === 'INPUT') return // typing in the mobile number box

  if (/^\d$/.test(event.key)) {
    event.preventDefault()
    if (!event.repeat) {
      press(event.key)
      addDigit(event.key)
    }
  } else if (event.key === 'Backspace') {
    event.preventDefault()
    press('Backspace')
    removeDigit()
  }
}

const onKeyup = (event: KeyboardEvent) => {
  if (event.key === 'Enter' || event.key === 'Backspace' || /^\d$/.test(event.key)) {
    release(event.key)
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('keyup', onKeyup)
  window.addEventListener('blur', releaseAll)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('keyup', onKeyup)
  window.removeEventListener('blur', releaseAll)
  releaseAll()
})
</script>

<template>
  <div class="flex min-h-screen flex-col pb-8 lg:min-h-0 lg:w-100 lg:pb-0">
    <FeaturesAuthHeader />

    <form
      class="pl-10 pr-7.5 pt-6.75 lg:p-0"
      novalidate
      @submit.prevent="onLogin"
    >
      <h1 class="sr-only lg:not-sr-only lg:mb-5 lg:text-center lg:text-2xl lg:font-semibold lg:text-brand-900">
        Welcome back
      </h1>

      <p
        v-if="notice"
        role="status"
        class="mb-3 rounded-[10px] bg-brand-100 px-3 py-2 text-center text-[11px] text-brand-900"
      >
        {{ notice }}
      </p>

      <label
        for="mobile"
        class="pl-2 text-[10px] font-medium text-black/60 lg:text-xs"
      >Mobile Number</label>
      <div class="mt-3.5 flex gap-4.5 lg:mt-2">
        <span class="flex h-11.5 w-14.75 shrink-0 items-center justify-center rounded-[10px] border-[0.6px] border-gray-500/30 bg-brand-50 text-xs font-medium text-brand-900">
          +63
        </span>
        <input
          id="mobile"
          :value="mobile"
          type="tel"
          inputmode="numeric"
          autocomplete="tel-national"
          placeholder="917 123 4567"
          maxlength="12"
          class="h-11.5 min-w-0 flex-1 rounded-[10px] border-[0.6px] border-gray-500/30 bg-white px-6.25 text-[13px] font-medium text-brand-900 outline-none placeholder:text-brand-900/40 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30"
          @input="onMobileInput"
        >
      </div>

      <p class="mt-4.25 text-center text-[11px] font-medium text-brand-900 lg:mt-6 lg:text-sm">
        Enter your 4-digit MPIN
      </p>
      <div class="mt-3">
        <FeaturesPinDots :filled="mpin.length" />
      </div>

      <div class="mt-7.5 lg:mt-5">
        <FeaturesPinKeypad
          :disabled="loading"
          :pressed="pressedKeys"
          @digit="addDigit"
          @delete="removeDigit"
        />
      </div>

      <p
        v-if="error"
        role="alert"
        class="mt-3 text-center text-[11px] text-red-700"
      >
        {{ error }}
      </p>

      <button
        type="submit"
        :disabled="loading"
        class="mx-auto mt-8 block h-11.5 w-69.25 max-w-full cursor-pointer rounded-[10px] bg-[linear-gradient(90deg,#0b153b,#153a6e_66.3%)] text-xs font-bold text-white outline-none transition duration-75 hover:brightness-125 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70 lg:mt-5 lg:h-11 lg:w-full"
        :class="pressedKeys.includes('Enter') ? 'scale-[0.98] brightness-125' : ''"
      >
        {{ loading ? 'Logging in…' : 'Log in' }}
      </button>
    </form>

    <div class="mt-7.5 flex flex-col items-center gap-4 text-[11px] text-brand-900 lg:mt-5 lg:gap-2 lg:text-xs">
      <NuxtLink
        to="/forgot-mpin"
        class="font-medium underline"
      >Forgot MPIN?</NuxtLink>
      <p class="text-brand-900/80">
        New To Pocketly?
        <NuxtLink
          to="/register"
          class="font-bold text-brand-900 underline"
        >Create Account</NuxtLink>
      </p>
    </div>

    <p class="mt-12 px-10 text-center text-[10px] leading-snug text-brand-900/80 lg:mt-6 lg:px-0">
      By continuing, you agree to our
      <NuxtLink
        to="/terms"
        class="font-bold text-brand-900 underline"
      >Terms &amp; Conditions</NuxtLink><br>
      and
      <NuxtLink
        to="/security"
        class="font-bold text-brand-900 underline"
      >Security Policy</NuxtLink>.
    </p>
  </div>
</template>
