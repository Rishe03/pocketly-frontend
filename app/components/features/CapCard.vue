<script setup lang="ts">
import { useAccountStore } from '~/stores/account'

// Insights "Daily Spending Cap" card (Figma 252:4526 = cap on, 371:2687 = no cap).
// Uses the same editor as Settings, so changes show up in both places.
const account = useAccountStore()
const { capOn, capText, capAmount, capMessage, capIsError, unsaved, toggleCap, saveCap, stepCap } = useCapEditor()

const amountWrap = ref<HTMLElement | null>(null)

async function setCap() {
  toggleCap(true)
  await nextTick()
  amountWrap.value?.querySelector('input')?.focus()
}

const cap = computed(() => account.dailyCap ?? 0)
const spent = computed(() => account.spentToday)
const usedPct = computed(() => (cap.value > 0 ? Math.round((spent.value / cap.value) * 100) : 0))
const state = computed<'none' | 'warn' | 'blocked'>(() => {
  if (!capOn.value) return 'none'
  if (spent.value >= cap.value) return 'blocked'
  return usedPct.value >= 80 ? 'warn' : 'none'
})
const fillCls = computed(() => (state.value === 'blocked' ? 'bg-[#b3261e]' : state.value === 'warn' ? 'bg-[#e0a10b]' : 'bg-[#2f5d8c]'))

const stepCls
  = 'grid size-[30px] place-items-center rounded-[10px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e] disabled:cursor-not-allowed disabled:opacity-40'
const primaryCls
  = 'mx-auto flex h-[31px] w-[169px] items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[9px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e] lg:h-10 lg:w-[220px] lg:text-xs'
</script>

