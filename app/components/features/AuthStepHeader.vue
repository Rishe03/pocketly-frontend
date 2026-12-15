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
  <header class="pt-8 lg:pt-0">
    <div class="flex h-11 items-center justify-between pr-7.75">
      <NuxtLink
        :to="backTo"
        :aria-label="backLabel"
        class="ml-8.5 flex h-11 items-center gap-0.5 rounded-[10px] text-[15px] font-semibold text-brand-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 lg:text-lg"
      >
        <UIcon
          name="i-lucide-chevron-left"
          class="size-5"
          aria-hidden="true"
        />
        {{ title }}
      </NuxtLink>
      <p class="text-[10px] font-medium text-black/60 lg:text-xs">
        Step {{ step }} of {{ total }}
      </p>
    </div>

    <div
      class="ml-12 mr-7.75 mt-px flex gap-1.5"
      role="progressbar"
      :aria-label="`Step ${step} of ${total}`"
      aria-valuemin="1"
      :aria-valuenow="step"
      :aria-valuemax="total"
    >
      <span
        v-for="n in step"
        :key="n"
        class="h-1.25 w-14 min-w-0 rounded-[5px] bg-brand-900"
      />
    </div>
  </header>
</template>
