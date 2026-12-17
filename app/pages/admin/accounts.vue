<script setup lang="ts">
import { isAccountId, statusLabel, useAdminStore } from '~/stores/admin'
import type { AccountStatus, AdminAccount } from '~/types/models'

// Freeze, reactivate or close a customer account (PATCH /admin/accounts/{id}/status).
// The backend has no route that lists accounts, so the list shows the accounts on recent cash
// slips, and any other account can be opened by its account ID (from the audit log, for example).
definePageMeta({ layout: 'staff' })

const admin = useAdminStore()
const route = useRoute()
const loading = ref(false)
const error = ref('')

async function load() {
  if (loading.value) return
  loading.value = true
  error.value = ''
  const result = await admin.loadAccounts()
  loading.value = false
  if (!result.ok) error.value = result.message
}

// ---- Open by ID ----
const idText = ref(typeof route.query.id === 'string' ? route.query.id : '')
const idError = ref('')
function openById() {
  const id = idText.value.trim().toLowerCase()
  if (!isAccountId(id)) {
    idError.value = 'Enter the account ID: 32 letters and digits in 5 groups, e.g. 3f2b8c1e-9d4a-4b6e-8a1f-2c3d4e5f6a7b.'
    return
  }
  idError.value = ''
  open(admin.accounts.find(a => a.id.toLowerCase() === id) ?? { id })
}

// Statuses change elsewhere too (another admin, a support request): read the list again every 30 s
let poll: ReturnType<typeof setInterval> | undefined
onMounted(async () => {
  await load()
  if (idText.value) openById() // arrived from the audit log or a support request
  poll = setInterval(() => {
    if (!sheetOpen.value && !document.hidden) load()
  }, 30_000)
})
onBeforeUnmount(() => clearInterval(poll))

// ---- Change status ----
const OPTIONS: { value: AccountStatus, text: string, icon: string }[] = [
  { value: 'active', text: 'The customer can use the account again.', icon: 'i-lucide-circle-check' },
  { value: 'frozen', text: 'Money stays in the account, but nothing can be sent, withdrawn or cashed out.', icon: 'i-lucide-snowflake' },
  { value: 'closed', text: 'For an account that should not be used again. Reopen it only if it was closed by mistake.', icon: 'i-lucide-ban' }
]
const sheetOpen = ref(false)
const target = ref<AdminAccount | null>(null)
const choice = ref<AccountStatus | null>(null)
const saving = ref(false)
const sheetError = ref('')
const done = ref('')

function open(account: AdminAccount) {
  target.value = account
  idError.value = ''
  choice.value = null
  sheetError.value = ''
  done.value = ''
  sheetOpen.value = true
}

const choices = computed(() => OPTIONS.filter(o => o.value !== target.value?.status))
const confirmText = computed(() => ({ active: 'Reactivate account', frozen: 'Freeze account', closed: 'Close account' })[choice.value ?? 'active'])

async function save() {
  if (!target.value || !choice.value || saving.value) return
  saving.value = true
  sheetError.value = ''
  const result = await admin.setStatus(target.value.id, choice.value)
  saving.value = false
  if (!result.ok) {
    sheetError.value = result.message
    return
  }
  const who = target.value.customerName || 'The account'
  done.value = `${who} is now ${statusLabel(choice.value).toLowerCase()}.`
  sheetOpen.value = false
}

const pill = (s?: AccountStatus) => ({
  active: 'bg-[#e2f3ea] text-[#1d6b45]',
  frozen: 'bg-[#dde7f2] text-[#123a63]',
  closed: 'bg-[#fdecea] text-[#7a1a12]'
})[s ?? 'active']
</script>

