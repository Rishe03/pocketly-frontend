<script setup lang="ts">
defineProps<{ title: string, body: string, buttonLabel: string, to: string }>()
</script>

<template>
  <div class="flex flex-1 flex-col">
    <div
      class="mt-[34px] grid size-[92px] place-items-center self-center rounded-full bg-[linear-gradient(135deg,#153a6e,#2f5d8c)] text-white"
    >
      <UIcon
        name="i-lucide-check"
        class="size-[44px]"
        aria-hidden="true"
      />
    </div>
    <div
      role="status"
      class="text-center"
    >
      <h1 class="mt-[20px] text-[20px] font-bold text-[#0a0a0a]">
        {{ title }}
      </h1>
      <p class="mx-auto mt-[8px] max-w-[310px] px-4 text-[11px] text-[#123a63]">
        {{ body }}
      </p>
    </div>
    <div class="mt-auto px-[59px] pb-[40px] pt-8 lg:mt-8 lg:pb-0">
      <NuxtLink
        :to="to"
        class="flex h-[46px] w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e] active:scale-[0.99]"
      >
        {{ buttonLabel }}
      </NuxtLink>
    </div>
  </div>
</template>