<template>
  <section
    aria-labelledby="cap-title"
    class="rounded-[25px] bg-white pb-[22px] pl-[25px] pr-[11px] pt-[16px] lg:px-8 lg:pb-8 lg:pt-6"
  >
    <div class="flex items-start justify-between gap-3">
      <div>
        <h2
          id="cap-title"
          class="text-[12px] font-semibold text-[#0b153b] lg:text-base"
        >
          Daily Spending Cap
        </h2>
        <p
          id="cap-desc"
          class="mt-[4px] text-[9px] text-[#4a5b73] lg:text-xs"
        >
          {{ capOn ? 'Your own limit. Warns at 80%, blocks at 100%.' : 'You decide if you want a cap.' }}
        </p>
      </div>
      <UiToggleSwitch
        :model-value="capOn"
        label="Use a daily spending cap"
        class="mt-[4px]"
        @update:model-value="toggleCap"
      />
    </div>

    <!-- No cap (Figma 371:2687) -->
    <template v-if="!capOn">
      <div class="mr-[14px] mt-[22px] flex items-center gap-[16px] rounded-[10px] bg-[#e4eaf2] py-[24px] pl-[20px] pr-[18px]">
        <span class="grid size-[30px] shrink-0 place-items-center rounded-[8px] bg-white text-[#0b153b]">
          <UIcon
            name="i-lucide-shield"
            class="size-[15px]"
            aria-hidden="true"
          />
        </span>
        <div>
          <p class="text-[10px] font-semibold text-[#0b153b] lg:text-sm">
            No daily cap
          </p>
          <p class="text-[7px] text-[#4a5b73] lg:text-xs">
            Spending is not limited. Turn the switch on any time and choose your own amount to keep an eye on your daily spending.
          </p>
        </div>
      </div>
      <div class="mr-[14px] mt-[20px]">
        <button
          type="button"
          :class="primaryCls"
          @click="setCap"
        >
          Set a daily cap
        </button>
      </div>
    </template>

    <!-- Cap on (Figma 252:4526) -->
    <template v-else>
      <label
        for="insights-cap"
        class="mt-[14px] block text-[10px] text-[#4a5b73] lg:text-sm"
      >My maximum per day</label>
      <div class="mr-[14px] mt-[2px] flex items-end justify-between gap-4">
        <div
          ref="amountWrap"
          class="w-[150px] lg:w-[200px]"
        >
          <UiAmountInput
            id="insights-cap"
            v-model="capText"
            size-class="h-[30px] text-[20px] leading-[26px]"
            :aria-invalid="capIsError"
            aria-describedby="insights-cap-note insights-cap-status"
            @keydown.enter.prevent="saveCap"
          />
        </div>
        <div class="flex gap-[10px] pb-[2px]">
          <button
            type="button"
            :class="[stepCls, 'bg-[#dde4ee] text-[#0b153b]']"
            aria-label="Lower my cap by ₱50"
            :disabled="capAmount <= CAP_MIN"
            @click="stepCap(-1)"
          >
            <UIcon
              name="i-lucide-minus"
              class="size-4"
              aria-hidden="true"
            />
          </button>
          <button
            type="button"
            :class="[stepCls, 'bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-white']"
            aria-label="Raise my cap by ₱50"
            :disabled="capAmount >= CAP_MAX"
            @click="stepCap(1)"
          >
            <UIcon
              name="i-lucide-plus"
              class="size-4"
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      <p
        id="insights-cap-status"
        role="status"
        class="mr-[14px] mt-[4px] min-h-[12px] text-center text-[9px] font-medium lg:text-xs"
        :class="capIsError ? 'text-[#b3261e]' : 'text-[#0f5132]'"
      >
        {{ capMessage || (unsaved ? 'Not saved yet.' : '') }}
      </p>
      <div class="mr-[14px] mt-[2px]">
        <button
          type="button"
          :class="primaryCls"
          @click="saveCap"
        >
          Save my cap
        </button>
      </div>
      <p
        id="insights-cap-note"
        class="mx-auto mt-[9px] max-w-[292px] pr-[14px] text-center text-[8px] text-[#4a5b73] lg:max-w-none lg:text-xs"
      >
        Type any amount from {{ formatPesoTrim(CAP_MIN) }} to {{ formatPesoTrim(CAP_MAX) }}. You can change it or turn it off any time.
      </p>

      <!-- Today's use of the saved cap -->
      <div class="mr-[14px] mt-[20px] lg:mt-6">
        <div class="flex justify-between text-[8px] text-black/80 lg:text-xs">
          <p>Spent today <strong>{{ formatPesoTrim(spent) }}</strong></p>
          <p class="font-bold">
            {{ usedPct }}%
          </p>
        </div>
        <div class="relative mt-[4px]">
          <UiProgressBar
            :value="usedPct"
            :label="`Spent ${usedPct}% of today’s ${formatPesoTrim(cap)} cap`"
            size-class="h-[11px] rounded-full"
            track-class="bg-[#dde4ee]"
            :fill-class="`rounded-full ${fillCls}`"
          />
          <span
            class="absolute inset-y-0 left-[80%] w-[2px] bg-[#0b153b]/70"
            aria-hidden="true"
          />
        </div>
        <div class="mt-[5px] flex justify-between gap-2 text-[8px] text-[#4a5b73] lg:text-xs">
          <span>₱0</span>
          <span>Warns at 80% ({{ formatPesoTrim(roundPeso(cap * 0.8)) }}) · blocked at {{ formatPesoTrim(cap) }}</span>
        </div>
      </div>
    </template>
  </section>

  <!-- Warning under the card, as in Figma -->
  <div
    v-if="state !== 'none'"
    :role="state === 'blocked' ? 'alert' : 'status'"
    class="mx-[20px] mt-[-14px] flex items-center gap-[14px] rounded-b-[15px] rounded-t-[4px] py-[14px] pl-[22px] pr-[16px] lg:mx-0 lg:mt-3 lg:rounded-[15px]"
    :class="state === 'blocked' ? 'bg-[#fdecea] text-[#7a1a12]' : 'bg-[#fff4db] text-[#6b4300]'"
  >
    <UIcon
      :name="state === 'blocked' ? 'i-lucide-octagon-alert' : 'i-lucide-triangle-alert'"
      class="size-[18px] shrink-0"
      aria-hidden="true"
    />
    <div>
      <p class="text-[10px] font-bold lg:text-sm">
        {{ state === 'blocked' ? 'Daily cap reached' : 'Almost at your daily cap' }}
      </p>
      <p class="text-[8px] font-light lg:text-xs">
        <template v-if="state === 'blocked'">
          Spending from your Main Balance is blocked until 12:00 AM.
        </template>
        <template v-else>
          You have used {{ usedPct }}% of today’s cap. Only {{ formatPesoTrim(account.capLeft ?? 0) }} left to spend today.
        </template>
      </p>
    </div>
  </div>
</template>
