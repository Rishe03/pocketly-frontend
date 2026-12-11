<script setup lang="ts">
import { banks } from '~/mocks/banks'

definePageMeta({ layout: 'focus' })

const draft = useCashOutDraft()

async function send(bankId: string) {
  draft.value = { sourceId: '', amount: 0, bankId }
  await navigateTo('/cash-out?via=bank')
}
</script>

<template>
  <div class="flex flex-1 flex-col pb-10">
    <div class="pt-[12px]">
      <FeaturesScreenHeader
        title="Partner Banks"
        back-to="/"
        back-label="Back to Home"
      >
        <span class="mr-[8px] text-[10px] font-medium text-[#123a63]">Step 1 of 3</span>
      </FeaturesScreenHeader>
    </div>

    <p class="mt-[17px] pl-[37px] pr-[30px] text-[11px] text-[#123a63]">
      Send money to these banks from Bank Transfer. Each transfer costs a ₱10 fee, shown before you confirm.
    </p>

    <ul class="mx-[31px] mt-[18px] rounded-[25px] bg-white">
      <li
        v-for="b in banks"
        :key="b.id"
        class="mx-[16px] border-b border-[#e5e9ef] last:border-b-0"
      >
        <div class="flex h-[60px] items-center gap-[10px] pl-[8px] pr-[10px]">
          <span
            class="grid h-[29px] w-[59px] shrink-0 place-items-center rounded-full text-[9px] font-bold"
            :class="b.online ? 'bg-[#dde7f2] text-[#0b153b]' : 'bg-[#dde7f2]/25 text-[#0b153b]/25'"
          >
            {{ b.code }}
          </span>
          <div
            class="min-w-0 flex-1"
            :class="b.online ? 'text-black' : 'text-black/25'"
          >
            <p class="truncate text-[9px] font-semibold">
              {{ b.name }}
            </p>
            <p class="text-[9px]">
              Fee {{ formatPesoExact(b.fee) }} per transfer
            </p>
          </div>
          <button
            type="button"
            :disabled="!b.online"
            :aria-label="b.online ? `Send money to ${b.name}` : `${b.name} is offline`"
            class="h-[29px] w-[59px] shrink-0 rounded-full bg-[#0b153b] text-[9px] font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e] disabled:cursor-not-allowed disabled:bg-[#0b153b]/25 disabled:text-white/25"
            @click="send(b.id)"
          >
            {{ b.online ? 'Send' : 'Offline' }}
          </button>
        </div>
      </li>
    </ul>

    <p class="mt-[22px] px-[40px] text-center text-[11px] text-[#123a63]">
      Banks marked offline are temporarily unavailable.
    </p>
  </div>
</template>
