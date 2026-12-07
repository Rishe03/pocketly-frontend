<script setup lang="ts">
withDefaults(defineProps<{ title?: string, description?: string }>(), {
  title: 'Create your first pocket',
  description: 'Name a goal, set a target, then add funds when you have some'
})
</script>

<template>
  <NuxtLink
    to="/pockets/new"
    class="mx-[22px] flex items-center gap-4 rounded-[15px] border border-dotted border-brand-900/30 px-[19px] py-[23px] text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e]"
  >
    <span class="flex size-[52px] shrink-0 items-center justify-center rounded-[14px] bg-gradient-to-br from-brand-700 to-brand-500 text-white">
      <UIcon
        name="i-lucide-plus"
        class="size-6"
      />
    </span>
    <span>
      <span class="block text-[15px] font-bold text-[#0a0a0a]">{{ title }}</span>
      <span class="block text-[10px] text-[#4a5b73]">{{ description }}</span>
    </span>
  </NuxtLink>
</template>
