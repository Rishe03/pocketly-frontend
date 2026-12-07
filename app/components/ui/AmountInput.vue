<script setup lang="ts">
defineOptions({ inheritAttrs: false })
defineProps<{ modelValue: string, id: string, sizeClass: string }>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

function onInput(e: Event) {
  const el = e.target as HTMLInputElement
  const next = formatAmountText(el.value)
  el.value = next
  emit('update:modelValue', next)
}
</script>

<template>
  <div
    class="flex items-start border-b border-[#0b153b]/60 font-bold text-[#0b153b] focus-within:shadow-[0_2px_0_0_#153a6e]"
    :class="sizeClass"
    style="font-family: Inter, sans-serif"
  >
    <span aria-hidden="true">₱</span>
    <input
      v-bind="$attrs"
      :id="id"
      :value="modelValue"
      type="text"
      inputmode="decimal"
      autocomplete="off"
      maxlength="14"
      placeholder="0.00"
      class="min-w-0 flex-1 bg-transparent outline-none placeholder:text-[#0b153b]/30"
      @input="onInput"
    >
  </div>
</template>
