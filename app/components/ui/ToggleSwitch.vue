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
    class="relative h-[30px] w-[50px] shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e]"
    :class="modelValue ? 'bg-[linear-gradient(90deg,#0b1f3b,#2f5d8c)]' : 'bg-[#dde7f2]'"
    @click="emit('update:modelValue', !modelValue)"
  >
    <span
      class="absolute top-[3px] size-[24px] rounded-full bg-white shadow transition-all"
      :class="modelValue ? 'left-[23px]' : 'left-[3px]'"
    />
  </button>
</template>
