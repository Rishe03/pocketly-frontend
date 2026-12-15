<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import { RESET_OFFLINE } from '~/services/httpApi'

// Forgot MPIN, step 3 of 3: choose and confirm a new MPIN, then POST /auth/reset-mpin with the
// passed code. The MPIN goes only into that one request; the first entry waits in useMpinDraft.
definePageMeta({
  layout: 'auth',
  middleware: () => {
    if (!useForgotMpin().value.code) return navigateTo('/forgot-mpin')
  }
})
useHead({ title: 'Forgot MPIN · New MPIN' })

const auth = useAuthStore()
const state = useForgotMpin()
const draft = useMpinDraft()
const { isWeakMpin } = useValidation()

const stage = ref<'new' | 'confirm' | 'done'>('new')
const busy = ref(false)
const message = ref('')
const failed = ref(false)

const { pin, pressed, addDigit, deleteDigit, reset } = usePinInput({
  disabled: () => busy.value || stage.value === 'done',
  onComplete: value => onComplete(value)
})

async function onComplete(value: string) {
  busy.value = true
  await new Promise(resolve => setTimeout(resolve, 250)) // lets the 4th dot show
  if (stage.value === 'new') {
    // An easy MPIN is the customer's choice: say so on the confirm step, do not refuse it
    draft.save(value)
    message.value = isWeakMpin(value) ? WEAK_MPIN_NOTE : ''
    stage.value = 'confirm'
    reset()
    busy.value = false
    return
  }
  if (!draft.matches(value)) {
    draft.clear()
    message.value = 'The MPINs did not match. Choose your new MPIN again.'
    stage.value = 'new'
    reset()
    busy.value = false
    return
  }
  const result = await auth.resetMpin({ mobile: state.value.mobile, code: state.value.code, token: state.value.token || undefined, newMpin: value })
  draft.clear()
  reset()
  busy.value = false
  if (result.ok) {
    stage.value = 'done'
    state.value = emptyForgotMpin()
    return
  }
  failed.value = true
  message.value = result.message === RESET_OFFLINE ? result.message : `${result.message} You can also reset it at any Pocketly cashier with a valid ID.`
}

onBeforeUnmount(() => draft.clear())

const heading = computed(() => (stage.value === 'confirm' ? 'Confirm your new MPIN' : 'Choose a new MPIN'))
</script>

<template>
  <div class="flex min-h-dvh w-full flex-col lg:min-h-0 lg:max-w-115 lg:py-12">
    <FeaturesAuthStepHeader
      title="Forgot MPIN"
      :step="3"
      :total="3"
      :back-to="auth.isLoggedIn ? '/settings' : '/login'"
      :back-label="auth.isLoggedIn ? 'Back to Settings' : 'Back to Log in'"
    />

    <!-- Done -->
    <section
      v-if="stage === 'done'"
      class="flex flex-1 flex-col"
      aria-labelledby="reset-done"
    >
      <div class="mx-5.5 mt-10 flex flex-col items-center rounded-[25px] bg-white px-6 py-7 text-center">
        <span class="grid size-14 place-items-center rounded-full bg-[#e3f1ea] text-[#0f5132]">
          <UIcon
            name="i-lucide-check"
            class="size-7"
            aria-hidden="true"
          />
        </span>
        <h1
          id="reset-done"
          class="mt-3.5 text-[18px] font-bold text-brand-900"
          role="status"
        >
          Your MPIN was changed
        </h1>
        <p class="mt-1.5 text-[11px] text-[#4a5b73] lg:text-sm">
          Use your new MPIN the next time you log in.
        </p>
      </div>
      <div class="mt-auto px-14.5 pb-19 pt-10 lg:mt-0 lg:pb-0 lg:pt-10">
        <NuxtLink
          :to="auth.isLoggedIn ? '/settings' : '/login'"
          class="flex h-11.5 w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 lg:h-12 lg:text-sm"
        >
          {{ auth.isLoggedIn ? 'Back to Settings' : 'Log in' }}
        </NuxtLink>
      </div>
    </section>

    <template v-else>
      <h1 class="mt-8.75 pl-8.5 text-[25px] font-semibold text-brand-900 lg:text-[32px]">
        {{ heading }}
      </h1>
      <p class="mt-2.25 pl-9 pr-7 text-[11px] font-medium text-black/60 lg:text-sm">
        {{ stage === 'confirm' ? 'Enter the same 4 digits again.' : 'Pick 4 digits that are hard to guess. Never share them.' }}
      </p>

      <FeaturesPinDots
        :filled="pin.length"
        class="mt-7.5"
      />

      <p
        class="mt-4.5 min-h-4 px-7 text-center text-[10px] font-medium lg:text-xs"
        :class="message === WEAK_MPIN_NOTE ? 'text-[#6b4300]' : 'text-[#b3261e]'"
        aria-live="assertive"
        aria-atomic="true"
      >
        {{ message }}
      </p>
      <p
        v-if="failed && auth.isLoggedIn"
        class="mx-7 mt-1 text-center text-[10px] text-black/60 lg:text-xs"
      >
        <NuxtLink
          :to="{ path: '/support', query: { topic: 'account', back: '/settings' } }"
          class="font-semibold text-brand-900 underline focus-visible:outline-2 focus-visible:outline-brand-700"
        >Contact support</NuxtLink>
      </p>

      <div class="mt-7 px-8.75">
        <FeaturesPinKeypad
          :disabled="busy"
          :pressed="pressed"
          @digit="addDigit"
          @delete="deleteDigit"
        />
      </div>
      <p
        v-if="busy"
        role="status"
        class="mt-4 text-center text-[11px] text-black/60"
      >
        {{ stage === 'confirm' ? 'Saving your new MPIN…' : '' }}
      </p>
    </template>
  </div>
</template>
