<script setup lang="ts">
const props = defineProps<{
  disabled?: boolean
  pressed?: string[] // keys currently held on the keyboard, e.g. ['3', 'Backspace']
}>()

const emit = defineEmits<{
  digit: [value: string]
  delete: []
}>()

const rows = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9']]

const base
  = 'flex h-[46px] cursor-pointer select-none items-center justify-center rounded-[10px] text-base font-semibold outline-none transition duration-75 focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-50 lg:h-11 [@media(max-height:800px)]:lg:h-9'

const idle
  = 'bg-white text-brand-900 hover:bg-brand-100 active:scale-95 active:bg-brand-700 active:text-white lg:bg-brand-50 lg:hover:bg-brand-100 lg:active:bg-brand-700'

const down = 'scale-95 bg-brand-700 text-white'

const keyClass = (key: string) => [base, props.pressed?.includes(key) ? down : idle]
</script>

<template>
  <div class="grid grid-cols-3 gap-x-[19px] gap-y-[25px] lg:gap-y-3">
    <template
      v-for="row in rows"
      :key="row.join()"
    >
      <button
        v-for="digit in row"
        :key="digit"
        type="button"
        tabindex="-1"
        :disabled="disabled"
        :class="keyClass(digit)"
        @click="emit('digit', digit)"
      >
        {{ digit }}
      </button>
    </template>

    <span />
    <button
      type="button"
      tabindex="-1"
      :disabled="disabled"
      :class="keyClass('0')"
      @click="emit('digit', '0')"
    >
      0
    </button>
    <button
      type="button"
      tabindex="-1"
      aria-label="Delete last digit"
      :disabled="disabled"
      :class="keyClass('Backspace')"
      @click="emit('delete')"
    >
      <UIcon
        name="i-lucide-delete"
        class="size-6"
      />
    </button>
  </div>
</template>
