<script setup lang="ts">
import { useAdminStore } from '~/stores/admin'
import type { AuditEntry, AuditFilter } from '~/types/models'

// The backend's append-only audit log (GET /admin/audit-logs), newest first, one page at a time.
// Filters: action, what it was about (entity) and a date range.
definePageMeta({ layout: 'staff' })

const admin = useAdminStore()
const loading = ref(false)
const error = ref('')

const action = ref('')
const entity = ref('')
const from = ref('')
const to = ref('')
const applied = ref<AuditFilter>({})

const ENTITIES = [
  { value: '', label: 'Anything' },
  { value: 'user', label: 'Users' },
  { value: 'account', label: 'Accounts' },
  { value: 'cash_request', label: 'Cash slips' },
  { value: 'transaction', label: 'Transactions' },
  { value: 'partner_bank', label: 'Partner banks' }
]

async function load(page = 1) {
  if (loading.value) return
  loading.value = true
  error.value = ''
  const result = await admin.loadAudit({ ...applied.value, page })
  loading.value = false
  if (!result.ok) error.value = result.message
}
onMounted(() => load())

const dateError = computed(() => (from.value && to.value && from.value > to.value ? 'The start date is after the end date.' : ''))
function apply() {
  if (dateError.value) return
  applied.value = { action: action.value, entity: entity.value, from: from.value, to: to.value }
  load(1)
}
function reset() {
  action.value = ''
  entity.value = ''
  from.value = ''
  to.value = ''
  applied.value = {}
  load(1)
}
const filtered = computed(() => Object.values(applied.value).some(Boolean))

// Actions seen so far, offered as suggestions in the Action field
const knownActions = computed(() => [...new Set(admin.audit.map(e => e.action))].sort())
const humanize = (code: string) => code.replace(/_/g, ' ').toLowerCase().replace(/^\w/, c => c.toUpperCase())
const tone = (e: AuditEntry) => /LOCK|FAIL|DENIED|FROZEN|FREEZE|CLOSE|REJECT/.test(e.action)
  ? 'bg-[#fdecea] text-[#7a1a12]'
  : /STATUS|UPDATE|CHANGE|BANK/.test(e.action) ? 'bg-[#fff4db] text-[#6b4300]' : 'bg-[#dde7f2] text-[#123a63]'
// "Partner bank updated · Partner bank" says the same thing twice: show the entity only when the action does not name it
const showEntity = (e: AuditEntry) => !!e.entity && !e.action.includes(e.entity.toUpperCase())
const isAccount = (e: AuditEntry) => e.entityId && /^account/i.test(e.entity ?? '')

const fieldClass = 'mt-1 h-10 w-full rounded-[10px] border border-[#d5dde8] bg-[#f7f9fc] px-3 text-[12px] text-brand-900 focus:outline-2 focus:outline-offset-1 focus:outline-brand-700 lg:text-sm'
</script>

