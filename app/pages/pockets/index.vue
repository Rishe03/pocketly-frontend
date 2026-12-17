<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import { useAccountStore } from '~/stores/account'

const auth = useAuthStore()
const account = useAccountStore()

const allocateOpen = ref(false)
const allocateFor = ref<string | undefined>(undefined)

function openAllocate(pocketId?: string) {
  allocateFor.value = pocketId
  allocateOpen.value = true
}
</script>

<template>
  <div class="mx-auto w-full max-w-6xl pb-6 lg:px-10 lg:py-8">
    <FeaturesGreetingBar :name="auth.user?.name ?? 'User'" />
    <FeaturesReminderBanners />

    <div class="flex items-start justify-between pl-8 pr-9.25 pt-6 lg:px-0 lg:pt-8">
      <div>
        <h1 class="text-[25px] font-semibold leading-tight text-brand-900 lg:text-[30px]">
          Goal Pockets
        </h1>
        <p class="text-[10px] text-black/65 lg:text-[13px]">
          Your savings envelopes, one goal each.
        </p>
      </div>
      <NuxtLink
        to="/pockets/new"
        aria-label="Create pocket"
        class="flex size-12.5 items-center justify-center rounded-full bg-linear-to-b from-brand-900 to-brand-700 text-white shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
      >
        <UIcon
          name="i-lucide-plus"
          class="size-6"
        />
      </NuxtLink>
    </div>

    <FeaturesPocketsSummary
      :total-saved="account.totalSaved"
      :pocket-count="account.pockets.length"
      :main-balance="account.balance"
      class="lg:mx-0 lg:mt-6"
      @allocate="openAllocate()"
    />

    <ul
      v-if="account.pockets.length > 0"
      class="mt-4.5 grid grid-cols-2 gap-x-2.5 gap-y-3.25 px-7.75 lg:mt-6 lg:grid-cols-3 lg:gap-6 lg:px-0"
    >
      <li
        v-for="pocket in account.pockets"
        :key="pocket.id"
      >
        <FeaturesPocketCard
          :pocket="pocket"
          @add-funds="openAllocate"
        />
      </li>
    </ul>

    <FeaturesEmptyPocketCard
      v-if="account.pockets.length === 0"
      class="mt-10 lg:mx-0"
    />
    <FeaturesEmptyPocketCard
      v-else
      class="mt-3.5 lg:mx-0 lg:mt-6"
      title="Create a new pocket"
    />

    <UiBottomSheet
      v-model:open="allocateOpen"
      label="Allocate to pocket"
    >
      <FeaturesAllocateForm
        :pocket-id="allocateFor"
        @close="allocateOpen = false"
      />
    </UiBottomSheet>
  </div>
</template>
