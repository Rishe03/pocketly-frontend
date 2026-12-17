<script setup lang="ts">
import { cleanReference, isPastExpiry, isReference, useCashierStore } from '~/stores/cashier'
import type { ProcessAction } from '~/services/api'
import type { CashierSlip } from '~/types/models'
import { formatAccountNumber } from '~/utils/names'

// The cashier counter. The customer shows the slip code from their app (Cash-in or Cash-out);
// the cashier looks it up, takes or hands over the cash, and approves (or rejects) it.
// Only cashiers and admins get here (middleware/auth.global.ts); the server checks the role again.
definePageMeta({ layout: 'staff' })

const cashier = useCashierStore()
const route = useRoute()
const router = useRouter()

const code = ref('')
const codeError = ref('')
const codeInput = ref<HTMLInputElement | null>(null)

// idle: nothing looked up · found: slip details shown · missing: the server did not list it · done: processed
const phase = ref<'idle' | 'found' | 'missing' | 'done'>('idle')
const slip = ref<CashierSlip | null>(null)
const looked = ref('') // the code that was looked up
const lookingUp = ref(false)
const lookupError = ref('')

const confirming = ref<ProcessAction | null>(null)
const note = ref('')
const NOTE_MAX = 140
const processing = ref(false)
const processError = ref('')
const outcome = ref<{ action: ProcessAction, slip: CashierSlip | null, code: string } | null>(null)

const onCodeInput = (event: Event) => {
  code.value = (event.target as HTMLInputElement).value.toUpperCase()
  codeError.value = ''
}

function reset() {
  phase.value = 'idle'
  slip.value = null
  looked.value = ''
  lookupError.value = ''
  confirming.value = null
  note.value = ''
  processError.value = ''
  outcome.value = null
}

async function lookup(raw = code.value) {
  if (lookingUp.value || processing.value) return
  const wanted = cleanReference(raw)
  reset()
  code.value = wanted
  if (!isReference(wanted)) {
    codeError.value = 'Enter the 12-character slip code from the customer\'s screen.'
    codeInput.value?.focus()
    return
  }
  codeError.value = ''
  lookingUp.value = true
  const result = await cashier.lookup(wanted)
  lookingUp.value = false
  if (!result.ok) {
    lookupError.value = result.message
    return
  }
  looked.value = wanted
  slip.value = result.slip
  phase.value = result.slip ? 'found' : 'missing'
  // Keep the code in the address so a refresh shows the same slip
  if (route.query.ref !== wanted) router.replace({ query: { ref: wanted } })
}

function startOver() {
  reset()
  code.value = ''
  codeError.value = ''
  router.replace({ query: {} })
  nextTick(() => codeInput.value?.focus())
}

// Opened from Pending slips (/cashier?ref=…): look it up straight away
onMounted(() => {
  if (typeof route.query.ref === 'string' && route.query.ref) lookup(route.query.ref)
  else codeInput.value?.focus()
})
watch(() => route.query.ref, (wanted) => {
  if (typeof wanted === 'string' && wanted && wanted !== looked.value) lookup(wanted)
})

// ---- What the slip allows ----
const expired = computed(() => !!slip.value && (slip.value.status === 'expired' || (slip.value.status === 'pending' && isPastExpiry(slip.value))))
const canProcess = computed(() => phase.value === 'missing' || (phase.value === 'found' && slip.value?.status === 'pending' && !expired.value))

const statusText: Record<CashierSlip['status'], string> = {
  pending: 'Pending',
  completed: 'Approved',
  failed: 'Rejected',
  cancelled: 'Cancelled by customer',
  expired: 'Expired',
  reversed: 'Reversed'
}

const amountText = computed(() => formatPesoExact(slip.value?.amount ?? 0))
const isCashIn = computed(() => slip.value?.type !== 'cash-out')
const customer = computed(() => slip.value?.customerName || 'the customer')
const fromText = computed(() => (slip.value?.pocketName ? `${slip.value.pocketName} Pocket` : 'Main Balance'))

