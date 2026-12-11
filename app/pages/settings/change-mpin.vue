<script setup lang="ts">
import { findMockUser, setMockUserMpin } from '~/mocks/users'
import { useAccountStore } from '~/stores/account'
import { useAuthStore } from '~/stores/auth'

definePageMeta({ layout: 'focus' })

const auth = useAuthStore()
const account = useAccountStore()
const { isWeakMpin } = useValidation()
const { check, locked, statusText } = useMpinCheck()

const stage = ref<'current' | 'new' | 'done'>('current')
const busy = ref(false)
const message = ref('')
const prompt = ref<{ reset: () => void } | null>(null)
const shown = computed(() => message.value || statusText.value)

async function onComplete(pin: string) {
  busy.value = true
  message.value = ''

  if (stage.value === 'current') {
    const ok = await check(pin) // only compared, never stored
    busy.value = false
    prompt.value?.reset()
    if (ok) stage.value = 'new'
    return
  }

  const mobile = auth.user?.mobile ?? ''
  busy.value = false
  if (isWeakMpin(pin)) {
    message.value = 'That MPIN is too easy to guess. Choose a different one.'
    prompt.value?.reset()
    return
  }
  if (findMockUser(mobile, pin)) {
    message.value = 'Your new MPIN must be different from your current one.'
    prompt.value?.reset()
    return
  }
  setMockUserMpin(mobile, pin)
  account.recordMpinChanged(mobile)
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
      body="Use your new MPIN next time you log in or confirm a payment. This was added to your audit logs."
      button-label="Back to settings"
      to="/settings"
    />
  </div>
</template>
