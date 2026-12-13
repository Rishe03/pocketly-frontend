<script setup lang="ts">
import { useAccountStore } from '~/stores/account'

const emit = defineEmits<{ close: [] }>()

// Customers cannot close their own account through the backend (only an admin can, after a
// check), so this sheet explains what to clear first and sends the request to support.
const account = useAccountStore()

// Money and open requests must be cleared first
const blockers = computed(() => {
  const list: string[] = []
  if (account.balance > 0) list.push(`Your Main Balance still has ${formatPesoExact(account.balance)}.`)
  if (account.totalSaved > 0) list.push(`Your pockets still hold ${formatPesoExact(account.totalSaved)}.`)
  if (account.transactions.some(t => t.status === 'pending')) list.push('You still have a pending request.')
  return list
})
</script>

<template>
  <div class="pb-6">
    <div class="flex items-center justify-between pl-8 pr-3 pt-7">
      <h2 class="text-[15px] font-semibold text-brand-900">
        Close my account
      </h2>
      <button
        type="button"
        aria-label="Close"
        class="grid size-10 place-items-center rounded-full text-brand-900 focus-visible:outline-2 focus-visible:outline-brand-700"
        @click="emit('close')"
      >
        <UIcon
          name="i-lucide-x"
          class="size-5"
          aria-hidden="true"
        />
      </button>
    </div>

    <p class="px-8 text-[11px] text-[#4a5b73]">
      Closing is done by Pocketly support after a quick check. It closes your account for good and cannot be undone.
    </p>

    <ul
      v-if="blockers.length > 0"
      class="mx-8 mt-3.5 list-disc rounded-[15px] bg-[#fff4db] py-3 pl-7.5 pr-4 text-[10px] text-[#6b4300]"
    >
      <li
        v-for="b in blockers"
        :key="b"
      >
        {{ b }}
      </li>
      <li class="-ml-3.5 mt-1 list-none font-semibold">
        Withdraw everything first, then ask support.
      </li>
    </ul>

    <div class="mt-5 px-14.5">
      <NuxtLink
        :to="{ path: '/support', query: { topic: 'account', back: '/settings' } }"
        class="flex h-11.5 w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 active:scale-[0.99]"
      >
        Ask support to close it
      </NuxtLink>
    </div>
  </div>
</template>
