<script setup lang="ts">
import { useRegistrationStore } from '~/stores/registration'
import { useMpinDraft } from '~/composables/useMpinDraft'

definePageMeta({
  layout: 'auth',
  // Name and number first
  middleware: () => {
    if (!useRegistrationStore().mobile) return navigateTo('/register')
  }
})

const { isWeakMpin } = useValidation()
const draft = useMpinDraft()

const entry = ref<{ reset: () => void } | null>(null)
const message = ref('')
const busy = ref(false)

async function onComplete(pin: string) {
  busy.value = true
  await new Promise(resolve => setTimeout(resolve, 250)) // lets the 4th dot show
  if (isWeakMpin(pin)) {
    message.value = 'That MPIN is too easy to guess. Choose a different one.'
    entry.value?.reset()
    busy.value = false
    return
  }
  draft.save(pin)
  await navigateTo('/register/confirm-mpin')
}
</script>

<template>
  <FeaturesMpinEntry
    ref="entry"
    title="Create MPIN"
    heading="Create your MPIN"
    :step="2"
    :total="4"
    back-to="/register"
    back-label="Back to verify your number"
    :message="message"
    error
    :disabled="busy"
    @complete="onComplete"
  />
</template>
