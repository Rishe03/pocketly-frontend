<script setup lang="ts">
import { useAccountStore } from '~/stores/account'

definePageMeta({ layout: 'focus' })

const account = useAccountStore()
const banks = computed(() => account.banks) // from the server, with each bank's online status
const draft = useCashOutDraft()

async function send(bankId: string) {
  draft.value = { ...emptyCashOutDraft(), bankId }
  await navigateTo('/cash-out?via=bank')
}
</script>

<template>
  <div class="flex flex-1 flex-col pb-10">
    <div class="pt-3">
      <FeaturesScreenHeader
        title="Partner Banks"
        back-to="/"
        back-label="Back to Home"
      >
        <span class="mr-2 text-[10px] font-medium text-[#123a63]">Step 1 of 3</span>
      </FeaturesScreenHeader>
    </div>

    <p class="mt-4.25 pl-9.25 pr-7.5 text-[11px] text-[#123a63]">
      Send money to these banks from Bank Transfer. Each transfer costs a ₱10 fee, shown before you confirm.
    </p>

    <ul class="mx-7.75 mt-4.5 rounded-[25px] bg-white">
      <li
        v-for="b in banks"
        :key="b.id"
        class="mx-4 border-b border-[#e5e9ef] last:border-b-0"
      >
        <div class="flex h-15 items-center gap-2.5 pl-2 pr-2.5">
          <span
            class="grid h-7.25 w-14.75 shrink-0 place-items-center rounded-full text-[10px] font-bold"
            :class="b.online ? 'bg-[#dde7f2] text-brand-900' : 'bg-[#dde7f2]/25 text-brand-900/25'"
          >
            {{ b.code }}
          </span>
          <div
            class="min-w-0 flex-1"
            :class="b.online ? 'text-black' : 'text-black/25'"
          >
            <p class="truncate text-[10px] font-semibold">
              {{ b.name }}
            </p>
            <p class="text-[10px]">
              Fee {{ formatPesoExact(b.fee) }} per transfer
            </p>
          </div>
          <button
            type="button"
            :disabled="!b.online"
            :aria-label="b.online ? `Send money to ${b.name}` : `${b.name} is offline`"
            class="h-7.25 w-14.75 shrink-0 rounded-full bg-brand-900 text-[10px] font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:cursor-not-allowed disabled:bg-brand-900/25 disabled:text-white/25"
            @click="send(b.id)"
          >
            {{ b.online ? 'Send' : 'Offline' }}
          </button>
        </div>
      </li>
    </ul>

    <p class="mt-5.5 px-10 text-center text-[11px] text-[#123a63]">
      Banks marked offline are temporarily unavailable.
    </p>
  </div>
</template>
