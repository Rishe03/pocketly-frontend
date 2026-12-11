<script setup lang="ts">
import type { PocketActivity } from '~/mocks/accounts'
import { useAccountStore } from '~/stores/account'

definePageMeta({
  layout: 'focus',
  // Unknown pocket (for example after a refresh): back to the list
  middleware: (to) => {
    if (!useAccountStore().getPocket(String(to.params.id))) return navigateTo('/pockets')
  }
})

const route = useRoute()
const account = useAccountStore()

const pocket = computed(() => account.getPocket(String(route.params.id)))

const allocateOpen = ref(false)
const withdrawOpen = ref(false)
const editOpen = ref(false)

const percent = computed(() => {
  const p = pocket.value
  return p && p.target > 0 ? Math.min(100, Math.round((p.saved / p.target) * 100)) : 0
})
const toGo = computed(() => (pocket.value ? Math.max(0, pocket.value.target - pocket.value.saved) : 0))
const locked = computed(() => (pocket.value ? isPocketLocked(pocket.value) : false))
const complete = computed(() => (pocket.value ? pocket.value.saved >= pocket.value.target : false))
const lockDate = computed(() => (pocket.value?.lockUntil ? formatLongDate(pocket.value.lockUntil) : ''))
const canWithdraw = computed(() => !locked.value && (pocket.value?.saved ?? 0) > 0)

const chip = computed(() => {
  if (complete.value) return { text: 'Completed', cls: 'bg-[#e3f1ea] text-[#0f5132]', dot: false }
  if (locked.value) return { text: 'Locked', cls: 'bg-[#fff4db] text-[#6b4300]', dot: false }
  return { text: 'Active', cls: 'bg-[#dde7f2] text-[#4a5b73]', dot: true }
})

const bannerTitle = computed(() => (complete.value ? 'Goal reached!' : `Locked until ${lockDate.value}`))
const bannerBody = computed(() => {
  const name = pocket.value?.name ?? ''
  if (complete.value && locked.value)
    return `Your ${name} pocket is complete. You can withdraw from it on ${lockDate.value}.`
  if (complete.value)
    return `Your ${name} pocket is complete. Keep the money here or withdraw it any time.`
  return 'You can still add money, but you cannot withdraw from this pocket yet'
})

function activityTitle(item: PocketActivity) {
  if (item.type === 'opening') return 'Pocket created'
  if (item.type === 'allocation') return 'Added from Main Balance'
  return item.to === 'cashier' ? 'Withdrawn as cash' : 'Withdrawn to Main Balance'
}
const activityLabel = { opening: 'Opening deposit', allocation: 'Allocation', withdrawal: 'Withdrawal' } as const

const actionCls
  = 'mx-auto flex h-[53px] w-[114px] flex-col items-center justify-center gap-[2px] rounded-[20px] text-[11px] font-bold text-[#123a63] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e] lg:text-sm'
</script>

