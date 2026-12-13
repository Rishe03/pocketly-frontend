<script setup lang="ts">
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
const busy = ref(false)
const formError = ref('')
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
  if (busy.value) return
  submitted.value = true
  formError.value = ''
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
  busy.value = true
  const result = await account.setProfile({ name: cleanName, email: email.value.trim().toLowerCase() })
  busy.value = false
  if (!result.ok) {
    formError.value = result.message
    return
  }
  auth.setName(cleanName)
  name.value = cleanName
  saved.value = true
}

const labelCls = 'block pl-2.5 text-[11px] font-bold text-[#4a5b73] lg:text-sm'
const inputCls
  = 'mt-3.75 h-11.5 w-full rounded-[10px] border-[0.6px] border-[#808080]/30 bg-white px-4.5 text-[11px] text-brand-900 outline-none placeholder:text-[#4a5b73]/40 focus-visible:border-brand-700 focus-visible:ring-2 focus-visible:ring-brand-700/30 aria-invalid:border-[#b3261e] lg:h-12 lg:text-sm'
const readonlyCls
  = 'mt-3.75 h-11.5 w-full rounded-[10px] border-[0.6px] border-[#808080]/30 bg-[#e8eef7] px-4.5 text-[11px] text-[#4a5b73] outline-none focus-visible:ring-2 focus-visible:ring-brand-700/30 lg:h-12 lg:text-sm'
</script>

<template>
  <div class="flex flex-1 flex-col">
    <FeaturesScreenHeader
      title="Personal Information"
      back-to="/settings"
      back-label="Back to Settings"
    />

    <form
      class="flex flex-1 flex-col px-8.25"
      novalidate
      @submit.prevent="onSave"
    >
      <label
        for="pi-name"
        :class="[labelCls, 'mt-6']"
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
        :class="[labelCls, 'mt-4.25']"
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
        :class="[labelCls, 'mt-4.25']"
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
        class="mt-2.5 pl-2.5 text-[10px] text-[#4a5b73] lg:text-xs"
      >
        Your mobile number is your login. To change it, <NuxtLink
          to="/support"
          class="font-semibold underline"
        >contact support</NuxtLink> so we can verify you.
      </p>

      <label
        for="pi-account"
        :class="[labelCls, 'mt-4.25']"
      >Account number</label>
      <input
        id="pi-account"
        :value="formatAccountNumber(account.accountNumber)"
        type="text"
        readonly
        :class="readonlyCls"
        aria-describedby="pi-account-note"
      >
      <p
        id="pi-account-note"
        class="mt-2.5 pl-2.5 text-[10px] text-[#4a5b73] lg:text-xs"
      >
        Share this so others can transfer to you.
      </p>

      <p
        role="status"
        class="mt-3 min-h-3.5 pl-2.5 text-[10px] font-medium"
        :class="formError ? 'text-[#b3261e]' : 'text-[#0f5132]'"
      >
        {{ formError || (saved ? 'Your changes are saved.' : '') }}
      </p>

      <div class="mt-auto pb-4.25 pt-6 lg:mt-8 lg:pb-0">
        <button
          type="submit"
          :disabled="busy"
          :aria-busy="busy"
          class="mx-auto flex h-11.5 w-full max-w-69.25 items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 active:scale-[0.99] lg:h-12 lg:text-sm"
        >
          Save changes
        </button>
      </div>
    </form>
  </div>
</template>
