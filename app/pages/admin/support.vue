<script setup lang="ts">
import { RESOLUTION_MAX, useAdminStore } from '~/stores/admin'
import type { SupportRequest, SupportStatus, SupportTopic } from '~/types/models'

// Support requests from customers (Contact support, and "Close my account" in Settings).
// GET /admin/support-requests and PATCH /admin/support-requests/{id}: see BACKEND-INTEGRATION.md.
definePageMeta({ layout: 'staff' })
useHead({ title: 'Support requests' })

const admin = useAdminStore()
const loading = ref(false)
const error = ref('')
const filter = ref<SupportStatus | 'all'>('pending')

async function load() {
  if (loading.value) return
  loading.value = true
  error.value = ''
  const result = await admin.loadSupport()
  loading.value = false
  if (!result.ok) error.value = result.message
}

let poll: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  load()
  poll = setInterval(() => {
    if (!sheetOpen.value && !document.hidden) load()
  }, 30_000)
})
onBeforeUnmount(() => clearInterval(poll))

const FILTERS = computed(() => [
  { value: 'pending' as const, label: `Pending (${admin.pendingSupport})` },
  { value: 'resolved' as const, label: 'Resolved' },
  { value: 'all' as const, label: 'All' }
])
const shown = computed(() => admin.support.filter(r => filter.value === 'all' || r.status === filter.value))

const TOPIC_LABELS: Record<SupportTopic, string> = {
  'cash-in': 'Cash-in',
  'cash-out': 'Cash-out or bank',
  'transfer': 'Transfer',
  'pockets': 'Pockets',
  'account': 'Account and MPIN',
  'other': 'Something else'
}

// ---- Mark resolved ----
const sheetOpen = ref(false)
const target = ref<SupportRequest | null>(null)
const note = ref('')
const saving = ref(false)
const sheetError = ref('')
const done = ref('')

function open(request: SupportRequest) {
  target.value = request
  note.value = ''
  sheetError.value = ''
  done.value = ''
  sheetOpen.value = true
}

async function resolve() {
  if (!target.value || saving.value) return
  saving.value = true
  sheetError.value = ''
  const result = await admin.resolveSupport(target.value.id, note.value)
  saving.value = false
  if (!result.ok) {
    sheetError.value = result.message
    return
  }
  done.value = `Request ${target.value.ticket} is resolved.`
  sheetOpen.value = false
}
</script>

