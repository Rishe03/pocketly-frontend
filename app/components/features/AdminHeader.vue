<script setup lang="ts">
// Title row for the admin tool screens: a way back to the admin home, the title and a short line.
// The optional slot holds a button on the right (e.g. Refresh).
defineProps<{ title: string, text: string }>()
</script>

<template>
  <div>
    <NuxtLink
      to="/admin"
      class="-ml-1 inline-flex min-h-8 items-center gap-1 rounded-[8px] px-1 text-[11px] font-semibold text-[#123a63] hover:text-brand-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 lg:text-sm"
    >
      <UIcon
        name="i-lucide-chevron-left"
        class="size-4"
        aria-hidden="true"
      />
      Admin
    </NuxtLink>
    <div class="mt-1 flex items-start gap-2.5">
      <div class="min-w-0 flex-1">
        <h1 class="text-[18px] font-bold text-[#0a0a0a] lg:text-[32px] lg:font-semibold lg:text-brand-900">
          {{ title }}
        </h1>
        <p class="mt-0.5 text-[11px] text-[#4a5b73] lg:text-sm">
          {{ text }}
        </p>
      </div>
      <slot />
    </div>
  </div>
</template>
