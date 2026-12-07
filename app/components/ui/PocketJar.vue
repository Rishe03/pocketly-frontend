<script setup lang="ts">
const props = withDefaults(
  defineProps<{ percent: number, light?: boolean, large?: boolean }>(),
  { light: false, large: false }
)

const fillHeight = computed(() => (Math.min(100, Math.max(0, props.percent)) / 100) * 19)
const outline = computed(() => (props.light ? '#ffffff' : '#153a6e'))
const level = computed(() => (props.light ? 'rgba(255,255,255,0.7)' : '#2f5d8c'))
const clipId = useId()
</script>

<template>
  <svg
    viewBox="0 0 26 30"
    :class="large ? 'h-[57px] w-[48px]' : 'h-[30px] w-[26px]'"
    aria-hidden="true"
  >
    <defs>
      <clipPath :id="clipId">
        <rect
          x="2"
          y="8"
          width="22"
          height="19"
          rx="4"
        />
      </clipPath>
    </defs>
    <rect
      x="5"
      y="0.5"
      width="16"
      height="5"
      rx="1.5"
      :fill="outline"
    />
    <rect
      x="1"
      y="7"
      width="24"
      height="22"
      rx="5"
      fill="none"
      :stroke="outline"
      stroke-width="2"
    />
    <g :clip-path="`url(#${clipId})`">
      <rect
        x="2"
        :y="27 - fillHeight"
        width="22"
        :height="fillHeight"
        :fill="level"
      />
    </g>
  </svg>
</template>
