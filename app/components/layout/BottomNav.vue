<script setup lang="ts">
const { items, isActive } = useNavItems()

// One circle for the whole bar: it slides to the active tab instead of each tab drawing its own
const activeIndex = computed(() => items.findIndex(item => isActive(item.to)))
// Kept when no tab matches (for example /history), so the circle fades out where it was
const circleIndex = ref(Math.max(0, activeIndex.value))
watch(activeIndex, (i) => {
  if (i >= 0) circleIndex.value = i
})
const slotWidth = `${100 / items.length}%`
</script>

<template>
  <nav
    aria-label="Main"
    class="fixed inset-x-0 bottom-0 z-40 flex h-15 rounded-t-[15px] border border-brand-900/5 bg-white lg:hidden"
  >
    <!-- The sliding circle: one tab wide, moved a whole tab at a time -->
    <span
      aria-hidden="true"
      class="pointer-events-none absolute bottom-7.75 left-0 flex justify-center transition-[transform,opacity] duration-300 ease-out motion-reduce:transition-none"
      :class="activeIndex >= 0 ? 'opacity-100' : 'opacity-0'"
      :style="{ width: slotWidth, transform: `translateX(${circleIndex * 100}%)` }"
    >
      <span class="size-15 rounded-full bg-linear-to-b from-brand-900 to-brand-700 shadow-lg" />
    </span>

    <NuxtLink
      v-for="item in items"
      :key="item.to"
      :to="item.to"
      class="relative z-10 flex flex-1 flex-col items-center justify-end gap-0.5 pb-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-700"
      :aria-current="isActive(item.to) ? 'page' : undefined"
    >
      <!-- The icon rises into the circle and turns white -->
      <span
        class="grid size-6 place-items-center transition-[transform,color] duration-300 ease-out motion-reduce:transition-none"
        :class="isActive(item.to) ? '-translate-y-6 scale-[1.17] text-white' : 'text-brand-900'"
      >
        <UIcon
          :name="item.icon"
          class="size-6"
        />
      </span>
      <span class="text-[10px] font-medium text-brand-900/80">{{ item.label }}</span>
    </NuxtLink>
  </nav>
</template>
