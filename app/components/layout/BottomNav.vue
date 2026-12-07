<script setup lang="ts">
const { items, isActive } = useNavItems()
</script>

<template>
  <nav
    aria-label="Main"
    class="fixed inset-x-0 bottom-0 z-40 flex h-[60px] rounded-t-[15px] border border-brand-900/5 bg-white lg:hidden"
  >
    <NuxtLink
      v-for="item in items"
      :key="item.to"
      :to="item.to"
      class="flex flex-1 flex-col items-center justify-end pb-2"
      :class="isActive(item.to) ? 'gap-2' : 'gap-0.5'"
      :aria-current="isActive(item.to) ? 'page' : undefined"
    >
      <span
        class="flex shrink-0 items-center justify-center rounded-full"
        :class="isActive(item.to)
          ? 'size-[60px] bg-gradient-to-b from-brand-900 to-brand-700 text-white shadow-lg'
          : 'size-6 text-brand-900'"
      >
        <UIcon
          :name="item.icon"
          :class="isActive(item.to) ? 'size-7' : 'size-6'"
        />
      </span>
      <span class="text-[8px] font-medium text-brand-900/80">{{ item.label }}</span>
    </NuxtLink>
  </nav>
</template>
