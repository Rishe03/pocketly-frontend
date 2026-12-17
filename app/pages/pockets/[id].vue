<script setup lang="ts">
import type { Pocket, PocketActivity } from '~/types/models'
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

// The last copy stays on screen while a deleted pocket's page fades out
const lastSeen = shallowRef<Pocket>()
const pocket = computed(() => account.getPocket(String(route.params.id)) ?? lastSeen.value)
watchEffect(() => {
  const p = account.getPocket(String(route.params.id))
  if (p) lastSeen.value = p
})

const allocateOpen = ref(false)
const withdrawOpen = ref(false)
const editOpen = ref(false)

// Only an empty pocket (exactly ₱0.00) can be deleted; the server checks this too
const deleteOpen = ref(false)
const deleting = ref(false)
const deleteError = ref('')
const canDelete = computed(() => pocket.value?.saved === 0)
const { setGoalDate } = useGoalDates()
const { record } = usePocketNotes()

function openDelete() {
  deleteError.value = ''
  deleteOpen.value = true
}

async function confirmDelete() {
  const p = pocket.value
  if (!p || !canDelete.value || deleting.value) return
  deleting.value = true
  deleteError.value = ''
  const result = await account.deletePocket(p.id)
  if (!result.ok) {
    deleteError.value = result.message
    deleting.value = false
    return
  }
  setGoalDate(p.id, null)
  record({ action: 'deleted', name: p.name })
  deleteOpen.value = false
  await navigateTo('/pockets', { replace: true })
}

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
  = 'mx-auto flex h-13.25 w-28.5 flex-col items-center justify-center gap-0.5 rounded-[20px] text-[11px] font-bold text-[#123a63] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 lg:text-sm'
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
        class="flex h-4.75 w-15 items-center justify-center gap-1.25 rounded-[20px] text-[10px] font-bold"
        :class="chip.cls"
      >
        <span
          v-if="chip.dot"
          class="size-1.5 rounded-full bg-[#36b517]"
          aria-hidden="true"
        />
        {{ chip.text }}
      </span>
      <!-- No Figma screen for editing: opens our own sheet -->
      <button
        type="button"
        aria-label="Edit pocket"
        aria-haspopup="dialog"
        class="grid size-8.5 place-items-center rounded-full bg-[#e3e9f4] text-brand-900 hover:bg-[#d6dfee] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
        @click="editOpen = true"
      >
        <UIcon
          name="i-lucide-pencil"
          class="size-3.75"
          aria-hidden="true"
        />
      </button>
    </FeaturesScreenHeader>

    <!-- Summary card -->
    <section
      aria-label="Pocket summary"
      class="mx-3 mt-5.75 min-h-41.25 rounded-[25px] bg-[linear-gradient(90deg,#0b1f3b_0%,#153a6e_74.519%,#2f5d8c_99.99%)] px-5.25 pb-5 pt-5.25 text-white shadow-[0_4px_5px_rgba(0,0,0,0.25)] backdrop-blur-[2px]"
    >
      <div class="flex items-start gap-3.5 pl-4.25">
        <UiPocketJar
          :percent="percent"
          light
          large
        />
        <div class="pt-1">
          <p class="text-[10px] text-white/80 lg:text-xs">
            Saved so far
          </p>
          <p
            class="text-[20px] font-bold leading-5.5"
            style="font-family: Inter, sans-serif"
          >
            {{ formatPesoTrim(pocket.saved) }}
          </p>
          <p class="text-[10px] text-white/80 lg:text-xs">
            of {{ formatPesoTrim(pocket.target) }} goal
          </p>
        </div>
      </div>

      <div class="mt-4 flex items-baseline justify-between text-[11px] lg:text-sm">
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
        size-class="mt-1 h-2.25 rounded-full"
        track-class="bg-white/30"
        fill-class="rounded-full bg-white"
      />
      <p
        v-if="pocket.lockUntil"
        class="mt-1.5 pl-px text-[10px] text-white/80 lg:text-xs"
      >
        Lock until {{ lockDate }}
      </p>
    </section>

    <!-- Actions -->
    <nav
      aria-label="Pocket actions"
      class="ml-6.5 mr-3.25 mt-9.75 grid grid-cols-3"
    >
      <button
        type="button"
        :disabled="complete"
        :class="[actionCls, 'bg-white disabled:cursor-not-allowed disabled:opacity-60']"
        @click="allocateOpen = true"
      >
        <UIcon
          name="i-lucide-plus"
          class="size-4.5"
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
          class="size-4.5"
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
          class="size-4.5"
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
          class="size-4.5"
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
      class="mx-6.25 mt-2.75 flex h-16 items-center gap-4 rounded-[25px] pl-7.5 pr-4"
      :class="complete ? 'bg-[#e3f1ea] text-[#0f5132]' : 'bg-[#fff4db] text-[#6b4300]'"
    >
      <UIcon
        :name="complete ? 'i-lucide-check' : 'i-lucide-lock'"
        class="size-4.25 shrink-0"
        aria-hidden="true"
      />
      <div>
        <p class="text-[10px] font-medium lg:text-xs">
          {{ bannerTitle }}
        </p>
        <p class="text-[10px] lg:text-xs">
          {{ bannerBody }}
        </p>
      </div>
    </div>

    <!-- When it will be full, and a planner to change that -->
    <FeaturesGoalTimeline
      :pocket-id="pocket.id"
      @add-funds="allocateOpen = true"
    />

    <!-- Activity -->
    <h2
      class="pl-5.75 text-[16px] font-bold text-[#0a0a0a] lg:text-lg"
      :class="complete || locked ? 'mt-3' : 'mt-7'"
    >
      Pocket activity
    </h2>
    <ul class="mx-5.5 mt-1">
      <li
        v-for="item in pocket.activity"
        :key="item.id"
        class="flex h-12.5 items-center gap-2.5 border-b border-[#d9dfe8]"
      >
        <span
          class="grid size-7.75 shrink-0 place-items-center rounded-full"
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
        <p class="w-15 shrink-0 text-center text-[11px] font-bold text-[#0a0a0a] lg:text-sm">
          {{ item.amount === 0 ? '' : item.type === 'withdrawal' ? '−' : '+' }}{{ formatPesoTrim(item.amount) }}
        </p>
      </li>
    </ul>

    <!-- Delete: only for an empty pocket -->
    <div
      v-if="canDelete"
      class="mx-5.5 mt-9 lg:mt-10"
    >
      <button
        type="button"
        aria-haspopup="dialog"
        class="flex h-11.5 w-full items-center justify-center gap-2 rounded-[10px] border border-[#b3261e]/60 bg-white text-[12px] font-bold text-[#b3261e] hover:bg-[#fdecea] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b3261e] lg:mx-auto lg:max-w-69.25 lg:text-sm"
        @click="openDelete"
      >
        <UIcon
          name="i-lucide-trash-2"
          class="size-4"
          aria-hidden="true"
        />
        Delete pocket
      </button>
    </div>

    <UiBottomSheet
      v-model:open="deleteOpen"
      label="Delete pocket"
    >
      <div class="px-7 pb-7 pt-7">
        <div class="flex items-start gap-3.5">
          <span class="grid size-10 shrink-0 place-items-center rounded-full bg-[#fdecea] text-[#b3261e]">
            <UIcon
              name="i-lucide-trash-2"
              class="size-5"
              aria-hidden="true"
            />
          </span>
          <div>
            <h2 class="text-[15px] font-semibold text-brand-900">
              Delete “{{ pocket.name }}”?
            </h2>
            <p class="mt-1 text-[11px] text-[#4a5b73] lg:text-sm">
              This pocket and its goal will be removed. This action cannot be undone.
            </p>
          </div>
        </div>
        <p
          v-if="deleteError"
          role="alert"
          class="mt-4 rounded-[10px] bg-[#fdecea] px-3 py-2 text-[11px] font-medium text-[#7a1a12]"
        >
          {{ deleteError }}
        </p>
        <div class="mt-6 grid grid-cols-2 gap-3">
          <button
            type="button"
            :disabled="deleting"
            class="flex h-11.5 items-center justify-center rounded-[10px] bg-[#e3e9f4] text-[12px] font-bold text-brand-900 hover:bg-[#d6dfee] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:opacity-60 lg:text-sm"
            @click="deleteOpen = false"
          >
            Cancel
          </button>
          <button
            type="button"
            :disabled="deleting"
            :aria-busy="deleting"
            class="flex h-11.5 items-center justify-center rounded-[10px] bg-[#b3261e] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b3261e] disabled:opacity-60 lg:text-sm"
            @click="confirmDelete"
          >
            {{ deleting ? 'Deleting…' : 'Delete pocket' }}
          </button>
        </div>
      </div>
    </UiBottomSheet>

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