<template>
  <div>
    <FeaturesAdminHeader
      title="Audit log"
      text="Security and admin events, newest first. Entries cannot be changed or deleted."
    >
      <FeaturesRefreshButton
        :loading="loading"
        @click="load(admin.auditPage)"
      />
    </FeaturesAdminHeader>

    <form
      class="mt-4 rounded-[20px] bg-white p-4 lg:p-6"
      novalidate
      aria-label="Filter the audit log"
      @submit.prevent="apply"
    >
      <div class="grid grid-cols-2 gap-x-2.5 gap-y-2.5 lg:grid-cols-4">
        <div>
          <label
            for="audit-action"
            class="text-[11px] font-semibold text-[#123a63] lg:text-sm"
          >Action</label>
          <input
            id="audit-action"
            v-model="action"
            type="text"
            list="audit-actions"
            autocomplete="off"
            autocapitalize="characters"
            spellcheck="false"
            placeholder="Any action"
            :class="[fieldClass, 'font-mono uppercase placeholder:font-sans placeholder:normal-case placeholder:text-[#8a97a8]']"
          >
          <datalist id="audit-actions">
            <option
              v-for="a in knownActions"
              :key="a"
              :value="a"
            />
          </datalist>
        </div>
        <div>
          <label
            for="audit-entity"
            class="text-[11px] font-semibold text-[#123a63] lg:text-sm"
          >About</label>
          <select
            id="audit-entity"
            v-model="entity"
            :class="fieldClass"
          >
            <option
              v-for="e in ENTITIES"
              :key="e.value"
              :value="e.value"
            >
              {{ e.label }}
            </option>
          </select>
        </div>
        <div>
          <label
            for="audit-from"
            class="text-[11px] font-semibold text-[#123a63] lg:text-sm"
          >From</label>
          <input
            id="audit-from"
            v-model="from"
            type="date"
            :class="fieldClass"
          >
        </div>
        <div>
          <label
            for="audit-to"
            class="text-[11px] font-semibold text-[#123a63] lg:text-sm"
          >To</label>
          <input
            id="audit-to"
            v-model="to"
            type="date"
            :class="fieldClass"
            :aria-invalid="dateError ? 'true' : undefined"
            :aria-describedby="dateError ? 'audit-date-error' : undefined"
          >
        </div>
      </div>
      <p
        v-if="dateError"
        id="audit-date-error"
        role="alert"
        class="mt-2 text-[10px] font-medium text-[#7a1a12] lg:text-xs"
      >
        {{ dateError }}
      </p>
      <div class="mt-3 flex gap-2">
        <button
          type="button"
          :disabled="!filtered && !action && !entity && !from && !to"
          class="h-10 flex-1 rounded-[10px] bg-[#e3e9f4] text-[12px] font-bold text-brand-900 hover:bg-[#d6dfee] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:opacity-50 lg:flex-none lg:px-5 lg:text-sm"
          @click="reset"
        >
          Clear
        </button>
        <button
          type="submit"
          :disabled="loading || !!dateError"
          class="h-10 flex-1 rounded-[10px] bg-brand-700 text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:opacity-60 lg:flex-none lg:px-5 lg:text-sm"
        >
          Show events
        </button>
      </div>
    </form>

    <p
      v-if="error"
      role="alert"
      class="mt-3.5 rounded-[10px] bg-[#fdecea] px-3.5 py-2.5 text-[11px] font-medium text-[#7a1a12] lg:text-sm"
    >
      {{ error }}
    </p>
    <p
      v-else-if="loading && !admin.auditLoaded"
      role="status"
      class="mt-6 text-center text-[11px] text-[#4a5b73] lg:text-sm"
    >
      Loading events…
    </p>
    <div
      v-else-if="admin.auditLoaded && !admin.audit.length"
      class="mt-4 rounded-[20px] bg-white px-4.5 py-6 text-center"
    >
      <p class="text-[13px] font-bold text-[#0a0a0a] lg:text-sm">
        No events
      </p>
      <p class="mt-0.5 text-[11px] text-[#4a5b73] lg:text-sm">
        {{ filtered ? 'Nothing matches these filters. Try a wider date range.' : 'Events appear here as people use Pocketly.' }}
      </p>
    </div>

    <template v-else-if="admin.audit.length">
      <p
        class="mt-3.5 text-[10px] text-[#4a5b73] lg:text-xs"
        role="status"
      >
        Page {{ admin.auditPage }}<template v-if="admin.auditTotal !== undefined">
          · {{ admin.auditTotal }} {{ admin.auditTotal === 1 ? 'event' : 'events' }} in all
        </template>
      </p>
      <ol
        class="mt-1.5 flex flex-col gap-2"
        aria-label="Audit events"
        :aria-busy="loading"
      >
        <li
          v-for="e in admin.audit"
          :key="e.id || `${e.action}-${e.createdAt}`"
          class="rounded-[16px] bg-white px-3.5 py-3"
        >
          <div class="flex items-start gap-2">
            <span
              class="shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold lg:text-xs"
              :class="tone(e)"
            >{{ e.action }}</span>
            <span class="ml-auto shrink-0 text-[10px] text-[#4a5b73] lg:text-xs">
              <time
                v-if="e.createdAt"
                :datetime="e.createdAt"
              >{{ formatAuditTime(e.createdAt) }}</time>
            </span>
          </div>
          <p class="mt-1.5 text-[12px] font-semibold text-[#0a0a0a] lg:text-sm">
            {{ humanize(e.action) }}<template v-if="showEntity(e)">
              <span class="font-normal text-[#4a5b73]"> · {{ humanize(e.entity!) }}</span>
            </template>
          </p>
          <p
            v-if="e.details"
            class="mt-0.5 break-words text-[11px] text-[#123a63] lg:text-sm"
          >
            {{ e.details }}
          </p>
          <p class="mt-1 break-all text-[10px] text-[#4a5b73] lg:text-xs">
            <template v-if="e.actor">
              By {{ e.actor }}
            </template>
            <template v-if="e.ip">
              · IP {{ e.ip }}
            </template>
            <template v-if="e.entityId && !isAccount(e)">
              · ID {{ e.entityId }}
            </template>
          </p>
          <NuxtLink
            v-if="isAccount(e)"
            :to="{ path: '/admin/accounts', query: { id: e.entityId } }"
            class="mt-1.5 inline-flex min-h-7 items-center gap-1 rounded-[8px] text-[11px] font-bold text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 lg:text-sm"
          >
            Open this account
            <UIcon
              name="i-lucide-chevron-right"
              class="size-3.5"
              aria-hidden="true"
            />
          </NuxtLink>
        </li>
      </ol>

      <nav
        class="mt-3.5 flex items-center justify-between gap-2"
        aria-label="Audit log pages"
      >
        <button
          type="button"
          :disabled="loading || admin.auditPage <= 1"
          class="flex h-9.5 items-center gap-1 rounded-full bg-white px-3.5 text-[11px] font-bold text-brand-900 hover:bg-[#f7f9fc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:opacity-40 lg:text-sm"
          @click="load(admin.auditPage - 1)"
        >
          <UIcon
            name="i-lucide-chevron-left"
            class="size-4"
            aria-hidden="true"
          />
          Newer
        </button>
        <span class="text-[11px] text-[#4a5b73] lg:text-sm">Page {{ admin.auditPage }}</span>
        <button
          type="button"
          :disabled="loading || !admin.auditHasMore"
          class="flex h-9.5 items-center gap-1 rounded-full bg-white px-3.5 text-[11px] font-bold text-brand-900 hover:bg-[#f7f9fc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:opacity-40 lg:text-sm"
          @click="load(admin.auditPage + 1)"
        >
          Older
          <UIcon
            name="i-lucide-chevron-right"
            class="size-4"
            aria-hidden="true"
          />
        </button>
      </nav>
    </template>
  </div>
</template>
