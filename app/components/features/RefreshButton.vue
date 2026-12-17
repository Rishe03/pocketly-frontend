<script setup lang="ts">
defineProps<{ loading: boolean }>()
defineEmits<{ click: [] }>()
</script>

<template>
  <button
    type="button"
    class="flex h-8.5 shrink-0 items-center gap-1.5 rounded-full bg-[#dde7f2] px-3 text-[11px] font-bold text-[#123a63] lg:h-10 lg:px-4 lg:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
    :disabled="loading"
    :aria-busy="loading"
    @click="$emit('click')"
  >
    <UIcon
      name="i-lucide-refresh-cw"
      class="size-3.5 lg:size-4.5"
      :class="loading ? 'animate-spin motion-reduce:animate-none' : ''"
      aria-hidden="true"
    />
    Refresh
  </button>
</template>
