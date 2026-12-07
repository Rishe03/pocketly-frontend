<script setup lang="ts">
import type { Pocket } from '~/mocks/accounts'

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
    class="relative flex h-full min-h-[139px] flex-col rounded-[15px] bg-white pb-[10px] pl-[16px] pr-[11px] pt-[16px] shadow-[0_4px_15px_rgba(0,0,0,0.25)] has-focus-visible:ring-2 has-focus-visible:ring-[#153a6e]/40"
  >
    <div class="flex items-start justify-between gap-2">
      <div class="min-w-0">
        <UiPocketJar :percent="percent" />
        <h2 class="mt-[7px] max-w-[80px] truncate text-[10px] font-semibold text-black lg:max-w-none lg:text-sm">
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
          class="inline-flex h-[23px] min-w-[40px] items-center justify-center rounded-[8px] bg-[#dce5f0] px-2 text-[11px] font-bold text-[#0b1f3b] lg:text-xs"
        >
          {{ percent }}%
        </span>
        <p class="mt-[6px] text-[12px] font-medium leading-[16px] text-black lg:text-base">
          {{ formatPesoTrim(pocket.saved) }}
        </p>
        <p class="text-[7px] font-light leading-[10px] text-black lg:text-[10px]">
          of {{ formatPesoTrim(pocket.target) }} goal
        </p>
      </div>
    </div>

    <div class="-mx-[4px] mt-[13px]">
      <UiProgressBar
        :value="percent"
        :label="`${pocket.name} progress`"
        size-class="h-[10px] rounded-full"
        track-class="bg-[#dde5ef]"
        fill-class="rounded-full bg-[linear-gradient(90deg,#0b1f3b,#2f5d8c)]"
      />
    </div>

    <button
      type="button"
      :aria-label="`Add funds to ${pocket.name}`"
      class="relative z-10 mx-auto mt-[10px] flex h-[25px] w-[84px] items-center justify-center rounded-[8px] bg-[#e4e9f1] text-[9px] font-semibold text-black/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e] lg:h-8 lg:w-[110px] lg:text-xs"
      @click="emit('add-funds', pocket.id)"
    >
      + Add funds
    </button>
  </article>
</template>
