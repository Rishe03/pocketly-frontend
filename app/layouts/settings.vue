<script setup lang="ts">
// Settings sub-pages (Personal Information, Change MPIN, Linked Accounts). On a phone this is the
// same full-screen column as the focus layout (no bottom nav). From lg: up it shows the side rail and
// the same wide, padded content area as Home, Pockets and Insights, so Profile stays one place.
// data-fixed-chrome: the side rail is fixed, so a layout change only fades (see assets/css/main.css).
useIdleLogout()
useStatusWatch() // frozen / closed accounts go to the status screen
</script>

<template>
  <div
    class="min-h-dvh bg-brand-50"
    data-fixed-chrome
  >
    <LayoutSideRail />

    <main class="mx-auto flex min-h-dvh w-full max-w-107.5 flex-col lg:min-h-0 lg:max-w-none lg:pl-64">
      <div class="mx-auto flex w-full flex-1 flex-col lg:max-w-6xl lg:px-10 lg:py-8">
        <slot />
      </div>
    </main>
  </div>
</template>