<template>
  <div>
    <FeaturesAdminHeader
      title="Customer accounts"
      text="Freeze an account to stop money leaving it, reactivate it, or close it."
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

    <form
      class="mt-4 rounded-[20px] bg-white p-4 lg:p-6"
      novalidate
      @submit.prevent="openById"
    >
      <label
        for="account-id"
        class="text-[11px] font-semibold text-[#123a63] lg:text-sm"
      >Open an account by its ID</label>
      <div class="mt-1.5 flex gap-2">
        <input
          id="account-id"
          v-model="idText"
          type="text"
          autocomplete="off"
          spellcheck="false"
          maxlength="40"
          placeholder="e.g. 3f2b8c1e-9d4a-4b6e-…"
          class="h-11.5 min-w-0 flex-1 rounded-[10px] border bg-[#f7f9fc] px-3.5 font-mono text-[12px] text-brand-900 placeholder:font-sans placeholder:text-[#8a97a8] focus:outline-2 focus:outline-offset-1 focus:outline-brand-700 lg:text-sm lg:h-12"
          :class="idError ? 'border-[#b3261e]' : 'border-[#d5dde8]'"
          :aria-invalid="idError ? 'true' : undefined"
          aria-describedby="account-id-hint"
          @input="idError = ''"
        >
        <button
          type="submit"
          class="flex h-11.5 shrink-0 items-center gap-1.5 rounded-[10px] bg-brand-700 px-4 text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 lg:text-sm lg:h-12"
        >
          Open
        </button>
      </div>
      <p
        v-if="idError"
        id="account-id-hint"
        role="alert"
        class="mt-1.5 text-[10px] font-medium text-[#7a1a12] lg:text-xs"
      >
        {{ idError }}
      </p>
      <p
        v-else
        id="account-id-hint"
        class="mt-1.5 text-[10px] text-[#4a5b73] lg:text-xs"
      >
        Account IDs appear in the audit log. Customers on recent slips are listed below.
      </p>
    </form>

    <h2 class="mt-5 text-[12px] font-bold uppercase tracking-[0.5px] text-[#4a5b73] lg:text-sm">
      From recent cash slips
    </h2>

    <p
      v-if="error"
      role="alert"
      class="mt-2 rounded-[10px] bg-[#fdecea] px-3.5 py-2.5 text-[11px] font-medium text-[#7a1a12] lg:text-sm"
    >
      {{ error }}
    </p>
    <p
      v-else-if="loading && !admin.accountsLoaded"
      role="status"
      class="mt-6 text-center text-[11px] text-[#4a5b73] lg:text-sm"
    >
      Loading accounts…
    </p>
    <div
      v-else-if="admin.accountsLoaded && !admin.accounts.length"
      class="mt-2 rounded-[20px] bg-white px-4.5 py-6 text-center"
    >
      <p class="text-[13px] font-bold text-[#0a0a0a] lg:text-sm">
        No accounts yet
      </p>
      <p class="mt-0.5 text-[11px] text-[#4a5b73] lg:text-sm">
        Customers appear here once they make a cash-in or cash-out slip.
      </p>
    </div>
    <ul
      v-else
      class="mt-2 flex flex-col gap-2"
      aria-label="Accounts from recent cash slips"
    >
      <li
        v-for="account in admin.accounts"
        :key="account.id"
        class="flex items-center gap-3 rounded-[16px] bg-white px-3.5 py-3"
      >
        <span class="grid size-9 shrink-0 place-items-center rounded-full bg-[#dde7f2] text-[12px] font-bold text-brand-700 lg:text-sm">
          {{ (account.customerName || '?').charAt(0).toUpperCase() }}
        </span>
        <span class="min-w-0 flex-1">
          <span class="block truncate text-[12px] font-semibold text-[#0a0a0a] lg:text-sm">{{ account.customerName || 'Customer' }}</span>
          <span class="block truncate text-[10px] text-[#4a5b73] lg:text-xs">
            {{ account.accountNumber ? formatAccountNumber(account.accountNumber) : account.id }}
          </span>
        </span>
        <span
          v-if="account.status"
          class="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold lg:text-xs"
          :class="pill(account.status)"
        >{{ statusLabel(account.status) }}</span>
        <button
          type="button"
          class="h-8.5 shrink-0 rounded-full bg-[#e3e9f4] px-3 text-[11px] font-bold text-brand-900 hover:bg-[#d6dfee] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 lg:text-sm"
          :aria-label="`Change status of ${account.customerName || account.id}`"
          @click="open(account)"
        >
          Change
        </button>
      </li>
    </ul>

    <UiBottomSheet
      v-model:open="sheetOpen"
      label="Change account status"
    >
      <form
        v-if="target"
        class="px-7 pb-7 pt-7"
        @submit.prevent="save"
      >
        <h2 class="text-[15px] font-semibold text-brand-900 lg:text-base">
          {{ target.customerName || 'Customer account' }}
        </h2>
        <p class="mt-0.5 break-all text-[11px] text-[#4a5b73] lg:text-sm">
          <template v-if="target.accountNumber">
            Account {{ formatAccountNumber(target.accountNumber) }} ·
          </template>
          ID {{ target.id }}
        </p>
        <p class="mt-1 text-[11px] text-[#123a63] lg:text-sm">
          Status now: <strong>{{ target.status ? statusLabel(target.status) : 'not shown by the server' }}</strong>
        </p>

        <fieldset class="mt-4">
          <legend class="text-[11px] font-semibold text-[#123a63] lg:text-sm">
            Change it to
          </legend>
          <div class="mt-1.5 flex flex-col gap-2">
            <label
              v-for="o in choices"
              :key="o.value"
              class="flex cursor-pointer items-start gap-3 rounded-[14px] border p-3 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-700"
              :class="choice === o.value ? 'border-brand-700 bg-[#f2f5f8]' : 'border-[#d5dde8]'"
            >
              <input
                v-model="choice"
                type="radio"
                name="account-status"
                :value="o.value"
                class="sr-only"
              >
              <UIcon
                :name="o.icon"
                class="mt-0.5 size-4.5 shrink-0"
                :class="o.value === 'closed' ? 'text-[#b3261e]' : 'text-brand-700'"
                aria-hidden="true"
              />
              <span class="min-w-0 flex-1">
                <span class="block text-[12px] font-bold text-[#0a0a0a] lg:text-sm">{{ statusLabel(o.value) }}</span>
                <span class="block text-[10px] text-[#4a5b73] lg:text-xs">{{ o.text }}</span>
              </span>
              <UIcon
                v-if="choice === o.value"
                name="i-lucide-check"
                class="mt-0.5 size-4 shrink-0 text-brand-700"
                aria-hidden="true"
              />
            </label>
          </div>
        </fieldset>

        <p
          v-if="choice === 'closed'"
          class="mt-3 rounded-[10px] bg-[#fff4db] px-3 py-2 text-[11px] font-medium text-[#6b4300] lg:text-sm"
        >
          Make sure the customer has taken out their money first. The change is saved in the audit log.
        </p>
        <p
          v-if="sheetError"
          role="alert"
          class="mt-3 rounded-[10px] bg-[#fdecea] px-3 py-2 text-[11px] font-medium text-[#7a1a12] lg:text-sm"
        >
          {{ sheetError }}
        </p>

        <div class="mt-5 grid grid-cols-2 gap-3">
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
            :disabled="!choice || saving"
            :aria-busy="saving"
            class="flex h-11.5 items-center justify-center rounded-[10px] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50 lg:text-sm lg:h-12"
            :class="choice === 'closed' ? 'bg-[#b3261e] focus-visible:outline-[#b3261e]' : 'bg-brand-700 focus-visible:outline-brand-700'"
          >
            {{ saving ? 'Saving…' : confirmText }}
          </button>
        </div>
      </form>
    </UiBottomSheet>
  </div>
</template>
