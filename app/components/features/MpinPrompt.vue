<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    title: string
    backTo: string
    backLabel: string
    step: string
    heading: string
    sub: string
    message?: string
    disabled?: boolean
  }>(),
  { message: '', disabled: false }
)
const emit = defineEmits<{ complete: [pin: string] }>()

const { pin, pressed, addDigit, deleteDigit, reset } = usePinInput({
  disabled: () => props.disabled,
  onComplete: value => emit('complete', value)
})
defineExpose({ reset })
</script>

<template>
  <div class="flex flex-1 flex-col">
    <FeaturesScreenHeader
      :title="title"
      :back-to="backTo"
      :back-label="backLabel"
    />

    <div class="text-center">
      <p class="mt-[15px] text-[11px] text-[#123a63]">
        {{ step }}
      </p>
      <h1 class="mt-[3.5px] text-[15px] font-bold text-[#0a0a0a] lg:text-lg">
        {{ heading }}
      </h1>
      <p class="mt-[3.5px] text-[11px] text-[#123a63] lg:text-sm">
        {{ sub }}
      </p>
    </div>

    <FeaturesPinDots
      :filled="pin.length"
      :total="4"
      class="mt-[25px]"
    />

    <p
      class="mt-[12px] min-h-[16px] px-[28px] text-center text-[9px] font-medium text-[#b3261e]"
      aria-live="assertive"
      aria-atomic="true"
    >
      {{ pin.length === 0 ? message : '' }}
    </p>

    <div class="mt-auto px-[35px] pb-[62px] pt-4 lg:mt-8 lg:pb-0">
      <FeaturesPinKeypad
        :disabled="disabled"
        :pressed="pressed"
        @digit="addDigit"
        @delete="deleteDigit"
      />
    </div>
  </div>
</template>
