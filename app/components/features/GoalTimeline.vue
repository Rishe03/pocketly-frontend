<script setup lang="ts">
import { useAccountStore } from '~/stores/account'

// Goal timeline (pocket page): when the pocket will be full at the current pace, whether that
// meets the goal date, and a planner to change it: pick a weekly amount and see the new date,
// or pick a date and see the weekly amount. Opens by itself when the goal is behind or the
// customer is overspending.
const props = defineProps<{ pocketId: string }>()
const emit = defineEmits<{ 'add-funds': [] }>()

const account = useAccountStore()
const overview = useOverview()
const { goalDateFor, isCustom, setGoalDate } = useGoalDates()

const today = todayISO()
const pocket = computed(() => account.getPocket(props.pocketId))
const outlook = computed(() => (pocket.value ? goalOutlook(pocket.value, today, goalDateFor(pocket.value)) : null))
const overspending = computed(() => isOverspending(overview.value, account.dailyCap, account.spentToday))
const needsAttention = computed(() => outlook.value?.status === 'behind' || outlook.value?.status === 'stalled' || overspending.value)

const peso = (n: number) => formatPesoTrim(n)
const date = (iso: string | null) => (iso ? formatLongDate(iso) : '')

const chip = computed(() => ({
  'on-track': { text: 'On track', cls: 'bg-[#e3f1ea] text-[#0f5132]' },
  'behind': { text: 'Behind', cls: 'bg-[#fdecea] text-[#7a1a12]' },
  'stalled': { text: 'No recent saving', cls: 'bg-[#fff4db] text-[#6b4300]' },
  'no-goal-date': { text: 'No goal date', cls: 'bg-[#dde7f2] text-[#4a5b73]' },
  'complete': { text: 'Complete', cls: 'bg-[#e3f1ea] text-[#0f5132]' }
})[outlook.value?.status ?? 'no-goal-date'])

const summary = computed(() => {
  const o = outlook.value
  if (!o || !pocket.value) return ''
  const target = peso(pocket.value.target)
  switch (o.status) {
    case 'on-track':
      return `At ${peso(o.pace)} a week you reach ${target} on ${date(o.projected)}, before your goal date (${date(o.goalDate)}).`
    case 'behind':
      return o.projected
        ? `At ${peso(o.pace)} a week you reach ${target} on ${date(o.projected)}, ${o.lateWeeks} week${o.lateWeeks === 1 ? '' : 's'} after your goal date (${date(o.goalDate)}). Save ${peso(o.needed ?? 0)} a week to make it.`
        : `You have not added money in the last ${PACE_WEEKS} weeks. To reach ${target} by ${date(o.goalDate)}, save ${peso(o.needed ?? 0)} a week.`
    case 'stalled':
      return `You have not added money in the last ${PACE_WEEKS} weeks, so there is no finish date yet. Plan a weekly amount below.`
    case 'no-goal-date':
      return `At ${peso(o.pace)} a week you reach ${target} on ${date(o.projected)}. Set a goal date to see if that is soon enough.`
    default:
      return ''
  }
})

// ---- Planner ----
const plannerOpen = ref(needsAttention.value)
const mode = ref<'weekly' | 'date'>('weekly')

const roundUp = (n: number) => Math.max(PLAN_STEP, Math.ceil(n / PLAN_STEP) * PLAN_STEP)
const startWeekly = () => {
  const o = outlook.value
  if (!o) return PLAN_STEP * 2
  if (o.status === 'behind' && o.needed) return o.needed
  return o.pace > 0 ? roundUp(o.pace + PLAN_STEP) : PLAN_STEP * 2
}
const weeklyText = ref(formatAmountText(String(startWeekly())))
const weekly = computed(() => parseAmountText(weeklyText.value))
const planProjected = computed(() => (outlook.value ? projectDate(outlook.value.toGo, weekly.value, today) : null))

function stepWeekly(direction: 1 | -1) {
  const next = direction > 0 ? Math.floor(weekly.value / PLAN_STEP) * PLAN_STEP + PLAN_STEP : Math.ceil(weekly.value / PLAN_STEP) * PLAN_STEP - PLAN_STEP
  weeklyText.value = formatAmountText(String(Math.max(PLAN_STEP, next)))
}

