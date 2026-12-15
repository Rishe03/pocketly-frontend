<script setup lang="ts">
// data-fixed-chrome (below): the bottom nav and side rail are fixed, so this layout fades in
// without sliding when you come back from a full-screen flow (assets/css/main.css)
useIdleLogout()
useStatusWatch() // frozen / closed accounts go to the status screen
</script>

<template>
  <div
    class="min-h-screen bg-brand-50"
    data-fixed-chrome
  >
    <LayoutSideRail />

    <main class="pb-24 lg:pb-0 lg:pl-64">
      <slot />
    </main>

    <LayoutBottomNav />
  </div>
</template>
