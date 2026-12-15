<script setup lang="ts">
import { useRegistrationStore } from '~/stores/registration'

// Sign-up step 2: prove the mobile number with a server-issued 6-digit OTP
definePageMeta({
  layout: 'auth',
  // No number yet (for example the page was refreshed): start from Create Account
  middleware: () => {
    if (!useRegistrationStore().mobile) return navigateTo('/register')
  }
})
useHead({ title: 'Verify your number' })

const registration = useRegistrationStore()

async function onVerified(token: string | undefined) {
  registration.setVerified(token ?? '')
  await navigateTo('/register/mpin')
}
</script>

<template>
  <div class="flex min-h-dvh w-full flex-col lg:min-h-0 lg:max-w-115 lg:py-12">
    <FeaturesAuthStepHeader
      title="Verify"
      :step="2"
      :total="5"
      back-to="/register"
      back-label="Back to create account"
    />
    <FeaturesOtpVerify
      :mobile="registration.mobile"
      purpose="register"
      heading="Verify your number"
      @verified="onVerified"
    />
  </div>
</template>
