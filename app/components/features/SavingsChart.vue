<script setup lang="ts">
import type { SavingsPoint } from '~/utils/savings'

// Insights chart (Figma 252:4526 / 371:2687): pocket total on the left axis, money added per day on the right.
// Drawn in a 318 × 174 box that scales with the card.
const props = defineProps<{ points: SavingsPoint[], mode: 'week' | 'month' }>()

const X0 = 44.3
const X1 = 275.6
const Y_TOP = 14.4
const Y_BOTTOM = 139.7
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const leftTicks = computed(() => {
  const totals = props.points.map(p => p.total)
  return niceTicks(Math.min(...totals, Infinity), Math.max(...totals, 0))
})
const rightTicks = computed(() => niceTicks(0, Math.max(...props.points.map(p => p.added), 0)))

const scale = (value: number, ticks: number[]) => {
  const lo = ticks[0] ?? 0
  const hi = ticks[ticks.length - 1] ?? 1
  return Y_BOTTOM - ((value - lo) / (hi - lo || 1)) * (Y_BOTTOM - Y_TOP)
}
const tickY = (i: number) => Y_BOTTOM - (i / 3) * (Y_BOTTOM - Y_TOP)
const x = (i: number) => (props.points.length < 2 ? X0 : X0 + (i / (props.points.length - 1)) * (X1 - X0))

const totalXY = computed(() => props.points.map((p, i) => ({ x: x(i), y: scale(p.total, leftTicks.value) })))
const addedXY = computed(() => props.points.map((p, i) => ({ x: x(i), y: scale(p.added, rightTicks.value) })))
const path = (pts: { x: number, y: number }[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
const last = computed(() => totalXY.value[totalXY.value.length - 1])

const dayOfWeek = (iso: string) => {
  const [y = 0, m = 1, d = 1] = iso.split('-').map(Number)
  return WEEKDAYS[new Date(y, m - 1, d).getDay()]
}
// Week: every day. Month: five dates spread across the 30 days.
const xLabels = computed(() => {
  const n = props.points.length
  if (props.mode === 'week') return props.points.map((p, i) => ({ x: x(i), text: dayOfWeek(p.date) }))
  const picks = [0, Math.round((n - 1) / 4), Math.round((n - 1) / 2), Math.round(((n - 1) * 3) / 4), n - 1]
  return picks.map(i => ({ x: x(i), text: formatMonthDay(props.points[i]?.date ?? todayISO()) }))
})

const isEmpty = computed(() => props.points.every(p => p.total === 0 && p.added === 0))
const summary = computed(() => {
  const first = props.points[0]
  const end = props.points[props.points.length - 1]
  if (!first || !end) return 'No savings data.'
  return `Pocket savings went from ${formatPesoTrim(first.total)} on ${formatMonthDay(first.date)} to ${formatPesoTrim(end.total)} today.`
})
</script>

<template>
  <figure class="relative">
    <svg
      viewBox="0 0 318 174"
      class="block h-auto w-full"
      role="img"
      :aria-label="summary"
    >
      <g
        font-size="9.6"
        fill="#0a0a0a"
      >
        <line
          v-for="(_, i) in leftTicks"
          :key="`g${i}`"
          :x1="X0"
          :x2="X1"
          :y1="tickY(i)"
          :y2="tickY(i)"
          stroke="#e9edf2"
          stroke-width="0.8"
        />
        <text
          v-for="(t, i) in leftTicks"
          :key="`l${i}`"
          x="38.4"
          :y="tickY(i)"
          text-anchor="end"
          dominant-baseline="middle"
        >{{ formatPesoCompact(t) }}</text>
        <text
          v-for="(t, i) in rightTicks"
          :key="`r${i}`"
          x="281.4"
          :y="tickY(i)"
          dominant-baseline="middle"
        >{{ formatPesoCompact(t) }}</text>
        <text
          v-for="label in xLabels"
          :key="`x${label.x}`"
          :x="label.x"
          y="160"
          text-anchor="middle"
          dominant-baseline="middle"
        >{{ label.text }}</text>
      </g>

      <template v-if="!isEmpty">
        <path
          :d="path(addedXY)"
          fill="none"
          stroke="#2f5d8c"
          stroke-width="1.5"
          stroke-dasharray="4 3"
          stroke-linejoin="round"
        />
        <template v-if="mode === 'week'">
          <circle
            v-for="(p, i) in addedXY"
            v-show="(points[i]?.added ?? 0) > 0"
            :key="`a${i}`"
            :cx="p.x"
            :cy="p.y"
            r="3.2"
            fill="#fff"
            stroke="#2f5d8c"
            stroke-width="1.5"
          />
        </template>
        <path
          :d="path(totalXY)"
          fill="none"
          stroke="#153a6e"
          stroke-width="2.6"
          stroke-linejoin="round"
          stroke-linecap="round"
        />
        <circle
          v-if="last"
          :cx="last.x"
          :cy="last.y"
          r="3.6"
          fill="#153a6e"
        />
      </template>
    </svg>
    <figcaption
      v-if="isEmpty"
      class="absolute inset-x-[60px] top-[40%] text-center text-[9px] text-[#4a5b73] lg:text-xs"
    >
      No pocket savings yet. Create a pocket and add money to see your progress here.
    </figcaption>

    <!-- The same numbers for screen readers -->
    <table class="sr-only">
      <caption>Pocket savings by day</caption>
      <thead>
        <tr>
          <th scope="col">
            Day
          </th>
          <th scope="col">
            Total savings
          </th>
          <th scope="col">
            Added that day
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="p in points"
          :key="p.date"
        >
          <th scope="row">
            {{ formatLongDate(p.date) }}
          </th>
          <td>{{ formatPesoExact(p.total) }}</td>
          <td>{{ formatPesoExact(p.added) }}</td>
        </tr>
      </tbody>
    </table>
  </figure>
</template>
