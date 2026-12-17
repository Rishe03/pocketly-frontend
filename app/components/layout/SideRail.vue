<script setup lang="ts">
const { items, isActive } = useNavItems()
</script>

<template>
  <aside class="fixed inset-y-0 left-0 hidden w-64 flex-col gap-6 border-r border-brand-200 bg-white p-4 lg:flex">
    <div class="px-3 pt-2 text-xl font-bold text-brand-900">
      Pocketly
    </div>

    <nav
      aria-label="Main"
      class="flex flex-col gap-1"
    >
      <NuxtLink
        v-for="item in items"
        :key="item.to"
        :to="item.to"
        class="flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-sm motion-safe:transition-colors motion-safe:duration-160 motion-safe:ease-out"
        :class="isActive(item.to) ? 'bg-brand-100 font-semibold text-brand-700' : 'font-medium text-muted-text hover:bg-brand-50 hover:text-brand-900'"
        :aria-current="isActive(item.to) ? 'page' : undefined"
      >
        <UIcon
          :name="item.icon"
          class="size-5"
        />
        {{ item.label }}
      </NuxtLink>
    </nav>
  </aside>
</template>
