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
  'h-full flex-1 rounded-[15px] text-[9px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e] lg:text-xs',
  active ? 'bg-[linear-gradient(90deg,#2f5d8c_0%,#0b153b_100%)] text-white' : 'text-black'
]
</script>

<template>
  <div class="mx-auto w-full max-w-6xl pb-[30px] lg:px-10 lg:py-8">
    <header class="flex items-start justify-between pl-[32px] pr-[33px] pt-[31px] lg:px-0 lg:pt-0">
      <div>
        <h1 class="text-[25px] font-semibold leading-[normal] text-[#0b153b] lg:text-[32px]">
          Insights
        </h1>
        <p class="text-[9px] text-black/65 lg:text-sm">
          Savings progress and spending limits.
        </p>
      </div>
      <div
        role="group"
        aria-label="Chart period"
        class="mt-[11px] flex h-[27px] w-[122px] rounded-[15px] bg-[#dde4ee] lg:h-9 lg:w-[160px] lg:rounded-[18px]"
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
        class="mx-[21px] mt-[22px] rounded-[25px] bg-white pb-[19px] pl-[20px] pr-[17px] pt-[16px] lg:mx-0 lg:mt-0 lg:px-8 lg:py-6"
      >
        <h2
          id="savings-title"
          class="text-[9px] font-normal text-black/65 lg:text-sm"
        >
          Total savings {{ mode === 'week' ? 'this week' : 'this month' }}
        </h2>
        <div class="mt-[2px] flex items-center gap-[10px]">
          <p
            class="text-[25px] font-semibold text-black lg:text-[32px]"
            style="font-family: Inter, sans-serif"
          >
            {{ formatPesoTrim(account.totalSaved) }}
          </p>
          <p class="flex h-[19px] items-center rounded-[10px] bg-[#e4eaf2] px-[15px] text-[8px] font-semibold text-black/80 lg:h-6 lg:text-xs">
            +{{ formatPesoTrim(series.added).slice(1) }} added
          </p>
        </div>

        <ul class="mt-[6px] flex flex-col gap-[2px] text-[9px] text-[#4a5b73] lg:flex-row lg:gap-6 lg:text-xs">
          <li class="flex items-center gap-[7px]">
            <span
              class="h-[3px] w-[20px] rounded-full bg-[#153a6e]"
              aria-hidden="true"
            />Total savings (left axis)
          </li>
          <li class="flex items-center gap-[7px]">
            <span
              class="w-[20px] border-t-[2.5px] border-dashed border-[#2f5d8c]"
              aria-hidden="true"
            />Added per day (right axis)
          </li>
        </ul>

        <FeaturesSavingsChart
          class="-ml-[3px] mt-[2px]"
          :points="series.points"
          :mode="mode"
        />

        <dl class="mt-[14px] grid grid-cols-3 gap-[18px] lg:gap-4">
          <div
            v-for="s in stats"
            :key="s.label"
            class="rounded-[8px] bg-[#e4eaf2] px-[8px] py-[6px] lg:px-3 lg:py-2"
          >
            <dt class="text-[7px] font-medium text-black/65 lg:text-xs">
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
      <div class="mx-[21px] mt-[16px] lg:mx-0 lg:mt-0">
        <FeaturesCapCard />
      </div>
    </div>
  </div>
</template>
