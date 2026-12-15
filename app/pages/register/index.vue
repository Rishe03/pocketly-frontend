<script setup lang="ts">
import { useRegistrationStore } from '~/stores/registration'

definePageMeta({ layout: 'auth' })

const { digitsOnly, formatMobile, isValidName, isValidMobile, isValidEmail } = useValidation()
const registration = useRegistrationStore()

const fullName = ref(registration.fullName)
const mobile = ref(formatMobile(registration.mobile))
const email = ref(registration.email)
const agreed = ref(false)
const submitted = ref(false)
const touched = reactive({ fullName: false, mobile: false, email: false })

const nameInput = ref<HTMLInputElement | null>(null)
const mobileInput = ref<HTMLInputElement | null>(null)
const emailInput = ref<HTMLInputElement | null>(null)
const agreeInput = ref<HTMLInputElement | null>(null)

const errors = computed(() => ({
  fullName: isValidName(fullName.value) ? '' : 'Enter your full name, using letters only.',
  mobile: isValidMobile(mobile.value) ? '' : 'Enter a 10-digit mobile number starting with 9.',
  email: isValidEmail(email.value) ? '' : 'Enter a valid email address.',
  agreed: agreed.value ? '' : 'Please agree to continue.'
}))

// Errors appear after the field is left, or after the first submit attempt
const shown = computed(() => ({
  fullName: touched.fullName || submitted.value ? errors.value.fullName : '',
  mobile: touched.mobile || submitted.value ? errors.value.mobile : '',
  email: touched.email || submitted.value ? errors.value.email : '',
  agreed: submitted.value ? errors.value.agreed : ''
}))

function onMobileInput(e: Event) {
  const el = e.target as HTMLInputElement
  mobile.value = formatMobile(el.value)
  el.value = mobile.value // also clears rejected characters when the ref doesn't change
}

async function onSubmit() {
  submitted.value = true
  const order = [
    ['fullName', nameInput],
    ['mobile', mobileInput],
    ['email', emailInput],
    ['agreed', agreeInput]
  ] as const
  const firstInvalid = order.find(([key]) => errors.value[key])
  if (firstInvalid) {
    await nextTick()
    firstInvalid[1].value?.focus()
    return
  }
  registration.setDetails({
    fullName: fullName.value.trim().replace(/\s+/g, ' '),
    mobile: digitsOnly(mobile.value),
    email: email.value.trim().toLowerCase()
  })
  await navigateTo('/register/verify')
}

const fieldBase
  = 'h-11.5 w-full rounded-[10px] border-[0.6px] border-[#808080]/30 text-brand-900 outline-none focus-visible:border-brand-700 focus-visible:ring-2 focus-visible:ring-brand-700/30 aria-invalid:border-[#b3261e] lg:h-12'
const textField = `${fieldBase} bg-white px-3.25 text-[10px] placeholder:text-black/30 lg:text-sm`
const mobileField = `${fieldBase} bg-[#f3f6f9] pl-3.75 pr-3.25 text-[13px] font-medium placeholder:text-brand-900/40 lg:bg-white lg:text-base`
const labelCls = 'block pl-0.75 text-[10px] font-semibold text-black/60 lg:text-xs'
const errorCls = 'mt-1.25 pl-0.75 text-[10px] font-medium text-[#b3261e] lg:text-xs'
</script>

