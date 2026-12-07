<script setup lang="ts">
withDefaults(defineProps<{ filled: number, total?: number }>(), { total: 4 })
</script>

<template>
  <div
    class="flex justify-center gap-[15px]"
    role="img"
    :aria-label="`${filled} of ${total} digits entered`"
  >
    <span
      v-for="n in total"
      :key="n"
      class="size-5 rounded-full border"
      :class="n <= filled ? 'border-brand-900 bg-brand-900' : 'border-brand-500 bg-transparent'"
    />
  </div>
</template>
