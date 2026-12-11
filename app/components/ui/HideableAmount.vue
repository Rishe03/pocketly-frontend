<script setup lang="ts">
// whole: show ₱23,750 instead of ₱23,750.00 when there are no centavos (PocketsSummary, per Figma)
const props = withDefaults(defineProps<{ amount: number, whole?: boolean }>(), { whole: false })
const text = computed(() =>
  props.whole && Number.isInteger(roundPeso(props.amount)) ? formatPeso(props.amount, { decimals: 0 }) : formatPeso(props.amount)
)
const hidden = ref(false)
</script>

<template>
  <div class="flex items-center gap-3">
    <p class="font-inter text-[30px] font-bold text-white lg:text-5xl">
      {{ hidden ? '₱••••' : text }}
    </p>
    <button
      type="button"
      class="cursor-pointer rounded outline-none focus-visible:ring-2 focus-visible:ring-white"
      :aria-label="hidden ? 'Show balance' : 'Hide balance'"
      :aria-pressed="hidden"
      @click="hidden = !hidden"
    >
      <UIcon
        :name="hidden ? 'i-lucide-eye-off' : 'i-lucide-eye'"
        class="size-6 lg:size-7"
      />
    </button>
  </div>
</template>