<template>
  <div
    v-if="pocket"
    class="flex flex-1 flex-col pb-10"
  >
    <FeaturesScreenHeader
      :title="pocket.name"
      back-to="/pockets"
      back-label="Back to Goal Pockets"
    >
      <span
        class="flex h-[19px] w-[60px] items-center justify-center gap-[5px] rounded-[20px] text-[8px] font-bold"
        :class="chip.cls"
      >
        <span
          v-if="chip.dot"
          class="size-[6px] rounded-full bg-[#36b517]"
          aria-hidden="true"
        />
        {{ chip.text }}
      </span>
      <!-- No Figma screen for editing: opens our own sheet -->
      <button
        type="button"
        aria-label="Edit pocket"
        aria-haspopup="dialog"
        class="grid size-[34px] place-items-center rounded-full bg-[#e3e9f4] text-[#0b153b] hover:bg-[#d6dfee] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e]"
        @click="editOpen = true"
      >
        <UIcon
          name="i-lucide-pencil"
          class="size-[15px]"
          aria-hidden="true"
        />
      </button>
    </FeaturesScreenHeader>

    <!-- Summary card -->
    <section
      aria-label="Pocket summary"
      class="mx-[12px] mt-[23px] min-h-[165px] rounded-[25px] bg-[linear-gradient(90deg,#0b1f3b_0%,#153a6e_74.519%,#2f5d8c_99.99%)] px-[21px] pb-[20px] pt-[21px] text-white shadow-[0_4px_5px_rgba(0,0,0,0.25)] backdrop-blur-[2px]"
    >
      <div class="flex items-start gap-[14px] pl-[17px]">
        <UiPocketJar
          :percent="percent"
          light
          large
        />
        <div class="pt-[4px]">
          <p class="text-[10px] text-white/80 lg:text-xs">
            Saved so far
          </p>
          <p
            class="text-[20px] font-bold leading-[22px]"
            style="font-family: Inter, sans-serif"
          >
            {{ formatPesoTrim(pocket.saved) }}
          </p>
          <p class="text-[10px] text-white/80 lg:text-xs">
            of {{ formatPesoTrim(pocket.target) }} goal
          </p>
        </div>
      </div>

      <div class="mt-[16px] flex items-baseline justify-between text-[11px] lg:text-sm">
        <p class="text-white/80">
          {{ formatPesoTrim(toGo) }} to go
        </p>
        <p class="font-bold">
          {{ percent }}%
        </p>
      </div>
      <UiProgressBar
        :value="percent"
        :label="`${pocket.name} progress`"
        size-class="mt-[4px] h-[9px] rounded-full"
        track-class="bg-white/30"
        fill-class="rounded-full bg-white"
      />
      <p
        v-if="pocket.lockUntil"
        class="mt-[6px] pl-px text-[10px] text-white/80 lg:text-xs"
      >
        Lock until {{ lockDate }}
      </p>
    </section>

    <!-- Actions -->
    <nav
      aria-label="Pocket actions"
      class="ml-[26px] mr-[13px] mt-[39px] grid grid-cols-3"
    >
      <button
        type="button"
        :disabled="complete"
        :class="[actionCls, 'bg-white disabled:cursor-not-allowed disabled:opacity-60']"
        @click="allocateOpen = true"
      >
        <UIcon
          name="i-lucide-plus"
          class="size-[18px]"
          aria-hidden="true"
        />
        Add funds
      </button>

      <button
        v-if="canWithdraw"
        type="button"
        :class="actionCls"
        @click="withdrawOpen = true"
      >
        <UIcon
          name="i-lucide-arrow-up-to-line"
          class="size-[18px]"
          aria-hidden="true"
        />
        Withdraw
      </button>
      <button
        v-else
        type="button"
        aria-disabled="true"
        aria-describedby="pocket-banner"
        :class="[actionCls, 'cursor-not-allowed opacity-60']"
      >
        <UIcon
          name="i-lucide-arrow-up-to-line"
          class="size-[18px]"
          aria-hidden="true"
        />
        Withdraw
      </button>

      <NuxtLink
        to="/pockets"
        :class="actionCls"
      >
        <UIcon
          name="i-lucide-container"
          class="size-[18px]"
          aria-hidden="true"
        />
        All pockets
      </NuxtLink>
    </nav>

    <!-- Locked or goal-reached banner -->
    <div
      v-if="complete || locked"
      id="pocket-banner"
      role="status"
      class="mx-[25px] mt-[11px] flex h-[64px] items-center gap-[16px] rounded-[25px] pl-[30px] pr-[16px]"
      :class="complete ? 'bg-[#e3f1ea] text-[#0f5132]' : 'bg-[#fff4db] text-[#6b4300]'"
    >
      <UIcon
        :name="complete ? 'i-lucide-check' : 'i-lucide-lock'"
        class="size-[17px] shrink-0"
        aria-hidden="true"
      />
      <div>
        <p class="text-[10px] font-medium lg:text-xs">
          {{ bannerTitle }}
        </p>
        <p class="text-[9px] lg:text-xs">
          {{ bannerBody }}
        </p>
      </div>
    </div>

    <!-- Activity -->
    <h2
      class="pl-[23px] text-[16px] font-bold text-[#0a0a0a] lg:text-lg"
      :class="complete || locked ? 'mt-[12px]' : 'mt-[28px]'"
    >
      Pocket activity
    </h2>
    <ul class="mx-[22px] mt-[4px]">
      <li
        v-for="item in pocket.activity"
        :key="item.id"
        class="flex h-[50px] items-center gap-[10px] border-b border-[#d9dfe8]"
      >
        <span
          class="grid size-[31px] shrink-0 place-items-center rounded-full"
          :class="item.type === 'withdrawal' ? 'bg-[#fdecea] text-[#7a1a12]' : 'bg-[#e3f1ea] text-[#0f5132]'"
        >
          <UIcon
            :name="item.type === 'withdrawal' ? 'i-lucide-minus' : 'i-lucide-plus'"
            class="size-4"
            aria-hidden="true"
          />
        </span>
        <div class="min-w-0 flex-1">
          <p class="truncate text-[11px] text-[#0a0a0a] lg:text-sm">
            {{ activityTitle(item) }}
          </p>
          <p class="text-[10px] text-[#4a5b73] lg:text-xs">
            {{ formatMonthDay(item.date) }} · {{ activityLabel[item.type] }}
          </p>
        </div>
        <p class="w-[60px] shrink-0 text-center text-[11px] font-bold text-[#0a0a0a] lg:text-sm">
          {{ item.amount === 0 ? '' : item.type === 'withdrawal' ? '−' : '+' }}{{ formatPesoTrim(item.amount) }}
        </p>
      </li>
    </ul>

    <UiBottomSheet
      v-model:open="allocateOpen"
      label="Allocate to pocket"
    >
      <FeaturesAllocateForm
        :pocket-id="pocket.id"
        @close="allocateOpen = false"
      />
    </UiBottomSheet>
    <UiBottomSheet
      v-model:open="editOpen"
      label="Edit pocket"
    >
      <FeaturesEditPocketForm
        :pocket-id="pocket.id"
        @close="editOpen = false"
      />
    </UiBottomSheet>
    <UiBottomSheet
      v-model:open="withdrawOpen"
      label="Withdraw from pocket"
    >
      <FeaturesWithdrawForm
        :pocket-id="pocket.id"
        @close="withdrawOpen = false"
      />
    </UiBottomSheet>
  </div>
</template>
