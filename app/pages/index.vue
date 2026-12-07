<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import { useAccountStore } from '~/stores/account'

const auth = useAuthStore()
const account = useAccountStore()
</script>

<template>
  <div class="mx-auto w-full max-w-6xl pb-6 lg:px-10 lg:py-8">
    <FeaturesGreetingBar :name="auth.user?.name ?? 'User'" />

    <div class="lg:mt-6 lg:grid lg:grid-cols-2 lg:items-start lg:gap-8">
      <div>
        <FeaturesBalanceCard
          :balance="account.balance"
          status="New account · Active"
        />
        <FeaturesQuickActions />
      </div>
      <div>
        <FeaturesOverviewCard
          :acquired="0"
          :savings="0"
          :spending="0"
          :spent-pct="0"
          :saved-pct="0"
        />
        <FeaturesRecentActivity />
      </div>
    </div>
  </div>
</template>
