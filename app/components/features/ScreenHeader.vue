<script setup lang="ts">
defineProps<{ title: string, backTo: string, backLabel: string }>()
</script>

<template>
  <header class="flex items-center gap-[2px] pl-[22px] pr-[26px] pt-[32px]">
    <NuxtLink
      :to="backTo"
      :aria-label="backLabel"
      class="grid size-11 shrink-0 place-items-center rounded-[10px] text-[#0a0a0a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e]"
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
      class="ml-auto flex shrink-0 items-center gap-[15px] pt-[8px]"
    >
      <slot />
    </div>
  </header>
</template>