// What the current pace, and a little more each week, would do to the finish date
const scenarios = computed(() => {
  const o = outlook.value
  if (!o) return []
  const base = o.pace > 0 ? o.pace : 0
  return [0, 50, 100, 250].map(extra => ({
    extra,
    weekly: base + extra,
    label: extra === 0 ? (base > 0 ? 'Your pace now' : 'Saving nothing') : `+${peso(extra)} a week`,
    date: base + extra > 0 ? projectDate(o.toGo, base + extra, today) : null
  }))
})

const planResult = computed(() => {
  const o = outlook.value
  if (!o) return ''
  if (weekly.value <= 0) return 'Enter how much you can put in each week.'
  if (!planProjected.value) return `At ${peso(weekly.value)} a week it would take more than ${PLAN_MAX_WEEKS / 52} years. Try a bigger amount.`
  const weeks = (n: number) => `${n} week${n === 1 ? '' : 's'}`
  let compare = ''
  if (o.projected && planProjected.value < o.projected) compare = ` That is ${weeks(weeksBetween(planProjected.value, o.projected))} sooner than now.`
  else if (o.projected && planProjected.value > o.projected) compare = ` That is ${weeks(weeksBetween(o.projected, planProjected.value))} later than now.`
  const vsGoal = o.goalDate
    ? planProjected.value <= o.goalDate ? ' It meets your goal date.' : ` It is still after your goal date (${date(o.goalDate)}).`
    : ''
  return `Saving ${peso(weekly.value)} a week, you reach your goal on ${date(planProjected.value)}.${compare}${vsGoal}`
})

// Date mode
const minDate = addDaysISO(today, 7)
const maxDate = addDaysISO(today, PLAN_MAX_WEEKS * 7)
const planDate = ref(outlook.value?.goalDate ?? outlook.value?.projected ?? addDaysISO(today, 90))
const dateValid = computed(() => /^\d{4}-\d{2}-\d{2}$/.test(planDate.value) && planDate.value >= minDate && planDate.value <= maxDate)
const neededForDate = computed(() => (outlook.value && dateValid.value ? weeklyNeeded(outlook.value.toGo, today, planDate.value) : null))
const dateResult = computed(() => {
  if (!dateValid.value) return `Choose a date from ${date(minDate)} to ${date(maxDate)}.`
  const n = neededForDate.value ?? 0
  return `To finish by ${date(planDate.value)}, save ${peso(n)} a week (about ${formatPesoExact(Math.ceil((n / 7) * 100) / 100)} a day).`
})

// Saving the plan's date as the pocket's goal date
const savedNote = ref('')
const dateToSave = computed(() => (mode.value === 'weekly' ? planProjected.value : dateValid.value ? planDate.value : null))
function saveGoalDate() {
  if (!dateToSave.value) return
  setGoalDate(props.pocketId, dateToSave.value)
  savedNote.value = `Goal date set to ${date(dateToSave.value)}.`
}
function clearGoalDate() {
  setGoalDate(props.pocketId, null)
  savedNote.value = pocket.value?.lockUntil ? `Goal date back to the unlock date (${date(pocket.value.lockUntil)}).` : 'Goal date removed.'
}

const tabCls = 'h-7.5 flex-1 cursor-pointer rounded-full text-center text-[11px] font-bold leading-7.5 text-[#123a63] has-checked:bg-brand-900 has-checked:text-white has-focus-visible:ring-2 has-focus-visible:ring-brand-700/40'
const roundBtn = 'grid size-8.5 shrink-0 place-items-center rounded-full bg-[#dde7f2] text-brand-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:opacity-40'
const linkBtn = 'text-[11px] font-bold text-[#123a63] underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700'
</script>

