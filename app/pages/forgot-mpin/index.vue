<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'

// Forgot MPIN, step 1 of 3: which number. Then a one-time code (verify.vue) and a new MPIN (new.vue).
definePageMeta({ layout: 'auth' })
useHead({ title: 'Forgot MPIN' })

const auth = useAuthStore()
const state = useForgotMpin()
const { formatMobile, isValidMobile } = useValidation()

const mobile = ref(formatMobile(auth.user?.mobile || auth.lastMobile))
const tried = ref(false)
const error = computed(() => (tried.value && !isValidMobile(mobile.value) ? 'Enter your 10-digit mobile number, starting with 9.' : ''))

const backTo = computed(() => (auth.isLoggedIn ? '/settings' : '/login'))

function onInput(event: Event) {
  mobile.value = formatMobile((event.target as HTMLInputElement).value)
}

async function next() {
  tried.value = true
  if (!isValidMobile(mobile.value)) return
  state.value = { ...emptyForgotMpin(), mobile: mobile.value.replace(/\D/g, '') }
  await navigateTo('/forgot-mpin/verify')
}
</script>

<template>
  <div class="flex min-h-dvh w-full flex-col lg:min-h-0 lg:max-w-115 lg:py-12">
    <FeaturesAuthStepHeader
      title="Forgot MPIN"
      :step="1"
      :total="3"
      :back-to="backTo"
      :back-label="auth.isLoggedIn ? 'Back to Settings' : 'Back to Log in'"
    />

    <h1 class="mt-8.75 pl-8.25 pr-7 text-[25px] font-semibold text-brand-900 lg:text-[32px]">
      Reset your MPIN
    </h1>
    <p class="mt-2.25 pl-9 pr-7 text-[11px] text-black/60 lg:text-sm">
      We will send a one-time code to your Pocketly number. Then you choose a new 4-digit MPIN.
    </p>

    <form
      class="flex flex-1 flex-col"
      novalidate
      @submit.prevent="next"
    >
      <div class="mx-7 mt-7">
        <label
          for="forgot-mobile"
          class="block pl-0.75 text-[10px] font-semibold text-black/60 lg:text-xs"
        >Mobile number</label>
        <div class="mt-1.5 flex gap-2">
          <span class="flex h-11.5 items-center rounded-[10px] border-[0.6px] border-gray-500/30 bg-white px-3.5 text-[13px] font-medium text-brand-900">+63</span>
          <input
            id="forgot-mobile"
            :value="mobile"
            type="tel"
            inputmode="numeric"
            autocomplete="tel-national"
            placeholder="917 123 4567"
            maxlength="12"
            class="h-11.5 min-w-0 flex-1 rounded-[10px] border-[0.6px] border-gray-500/30 bg-white px-5 text-[13px] font-medium text-brand-900 outline-none placeholder:text-brand-900/40 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 aria-invalid:border-[#b3261e]"
            :aria-invalid="!!error"
            aria-describedby="forgot-mobile-error"
            @input="onInput"
          >
        </div>
        <p
          id="forgot-mobile-error"
          role="alert"
          class="mt-1 pl-0.75 text-[10px] font-medium text-[#b3261e] lg:text-xs"
        >
          {{ error }}
        </p>
      </div>

      <p class="mx-9 mt-3 text-[10px] text-black/60 lg:text-xs">
        Nobody from Pocketly will ever ask for your MPIN or one-time code, by phone, text or email.
      </p>

      <div class="mt-auto px-14.5 pb-19 pt-10 lg:mt-0 lg:pb-0 lg:pt-10">
        <button
          type="submit"
          class="flex h-11.5 w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 active:scale-[0.99] lg:h-12 lg:text-sm"
        >
          Send code
        </button>
      </div>
    </form>
  </div>
</template>
