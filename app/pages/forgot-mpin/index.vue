<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'

// The backend has no self-service MPIN reset yet (no SMS codes), so a forgotten MPIN
// is reset by Pocketly staff after an identity check. This page explains how.
definePageMeta({ layout: 'auth' })

const auth = useAuthStore()

const steps = [
  'Go to a partner cashier or the Pocketly help desk on campus.',
  'Bring your school ID and the phone with your Pocketly number.',
  'Staff check that it is you and reset your MPIN. Then log in and choose a new one in Settings.'
]
</script>

<template>
  <div class="flex min-h-dvh w-full flex-col lg:min-h-0 lg:max-w-115 lg:py-12">
    <FeaturesScreenHeader
      title="Forgot MPIN"
      :back-to="auth.isLoggedIn ? '/settings' : '/login'"
      :back-label="auth.isLoggedIn ? 'Back to Settings' : 'Back to Log in'"
    />

    <h1 class="mt-10.25 pl-8.25 pr-7 text-[25px] font-semibold text-brand-900 lg:text-[32px]">
      Reset your MPIN in person.
    </h1>
    <p class="mt-2.25 pl-9 pr-7 text-[11px] text-black/60 lg:text-sm">
      To keep your money safe, only Pocketly staff can reset an MPIN, after checking your ID.
    </p>

    <ol class="mx-7 mt-7 space-y-3 rounded-[25px] bg-white p-5">
      <li
        v-for="(step, i) in steps"
        :key="step"
        class="flex gap-3 text-[11px] text-brand-900 lg:text-sm"
      >
        <span
          class="grid size-5.5 shrink-0 place-items-center rounded-full bg-[#dde7f2] text-[10px] font-bold text-[#123a63]"
          aria-hidden="true"
        >{{ i + 1 }}</span>
        <span>{{ step }}</span>
      </li>
    </ol>

    <p class="mx-9 mt-4 text-[10px] text-black/60 lg:text-xs">
      Nobody from Pocketly will ever ask for your MPIN, by phone, text or email.
    </p>

    <div class="mt-auto px-14.5 pb-19 pt-10 lg:mt-0 lg:pb-0 lg:pt-10">
      <NuxtLink
        :to="auth.isLoggedIn ? { path: '/support', query: { topic: 'account', back: '/forgot-mpin' } } : '/login'"
        class="flex h-11.5 w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 active:scale-[0.99] lg:h-12 lg:text-sm"
      >
        {{ auth.isLoggedIn ? 'Contact support' : 'Back to Log in' }}
      </NuxtLink>
    </div>
  </div>
</template>
