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
    class="mx-[21px] mt-[44px] flex items-center gap-[12px] rounded-[20px] bg-[#fff4db] py-[12px] pl-[28px] pr-[16px] text-[#6b4300]"
  >
    <UIcon
      name="i-lucide-triangle-alert"
      class="size-[16px] shrink-0"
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
    class="mx-[21px] mt-[44px] rounded-[20px] bg-[#fdecea] px-[20px] py-[14px] text-[#7a1a12]"
  >
    <p class="text-[11px] font-bold">
      Daily cap reached.
    </p>
    <p class="mt-[2px] text-[10px]">
      This is over your {{ capText }} daily cap, so it cannot go through. You can spend
      <strong>{{ capLeftText }}</strong> more today. The cap resets at 12:00 AM.
    </p>
    <NuxtLink
      to="/settings#cap"
      class="mt-[8px] inline-block text-[10px] font-bold underline"
    >Change my cap</NuxtLink>
  </div>
</template>
