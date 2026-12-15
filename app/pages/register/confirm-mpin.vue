<script setup lang="ts">
import { useRegistrationStore } from '~/stores/registration'
import { useMpinDraft } from '~/composables/useMpinDraft'
import { useAuthStore } from '~/stores/auth'
import { NETWORK_MESSAGE } from '~/services/api'

definePageMeta({
  layout: 'auth',
  // Nothing to confirm (for example after a refresh): enter the MPIN again
  middleware: () => {
    if (!useMpinDraft().has()) return navigateTo('/register/mpin')
  }
})

const MAX_MISMATCHES = 3

const registration = useRegistrationStore()
const auth = useAuthStore()
const draft = useMpinDraft()

const entry = ref<{ reset: () => void } | null>(null)
// An easy MPIN from the step before: a note, not an error
const message = ref(draft.isWeak() ? WEAK_MPIN_NOTE : '')
const isNote = computed(() => message.value === WEAK_MPIN_NOTE)
const busy = ref(false)
const mismatches = ref(0)

async function onComplete(pin: string) {
  busy.value = true
  await new Promise(resolve => setTimeout(resolve, 250))

  if (draft.matches(pin)) {
    // The server creates the account; the MPIN is sent once and not kept
    const result = await auth.register({
      fullName: registration.fullName,
      mobile: registration.mobile,
      email: registration.email,
      mpin: pin,
      verificationToken: registration.verificationToken || undefined
    })
    if (!result.ok && result.message === NETWORK_MESSAGE) {
      // Nothing was created: they can try the confirmation again
      message.value = result.message
      entry.value?.reset()
      busy.value = false
      return
    }
    draft.clear()
    if (!result.ok) {
      // For example the number already has an account: say so, then move on
      message.value = result.message
      entry.value?.reset()
      const next = /log in|already registered/i.test(result.message) ? '/login' : '/register'
      registration.reset()
      await new Promise(resolve => setTimeout(resolve, 2000))
      await navigateTo(next)
      return
    }
    registration.setMpinSet()
    await navigateTo('/register/spending-cap')
    return
  }

  mismatches.value++
  if (mismatches.value >= MAX_MISMATCHES) {
    draft.clear()
    await navigateTo('/register/mpin')
    return
  }
  message.value = 'The MPINs do not match. Please try again.'
  entry.value?.reset()
  busy.value = false
}

// Leaving this page for any reason wipes the first entry
onBeforeUnmount(() => draft.clear())
</script>

<template>
  <FeaturesMpinEntry
    ref="entry"
    title="Confirm MPIN"
    heading="Confirm your MPIN"
    :step="4"
    :total="5"
    back-to="/register/mpin"
    back-label="Back to create your MPIN"
    :message="message"
    :error="!isNote"
    :disabled="busy"
    @complete="onComplete"
  />
</template>
