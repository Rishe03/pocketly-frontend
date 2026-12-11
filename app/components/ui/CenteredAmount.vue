<script setup lang="ts">
defineProps<{
  modelValue: string
  id: string
  label: string
  invalid?: boolean
  describedby?: string
}>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const input = ref<HTMLInputElement | null>(null)
defineExpose({ focus: () => input.value?.focus() })

function onInput(e: Event) {
  const el = e.target as HTMLInputElement
  const next = formatAmountText(el.value)
  el.value = next
  emit('update:modelValue', next)
}
</script>

<template>
  <div>
    <label
      :for="id"
      class="block text-center text-[13px] font-light text-[#123a63]"
    >
      {{ label }}<span class="sr-only"> in pesos</span>
    </label>
    <div class="mt-[11px] flex items-baseline justify-center text-[30px] font-bold leading-[45px] text-[#123a63]">
      <span aria-hidden="true">₱</span>
      <input
        :id="id"
        ref="input"
        :value="modelValue"
        type="text"
        inputmode="decimal"
        autocomplete="off"
        maxlength="14"
        placeholder="0"
        :style="{ width: `${Math.max(modelValue.length, 1) + 0.6}ch` }"
        class="min-w-[1ch] bg-transparent text-left outline-none placeholder:text-[#123a63]/30"
        :aria-invalid="invalid"
        :aria-describedby="describedby"
        @input="onInput"
      >
    </div>
  </div>
</template>
