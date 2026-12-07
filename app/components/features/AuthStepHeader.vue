<script setup lang="ts">
withDefaults(
  defineProps<{
    title: string
    step: number
    total?: number
    backTo?: string
    backLabel?: string
  }>(),
  { total: 5, backTo: '/login', backLabel: 'Go back' }
)
</script>

<template>
  <header class="pt-[32px] lg:pt-0">
    <div class="flex h-11 items-center justify-between pr-[31px]">
      <NuxtLink
        :to="backTo"
        :aria-label="backLabel"
        class="ml-[34px] flex h-11 items-center gap-[2px] rounded-[10px] text-[15px] font-semibold text-[#0b153b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e] lg:text-lg"
      >
        <UIcon
          name="i-lucide-chevron-left"
          class="size-5"
          aria-hidden="true"
        />
        {{ title }}
      </NuxtLink>
      <p class="text-[9px] font-medium text-black/60 lg:text-xs">
        Step {{ step }} of {{ total }}
      </p>
    </div>

    <div
      class="ml-[48px] mt-px flex gap-[6px]"
      role="progressbar"
      :aria-label="`Step ${step} of ${total}`"
      aria-valuemin="1"
      :aria-valuenow="step"
      :aria-valuemax="total"
    >
      <span
        v-for="n in step"
        :key="n"
        class="h-[5px] w-[56px] rounded-[5px] bg-[#0b153b]"
      />
    </div>
  </header>
</template>