<template>
  <div>
    <FeaturesAdminHeader
      title="Support requests"
      text="Messages from customers, including requests to close an account."
    >
      <FeaturesRefreshButton
        :loading="loading"
        @click="load"
      />
    </FeaturesAdminHeader>

    <p
      v-if="done"
      role="status"
      class="mt-3.5 flex items-center gap-2 rounded-[10px] bg-[#e2f3ea] px-3.5 py-2.5 text-[11px] font-medium text-[#1d6b45] lg:text-sm"
    >
      <UIcon
        name="i-lucide-check"
        class="size-4 shrink-0"
        aria-hidden="true"
      />
      {{ done }}
    </p>

    <fieldset class="mt-4">
      <legend class="sr-only">
        Show requests
      </legend>
      <div class="flex flex-wrap gap-2">
        <label
          v-for="f in FILTERS"
          :key="f.value"
          class="cursor-pointer rounded-full px-3.5 py-1.5 text-[11px] font-bold has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-700 lg:text-sm"
          :class="filter === f.value ? 'bg-brand-900 text-white' : 'bg-[#dde7f2] text-[#123a63]'"
        >
          <input
            v-model="filter"
            type="radio"
            name="support-filter"
            :value="f.value"
            class="sr-only"
          >
          {{ f.label }}
        </label>
      </div>
    </fieldset>

    <p
      v-if="error"
      role="alert"
      class="mt-3 rounded-[10px] bg-[#fdecea] px-3.5 py-2.5 text-[11px] font-medium text-[#7a1a12] lg:text-sm"
    >
      {{ error }}
    </p>
    <p
      v-else-if="loading && !admin.supportLoaded"
      role="status"
      class="mt-6 text-center text-[11px] text-[#4a5b73] lg:text-sm"
    >
      Loading requests…
    </p>
    <div
      v-else-if="admin.supportLoaded && !shown.length"
      class="mt-3 rounded-[20px] bg-white px-4.5 py-6 text-center"
    >
      <p class="text-[13px] font-bold text-[#0a0a0a] lg:text-sm">
        {{ filter === 'pending' ? 'No pending requests' : 'No requests here' }}
      </p>
      <p class="mt-0.5 text-[11px] text-[#4a5b73] lg:text-sm">
        New requests from customers show up here on their own.
      </p>
    </div>
    <ul
      v-else
      class="mt-3 flex flex-col gap-2.5"
      aria-label="Support requests"
    >
      <li
        v-for="r in shown"
        :key="r.id"
        class="rounded-[20px] bg-white p-4 lg:p-6"
      >
        <div class="flex flex-wrap items-center gap-1.5">
          <span
            v-if="r.kind === 'close_account'"
            class="rounded-full bg-[#fdecea] px-2 py-0.5 text-[10px] font-bold text-[#7a1a12] lg:text-xs"
          >Close account</span>
          <span
            v-else
            class="rounded-full bg-[#dde7f2] px-2 py-0.5 text-[10px] font-bold text-[#123a63] lg:text-xs"
          >{{ TOPIC_LABELS[r.topic] }}</span>
          <span
            class="rounded-full px-2 py-0.5 text-[10px] font-bold lg:text-xs"
            :class="r.status === 'pending' ? 'bg-[#fff4db] text-[#6b4300]' : 'bg-[#e2f3ea] text-[#1d6b45]'"
          >{{ r.status === 'pending' ? 'Pending' : 'Resolved' }}</span>
          <span class="ml-auto text-[10px] text-[#4a5b73] lg:text-xs">{{ r.ticket }} · {{ formatAuditTime(r.createdAt) }}</span>
        </div>

        <p class="mt-2.5 text-[13px] font-bold text-[#0a0a0a] lg:text-sm">
          {{ r.customerName || 'Customer' }}
        </p>
        <p class="text-[10px] text-[#4a5b73] lg:text-xs">
          <template v-if="r.mobile">
            {{ formatMobileFull(r.mobile) }}
          </template>
          <template v-if="r.mobile && r.accountNumber">
            ·
          </template>
          <template v-if="r.accountNumber">
            Account {{ formatAccountNumber(r.accountNumber) }}
          </template>
        </p>
        <p
          v-if="r.reference"
          class="mt-1 text-[10px] text-[#4a5b73] lg:text-xs"
        >
          Reference <span class="font-mono font-semibold text-brand-900">{{ r.reference }}</span>
        </p>
        <p class="mt-2 whitespace-pre-line rounded-[12px] bg-[#f4f7fb] px-3 py-2.5 text-[11px] text-brand-900 lg:text-sm">
          {{ r.message }}
        </p>
        <p
          v-if="r.status === 'resolved'"
          class="mt-2 text-[10px] text-[#1d6b45] lg:text-xs"
        >
          Resolved{{ r.resolvedAt ? ` ${formatAuditTime(r.resolvedAt)}` : '' }}{{ r.resolutionNote ? `: ${r.resolutionNote}` : '' }}
        </p>

        <div
          v-if="r.accountId || r.status === 'pending'"
          class="mt-3 flex flex-wrap gap-2"
        >
          <NuxtLink
            v-if="r.accountId"
            :to="{ path: '/admin/accounts', query: { id: r.accountId } }"
            class="flex h-8.5 items-center rounded-full bg-[#e3e9f4] px-3.5 text-[11px] font-bold text-brand-900 hover:bg-[#d6dfee] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 lg:text-sm"
          >
            {{ r.kind === 'close_account' ? 'Open account to close it' : 'Open account' }}<span class="sr-only">: {{ r.customerName || 'customer' }}</span>
          </NuxtLink>
          <button
            v-if="r.status === 'pending'"
            type="button"
            class="flex h-8.5 items-center rounded-full bg-brand-700 px-3.5 text-[11px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 lg:text-sm"
            @click="open(r)"
          >
            Mark resolved<span class="sr-only">: {{ r.ticket }}</span>
          </button>
        </div>
      </li>
    </ul>

    <UiBottomSheet
      v-model:open="sheetOpen"
      label="Mark request resolved"
    >
      <form
        v-if="target"
        class="px-7 pb-7 pt-7"
        @submit.prevent="resolve"
      >
        <h2 class="text-[15px] font-semibold text-brand-900 lg:text-base">
          Mark {{ target.ticket }} resolved
        </h2>
        <p class="mt-0.5 text-[11px] text-[#4a5b73] lg:text-sm">
          {{ target.customerName || 'The customer' }} sees that the request is resolved, with your note.
        </p>
        <p
          v-if="target.kind === 'close_account'"
          class="mt-3 rounded-[10px] bg-[#fff4db] px-3 py-2 text-[11px] font-medium text-[#6b4300] lg:text-sm"
        >
          Close the account first on Customer accounts (after the customer has taken out their money), then resolve this request.
        </p>

        <label
          for="resolution-note"
          class="mt-4 block text-[11px] font-semibold text-[#123a63] lg:text-sm"
        >Note to the customer (optional)</label>
        <textarea
          id="resolution-note"
          v-model="note"
          rows="3"
          :maxlength="RESOLUTION_MAX"
          placeholder="e.g. Your account is closed. Thank you for using Pocketly."
          class="mt-1.5 w-full resize-none rounded-[10px] border border-[#d5dde8] bg-[#f7f9fc] px-3.5 py-2.5 text-[12px] text-brand-900 placeholder:text-[#8a97a8] focus:outline-2 focus:outline-offset-1 focus:outline-brand-700 lg:text-sm"
          aria-describedby="resolution-count"
        />
        <p
          id="resolution-count"
          class="mt-1 text-right text-[10px] text-[#4a5b73] lg:text-xs"
        >
          {{ note.length }}/{{ RESOLUTION_MAX }}
        </p>

        <p
          v-if="sheetError"
          role="alert"
          class="mt-2 rounded-[10px] bg-[#fdecea] px-3 py-2 text-[11px] font-medium text-[#7a1a12] lg:text-sm"
        >
          {{ sheetError }}
        </p>

        <div class="mt-4 grid grid-cols-2 gap-3">
          <button
            type="button"
            :disabled="saving"
            class="flex h-11.5 items-center justify-center rounded-[10px] bg-[#e3e9f4] text-[12px] font-bold text-brand-900 hover:bg-[#d6dfee] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:opacity-60 lg:text-sm lg:h-12"
            @click="sheetOpen = false"
          >
            Cancel
          </button>
          <button
            type="submit"
            :disabled="saving"
            :aria-busy="saving"
            class="flex h-11.5 items-center justify-center rounded-[10px] bg-brand-700 text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:opacity-50 lg:text-sm lg:h-12"
          >
            {{ saving ? 'Saving…' : 'Mark resolved' }}
          </button>
        </div>
      </form>
    </UiBottomSheet>
  </div>
</template>
