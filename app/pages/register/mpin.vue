<script setup lang="ts">
import { useRegistrationStore } from '~/stores/registration'
import { useMpinDraft } from '~/composables/useMpinDraft'

definePageMeta({
  layout: 'auth',
  // Name and number first
  middleware: () => {
    const registration = useRegistrationStore()
    if (!registration.mobile) return navigateTo('/register')
    if (!registration.verified) return navigateTo('/register/verify') // the number is checked first
  }
})

const { isWeakMpin } = useValidation()
const draft = useMpinDraft()

const entry = ref<{ reset: () => void } | null>(null)
const busy = ref(false)

async function onComplete(pin: string) {
  busy.value = true
  await new Promise(resolve => setTimeout(resolve, 250)) // lets the 4th dot show
  // An easy MPIN is allowed: the next step says so and asks for it again
  draft.save(pin, isWeakMpin(pin))
  await navigateTo('/register/confirm-mpin')
}
</script>

<template>
  <FeaturesMpinEntry
    ref="entry"
    title="Create MPIN"
    heading="Create your MPIN"
    :step="3"
    :total="5"
    back-to="/register/verify"
    back-label="Back to verify your number"
    :disabled="busy"
    @complete="onComplete"
  />
</template>
