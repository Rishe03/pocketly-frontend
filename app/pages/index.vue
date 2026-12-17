<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import { useAccountStore } from '~/stores/account'

const auth = useAuthStore()
const account = useAccountStore()
const overview = useOverview()
</script>

<template>
  <div class="mx-auto w-full max-w-6xl pb-6 lg:px-10 lg:py-8">
    <h1 class="sr-only">
      Home
    </h1>
    <FeaturesGreetingBar :name="auth.user?.name ?? 'User'" />
    <FeaturesReminderBanners />

    <div class="lg:mt-6 lg:grid lg:grid-cols-2 lg:items-start lg:gap-8">
      <div>
        <FeaturesBalanceCard
          :balance="account.balance"
          :status="account.transactions.length ? 'Active' : 'New account · Active'"
        />
        <FeaturesQuickActions />
      </div>
      <div>
        <FeaturesOverviewCard
          :acquired="overview.acquired"
          :savings="overview.savings"
          :spending="overview.spending"
          :spent-pct="overview.spentPct"
          :saved-pct="overview.savedPct"
        />
        <FeaturesRecentActivity />
      </div>
    </div>
  </div>
</template>
