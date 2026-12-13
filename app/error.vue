<script setup lang="ts">
import type { NuxtError } from '#app'

// Shown when the app cannot start a page, for example when the server cannot be reached
const props = defineProps<{ error: NuxtError }>()

const offline = computed(() => props.error.statusCode === 503)
const title = computed(() => (offline.value ? 'Pocketly is not reachable' : props.error.statusCode === 404 ? 'Page not found' : 'Something went wrong'))
const text = computed(() =>
  offline.value
    ? props.error.statusMessage || 'Check your connection and try again.'
    : props.error.statusCode === 404
      ? 'This page does not exist.'
      : 'Please try again.'
)

function retry() {
  // A full reload starts again from the session check
  clearError()
  window.location.reload()
}
</script>

<template>
  <main class="flex min-h-dvh flex-col items-center justify-center bg-brand-50 px-6 text-center">
    <h1 class="text-[20px] font-bold text-brand-900">
      {{ title }}
    </h1>
    <p
      class="mt-2 max-w-75 text-[13px] text-[#4a5b73]"
      role="alert"
    >
      {{ text }}
    </p>
    <div class="mt-6 flex gap-3">
      <button
        v-if="offline"
        type="button"
        class="h-11 rounded-[10px] bg-brand-700 px-6 text-[13px] font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
        @click="retry"
      >
        Try again
      </button>
      <NuxtLink
        v-else
        to="/"
        class="flex h-11 items-center rounded-[10px] bg-brand-700 px-6 text-[13px] font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
        @click="clearError()"
      >
        Go to Home
      </NuxtLink>
    </div>
  </main>
</template>
