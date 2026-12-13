<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import { WRONG_MPIN } from '~/services/httpApi'

definePageMeta({ layout: 'focus' })

const auth = useAuthStore()
const { isWeakMpin } = useValidation()
const { run, locked, statusText } = useMpinCheck()

const stage = ref<'current' | 'new' | 'done'>('current')
// The backend checks the current MPIN in the same request that sets the new one, so it is held
// here (a plain variable, not reactive state, never stored) only until step 2 is sent.
let currentMpin = ''
const busy = ref(false)
const message = ref('')
const prompt = ref<{ reset: () => void } | null>(null)
const shown = computed(() => message.value || statusText.value)

onBeforeUnmount(() => {
  currentMpin = ''
})

async function onComplete(pin: string) {
  message.value = ''

  if (stage.value === 'current') {
    currentMpin = pin
    prompt.value?.reset()
    stage.value = 'new'
    return
  }

  if (isWeakMpin(pin)) {
    message.value = 'That MPIN is too easy to guess. Choose a different one.'
    prompt.value?.reset()
    return
  }
  if (pin === currentMpin) {
    message.value = 'Your new MPIN must be different from the current one.'
    prompt.value?.reset()
    return
  }

  busy.value = true
  const result = await run(() => auth.changeMpin(currentMpin, pin))
  busy.value = false
  prompt.value?.reset()
  if (!result) {
    // A wrong current MPIN (or the lockout) sends the customer back to step 1
    if (locked.value || statusText.value === WRONG_MPIN) {
      currentMpin = ''
      stage.value = 'current'
    }
    return
  }
  currentMpin = ''
  stage.value = 'done'
}
</script>

<template>
  <FeaturesMpinPrompt
    v-if="stage !== 'done'"
    ref="prompt"
    title="Change MPIN"
    back-to="/settings"
    back-label="Back to Settings"
    :step="stage === 'current' ? 'Step 1 of 2' : 'Step 2 of 2'"
    :heading="stage === 'current' ? 'Enter current MPIN' : 'Create new MPIN'"
    :sub="stage === 'current' ? 'Confirm it is you' : 'Choose 4 digits you will remember'"
    :message="shown"
    :disabled="busy || locked"
    @complete="onComplete"
  />

  <div
    v-else
    class="flex flex-1 flex-col"
  >
    <FeaturesScreenHeader
      title="Change MPIN"
      back-to="/settings"
      back-label="Back to Settings"
    />
    <FeaturesMpinDone
      title="MPIN changed"
      body="Use your new MPIN next time you log in or confirm a payment."
      button-label="Back to settings"
      to="/settings"
    />
  </div>
</template>
