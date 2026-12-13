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

const tabCls = 'mx-auto h-9 w-37.75 rounded-[15px] text-[11px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700'
</script>

<template>
  <div class="flex flex-1 flex-col pb-10">
    <FeaturesScreenHeader
      title="Records"
      back-to="/"
      back-label="Back to Home"
    >
      <span class="-translate-y-1.5 mr-2.5 flex items-center gap-0.5">
        <img
          src="~/assets/icons/logo.svg"
          alt=""
          class="size-5"
        >
        <span class="text-[10px] font-semibold text-brand-900">POCKETLY.</span>
      </span>
    </FeaturesScreenHeader>

    <!-- Tabs -->
    <div
      role="tablist"
      aria-label="Records"
      class="mx-8.25 grid h-11 grid-cols-2 items-center rounded-[15px] bg-[#c9d6e5]/10 p-1"
    >
      <button
        id="tab-transactions"
        type="button"
        role="tab"
        aria-controls="panel-transactions"
        :aria-selected="tab === 'transactions'"
        :class="[tabCls, tab === 'transactions' ? 'bg-white text-brand-900' : 'text-brand-900/60']"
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
        :class="[tabCls, tab === 'audit' ? 'bg-white text-brand-900' : 'text-brand-900/60']"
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
        class="mt-4 flex items-center gap-1.75 pl-9.5"
        role="group"
        aria-label="Filter transactions"
      >
        <button
          v-for="f in filters"
          :key="f.id"
          type="button"
          :aria-pressed="filter === f.id"
          class="flex h-7.5 items-center justify-center rounded-[15px] text-[10px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
          :class="
            filter === f.id
              ? 'w-13.25 bg-[linear-gradient(0deg,#0b153b,#1e39a1)] text-white'
              : 'px-2.5 text-black'
          "
          @click="filter = f.id"
        >
          {{ f.label }}
        </button>
      </div>

      <ul
        v-if="visible.length > 0"
        class="mx-7.5 mt-10 rounded-[20px] bg-white/50 px-3.5 py-1"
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
        class="mx-7.5 mt-10 rounded-[20px] bg-white/50 px-6 py-10 text-center text-[11px] text-[#4a5b73]"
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
      <p class="mt-3.25 px-10 text-[10px] text-[#4a5b73]">
        Every sign-in and security change on your account. If you do not recognize any entry, change
        your MPIN right away.
      </p>

      <ul
        v-if="account.auditLogs.length > 0"
        class="mx-7.5 mt-11.5 rounded-[20px] bg-white/50 px-3.5 py-1"
      >
        <li
          v-for="log in account.auditLogs"
          :key="log.id"
          class="flex items-center gap-2.75 border-b border-[#d9dfe8] py-2.5 last:border-b-0"
        >
          <span
            class="grid size-7.5 shrink-0 place-items-center rounded-[10px]"
            :class="auditStyle[log.kind].cls"
          >
            <UIcon
              :name="auditStyle[log.kind].icon"
              class="size-3.75"
              aria-hidden="true"
            />
          </span>
          <div class="min-w-0 flex-1">
            <p class="truncate text-[10px] font-medium text-[#4a5b73]">
              {{ log.title }}
            </p>
            <p class="text-[10px] font-light text-[#4a5b73]">
              IP address {{ log.ip }}
            </p>
          </div>
          <p class="shrink-0 text-[10px] font-light text-black">
            {{ formatAuditTime(log.at) }}
          </p>
        </li>
      </ul>
      <p
        v-else
        class="mx-7.5 mt-11.5 rounded-[20px] bg-white/50 px-6 py-10 text-center text-[11px] text-[#4a5b73]"
      >
        No security events yet.
      </p>

      <NuxtLink
        to="/forgot-mpin"
        class="mx-auto mt-8.25 flex h-11.5 w-69.25 max-w-[calc(100%-32px)] items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
      >
        Not you? Reset MPIN
      </NuxtLink>
    </div>
  </div>
</template>
