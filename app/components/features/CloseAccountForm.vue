<script setup lang="ts">
import { useAccountStore } from '~/stores/account'
import { useAuthStore } from '~/stores/auth'

const emit = defineEmits<{ close: [] }>()

const auth = useAuthStore()
const account = useAccountStore()
const { check, locked, statusText } = useMpinCheck()
const busy = ref(false)

// Money and open requests must be cleared first
const blockers = computed(() => {
  const list: string[] = []
  if (account.balance > 0) list.push(`Your Main Balance still has ${formatPesoExact(account.balance)}.`)
  if (account.totalSaved > 0) list.push(`Your pockets still hold ${formatPesoExact(account.totalSaved)}.`)
  if (account.transactions.some(t => t.status === 'pending')) list.push('You still have a pending request.')
  return list
})

async function onComplete(entered: string) {
  busy.value = true
  if (!(await check(entered))) {
    reset()
    busy.value = false
    return
  }
  account.closeAccount()
  await auth.logout()
}

const { pin, pressed, addDigit, deleteDigit, reset } = usePinInput({
  disabled: () => busy.value || locked.value,
  onComplete
})
</script>

<template>
  <div class="pb-[24px]">
    <div class="flex items-center justify-between pl-[32px] pr-[12px] pt-[28px]">
      <h2 class="text-[15px] font-semibold text-[#0b153b]">
        Close my account
      </h2>
      <button
        type="button"
        aria-label="Close"
        class="grid size-[40px] place-items-center rounded-full text-[#0b153b] focus-visible:outline-2 focus-visible:outline-[#153a6e]"
        @click="emit('close')"
      >
        <UIcon
          name="i-lucide-x"
          class="size-5"
          aria-hidden="true"
        />
      </button>
    </div>

    <p class="px-[32px] text-[11px] text-[#4a5b73]">
      This closes your Pocketly account for good and frees your mobile number. It cannot be undone.
    </p>

    <ul
      v-if="blockers.length > 0"
      class="mx-[32px] mt-[14px] list-disc rounded-[15px] bg-[#fff4db] py-[12px] pl-[30px] pr-[16px] text-[10px] text-[#6b4300]"
    >
      <li
        v-for="b in blockers"
        :key="b"
      >
        {{ b }}
      </li>
      <li class="list-none -ml-[14px] mt-1 font-semibold">
        Withdraw everything first, then try again.
      </li>
    </ul>

    <template v-else>
      <p class="mt-[16px] px-[32px] text-[11px] font-semibold text-[#0b153b]">
        Enter your MPIN to close it.
      </p>
      <FeaturesPinDots
        :filled="pin.length"
        :total="4"
        class="mt-[16px]"
      />
      <p
        class="mt-[8px] min-h-[16px] px-[28px] text-center text-[9px] font-medium text-[#b3261e]"
        aria-live="assertive"
      >
        {{ statusText }}
      </p>
      <div class="mt-[8px] px-[35px]">
        <FeaturesPinKeypad
          :disabled="busy || locked"
          :pressed="pressed"
          @digit="addDigit"
          @delete="deleteDigit"
        />
      </div>
    </template>
  </div>
</template>
