<script setup lang="ts">
// Home: a short alert when a goal is behind or spending is running ahead of income,
// linking to that pocket's Goal timeline (where the date can be adjusted)
const alert = useGoalAlert()

const text = computed(() => {
  const a = alert.value
  if (!a) return { title: '', body: '' }
  const o = a.outlook
  const name = a.pocket.name
  if (o.status === 'behind') {
    return {
      title: `${name} is behind`,
      body: o.projected
        ? `At your pace it fills on ${formatLongDate(o.projected)}, after your goal date (${formatLongDate(o.goalDate!)}). Save ${formatPesoTrim(o.needed ?? 0)} a week to catch up.`
        : `Nothing went in lately. Save ${formatPesoTrim(o.needed ?? 0)} a week to finish by ${formatLongDate(o.goalDate!)}.`
    }
  }
  return {
    title: 'You are spending faster than you save',
    body: o.projected
      ? `At your pace ${name} fills on ${formatLongDate(o.projected)}. See how a little more each week moves that date.`
      : `${name} has no finish date yet. Plan a weekly amount to get one.`
  }
})
</script>

<template>
  <NuxtLink
    v-if="alert"
    :to="`/pockets/${alert.pocket.id}#timeline`"
    class="mx-5.5 mt-4 flex items-center gap-3 rounded-[20px] bg-[#fff4db] py-3 pl-4.5 pr-3 text-[#6b4300] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 lg:mx-0"
  >
    <UIcon
      name="i-lucide-trending-up"
      class="size-4.5 shrink-0"
      aria-hidden="true"
    />
    <span class="min-w-0 flex-1">
      <span class="block text-[11px] font-bold lg:text-sm">{{ text.title }}</span>
      <span class="block text-[10px] lg:text-xs">{{ text.body }}</span>
    </span>
    <span class="shrink-0 text-[10px] font-bold underline lg:text-xs">Adjust</span>
  </NuxtLink>
</template>
