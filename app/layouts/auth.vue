<template>
  <div class="min-h-screen bg-brand-50 lg:grid lg:grid-cols-2">
    <!-- Brand panel: desktop only -->
    <aside
      class="hidden bg-[linear-gradient(160deg,#0b153b_0%,#153a6e_60%,#2f5d8c_100%)] p-16 text-center text-white lg:flex lg:flex-col lg:items-center lg:justify-center"
    >
      <img
        src="~/assets/icons/logo.svg"
        alt=""
        class="size-[150px]"
      >
      <p class="mt-4 text-4xl font-black">
        POCKETLY.
      </p>
      <p class="mt-3 max-w-sm text-lg font-medium text-white/90">
        Your pocket-sized bank for the goals that matter
      </p>
    </aside>

    <!-- Form side: plain white on desktop -->
    <main class="mx-auto w-full max-w-[430px] lg:flex lg:max-w-none lg:items-center lg:justify-center lg:bg-white">
      <slot />
    </main>
  </div>
</template>
