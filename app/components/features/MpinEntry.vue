<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    title: string
    heading: string
    step: number
    total?: number
    backTo: string
    backLabel: string
    message?: string
    error?: boolean
    disabled?: boolean
  }>(),
  { total: 5, message: '', error: false, disabled: false }
)

const emit = defineEmits<{ complete: [pin: string] }>()

const PIN_LENGTH = 4
const pin = ref('')
const pressed = ref<string[]>([])

function addDigit(digit: string) {
  if (props.disabled || pin.value.length >= PIN_LENGTH) return
  pin.value += digit
  if (pin.value.length === PIN_LENGTH) emit('complete', pin.value)
}

function deleteDigit() {
  if (props.disabled) return
  pin.value = pin.value.slice(0, -1)
}

function reset() {
  pin.value = ''
}
defineExpose({ reset })

// Computer keyboard: digits and Backspace, with key highlights on the keypad
function press(key: string) {
  if (!pressed.value.includes(key)) pressed.value.push(key)
}
function release(key: string) {
  pressed.value = pressed.value.filter(k => k !== key)
}
function onKeyDown(e: KeyboardEvent) {
  if (e.ctrlKey || e.metaKey || e.altKey) return
  if (/^\d$/.test(e.key)) {
    e.preventDefault()
    if (e.repeat) return
    press(e.key)
    addDigit(e.key)
  } else if (e.key === 'Backspace') {
    e.preventDefault()
    press('Backspace')
    deleteDigit()
  }
}
function onKeyUp(e: KeyboardEvent) {
  release(e.key)
}
function clearPressed() {
  pressed.value = []
}

onMounted(() => {
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  window.addEventListener('blur', clearPressed)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeyDown)
  window.removeEventListener('keyup', onKeyUp)
  window.removeEventListener('blur', clearPressed)
})
</script>

<template>
  <div class="flex min-h-dvh w-full flex-col lg:min-h-0 lg:max-w-115 lg:py-12">
    <FeaturesAuthStepHeader
      :title="title"
      :step="step"
      :total="total"
      :back-to="backTo"
      :back-label="backLabel"
    />

    <h1 class="mt-5.5 pl-8.5 text-[25px] font-semibold text-brand-900 lg:text-[32px]">
      {{ heading }}
    </h1>
    <p class="mt-2.25 pl-9 pr-7 text-[11px] font-medium text-black/60 lg:text-sm">
      This 4-digit MPIN logs you in and confirms every payment. Never share it.
    </p>

    <FeaturesPinDots
      :filled="pin.length"
      :total="PIN_LENGTH"
      class="mt-7.5"
    />

    <p
      class="mt-4.5 min-h-4 px-7 text-center text-[10px] font-medium lg:text-xs"
      :class="error ? 'text-[#b3261e]' : 'text-black/60'"
      aria-live="assertive"
      aria-atomic="true"
    >
      {{ pin.length === 0 ? message : '' }}
    </p>

    <div class="mt-auto px-8.75 pb-15.5 pt-6 lg:mt-10 lg:pb-0 lg:pt-0">
      <FeaturesPinKeypad
        :disabled="disabled"
        :pressed="pressed"
        @digit="addDigit"
        @delete="deleteDigit"
      />
    </div>
  </div>
</template>
