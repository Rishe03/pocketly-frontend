<script setup lang="ts">
defineProps<{ title: string, backTo: string, backLabel: string }>()
</script>

<template>
  <header class="flex items-center gap-0.5 pl-5.5 pr-6.5 pt-8">
    <NuxtLink
      :to="backTo"
      :aria-label="backLabel"
      class="grid size-11 shrink-0 place-items-center rounded-[10px] text-[#0a0a0a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
    >
      <UIcon
        name="i-lucide-chevron-left"
        class="size-5"
        aria-hidden="true"
      />
    </NuxtLink>
    <h1 class="min-w-0 truncate text-[15px] font-bold text-[#0a0a0a] lg:text-lg">
      {{ title }}
    </h1>
    <div
      v-if="$slots.default"
      class="ml-auto flex shrink-0 items-center gap-3.75 pt-2"
    >
      <slot />
    </div>
  </header>
</template>