<template>
  <div class="flex min-h-dvh w-full flex-col pb-10 lg:min-h-0 lg:max-w-115 lg:py-12">
    <FeaturesAuthStepHeader
      title="Create Account"
      :step="1"
      :total="5"
      back-to="/login"
      back-label="Back to log in"
    />

    <form
      novalidate
      class="flex flex-1 flex-col px-6.5"
      @submit.prevent="onSubmit"
    >
      <h1 class="mt-9.25 pl-2.25 text-[25px] font-semibold text-brand-900 lg:text-[32px]">
        Create your Account
      </h1>
      <p class="mt-2.25 pl-2.75 text-[11px] font-medium text-black/60 lg:text-sm">
        It takes about a minute. Your account starts at ₱0.00.
      </p>

      <!-- Full name -->
      <label
        for="fullName"
        :class="[labelCls, 'mt-8.75']"
      >Full name</label>
      <input
        id="fullName"
        ref="nameInput"
        v-model="fullName"
        type="text"
        name="name"
        autocomplete="name"
        maxlength="60"
        placeholder="Enter your name"
        :class="[textField, 'mt-1.75']"
        :aria-invalid="!!shown.fullName"
        :aria-describedby="shown.fullName ? 'fullName-error' : undefined"
        @blur="touched.fullName = true"
      >
      <p
        v-if="shown.fullName"
        id="fullName-error"
        role="alert"
        :class="errorCls"
      >
        {{ shown.fullName }}
      </p>

      <!-- Mobile number -->
      <label
        for="mobile"
        :class="[labelCls, 'mt-8.75']"
      >
        Mobile Number<span class="sr-only"> (country code +63)</span>
      </label>
      <div class="mt-2.25 flex gap-4.5">
        <span
          aria-hidden="true"
          class="flex h-11.5 w-14.75 shrink-0 items-center justify-center rounded-[10px] border-[0.6px] border-[#808080]/30 bg-[#e2e9f0] text-[12px] font-medium text-brand-900 lg:h-12 lg:text-sm"
        >
          +63
        </span>
        <input
          id="mobile"
          ref="mobileInput"
          :value="mobile"
          type="tel"
          name="mobile"
          inputmode="numeric"
          autocomplete="tel-national"
          maxlength="12"
          placeholder="9XX XXX XXXX"
          :class="[mobileField, 'min-w-0 flex-1']"
          :aria-invalid="!!shown.mobile"
          :aria-describedby="shown.mobile ? 'mobile-help mobile-error' : 'mobile-help'"
          @input="onMobileInput"
          @blur="touched.mobile = true"
        >
      </div>
      <p
        v-if="shown.mobile"
        id="mobile-error"
        role="alert"
        :class="errorCls"
      >
        {{ shown.mobile }}
      </p>
      <p
        id="mobile-help"
        class="mt-3.5 pl-0.75 text-[10px] text-black/60 lg:text-xs"
      >
        This is your login. Use a number you own.
      </p>

      <!-- Email -->
      <label
        for="email"
        :class="[labelCls, 'mt-5.5']"
      >Email</label>
      <input
        id="email"
        ref="emailInput"
        v-model="email"
        type="email"
        name="email"
        inputmode="email"
        autocomplete="email"
        autocapitalize="off"
        maxlength="254"
        placeholder="Enter your email"
        :class="[textField, 'mt-1.75']"
        :aria-invalid="!!shown.email"
        :aria-describedby="shown.email ? 'email-error' : undefined"
        @blur="touched.email = true"
      >
      <p
        v-if="shown.email"
        id="email-error"
        role="alert"
        :class="errorCls"
      >
        {{ shown.email }}
      </p>

      <!-- Terms -->
      <div class="mt-5.75 flex items-start gap-2.5 pl-1.25">
        <div class="relative mt-0.75 size-6 shrink-0">
          <input
            id="agree"
            ref="agreeInput"
            v-model="agreed"
            type="checkbox"
            class="peer absolute inset-0 size-full cursor-pointer opacity-0"
            :aria-invalid="!!shown.agreed"
            :aria-describedby="shown.agreed ? 'agree-error' : undefined"
          >
          <span
            aria-hidden="true"
            class="pointer-events-none absolute inset-0 grid place-items-center rounded-[5px] border border-[#808080]/20 bg-brand-50 text-white peer-checked:border-brand-900 peer-checked:bg-brand-900 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-700/40 peer-aria-invalid:border-[#b3261e] lg:bg-white"
          >
            <UIcon
              v-if="agreed"
              name="i-lucide-check"
              class="size-4"
            />
          </span>
        </div>
        <label
          for="agree"
          class="max-w-68.75 text-[10px] text-black lg:max-w-none lg:text-xs"
        >
          I agree to the
          <NuxtLink
            to="/terms"
            target="_blank"
            class="font-semibold underline"
          >Terms &amp; Conditions</NuxtLink>
          and the
          <NuxtLink
            to="/security"
            target="_blank"
            class="font-semibold underline"
          >Security Policy.</NuxtLink>
        </label>
      </div>
      <p
        v-if="shown.agreed"
        id="agree-error"
        role="alert"
        :class="[errorCls, 'pl-10.5']"
      >
        {{ shown.agreed }}
      </p>

      <!-- Submit -->
      <button
        type="submit"
        class="mx-auto mt-auto h-11.5 w-full max-w-69.25 rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 active:scale-[0.99] lg:mt-10 lg:h-12 lg:text-sm"
      >
        Continue
      </button>

      <p class="mt-5 text-center text-[10px] text-black/60 lg:text-xs">
        Already have an account?
        <NuxtLink
          to="/login"
          class="font-bold"
        >Log in</NuxtLink>
      </p>
    </form>
  </div>
</template>
