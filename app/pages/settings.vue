<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'

const auth = useAuthStore()
</script>

<template>
  <div class="p-5">
    <h1 class="text-xl font-semibold text-brand-900">
      Profile
    </h1>
    <p class="mt-1 text-sm text-muted-text">
      {{ auth.user?.name }}
    </p>

    <button
      type="button"
      class="mt-6 h-[46px] w-full rounded-[10px] bg-brand-900 text-sm font-bold text-white"
      @click="auth.logout()"
    >
      Log out
    </button>
  </div>
</template>
