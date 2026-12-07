<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    value: number // 0 to 100
    label: string
    trackClass?: string
    fillClass?: string
    sizeClass?: string
  }>(),
  { trackClass: 'bg-brand-200', fillClass: 'bg-brand-500', sizeClass: 'h-2 rounded-[4px]' }
)

const percent = computed(() => Math.min(100, Math.max(0, props.value)))
</script>

<template>
  <div
    class="w-full overflow-hidden"
    :class="[sizeClass, trackClass]"
    role="progressbar"
    :aria-label="label"
    aria-valuemin="0"
    aria-valuemax="100"
    :aria-valuenow="Math.round(percent)"
  >
    <div
      class="h-full"
      :class="fillClass"
      :style="{ width: `${percent}%` }"
    />
  </div>
</template>
