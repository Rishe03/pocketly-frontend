<script setup lang="ts">
withDefaults(defineProps<{ value: string, length?: number, invalid?: boolean }>(), {
  length: 6,
  invalid: false
})
</script>

<template>
  <div
    class="flex justify-center gap-[11px] px-[22px]"
    role="img"
    :aria-label="`${value.length} of ${length} digits entered`"
  >
    <span
      v-for="n in length"
      :key="n"
      class="flex h-[63px] w-[49px] min-w-0 max-w-[49px] flex-1 items-center justify-center rounded-[10px] border bg-white text-[24px] font-semibold text-[#0b153b] lg:bg-brand-50"
      :class="invalid ? 'border-[#b3261e]' : 'border-black/10'"
    >
      {{ value[n - 1] }}
    </span>
  </div>
</template>
