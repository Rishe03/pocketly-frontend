<script setup lang="ts">
defineProps<{
  acquired: number
  savings: number
  spending: number
  spentPct: number
  savedPct: number
}>()
</script>

<template>
  <section class="mx-[22px] mt-5 rounded-[25px] bg-white px-6 py-4 lg:mx-0 lg:mt-6 lg:px-8 lg:py-6">
    <div class="flex justify-between text-[9px] lg:text-sm">
      <h2 class="font-semibold text-brand-900">
        30-day overview
      </h2>
      <p class="text-brand-900/70">
        Last 30 days
      </p>
    </div>

    <dl class="mt-3 grid grid-cols-3 gap-2 lg:mt-5 lg:gap-4">
      <div>
        <dt class="text-[8px] font-medium text-brand-900/70 lg:text-xs">
          Total Acquire Balance
        </dt>
        <dd class="font-inter text-[15px] font-medium text-brand-900 lg:text-xl">
          {{ formatPeso(acquired, { decimals: 0 }) }}
        </dd>
      </div>
      <div>
        <dt class="text-[8px] font-medium text-brand-900/70 lg:text-xs">
          Transfer Savings
        </dt>
        <dd class="font-inter text-[15px] font-medium text-brand-900 lg:text-xl">
          {{ formatPeso(savings, { decimals: 0 }) }}
        </dd>
      </div>
      <div>
        <dt class="text-[8px] font-medium text-brand-900/70 lg:text-xs">
          Total Spending
        </dt>
        <dd class="font-inter text-[15px] font-medium text-brand-900 lg:text-xl">
          {{ formatPeso(spending, { decimals: 0 }) }}
        </dd>
      </div>
    </dl>

    <div
      class="mt-3 flex h-3 overflow-hidden rounded-full bg-brand-200 lg:mt-5 lg:h-4"
      role="img"
      :aria-label="`Spent ${spentPct}%, saved ${savedPct}%`"
    >
      <span
        class="bg-brand-900"
        :style="{ width: `${spentPct}%` }"
      />
      <span
        class="bg-brand-700"
        :style="{ width: `${savedPct}%` }"
      />
    </div>

    <div class="mt-2 flex gap-8 text-[8px] font-medium text-brand-900/70 lg:mt-3 lg:text-xs">
      <p class="flex items-center gap-2">
        <span class="h-3 w-[13px] rounded-[3px] bg-brand-900" />Spent {{ spentPct }}%
      </p>
      <p class="flex items-center gap-2">
        <span class="h-3 w-[13px] rounded-[3px] bg-brand-700" />Saved {{ savedPct }}%
      </p>
    </div>
  </section>
</template>
