<script setup lang="ts">
import { useAccountStore } from '~/stores/account'

const account = useAccountStore()
const recent = computed(() => account.transactions.slice(0, 4))
</script>

<template>
  <section class="mx-[22px] mt-6 lg:mx-0">
    <div class="flex items-center justify-between px-[18px] text-[9px] font-medium text-brand-900 lg:px-1 lg:text-sm">
      <h2>Recent Activity</h2>
      <NuxtLink
        to="/history"
        class="underline-offset-2 hover:underline"
      >See all</NuxtLink>
    </div>

    <ul
      v-if="recent.length > 0"
      class="mt-3 rounded-[25px] bg-white px-[18px] py-1 lg:px-6"
    >
      <li
        v-for="tx in recent"
        :key="tx.id"
        class="border-b border-[#d9dfe8] last:border-b-0"
      >
        <FeaturesTransactionRow :tx="tx" />
      </li>
    </ul>

    <div
      v-else
      class="mt-3 flex flex-col items-center gap-2 rounded-[25px] bg-white px-6 py-6 text-center lg:py-10"
    >
      <span class="flex size-9 items-center justify-center rounded-lg bg-brand-100 lg:size-11">
        <UIcon
          name="i-lucide-download"
          class="size-4 text-brand-900 lg:size-5"
        />
      </span>
      <p class="text-[8px] font-medium text-brand-900 lg:text-sm">
        No activity yet
      </p>
      <p class="text-[8px] font-light text-brand-900 lg:text-xs">
        Cash in to fund your account. Your transactions will show up here.
      </p>
      <NuxtLink
        to="/cash-in"
        class="mt-2 rounded-[10px] bg-gradient-to-r from-brand-900 to-brand-700 px-4 py-1.5 text-[9px] font-bold text-white transition hover:brightness-125 lg:px-6 lg:py-2.5 lg:text-sm"
      >
        Cash in now
      </NuxtLink>
    </div>
  </section>
</template>
