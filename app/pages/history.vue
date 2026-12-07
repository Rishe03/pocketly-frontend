<script setup lang="ts">
import { useAccountStore } from '~/stores/account'

definePageMeta({ layout: 'focus' })

const account = useAccountStore()

type Filter = 'all' | 'cash-in' | 'cash-out' | 'transfers' | 'pockets'

const tab = ref<'transactions' | 'audit'>('transactions')
const filter = ref<Filter>('all')

const filters: { id: Filter, label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'cash-in', label: 'Cash-in' },
  { id: 'cash-out', label: 'Cash-out' },
  { id: 'transfers', label: 'Transfers' },
  { id: 'pockets', label: 'Pockets' }
]

const visible = computed(() =>
  filter.value === 'all'
    ? account.transactions
    : account.transactions.filter(t => t.category === filter.value)
)

const auditStyle = {
  'signed-in': { icon: 'i-lucide-check', cls: 'bg-[#a8e0c0] text-[#0f5132]' },
  'security': { icon: 'i-lucide-lock', cls: 'bg-[#e0e9f3] text-[#4a5b73]' },
  'warning': { icon: 'i-lucide-triangle-alert', cls: 'bg-[#fff4db] text-[#6b4300]' }
} as const

const tabCls = 'mx-auto h-[36px] w-[151px] rounded-[15px] text-[11px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e]'
</script>

<template>
  <div class="flex flex-1 flex-col pb-10">
    <FeaturesScreenHeader
      title="Records"
      back-to="/"
      back-label="Back to Home"
    >
      <span class="-translate-y-[6px] mr-[10px] flex items-center gap-[2px]">
        <img
          src="~/assets/icons/logo.svg"
          alt=""
          class="size-[20px]"
        >
        <span class="text-[8px] font-semibold text-[#0b153b]">POCKETLY.</span>
      </span>
    </FeaturesScreenHeader>

    <!-- Tabs -->
    <div
      role="tablist"
      aria-label="Records"
      class="mx-[33px] grid h-[44px] grid-cols-2 items-center rounded-[15px] bg-[#c9d6e5]/10 p-[4px]"
    >
      <button
        id="tab-transactions"
        type="button"
        role="tab"
        aria-controls="panel-transactions"
        :aria-selected="tab === 'transactions'"
        :class="[tabCls, tab === 'transactions' ? 'bg-white text-[#0b153b]' : 'text-[#0b153b]/60']"
        @click="tab = 'transactions'"
      >
        Transactions
      </button>
      <button
        id="tab-audit"
        type="button"
        role="tab"
        aria-controls="panel-audit"
        :aria-selected="tab === 'audit'"
        :class="[tabCls, tab === 'audit' ? 'bg-white text-[#0b153b]' : 'text-[#0b153b]/60']"
        @click="tab = 'audit'"
      >
        Audit logs
      </button>
    </div>

    <!-- Transactions -->
    <div
      v-if="tab === 'transactions'"
      id="panel-transactions"
      role="tabpanel"
      aria-labelledby="tab-transactions"
    >
      <div
        class="mt-[16px] flex items-center gap-[7px] pl-[38px]"
        role="group"
        aria-label="Filter transactions"
      >
        <button
          v-for="f in filters"
          :key="f.id"
          type="button"
          :aria-pressed="filter === f.id"
          class="flex h-[30px] items-center justify-center rounded-[15px] text-[9px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e]"
          :class="
            filter === f.id
              ? 'w-[53px] bg-[linear-gradient(0deg,#0b153b,#1e39a1)] text-white'
              : 'px-[10px] text-black'
          "
          @click="filter = f.id"
        >
          {{ f.label }}
        </button>
      </div>

      <ul
        v-if="visible.length > 0"
        class="mx-[30px] mt-[40px] rounded-[20px] bg-white/50 px-[14px] py-[4px]"
      >
        <li
          v-for="tx in visible"
          :key="tx.id"
          class="border-b border-[#d9dfe8] last:border-b-0"
        >
          <FeaturesTransactionRow :tx="tx" />
        </li>
      </ul>
      <p
        v-else
        class="mx-[30px] mt-[40px] rounded-[20px] bg-white/50 px-6 py-10 text-center text-[11px] text-[#4a5b73]"
      >
        No transactions here yet.
      </p>
    </div>

    <!-- Audit logs -->
    <div
      v-else
      id="panel-audit"
      role="tabpanel"
      aria-labelledby="tab-audit"
    >
      <p class="mt-[13px] px-[40px] text-[9px] text-[#4a5b73]">
        Every sign-in and security change on your account. If you do not recognize any entry, change
        your MPIN right away.
      </p>

      <ul
        v-if="account.auditLogs.length > 0"
        class="mx-[30px] mt-[46px] rounded-[20px] bg-white/50 px-[14px] py-[4px]"
      >
        <li
          v-for="log in account.auditLogs"
          :key="log.id"
          class="flex items-center gap-[11px] border-b border-[#d9dfe8] py-[10px] last:border-b-0"
        >
          <span
            class="grid size-[30px] shrink-0 place-items-center rounded-[10px]"
            :class="auditStyle[log.kind].cls"
          >
            <UIcon
              :name="auditStyle[log.kind].icon"
              class="size-[15px]"
              aria-hidden="true"
            />
          </span>
          <div class="min-w-0 flex-1">
            <p class="truncate text-[10px] font-medium text-[#4a5b73]">
              {{ log.title }}
            </p>
            <p class="text-[9px] font-light text-[#4a5b73]">
              IP address {{ log.ip }}
            </p>
          </div>
          <p class="shrink-0 text-[9px] font-light text-black">
            {{ formatAuditTime(log.at) }}
          </p>
        </li>
      </ul>
      <p
        v-else
        class="mx-[30px] mt-[46px] rounded-[20px] bg-white/50 px-6 py-10 text-center text-[11px] text-[#4a5b73]"
      >
        No security events yet.
      </p>

      <NuxtLink
        to="/forgot-mpin"
        class="mx-auto mt-[33px] flex h-[46px] w-[277px] max-w-[calc(100%-32px)] items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e]"
      >
        Not you? Reset MPIN
      </NuxtLink>
    </div>
  </div>
</template>
