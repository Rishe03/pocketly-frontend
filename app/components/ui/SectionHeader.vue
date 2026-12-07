<script setup lang="ts">
defineProps<{ title: string, to: string }>()
</script>

<template>
  <div class="flex items-center justify-between">
    <h2 class="text-[15px] font-semibold text-brand-900">
      {{ title }}
    </h2>
    <NuxtLink
      :to="to"
      class="text-xs font-semibold text-brand-500"
    >See all</NuxtLink>
  </div>
</template>
