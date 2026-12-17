<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import { WRONG_MPIN } from '~/services/httpApi'

definePageMeta({ layout: 'settings' })

const auth = useAuthStore()
const { isWeakMpin } = useValidation()
const { run, locked, statusText } = useMpinCheck()

const stage = ref<'current' | 'new' | 'done'>('current')
// The backend checks the current MPIN in the same request that sets the new one, so it is held
// here (a plain variable, not reactive state, never stored) only until step 2 is sent.
let currentMpin = ''
let weakChoice = '' // an easy new MPIN waiting to be entered again (same rules as currentMpin)
const busy = ref(false)
const message = ref('')
const prompt = ref<{ reset: () => void } | null>(null)
const shown = computed(() => message.value || statusText.value)

onBeforeUnmount(() => {
  currentMpin = ''
  weakChoice = ''
})

async function onComplete(pin: string) {
  message.value = ''

  if (stage.value === 'current') {
    currentMpin = pin
    prompt.value?.reset()
    stage.value = 'new'
    return
  }

  if (pin === currentMpin) {
    message.value = 'Your new MPIN must be different from the current one.'
    prompt.value?.reset()
    return
  }

  // An easy MPIN is allowed, but only after the customer enters the same one a second time
  if (isWeakMpin(pin) && pin !== weakChoice) {
    weakChoice = pin
    message.value = WEAK_MPIN_NOTE
    prompt.value?.reset()
    return
  }
  weakChoice = ''

  busy.value = true
  const result = await run(() => auth.changeMpin(currentMpin, pin))
  busy.value = false
  prompt.value?.reset()
  if (!result) {
    // A wrong current MPIN (or the lockout) sends the customer back to step 1
    if (locked.value || statusText.value === WRONG_MPIN) {
      currentMpin = ''
      weakChoice = ''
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
    class="lg:mx-auto lg:w-full lg:max-w-120 lg:rounded-[25px] lg:bg-white lg:pb-10"
    title="Change MPIN"
    back-to="/settings"
    back-label="Back to Settings"
    :step="stage === 'current' ? 'Step 1 of 2' : 'Step 2 of 2'"
    :heading="stage === 'current' ? 'Enter current MPIN' : 'Create new MPIN'"
    :sub="stage === 'current' ? 'Confirm it is you' : 'Choose 4 digits you will remember'"
    :message="shown"
    :note="shown === WEAK_MPIN_NOTE"
    :disabled="busy || locked"
    @complete="onComplete"
  />

  <div
    v-else
    class="flex flex-1 flex-col lg:mx-auto lg:w-full lg:max-w-120 lg:rounded-[25px] lg:bg-white lg:pb-10"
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
