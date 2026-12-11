<script setup lang="ts">
import { setMockUserMpin } from '~/mocks/users'
import { useAccountStore } from '~/stores/account'
import { useAuthStore } from '~/stores/auth'

definePageMeta({
  layout: 'auth',
  // The code was not entered yet: start again
  middleware: () => {
    if (!useState<string>('forgot-verified', () => '').value) return navigateTo('/forgot-mpin')
  }
})

const auth = useAuthStore()
const account = useAccountStore()
const { isWeakMpin } = useValidation()
const verified = useState<string>('forgot-verified', () => '')
const mobile = verified.value // kept here because the page clears it when done

const done = ref(false)
const message = ref('')

async function onComplete(all: string) {
  const first = all.slice(0, 4)
  const second = all.slice(4)
  if (isWeakMpin(first)) {
    message.value = 'That MPIN is too easy to guess. Choose a different one.'
    reset()
    return
  }
  if (first !== second) {
    message.value = 'The MPINs do not match. Please try again.'
    pin.value = first // keep the new MPIN, clear only the confirmation
    return
  }
  setMockUserMpin(mobile, first)
  account.recordMpinChanged(mobile)
  verified.value = ''
  done.value = true
}

const { pin, pressed, addDigit, deleteDigit, reset } = usePinInput({
  length: 8,
  disabled: () => done.value,
  onComplete
})

const rows = computed(() => [
  { label: 'New MPIN', filled: Math.min(pin.value.length, 4) },
  { label: 'Confirm MPIN', filled: Math.max(0, pin.value.length - 4) }
])

watch(
  () => pin.value.length,
  (length) => {
    if (length > 0) message.value = ''
  }
)
</script>

<template>
  <div class="flex min-h-dvh w-full flex-col lg:min-h-0 lg:max-w-[460px] lg:py-12">
    <FeaturesScreenHeader
      title="Forgot MPIN"
      :back-to="done ? (auth.isLoggedIn ? '/settings' : '/login') : '/forgot-mpin'"
      back-label="Go back"
    >
      <span
        v-if="!done"
        class="text-[9px] font-medium text-black/60"
      >Step 2 of 2</span>
    </FeaturesScreenHeader>

    <template v-if="!done">
      <h1 class="mt-[28px] pl-[36px] text-[25px] font-semibold text-[#0b153b] lg:text-[32px]">
        Create a new MPIN.
      </h1>
      <p class="mt-[8px] pl-[37px] pr-[27px] text-[11px] text-black/60 lg:text-sm">
        Pick 4-digits you will remember. Avoid birthdays and repeated numbers.
      </p>

      <div
        class="mx-[33px] mt-[34px] flex flex-col gap-[7px] rounded-[15px] border-[0.3px] border-black/10 bg-white pb-[18px] pl-[36px] pr-[35px] pt-[22px] shadow-[4px_4px_8px_rgba(0,0,0,0.05)]"
        role="img"
        :aria-label="`New MPIN: ${rows[0]!.filled} of 4 digits. Confirm MPIN: ${rows[1]!.filled} of 4 digits.`"
      >
        <div
          v-for="row in rows"
          :key="row.label"
          class="flex h-[18px] items-center justify-between"
        >
          <span class="text-[12px] font-medium text-black">{{ row.label }}</span>
          <span class="flex gap-[10px]">
            <span
              v-for="n in 4"
              :key="n"
              class="size-[15px] rounded-full border border-[#153a6e]"
              :class="n <= row.filled ? 'bg-[#153a6e]' : ''"
            />
          </span>
        </div>
      </div>

      <p
        class="mt-[12px] min-h-[16px] px-[33px] text-[9px] font-medium text-[#b3261e]"
        aria-live="assertive"
        aria-atomic="true"
      >
        {{ message }}
      </p>

      <div class="mt-auto px-[35px] pb-[62px] pt-4 lg:mt-8 lg:pb-0">
        <FeaturesPinKeypad
          :pressed="pressed"
          @digit="addDigit"
          @delete="deleteDigit"
        />
      </div>
    </template>

    <FeaturesMpinDone
      v-else
      title="MPIN changed"
      body="Use your new MPIN next time you log in or confirm a payment. This was added to your audit logs."
      :button-label="auth.isLoggedIn ? 'Back to settings' : 'Back to log in'"
      :to="auth.isLoggedIn ? '/settings' : '/login'"
    />
  </div>
</template>
