<script setup lang="ts">
import { useRegistrationStore } from '~/stores/registration'
import { useMpinDraft } from '~/composables/useMpinDraft'
import { registerMockUser } from '~/mocks/users'

definePageMeta({
  layout: 'auth',
  // Nothing to confirm (for example after a refresh): enter the MPIN again
  middleware: () => {
    if (!useMpinDraft().has()) return navigateTo('/register/mpin')
  }
})

const MAX_MISMATCHES = 3

const registration = useRegistrationStore()
const draft = useMpinDraft()

const entry = ref<{ reset: () => void } | null>(null)
const message = ref('')
const busy = ref(false)
const mismatches = ref(0)

async function onComplete(pin: string) {
  busy.value = true
  await new Promise(resolve => setTimeout(resolve, 250))

  if (draft.matches(pin)) {
    const created = registerMockUser(registration.fullName, registration.mobile, pin)
    draft.clear()
    if (!created) {
      // Number already has an account: say so, then send them to Log in
      message.value = 'We could not create this account. Try logging in instead.'
      entry.value?.reset()
      registration.reset()
      await new Promise(resolve => setTimeout(resolve, 2000))
      await navigateTo('/login')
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
    back-to="/register/mpin"
    back-label="Back to create your MPIN"
    :message="message"
    error
    :disabled="busy"
    @complete="onComplete"
  />
</template>
