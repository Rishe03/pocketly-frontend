<script setup lang="ts">
// Full-screen task pages (create pocket, allocate, withdraw): no bottom nav or side rail.
// Idle logout still applies, as in the default layout.
useIdleLogout()
</script>

<template>
  <div class="min-h-dvh bg-brand-50">
    <main class="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col lg:min-h-0 lg:max-w-[480px] lg:py-10">
      <slot />
    </main>
  </div>
</template>
