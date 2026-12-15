<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'

// Cash-out and bank transfer, step 3 of 4: verify a server-issued 6-digit OTP before money leaves.
// Confirm (step 4) will not open until this passes.
definePageMeta({
  layout: 'focus',
  middleware: () => {
    const d = useCashOutDraft().value
    if (!d.sourceId || d.amount <= 0) return navigateTo('/cash-out')
  }
})
useHead({ title: 'Cash-out · Code' })

const auth = useAuthStore()
const { draft, title, fee } = useCashOutMode()

async function onVerified(token: string | undefined) {
  draft.value.otpVerified = true
  draft.value.otpToken = token ?? ''
  await navigateTo('/cash-out/confirm')
}
</script>

<template>
  <div class="flex flex-1 flex-col">
    <div class="pt-3">
      <FeaturesScreenHeader
        :title="title"
        back-to="/cash-out/amount"
        back-label="Back to the amount"
      >
        <span class="mr-2 text-[10px] font-medium text-[#123a63]">Step 3 of 4</span>
      </FeaturesScreenHeader>
    </div>
    <FeaturesOtpVerify
      :mobile="auth.user?.mobile ?? ''"
      purpose="cash_out"
      heading="Confirm it is you"
      :text="`To take out ${formatPesoExact(draft.amount + fee)}, enter the 6-digit code sent to`"
      @verified="onVerified"
    />
  </div>
</template>
