<script setup lang="ts">
useIdleLogout()
</script>

<template>
  <div class="min-h-screen bg-brand-50">
    <LayoutSideRail />

    <main class="pb-24 lg:pb-0 lg:pl-64">
      <slot />
    </main>

    <LayoutBottomNav />
  </div>
</template>
