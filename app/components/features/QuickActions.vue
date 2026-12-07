<script setup lang="ts">
const actions = [
  { label: 'Cash-in', to: '/cash-in', icon: 'i-lucide-download' },
  { label: 'Cash-out', to: '/cash-out', icon: 'i-lucide-upload' },
  { label: 'Transfer', to: '/transfer', icon: 'i-lucide-arrow-left-right' },
  { label: 'Bank Transfer', to: '/bank-transfer', icon: 'i-lucide-landmark' }
]
</script>

<template>
  <div class="mt-6 grid grid-cols-4 px-8 lg:mt-8 lg:px-0">
    <NuxtLink
      v-for="action in actions"
      :key="action.label"
      :to="action.to"
      class="group flex flex-col items-center gap-2 outline-none"
    >
      <span class="flex size-[60px] items-center justify-center rounded-[20px] bg-white shadow-sm transition group-hover:shadow-md group-focus-visible:ring-2 group-focus-visible:ring-brand-500 lg:size-[76px]">
        <UIcon
          :name="action.icon"
          class="size-7 text-brand-900 lg:size-8"
        />
      </span>
      <span class="text-[10px] text-brand-900 lg:text-sm">{{ action.label }}</span>
    </NuxtLink>
  </div>
</template>
