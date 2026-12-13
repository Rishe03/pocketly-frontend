<script setup lang="ts">
defineProps<{ modelValue: boolean, label: string }>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()
</script>

<template>
  <button
    type="button"
    role="switch"
    :aria-checked="modelValue"
    :aria-label="label"
    class="relative h-7.5 w-12.5 shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
    :class="modelValue ? 'bg-[linear-gradient(90deg,#0b1f3b,#2f5d8c)]' : 'bg-[#dde7f2]'"
    @click="emit('update:modelValue', !modelValue)"
  >
    <span
      class="absolute top-0.75 size-6 rounded-full bg-white shadow transition-all"
      :class="modelValue ? 'left-5.75' : 'left-0.75'"
    />
  </button>
</template>
