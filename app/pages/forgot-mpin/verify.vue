<script setup lang="ts">
// Forgot MPIN, step 2 of 3: verify the server-issued 6-digit OTP and keep its verification_token
definePageMeta({
  layout: 'auth',
  middleware: () => {
    if (!useForgotMpin().value.mobile) return navigateTo('/forgot-mpin')
  }
})
useHead({ title: 'Forgot MPIN · Code' })

const state = useForgotMpin()

async function onVerified(token: string | undefined, code: string) {
  state.value = { ...state.value, code, token: token ?? '' }
  await navigateTo('/forgot-mpin/new')
}
</script>

<template>
  <div class="flex min-h-dvh w-full flex-col lg:min-h-0 lg:max-w-115 lg:py-12">
    <FeaturesAuthStepHeader
      title="Forgot MPIN"
      :step="2"
      :total="3"
      back-to="/forgot-mpin"
      back-label="Back to your number"
    />
    <FeaturesOtpVerify
      :mobile="state.mobile"
      purpose="forgot_mpin"
      heading="Enter the code"
      @verified="onVerified"
    />
  </div>
</template>
