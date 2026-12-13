<script setup lang="ts">
import { useAccountStore } from '~/stores/account'

// Insights (Figma 252:4526, 371:2687, 371:2840): pocket savings over the last week or month,
// plus the Daily Spending Cap card (same editor as Settings).
const account = useAccountStore()

const mode = ref<'week' | 'month'>('week')
const series = computed(() => computeSavingsSeries(account.pockets, todayISO(), mode.value === 'week' ? 7 : 30))

const stats = computed(() => [
  { label: 'Added', value: formatPesoTrim(series.value.added) },
  { label: 'Avg / day', value: formatPesoTrim(Math.round(series.value.avgPerDay)) },
  { label: 'Best day', value: series.value.bestDay ? formatMonthDay(series.value.bestDay) : '—' }
])

const segmentCls = (active: boolean) => [
  'h-full flex-1 rounded-[15px] text-[10px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 lg:text-xs',
  active ? 'bg-[linear-gradient(90deg,#2f5d8c_0%,#0b153b_100%)] text-white' : 'text-black'
]
</script>

<template>
  <div class="mx-auto w-full max-w-6xl pb-7.5 lg:px-10 lg:py-8">
    <header class="flex items-start justify-between pl-8 pr-8.25 pt-7.75 lg:px-0 lg:pt-0">
      <div>
        <h1 class="text-[25px] font-semibold leading-[normal] text-brand-900 lg:text-[32px]">
          Insights
        </h1>
        <p class="text-[10px] text-black/65 lg:text-sm">
          Savings progress and spending limits.
        </p>
      </div>
      <div
        role="group"
        aria-label="Chart period"
        class="mt-2.75 flex h-6.75 w-30.5 rounded-[15px] bg-[#dde4ee] lg:h-9 lg:w-40 lg:rounded-[18px]"
      >
        <button
          type="button"
          :class="segmentCls(mode === 'week')"
          :aria-pressed="mode === 'week'"
          @click="mode = 'week'"
        >
          Week
        </button>
        <button
          type="button"
          :class="segmentCls(mode === 'month')"
          :aria-pressed="mode === 'month'"
          @click="mode = 'month'"
        >
          Month
        </button>
      </div>
    </header>

    <div class="lg:mt-6 lg:grid lg:grid-cols-[1.25fr_1fr] lg:items-start lg:gap-8">
      <!-- Savings progress -->
      <section
        aria-labelledby="savings-title"
        class="mx-5.25 mt-5.5 rounded-[25px] bg-white pb-4.75 pl-5 pr-4.25 pt-4 lg:mx-0 lg:mt-0 lg:px-8 lg:py-6"
      >
        <h2
          id="savings-title"
          class="text-[10px] font-normal text-black/65 lg:text-sm"
        >
          Total savings {{ mode === 'week' ? 'this week' : 'this month' }}
        </h2>
        <div class="mt-0.5 flex items-center gap-2.5">
          <p
            class="text-[25px] font-semibold text-black lg:text-[32px]"
            style="font-family: Inter, sans-serif"
          >
            {{ formatPesoTrim(account.totalSaved) }}
          </p>
          <p class="flex h-4.75 items-center rounded-[10px] bg-[#e4eaf2] px-3.75 text-[10px] font-semibold text-black/80 lg:h-6 lg:text-xs">
            +{{ formatPesoTrim(series.added).slice(1) }} added
          </p>
        </div>

        <ul class="mt-1.5 flex flex-col gap-0.5 text-[10px] text-[#4a5b73] lg:flex-row lg:gap-6 lg:text-xs">
          <li class="flex items-center gap-1.75">
            <span
              class="h-0.75 w-5 rounded-full bg-brand-700"
              aria-hidden="true"
            />Total savings (left axis)
          </li>
          <li class="flex items-center gap-1.75">
            <span
              class="w-5 border-t-[2.5px] border-dashed border-brand-500"
              aria-hidden="true"
            />Added per day (right axis)
          </li>
        </ul>

        <FeaturesSavingsChart
          class="-ml-0.75 mt-0.5"
          :points="series.points"
          :mode="mode"
        />

        <dl class="mt-3.5 grid grid-cols-3 gap-4.5 lg:gap-4">
          <div
            v-for="s in stats"
            :key="s.label"
            class="rounded-[8px] bg-[#e4eaf2] px-2 py-1.5 lg:px-3 lg:py-2"
          >
            <dt class="text-[10px] font-medium text-black/65 lg:text-xs">
              {{ s.label }}
            </dt>
            <dd
              class="text-[11px] font-semibold text-black lg:text-base"
              style="font-family: Inter, sans-serif"
            >
              {{ s.value }}
            </dd>
          </div>
        </dl>
      </section>

      <!-- Daily spending cap -->
      <div class="mx-5.25 mt-4 lg:mx-0 lg:mt-0">
        <FeaturesCapCard />
      </div>
    </div>
  </div>
</template>