<template>
  <section
    v-if="pocket && outlook && outlook.status !== 'complete'"
    id="timeline"
    aria-labelledby="timeline-title"
    class="mx-5.5 mt-5.5 scroll-mt-4 rounded-[25px] bg-white px-4.5 py-4"
    :class="needsAttention ? 'ring-1 ring-[#b3261e]/30' : ''"
  >
    <div class="flex items-center justify-between gap-2.5">
      <h2
        id="timeline-title"
        class="text-[14px] font-bold text-[#0a0a0a] lg:text-base"
      >
        Goal timeline
      </h2>
      <span
        class="rounded-full px-2.5 py-0.75 text-[10px] font-bold"
        :class="chip.cls"
      >{{ chip.text }}</span>
    </div>

    <dl class="mt-2.5 grid grid-cols-3 gap-2 text-center">
      <div class="rounded-[12px] bg-[#f3f6f9] px-1 py-2">
        <dt class="text-[10px] text-[#4a5b73]">
          Your pace
        </dt>
        <dd class="text-[12px] font-bold text-brand-900">
          {{ peso(outlook.pace) }}/wk
        </dd>
      </div>
      <div class="rounded-[12px] bg-[#f3f6f9] px-1 py-2">
        <dt class="text-[10px] text-[#4a5b73]">
          Finish at this pace
        </dt>
        <dd class="text-[12px] font-bold text-brand-900">
          {{ outlook.projected ? date(outlook.projected) : 'No date yet' }}
        </dd>
      </div>
      <div class="rounded-[12px] bg-[#f3f6f9] px-1 py-2">
        <dt class="text-[10px] text-[#4a5b73]">
          Goal date
        </dt>
        <dd class="text-[12px] font-bold text-brand-900">
          {{ outlook.goalDate ? date(outlook.goalDate) : 'Not set' }}
        </dd>
      </div>
    </dl>

    <p
      class="mt-2.5 text-[11px] text-[#123a63] lg:text-sm"
      role="status"
    >
      {{ summary }}
    </p>

    <p
      v-if="overspending"
      class="mt-2 flex gap-2 rounded-[12px] bg-[#fff4db] px-3 py-2 text-[10px] text-[#6b4300] lg:text-xs"
    >
      <UIcon
        name="i-lucide-triangle-alert"
        class="mt-px size-3.5 shrink-0"
        aria-hidden="true"
      />
      <span>
        You are spending fast: {{ peso(overview.spending) }} went out in the last 30 days and {{ peso(overview.acquired) }} came in.
        Moving some of that spending into this pocket brings the finish date closer. Try it below.
      </span>
    </p>

    <button
      type="button"
      class="mt-3 flex w-full items-center justify-between rounded-[12px] bg-[#e4edf8] px-3.5 py-2.5 text-[12px] font-bold text-brand-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
      :aria-expanded="plannerOpen"
      aria-controls="timeline-planner"
      @click="plannerOpen = !plannerOpen"
    >
      Adjust my timeline
      <UIcon
        name="i-lucide-chevron-down"
        class="size-4 transition-transform"
        :class="plannerOpen ? 'rotate-180' : ''"
        aria-hidden="true"
      />
    </button>

    <div
      v-show="plannerOpen"
      id="timeline-planner"
      class="mt-3"
    >
      <fieldset>
        <legend class="sr-only">
          Plan by
        </legend>
        <div class="flex gap-1 rounded-full bg-[#dde7f2] p-0.75">
          <label :class="tabCls">
            <input
              v-model="mode"
              type="radio"
              name="plan-mode"
              value="weekly"
              class="sr-only"
            >
            Weekly amount
          </label>
          <label :class="tabCls">
            <input
              v-model="mode"
              type="radio"
              name="plan-mode"
              value="date"
              class="sr-only"
            >
            Finish date
          </label>
        </div>
      </fieldset>

      <!-- By weekly amount: see the date move -->
      <div v-if="mode === 'weekly'">
        <label
          for="plan-weekly"
          class="mt-3 block text-[10px] font-semibold text-[#4a5b73]"
        >I can put in each week</label>
        <div class="mt-1.5 flex items-center gap-2.5">
          <button
            type="button"
            :class="roundBtn"
            :disabled="weekly <= PLAN_STEP"
            :aria-label="`${PLAN_STEP} pesos less a week`"
            @click="stepWeekly(-1)"
          >
            <UIcon
              name="i-lucide-minus"
              class="size-4"
              aria-hidden="true"
            />
          </button>
          <UiAmountInput
            id="plan-weekly"
            v-model="weeklyText"
            size-class="h-8.5 min-w-0 flex-1 text-[22px] leading-7.5"
            aria-describedby="plan-weekly-result"
          />
          <button
            type="button"
            :class="roundBtn"
            :aria-label="`${PLAN_STEP} pesos more a week`"
            @click="stepWeekly(1)"
          >
            <UIcon
              name="i-lucide-plus"
              class="size-4"
              aria-hidden="true"
            />
          </button>
        </div>
        <p
          id="plan-weekly-result"
          class="mt-2.5 rounded-[12px] bg-[#e3f1ea] px-3 py-2 text-[11px] font-medium text-[#0f5132] lg:text-sm"
          aria-live="polite"
        >
          {{ planResult }}
        </p>

        <table class="mt-3 w-full text-left text-[11px] lg:text-sm">
          <caption class="mb-1 text-left text-[10px] font-semibold text-[#4a5b73]">
            How more each week changes the date
          </caption>
          <thead class="sr-only">
            <tr>
              <th scope="col">
                Weekly amount
              </th>
              <th scope="col">
                Finish date
              </th>
              <th scope="col">
                Use
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="s in scenarios"
              :key="s.extra"
              class="border-b border-[#e5e9ef] last:border-b-0"
            >
              <th
                scope="row"
                class="py-1.5 font-medium text-brand-900"
              >
                {{ s.label }} <span class="font-normal text-[#4a5b73]">({{ peso(s.weekly) }})</span>
              </th>
              <td class="py-1.5 font-bold text-brand-900">
                {{ s.date ? date(s.date) : 'No date' }}
              </td>
              <td class="py-1.5 text-right">
                <button
                  v-if="s.weekly > 0"
                  type="button"
                  :class="linkBtn"
                  :aria-label="`Plan ${peso(s.weekly)} a week`"
                  @click="weeklyText = formatAmountText(String(s.weekly))"
                >
                  Use
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- By date: see the weekly amount -->
      <div v-else>
        <label
          for="plan-date"
          class="mt-3 block text-[10px] font-semibold text-[#4a5b73]"
        >I want to finish by</label>
        <input
          id="plan-date"
          v-model="planDate"
          type="date"
          :min="minDate"
          :max="maxDate"
          aria-describedby="plan-date-result"
          :aria-invalid="!dateValid"
          class="mt-1.5 h-10.5 w-full rounded-[10px] border-[0.6px] border-[#808080]/30 bg-[#f3f6f9] px-3 text-[13px] font-medium text-brand-900 outline-none focus-visible:border-brand-700 focus-visible:ring-2 focus-visible:ring-brand-700/30 aria-invalid:border-[#b3261e]"
        >
        <p
          id="plan-date-result"
          class="mt-2.5 rounded-[12px] px-3 py-2 text-[11px] font-medium lg:text-sm"
          :class="dateValid ? 'bg-[#e3f1ea] text-[#0f5132]' : 'bg-[#fdecea] text-[#7a1a12]'"
          aria-live="polite"
        >
          {{ dateResult }}
        </p>
      </div>

      <div class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="button"
          class="h-8.5 rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] px-3.5 text-[11px] font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:opacity-50"
          :disabled="!dateToSave"
          @click="saveGoalDate"
        >
          {{ dateToSave ? `Make ${date(dateToSave)} my goal date` : 'Make this my goal date' }}
        </button>
        <button
          v-if="isCustom(pocket.id)"
          type="button"
          :class="linkBtn"
          @click="clearGoalDate"
        >
          {{ pocket.lockUntil ? 'Use the unlock date instead' : 'Remove goal date' }}
        </button>
        <button
          type="button"
          :class="linkBtn"
          @click="emit('add-funds')"
        >
          Add money now
        </button>
      </div>
      <p
        class="mt-1.5 min-h-3.5 text-[10px] text-[#0f5132]"
        aria-live="polite"
      >
        {{ savedNote }}
      </p>
      <p class="text-[10px] text-[#4a5b73]">
        Your pace is what you put into this pocket over the last {{ PACE_WEEKS }} weeks, minus withdrawals. The goal date is saved on this device.
      </p>
    </div>
  </section>
</template>
