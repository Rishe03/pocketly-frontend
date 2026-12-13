<script setup lang="ts">
defineProps<{
  state: 'none' | 'warn' | 'blocked'
  usedPercent: number
  capText: string
  capLeftText: string
}>()
</script>

<template>
  <div
    v-if="state === 'warn'"
    role="status"
    class="mx-5.25 mt-11 flex items-center gap-3 rounded-[20px] bg-[#fff4db] py-3 pl-7 pr-4 text-[#6b4300]"
  >
    <UIcon
      name="i-lucide-triangle-alert"
      class="size-4 shrink-0"
      aria-hidden="true"
    />
    <div>
      <p class="text-[11px] font-bold">
        Almost at your daily cap.
      </p>
      <p class="text-[10px]">
        After this you will have used {{ usedPercent }}% of today’s <strong>{{ capText }}</strong> cap.
      </p>
    </div>
  </div>
  <div
    v-else-if="state === 'blocked'"
    role="alert"
    class="mx-5.25 mt-11 rounded-[20px] bg-[#fdecea] px-5 py-3.5 text-[#7a1a12]"
  >
    <p class="text-[11px] font-bold">
      Daily cap reached.
    </p>
    <p class="mt-0.5 text-[10px]">
      This is over your {{ capText }} daily cap, so it cannot go through. You can spend
      <strong>{{ capLeftText }}</strong> more today. The cap resets at 12:00 AM.
    </p>
    <NuxtLink
      to="/settings#cap"
      class="mt-2 inline-block text-[10px] font-bold underline"
    >Change my cap</NuxtLink>
  </div>
</template>