const rows = computed(() => {
  const s = slip.value
  if (!s) return []
  return [
    { label: 'Reference', value: s.reference },
    ...(s.customerName ? [{ label: 'Customer', value: s.customerName }] : []),
    ...(s.accountNumber ? [{ label: 'Account number', value: formatAccountNumber(s.accountNumber) }] : []),
    ...(s.type === 'cash-out' ? [{ label: 'Taken from', value: fromText.value }] : []),
    ...(s.createdAt ? [{ label: 'Requested', value: formatDateTime(s.createdAt) }] : []),
    ...(s.expiresAt ? [{ label: expired.value ? 'Expired' : 'Expires', value: formatDateTime(s.expiresAt) }] : []),
    { label: 'Status', value: expired.value ? 'Expired' : statusText[s.status] }
  ]
})

// What the cashier must do with the cash
const instruction = computed(() => {
  if (!slip.value) return ''
  return isCashIn.value
    ? `Collect ${amountText.value} in cash from ${customer.value} first, then approve. It is added to their Main Balance.`
    : `Approve first, then hand ${amountText.value} in cash to ${customer.value}. It is taken from their ${fromText.value}.`
})

// Why a slip cannot be processed
const blocked = computed(() => {
  const s = slip.value
  if (!s || phase.value !== 'found' || canProcess.value) return ''
  if (expired.value) return 'This slip has expired (slips last 24 hours). Ask the customer to make a new request in their app.'
  if (s.status === 'cancelled') return 'The customer cancelled this slip. Do not take or give any cash for it.'
  return `This slip was already ${statusText[s.status].toLowerCase()}. It cannot be processed again.`
})

// ---- Approve / reject ----
const confirmText = computed(() => {
  const what = slip.value
    ? `${amountText.value} ${isCashIn.value ? 'cash-in' : 'cash-out'}${slip.value.customerName ? ` for ${slip.value.customerName}` : ''}`
    : `slip ${looked.value}`
  return confirming.value === 'approve' ? `Approve ${what}?` : `Reject ${what}?`
})
const confirmHint = computed(() => {
  if (confirming.value === 'reject') return 'No money moves. Tell the customer why in the note (optional).'
  if (!slip.value) return 'Check the amount on the customer\'s screen first: this slip\'s details could not be loaded.'
  return isCashIn.value ? 'Only approve after you have received the cash.' : 'Hand over the cash right after approving.'
})

function ask(action: ProcessAction) {
  processError.value = ''
  confirming.value = action
}

async function confirm() {
  if (!confirming.value || processing.value) return
  const action = confirming.value
  processing.value = true
  processError.value = ''
  const result = await cashier.process(looked.value, action, note.value, slip.value)
  processing.value = false
  if (!result.ok) {
    processError.value = result.message
    return
  }
  outcome.value = { action, slip: result.slip ?? slip.value, code: looked.value }
  confirming.value = null
  phase.value = 'done'
}

const outcomeView = computed(() => {
  const o = outcome.value
  if (!o) return null
  const s = o.slip
  const amount = s ? formatPesoExact(s.amount) : ''
  const who = s?.customerName ?? 'the customer'
  if (o.action === 'reject') {
    return { tone: 'muted', icon: 'i-lucide-x', title: 'Slip rejected', note: `No money moved. Slip ${o.code} is closed.` }
  }
  if (s?.type === 'cash-out') {
    return { tone: 'done', icon: 'i-lucide-check', title: 'Cash-out approved', note: `Hand ${amount} in cash to ${who} now.` }
  }
  return {
    tone: 'done',
    icon: 'i-lucide-check',
    title: s ? 'Cash-in approved' : 'Slip approved',
    note: s ? `${amount} was added to ${who}'s Main Balance.` : `Slip ${o.code} was approved.`
  }
})

const cardCls = 'rounded-[20px] bg-white p-4.5 shadow-[0_1px_2px_rgba(11,21,59,0.06)] lg:p-6'
const primaryCls
  = 'flex h-11.5 w-full items-center justify-center gap-1.5 rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:opacity-60 lg:text-sm lg:h-12'
const rejectCls
  = 'flex h-11.5 w-full items-center justify-center gap-1.5 rounded-[10px] border border-[#e8b4ae] bg-white text-[12px] font-bold text-[#7a1a12] hover:bg-[#fdecea] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7a1a12] disabled:opacity-60 lg:text-sm lg:h-12'
