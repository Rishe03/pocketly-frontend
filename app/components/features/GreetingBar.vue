<script setup lang="ts">
defineProps<{ name: string }>()
</script>

<template>
  <div class="flex items-center gap-3.5 px-[27px] pt-8 lg:px-0 lg:pt-0">
    <div class="flex size-[50px] items-center justify-center rounded-full bg-gradient-to-b from-brand-900 to-brand-700 text-base font-bold text-brand-50 lg:size-14 lg:text-lg">
      {{ name.charAt(0) }}
    </div>
    <div class="flex-1 leading-tight">
      <p class="text-xs font-medium text-black/50 lg:text-sm">
        Good day,
      </p>
      <p class="text-xs font-bold text-brand-900 lg:text-base">
        {{ name }}!
      </p>
    </div>
    <NuxtLink
      to="/notifications"
      aria-label="Notifications"
      class="rounded-full p-2 text-brand-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e]"
    >
      <UIcon
        name="i-lucide-bell"
        class="size-6 lg:size-7"
      />
    </NuxtLink>
  </div>
</template>
