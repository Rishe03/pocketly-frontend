<script setup lang="ts">
defineProps<{ name: string }>()
</script>

<template>
  <div class="flex items-center gap-3.5 px-6.75 pt-8 lg:px-0 lg:pt-0">
    <div class="flex size-12.5 items-center justify-center rounded-full bg-gradient-to-b from-brand-900 to-brand-700 text-base font-bold text-brand-50 lg:size-14 lg:text-lg">
      {{ name.charAt(0) }}
    </div>
    <div class="flex-1 leading-tight">
      <p class="text-xs font-medium text-black/65 lg:text-sm">
        Good day,
      </p>
      <p class="text-xs font-bold text-brand-900 lg:text-base">
        {{ name }}!
      </p>
    </div>
    <FeaturesNotificationBell />
  </div>
</template>
