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
  <div class="pb-6 lg:mx-auto lg:max-w-4xl">
    <FeaturesGreetingBar :name="auth.user?.name ?? 'User'" />

    <div class="flex items-start justify-between pl-8 pr-[37px] pt-6">
      <div>
        <h1 class="text-[25px] font-semibold leading-tight text-brand-900">
          Goal Pockets
        </h1>
        <p class="text-[10px] text-black/65">
          Your savings envelopes, one goal each.
        </p>
      </div>
      <NuxtLink
        to="/pockets/new"
        aria-label="Create pocket"
        class="flex size-[50px] items-center justify-center rounded-full bg-gradient-to-b from-brand-900 to-brand-700 text-white shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e]"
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
      @allocate="openAllocate()"
    />

    <ul
      v-if="account.pockets.length > 0"
      class="mt-[18px] grid grid-cols-2 gap-x-[10px] gap-y-[13px] px-[31px] lg:grid-cols-3 lg:gap-6 lg:px-[22px]"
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
      class="mt-10"
    />
    <FeaturesEmptyPocketCard
      v-else
      class="mt-[14px]"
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
