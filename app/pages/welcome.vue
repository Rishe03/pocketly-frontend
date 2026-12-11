<script setup lang="ts">
// Welcome splash (Figma 133:2246), shown when a logged-out visitor opens the app at "/".
// It moves on to Login by itself; tapping anywhere (or Enter/Space on the button) goes straight there.
definePageMeta({ layout: false })

const AUTO_MS = 2200
let timer: ReturnType<typeof setTimeout> | undefined
const go = () => navigateTo('/login', { replace: true })

onMounted(() => {
  timer = setTimeout(go, AUTO_MS)
})
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <main class="relative min-h-dvh overflow-hidden bg-[linear-gradient(180deg,#05080f_0%,#0b1a33_45%,#1e3e6c_100%)] text-white">
    <!-- soft light spots from the design -->
    <span
      class="pointer-events-none absolute -left-[70px] -top-[80px] size-[260px] rounded-full bg-white/25 blur-[60px]"
      aria-hidden="true"
    />
    <span
      class="pointer-events-none absolute -bottom-[90px] -right-[70px] size-[280px] rounded-full bg-white/30 blur-[60px]"
      aria-hidden="true"
    />

    <button
      type="button"
      class="relative flex min-h-dvh w-full flex-col items-center justify-center pb-[60px] focus-visible:outline-2 focus-visible:-outline-offset-8 focus-visible:outline-white"
      aria-label="Pocketly. Where every peso gets a pocket. Continue to log in"
      @click="go"
    >
      <span class="grid size-[114px] place-items-center rounded-[24px] border border-white/15 bg-[linear-gradient(160deg,#1b3f73_0%,#123461_100%)] shadow-[0_8px_24px_rgba(0,0,0,0.35)] lg:size-[150px] lg:rounded-[32px]">
        <img
          src="~/assets/icons/logo.svg"
          alt=""
          class="size-[92px] lg:size-[120px]"
        >
      </span>
      <span class="mt-[34px] text-[30px] font-black leading-none tracking-[0.5px] lg:text-5xl">POCKETLY.</span>
      <span class="mt-[6px] text-[9px] font-medium text-white/90 lg:text-base">Where every peso gets a pocket.</span>
      <span class="sr-only">Opening log in…</span>
    </button>
  </main>
</template>
