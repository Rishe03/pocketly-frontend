<script setup lang="ts">
// `desk` opts a page into the desktop title layer used by Home, Pockets and Insights: no side
// padding (the page's own wrapper sets the margins), a large title, an optional line under it and
// the back link written out as "‹ Back to ..." above it. Without `desk`, only the phone layout is used.
// `hideBackOnDesk` drops the back link from lg: up when the side rail already leads there.
defineProps<{
  title: string
  backTo: string
  backLabel: string
  text?: string
  desk?: boolean
  hideBackOnDesk?: boolean
}>()
</script>

<template>
  <header
    class="flex items-center gap-0.5 pl-5.5 pr-6.5 pt-8"
    :class="desk ? 'lg:flex-wrap lg:gap-x-2 lg:px-0 lg:pt-0' : ''"
  >
    <NuxtLink
      :to="backTo"
      :aria-label="backLabel"
      class="grid size-11 shrink-0 place-items-center rounded-[10px] text-[#0a0a0a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
      :class="desk ? (hideBackOnDesk ? 'lg:hidden' : 'lg:order-first lg:flex lg:size-auto lg:basis-full lg:items-center lg:justify-start lg:gap-1 lg:text-sm lg:font-semibold lg:text-[#123a63] lg:hover:text-brand-900') : ''"
    >
      <UIcon
        name="i-lucide-chevron-left"
        class="size-5"
        :class="desk ? 'lg:size-4' : ''"
        aria-hidden="true"
      />
      <span
        v-if="desk && !hideBackOnDesk"
        class="hidden lg:inline"
      >{{ backLabel }}</span>
    </NuxtLink>
    <div
      class="min-w-0"
      :class="desk ? 'lg:flex-1' : ''"
    >
      <h1
        class="truncate text-[15px] font-bold text-[#0a0a0a] lg:text-lg"
        :class="desk ? 'lg:overflow-visible lg:whitespace-normal lg:text-[32px] lg:font-semibold lg:leading-[normal] lg:text-brand-900' : ''"
      >
        {{ title }}
      </h1>
      <p
        v-if="desk && text"
        class="hidden text-sm text-black/65 lg:block"
      >
        {{ text }}
      </p>
    </div>
    <div
      v-if="$slots.default"
      class="ml-auto flex shrink-0 items-center gap-3.75 pt-2"
    >
      <slot />
    </div>
  </header>
</template>
