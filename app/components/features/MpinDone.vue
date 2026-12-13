<script setup lang="ts">
defineProps<{ title: string, body: string, buttonLabel: string, to: string }>()
</script>

<template>
  <div class="flex flex-1 flex-col">
    <div
      class="mt-8.5 grid size-23 place-items-center self-center rounded-full bg-[linear-gradient(135deg,#153a6e,#2f5d8c)] text-white"
    >
      <UIcon
        name="i-lucide-check"
        class="size-11"
        aria-hidden="true"
      />
    </div>
    <div
      role="status"
      class="text-center"
    >
      <h1 class="mt-5 text-[20px] font-bold text-[#0a0a0a]">
        {{ title }}
      </h1>
      <p class="mx-auto mt-2 max-w-77.5 px-4 text-[11px] text-[#123a63]">
        {{ body }}
      </p>
    </div>
    <div class="mt-auto px-14.75 pb-10 pt-8 lg:mt-8 lg:pb-0">
      <NuxtLink
        :to="to"
        class="flex h-11.5 w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 active:scale-[0.99]"
      >
        {{ buttonLabel }}
      </NuxtLink>
    </div>
  </div>
</template>
