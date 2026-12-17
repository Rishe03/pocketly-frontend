<script setup lang="ts">
import type { Pocket } from '~/types/models'

const props = defineProps<{ pocket: Pocket }>()
const emit = defineEmits<{ 'add-funds': [id: string] }>()

const percent = computed(() =>
  props.pocket.target > 0
    ? Math.min(100, Math.round((props.pocket.saved / props.pocket.target) * 100))
    : 0
)
</script>

<template>
  <article
    class="relative flex h-full min-h-34.75 flex-col rounded-[15px] bg-white pb-2.5 pl-4 pr-2.75 pt-4 shadow-[0_4px_15px_rgba(0,0,0,0.25)] motion-safe:transition-[box-shadow,scale] motion-safe:duration-160 motion-safe:ease-out hover:shadow-[0_8px_22px_rgba(0,0,0,0.3)] motion-safe:has-[a:active]:scale-[0.98] has-focus-visible:ring-2 has-focus-visible:ring-brand-700/40"
  >
    <div class="flex items-start justify-between gap-2">
      <div class="min-w-0">
        <UiPocketJar :percent="percent" />
        <h2 class="mt-1.75 max-w-20 truncate text-[10px] font-semibold text-black lg:max-w-none lg:text-sm">
          <NuxtLink
            :to="`/pockets/${pocket.id}`"
            class="outline-none after:absolute after:inset-0 after:rounded-[15px] after:content-['']"
          >
            {{ pocket.name }}
          </NuxtLink>
        </h2>
      </div>
      <div class="shrink-0 text-right">
        <span
          class="inline-flex h-5.75 min-w-10 items-center justify-center rounded-[8px] bg-[#dce5f0] px-2 text-[11px] font-bold text-[#0b1f3b] lg:text-xs"
        >
          {{ percent }}%
        </span>
        <p class="mt-1.5 text-[12px] font-medium leading-4 text-black lg:text-base">
          {{ formatPesoTrim(pocket.saved) }}
        </p>
        <p class="text-[10px] font-light leading-2.5 text-black">
          of {{ formatPesoTrim(pocket.target) }} goal
        </p>
      </div>
    </div>

    <div class="-mx-1 mt-3.25">
      <UiProgressBar
        :value="percent"
        :label="`${pocket.name} progress`"
        size-class="h-2.5 rounded-full"
        track-class="bg-[#dde5ef]"
        fill-class="rounded-full bg-[linear-gradient(90deg,#0b1f3b,#2f5d8c)]"
      />
    </div>

    <button
      type="button"
      :aria-label="`Add funds to ${pocket.name}`"
      class="relative z-10 mx-auto mt-2.5 flex h-6.25 w-21 items-center justify-center rounded-[8px] bg-[#e4e9f1] text-[10px] font-semibold text-black/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 lg:h-8 lg:w-27.5 lg:text-xs"
      @click="emit('add-funds', pocket.id)"
    >
      + Add funds
    </button>
  </article>
</template>
