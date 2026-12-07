<script setup lang="ts">
defineProps<{ balance: number, status: string }>()
</script>

<template>
  <section class="balance-card mx-[22px] mt-6 flex min-h-[140px] flex-col justify-center gap-2 rounded-[25px] px-8 py-6 text-brand-50 lg:mx-0 lg:min-h-[200px] lg:gap-3 lg:px-10">
    <p class="text-[10px] font-semibold text-brand-50/80 lg:text-sm">
      Main Balance · Everyday spending
    </p>
    <UiHideableAmount :amount="balance" />
    <span class="w-fit rounded-full bg-brand-50/30 px-3.5 py-[3px] text-[9px] font-medium lg:px-4 lg:py-1 lg:text-xs">
      {{ status }}
    </span>
  </section>
</template>
