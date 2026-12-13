<script setup lang="ts">
withDefaults(defineProps<{ value: string, length?: number, invalid?: boolean }>(), {
  length: 6,
  invalid: false
})
</script>

<template>
  <div
    class="flex justify-center gap-2.75 px-5.5"
    role="img"
    :aria-label="`${value.length} of ${length} digits entered`"
  >
    <span
      v-for="n in length"
      :key="n"
      class="flex h-15.75 w-12.25 min-w-0 max-w-12.25 flex-1 items-center justify-center rounded-[10px] border bg-white text-[24px] font-semibold text-brand-900 lg:bg-brand-50"
      :class="invalid ? 'border-[#b3261e]' : 'border-black/10'"
    >
      {{ value[n - 1] }}
    </span>
  </div>
</template>
