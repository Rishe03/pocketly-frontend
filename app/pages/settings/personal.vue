<script setup lang="ts">
import { renameMockUser } from '~/mocks/users'
import { useAccountStore } from '~/stores/account'
import { useAuthStore } from '~/stores/auth'

definePageMeta({ layout: 'focus' })

const auth = useAuthStore()
const account = useAccountStore()
const { isValidName, isValidEmail } = useValidation()

const name = ref(auth.user?.name ?? '')
const email = ref(account.profile.email)
const submitted = ref(false)
const saved = ref(false)
const touched = reactive({ name: false, email: false })
const nameInput = ref<HTMLInputElement | null>(null)
const emailInput = ref<HTMLInputElement | null>(null)

const errors = computed(() => ({
  name: isValidName(name.value) ? '' : 'Enter your full name, using letters only.',
  email: isValidEmail(email.value) ? '' : 'Enter a valid email address.'
}))
const shown = computed(() => ({
  name: touched.name || submitted.value ? errors.value.name : '',
  email: touched.email || submitted.value ? errors.value.email : ''
}))

async function onSave() {
  submitted.value = true
  saved.value = false
  const first = [
    ['name', nameInput],
    ['email', emailInput]
  ] as const
  const bad = first.find(([key]) => errors.value[key])
  if (bad) {
    await nextTick()
    bad[1].value?.focus()
    return
  }
  const cleanName = name.value.trim().replace(/\s+/g, ' ')
  if (auth.user) {
    renameMockUser(auth.user.mobile, cleanName)
    auth.user = { ...auth.user, name: cleanName }
  }
  account.setProfile({ email: email.value.trim().toLowerCase() })
  name.value = cleanName
  saved.value = true
}

const labelCls = 'block pl-[10px] text-[11px] font-bold text-[#4a5b73] lg:text-sm'
const inputCls
  = 'mt-[15px] h-[46px] w-full rounded-[10px] border-[0.6px] border-[#808080]/30 bg-white px-[18px] text-[11px] text-[#0b153b] outline-none placeholder:text-[#4a5b73]/40 focus-visible:border-[#153a6e] focus-visible:ring-2 focus-visible:ring-[#153a6e]/30 aria-invalid:border-[#b3261e] lg:h-12 lg:text-sm'
const readonlyCls
  = 'mt-[15px] h-[46px] w-full rounded-[10px] border-[0.6px] border-[#808080]/30 bg-[#e8eef7] px-[18px] text-[11px] text-[#4a5b73] outline-none focus-visible:ring-2 focus-visible:ring-[#153a6e]/30 lg:h-12 lg:text-sm'
</script>

<template>
  <div class="flex flex-1 flex-col">
    <FeaturesScreenHeader
      title="Personal Information"
      back-to="/settings"
      back-label="Back to Settings"
    />

    <form
      class="flex flex-1 flex-col px-[33px]"
      novalidate
      @submit.prevent="onSave"
    >
      <label
        for="pi-name"
        :class="[labelCls, 'mt-[24px]']"
      >Full name</label>
      <input
        id="pi-name"
        ref="nameInput"
        v-model="name"
        type="text"
        maxlength="60"
        autocomplete="name"
        placeholder="Enter your name"
        :class="inputCls"
        :aria-invalid="!!shown.name"
        :aria-describedby="shown.name ? 'pi-name-error' : undefined"
        @blur="touched.name = true"
        @input="saved = false"
      >
      <UiFieldError
        v-if="shown.name"
        id="pi-name-error"
      >
        {{ shown.name }}
      </UiFieldError>

      <label
        for="pi-email"
        :class="[labelCls, 'mt-[17px]']"
      >Email</label>
      <input
        id="pi-email"
        ref="emailInput"
        v-model="email"
        type="email"
        inputmode="email"
        autocomplete="email"
        autocapitalize="off"
        maxlength="254"
        placeholder="Enter your email"
        :class="inputCls"
        :aria-invalid="!!shown.email"
        :aria-describedby="shown.email ? 'pi-email-error' : undefined"
        @blur="touched.email = true"
        @input="saved = false"
      >
      <UiFieldError
        v-if="shown.email"
        id="pi-email-error"
      >
        {{ shown.email }}
      </UiFieldError>

      <label
        for="pi-mobile"
        :class="[labelCls, 'mt-[17px]']"
      >Mobile number</label>
      <input
        id="pi-mobile"
        :value="formatMobileFull(auth.user?.mobile ?? '')"
        type="text"
        readonly
        :class="readonlyCls"
        aria-describedby="pi-mobile-note"
      >
      <p
        id="pi-mobile-note"
        class="mt-[10px] pl-[10px] text-[9px] text-[#4a5b73] lg:text-xs"
      >
        Your mobile number is your login. To change it, <NuxtLink
          to="/support"
          class="font-semibold underline"
        >contact support</NuxtLink> so we can verify you.
      </p>

      <label
        for="pi-account"
        :class="[labelCls, 'mt-[17px]']"
      >Account number</label>
      <input
        id="pi-account"
        :value="accountNumber(auth.user?.mobile ?? '')"
        type="text"
        readonly
        :class="readonlyCls"
        aria-describedby="pi-account-note"
      >
      <p
        id="pi-account-note"
        class="mt-[10px] pl-[10px] text-[9px] text-[#4a5b73] lg:text-xs"
      >
        Share this so others can transfer to you.
      </p>

      <p
        role="status"
        class="mt-[12px] min-h-[14px] pl-[10px] text-[10px] font-medium text-[#0f5132]"
      >
        {{ saved ? 'Your changes are saved.' : '' }}
      </p>

      <div class="mt-auto pb-[17px] pt-6 lg:mt-8 lg:pb-0">
        <button
          type="submit"
          class="mx-auto flex h-[46px] w-full max-w-[277px] items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e] active:scale-[0.99] lg:h-12 lg:text-sm"
        >
          Save changes
        </button>
      </div>
    </form>
  </div>
</template>