const linkCls
  = 'block w-full rounded-[8px] py-2 text-center text-[12px] font-semibold text-[#123a63] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 lg:text-sm'
</script>

<template>
  <div>
    <h1 class="text-[18px] font-bold text-[#0a0a0a] lg:text-[32px] lg:font-semibold lg:text-brand-900">
      Process a cash slip
    </h1>
    <p class="mt-0.5 text-[11px] text-[#4a5b73] lg:text-sm">
      Ask the customer for the reference code on their Cash-in or Cash-out screen.
    </p>

    <!-- Look up by code -->
    <form
      class="mt-4"
      :class="cardCls"
      novalidate
      @submit.prevent="lookup()"
    >
      <label
        for="slip-code"
        class="text-[11px] font-semibold text-[#123a63] lg:text-sm"
      >Slip reference code</label>
      <div class="mt-1.5 flex gap-2">
        <input
          id="slip-code"
          ref="codeInput"
          :value="code"
          type="text"
          inputmode="text"
          autocomplete="off"
          autocapitalize="characters"
          spellcheck="false"
          maxlength="24"
          placeholder="e.g. PKT9X2K4M8P1"
          class="h-11.5 min-w-0 flex-1 rounded-[10px] border bg-[#f7f9fc] px-3.5 font-mono text-[15px] font-semibold uppercase tracking-[1px] text-brand-900 placeholder:font-sans placeholder:text-[12px] placeholder:font-normal placeholder:normal-case placeholder:tracking-normal placeholder:text-[#8a97a8] focus:outline-2 focus:outline-offset-1 focus:outline-brand-700 lg:text-base lg:h-12"
          :class="codeError ? 'border-[#b3261e]' : 'border-[#d5dde8]'"
          :aria-invalid="codeError ? 'true' : undefined"
          :aria-describedby="codeError ? 'slip-code-error' : undefined"
          @input="onCodeInput"
        >
        <button
          type="submit"
          class="flex h-11.5 shrink-0 items-center gap-1.5 rounded-[10px] bg-brand-700 px-4 text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:opacity-60 lg:text-sm lg:h-12"
          :disabled="lookingUp"
          :aria-busy="lookingUp"
        >
          <UIcon
            name="i-lucide-search"
            class="size-3.75 lg:size-5"
            aria-hidden="true"
          />
          {{ lookingUp ? 'Looking…' : 'Look up' }}
        </button>
      </div>
      <p
        v-if="codeError"
        id="slip-code-error"
        role="alert"
        class="mt-1.5 text-[10px] font-medium text-[#b3261e] lg:text-xs"
      >
        {{ codeError }}
      </p>
    </form>

    <p
      v-if="lookupError"
      role="alert"
      class="mt-3 rounded-[10px] bg-[#fdecea] px-3.5 py-2.5 text-[11px] font-medium text-[#7a1a12] lg:text-sm"
    >
      {{ lookupError }}
    </p>

    <!-- Result of processing -->
    <section
      v-if="phase === 'done' && outcomeView"
      class="mt-4 text-center"
      :class="cardCls"
      aria-labelledby="outcome-title"
    >
      <div
        class="mx-auto grid size-18 place-items-center rounded-full"
        :class="outcomeView.tone === 'done' ? 'bg-[linear-gradient(135deg,#153a6e,#2f5d8c)] text-white' : 'bg-[#e3e9f4] text-[#4a5b73]'"
      >
        <UIcon
          :name="outcomeView.icon"
          class="size-9"
          aria-hidden="true"
        />
      </div>
      <div role="status">
        <h2
          id="outcome-title"
          class="mt-3 text-[17px] font-bold text-[#0a0a0a] lg:text-xl"
        >
          {{ outcomeView.title }}
        </h2>
        <p class="mt-1 text-[12px] text-[#123a63] lg:text-sm">
          {{ outcomeView.note }}
        </p>
      </div>
      <div class="mt-4.5 flex flex-col gap-1.5">
        <button
          type="button"
          :class="primaryCls"
          @click="startOver"
        >
          Process another slip
        </button>
        <NuxtLink
          to="/cashier/queue"
          :class="linkCls"
        >See pending slips</NuxtLink>
      </div>
    </section>

    <!-- The slip -->
    <section
      v-else-if="phase === 'found' && slip"
      class="mt-4"
      :class="cardCls"
      aria-labelledby="slip-title"
    >
      <div class="flex items-center gap-2.5">
        <div
          class="grid size-10 shrink-0 place-items-center rounded-full lg:size-12"
          :class="isCashIn ? 'bg-[#e2f3ea] text-[#1d6b45]' : 'bg-[#fff4db] text-[#6b4300]'"
        >
          <UIcon
            :name="isCashIn ? 'i-lucide-arrow-down' : 'i-lucide-arrow-up'"
            class="size-5"
            aria-hidden="true"
          />
        </div>
        <div class="min-w-0">
          <h2
            id="slip-title"
            class="text-[14px] font-bold text-[#0a0a0a] lg:text-base"
          >
            {{ isCashIn ? 'Cash-in: take cash' : 'Cash-out: give cash' }}
          </h2>
          <p class="text-[28px] font-bold leading-9 text-black lg:text-[32px]">
            {{ amountText }}
          </p>
        </div>
      </div>

      <dl class="mt-3 rounded-[14px] bg-[#f7f9fc] px-3.5">
        <div
          v-for="row in rows"
          :key="row.label"
          class="flex min-h-10 items-center justify-between gap-3 border-b border-[#e5e9ef] last:border-b-0"
        >
          <dt class="text-[11px] text-[#4a5b73] lg:text-sm">
            {{ row.label }}
          </dt>
          <dd class="text-right text-[12px] font-bold text-[#0a0a0a] lg:text-sm">
            {{ row.value }}
          </dd>
        </div>
      </dl>

      <p
        v-if="canProcess"
        class="mt-3 flex gap-2 rounded-[10px] bg-[#eef3fa] px-3 py-2.5 text-[11px] font-medium text-[#123a63] lg:text-sm"
      >
        <UIcon
          name="i-lucide-circle-alert"
          class="mt-px size-3.5 shrink-0"
          aria-hidden="true"
        />
        {{ instruction }}
      </p>
      <p
        v-else-if="blocked"
        role="alert"
        class="mt-3 rounded-[10px] bg-[#fdecea] px-3 py-2.5 text-[11px] font-medium text-[#7a1a12] lg:text-sm"
      >
        {{ blocked }}
      </p>
    </section>

    <!-- Not listed: it can still be processed by its code -->
    <section
      v-else-if="phase === 'missing'"
      class="mt-4"
      :class="cardCls"
      aria-labelledby="missing-title"
    >
      <h2
        id="missing-title"
        class="flex items-center gap-1.5 text-[14px] font-bold text-[#6b4300] lg:text-base"
      >
        <UIcon
          name="i-lucide-triangle-alert"
          class="size-4"
          aria-hidden="true"
        />
        Slip details not available
      </h2>
      <p class="mt-1.5 text-[11px] text-[#4a5b73] lg:text-sm">
        We could not load the details of <span class="font-mono font-semibold text-brand-900">{{ looked }}</span>.
        If the customer's app shows this code as pending, you can still process it: check the amount and type on their
        screen first. If the code is wrong, the server will refuse it.
      </p>
    </section>

    <!-- Approve / reject -->
    <section
      v-if="canProcess && phase !== 'done'"
      class="mt-3"
      :class="cardCls"
      aria-label="Approve or reject"
    >
      <label
        for="slip-note"
        class="text-[11px] font-semibold text-[#123a63] lg:text-sm"
      >Note <span class="font-normal text-[#4a5b73]">(optional)</span></label>
      <textarea
        id="slip-note"
        v-model="note"
        rows="2"
        :maxlength="NOTE_MAX"
        placeholder="e.g. Cash verified at counter #1"
        class="mt-1.5 block w-full resize-none rounded-[10px] border border-[#d5dde8] bg-[#f7f9fc] px-3 py-2 text-[12px] text-brand-900 placeholder:text-[#8a97a8] focus:outline-2 focus:outline-offset-1 focus:outline-brand-700 lg:text-sm"
        aria-describedby="slip-note-count"
      />
      <p
        id="slip-note-count"
        class="mt-0.5 text-right text-[10px] text-[#4a5b73] lg:text-xs"
      >
        {{ note.length }}/{{ NOTE_MAX }}
      </p>

      <div
        v-if="!confirming"
        class="mt-2.5 grid grid-cols-2 gap-2.5"
      >
        <button
          type="button"
          :class="rejectCls"
          @click="ask('reject')"
        >
          <UIcon
            name="i-lucide-x"
            class="size-3.75 lg:size-5"
            aria-hidden="true"
          />
          Reject
        </button>
        <button
          type="button"
          :class="primaryCls"
          @click="ask('approve')"
        >
          <UIcon
            name="i-lucide-check"
            class="size-3.75 lg:size-5"
            aria-hidden="true"
          />
          Approve
        </button>
      </div>

      <div
        v-else
        role="group"
        aria-labelledby="confirm-title"
        class="mt-2.5 rounded-[14px] border p-3.5"
        :class="confirming === 'approve' ? 'border-[#c9d6e8] bg-[#eef3fa]' : 'border-[#e8b4ae] bg-[#fdf3f2]'"
      >
        <p
          id="confirm-title"
          class="text-[13px] font-bold text-[#0a0a0a] lg:text-sm"
        >
          {{ confirmText }}
        </p>
        <p class="mt-0.5 text-[11px] text-[#4a5b73] lg:text-sm">
          {{ confirmHint }}
        </p>
        <div class="mt-3 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            class="flex h-10.5 items-center justify-center rounded-[10px] bg-white text-[12px] font-bold text-[#123a63] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:opacity-60 lg:text-sm"
            :disabled="processing"
            @click="confirming = null"
          >
            Go back
          </button>
          <button
            type="button"
            :class="(confirming === 'approve' ? primaryCls : rejectCls).replace('h-11.5', 'h-10.5')"
            :disabled="processing"
            :aria-busy="processing"
            @click="confirm"
          >
            {{ processing ? 'Saving…' : confirming === 'approve' ? 'Yes, approve' : 'Yes, reject' }}
          </button>
        </div>
      </div>

      <p
        v-if="processError"
        role="alert"
        class="mt-2.5 rounded-[10px] bg-[#fdecea] px-3 py-2 text-[11px] font-medium text-[#7a1a12] lg:text-sm"
      >
        {{ processError }}
      </p>
    </section>

    <button
      v-if="phase === 'found' || phase === 'missing'"
      type="button"
      class="mt-2"
      :class="linkCls"
      @click="startOver"
    >
      Clear and look up another code
    </button>

    <!-- What this device processed in this session -->
    <section
      v-if="cashier.recent.length"
      class="mt-6"
      aria-labelledby="recent-title"
    >
      <h2
        id="recent-title"
        class="text-[12px] font-bold text-brand-900 lg:text-sm"
      >
        Just processed
      </h2>
      <ul class="mt-2 flex flex-col gap-1.5">
        <li
          v-for="item in cashier.recent"
          :key="item.reference"
          class="flex items-center gap-2.5 rounded-[12px] bg-white px-3 py-2"
        >
          <span class="min-w-0 flex-1">
            <span class="block truncate font-mono text-[11px] font-semibold text-brand-900 lg:text-sm">{{ item.reference }}</span>
            <span class="block truncate text-[10px] text-[#4a5b73] lg:text-xs">
              {{ item.type === 'cash-in' ? 'Cash-in' : 'Cash-out' }}<template v-if="item.customerName"> · {{ item.customerName }}</template>
            </span>
          </span>
          <span class="text-right">
            <span class="block text-[12px] font-bold text-[#0a0a0a] lg:text-sm">{{ formatPesoExact(item.amount) }}</span>
            <span
              class="block text-[10px] font-semibold lg:text-xs"
              :class="item.status === 'completed' ? 'text-[#1d6b45]' : 'text-[#7a1a12]'"
            >{{ item.status === 'completed' ? 'Approved' : statusText[item.status] }}</span>
          </span>
        </li>
      </ul>
    </section>
  </div>
</template>
