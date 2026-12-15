<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import { useSupportStore } from '~/stores/support'

// Contact support. Reached from Settings, the account status screen and failed or
// rejected requests (?ref=<reference>&topic=cash-in|cash-out|transfer|account&back=/cash-in/<reference>),
// which pre-fills the form. Sending saves a support request on the server (POST /support-requests);
// admins answer it on /admin/support. Without that route the page says so and shows the hotline.
definePageMeta({ layout: 'focus' })

const auth = useAuthStore()
const support = useSupportStore()
const route = useRoute()

onMounted(() => support.load())

const TOPICS = [
  { id: 'cash-in', label: 'Cash-in' },
  { id: 'cash-out', label: 'Cash-out or bank' },
  { id: 'transfer', label: 'Transfer' },
  { id: 'pockets', label: 'Pockets' },
  { id: 'account', label: 'Account and MPIN' },
  { id: 'other', label: 'Something else' }
] as const
type TopicId = typeof TOPICS[number]['id']

// Slip codes and ledger references: letters, digits and dashes
const REF_PATTERN = /^[A-Z0-9][A-Z0-9-]{5,39}$/
const MESSAGE_MIN = 10
const MESSAGE_MAX = 500

const queryRef = typeof route.query.ref === 'string' ? route.query.ref.toUpperCase() : ''
const queryTopic = TOPICS.find(t => t.id === route.query.topic)?.id ?? null
// Only pages inside the app
const queryBack = typeof route.query.back === 'string' && /^\/(?!\/)/.test(route.query.back) ? route.query.back : ''

const backTo = queryBack || '/settings'

const topic = ref<TopicId | null>(queryTopic)
const reference = ref(REF_PATTERN.test(queryRef) ? queryRef : '')
const message = ref('')
const submitted = ref(false)
const ticket = ref('')
const sending = ref(false)
const sendError = ref('')

const errors = computed(() => ({
  topic: topic.value ? '' : 'Choose what your message is about.',
  reference: !reference.value.trim() || REF_PATTERN.test(reference.value.trim().toUpperCase())
    ? ''
    : 'Use the reference from your receipt (letters and numbers), or leave it empty.',
  message: message.value.trim().length < MESSAGE_MIN
    ? `Tell us a little more (at least ${MESSAGE_MIN} characters).`
    : /\b\d{4}\b/.test(message.value) && /mpin|pin/i.test(message.value)
      ? 'Please do not include your MPIN. We never need it.'
      : ''
}))

const firstTopic = ref<HTMLInputElement[] | null>(null)
const refInput = ref<HTMLInputElement | null>(null)
const messageInput = ref<HTMLTextAreaElement | null>(null)

async function onSubmit() {
  submitted.value = true
  if (errors.value.topic || errors.value.reference || errors.value.message) {
    await nextTick()
    if (errors.value.topic) firstTopic.value?.[0]?.focus()
    else if (errors.value.reference) refInput.value?.focus()
    else messageInput.value?.focus()
    return
  }
  if (sending.value || !topic.value) return
  sending.value = true
  sendError.value = ''
  const result = await support.send({
    kind: 'general',
    topic: topic.value,
    reference: reference.value.trim().toUpperCase() || undefined,
    message: message.value.trim()
  })
  sending.value = false
  if (!result.ok) {
    sendError.value = result.message
    return
  }
  ticket.value = result.request.ticket
  message.value = ''
}

const TOPIC_LABEL = Object.fromEntries(TOPICS.map(t => [t.id, t.label])) as Record<TopicId, string>

const show = (key: 'topic' | 'reference' | 'message') => (submitted.value ? errors.value[key] : '')

const labelCls = 'block pl-0.75 text-[10px] font-semibold text-black/60 lg:text-xs'
const fieldCls
  = 'mt-1.5 w-full rounded-[10px] border-[0.6px] border-[#808080]/30 bg-white px-3.25 text-[11px] text-brand-900 outline-none placeholder:text-black/30 focus-visible:border-brand-700 focus-visible:ring-2 focus-visible:ring-brand-700/30 aria-invalid:border-[#b3261e] lg:text-sm'
const errorCls = 'mt-1 pl-0.75 text-[10px] font-medium text-[#b3261e] lg:text-xs'
const primaryCls
  = 'flex h-11.5 w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 lg:h-12 lg:text-sm'
</script>

<template>
  <div class="flex flex-1 flex-col pb-10">
    <div class="pt-3">
      <FeaturesScreenHeader
        title="Contact support"
        :back-to="backTo"
        back-label="Back"
      />
    </div>

    <!-- Sent -->
    <section
      v-if="ticket"
      class="flex flex-1 flex-col"
      aria-labelledby="sent-title"
    >
      <div class="mx-5.5 mt-7.5 flex flex-col items-center rounded-[25px] bg-white px-6 py-7 text-center">
        <span class="grid size-14 place-items-center rounded-full bg-[#e3f1ea] text-[#0f5132]">
          <UIcon
            name="i-lucide-check"
            class="size-7"
            aria-hidden="true"
          />
        </span>
        <h2
          id="sent-title"
          class="mt-3.5 text-[16px] font-bold text-brand-900 lg:text-lg"
          role="status"
        >
          Message sent
        </h2>
        <p class="mt-1.5 text-[11px] text-[#4a5b73] lg:text-sm">
          Saved as a support request. We will reply by SMS to {{ formatMobileFull(auth.user?.mobile ?? '') }} within 24 hours. The answer also shows on this page.
        </p>
        <p class="mt-3.5 rounded-[10px] bg-[#e4eaf2] px-3.5 py-2 text-[11px] text-brand-900 lg:text-sm">
          Ticket <strong>{{ ticket }}</strong>
        </p>
      </div>
      <div class="mt-auto px-14.5 pb-4.25 pt-8 lg:mt-10">
        <NuxtLink
          :to="backTo"
          :class="primaryCls"
        >
          Done
        </NuxtLink>
      </div>
    </section>

    <template v-else>
      <!-- Other ways to reach us -->
      <section
        aria-label="Other ways to reach us"
        class="mx-5.5 mt-4.25 grid grid-cols-2 gap-2.5"
      >
        <div class="rounded-[20px] bg-white px-4 py-3">
          <UIcon
            name="i-lucide-phone"
            class="size-4 text-brand-700"
            aria-hidden="true"
          />
          <p class="mt-1 text-[10px] text-[#4a5b73] lg:text-xs">
            Hotline, 8 AM to 10 PM
          </p>
          <p class="text-[11px] font-bold text-brand-900 lg:text-sm">
            (02) 8888 7625
          </p>
        </div>
        <div class="rounded-[20px] bg-white px-4 py-3">
          <UIcon
            name="i-lucide-mail"
            class="size-4 text-brand-700"
            aria-hidden="true"
          />
          <p class="mt-1 text-[10px] text-[#4a5b73] lg:text-xs">
            Email, any time
          </p>
          <p class="truncate text-[11px] font-bold text-brand-900 lg:text-sm">
            pocketly@gmail.com
          </p>
        </div>
      </section>

      <p
        class="mx-5.5 mt-3 flex items-center gap-2.5 rounded-[15px] bg-[#fff4db] px-4 py-2.5 text-[10px] text-[#6b4300] lg:text-xs"
      >
        <UIcon
          name="i-lucide-shield-alert"
          class="size-4 shrink-0"
          aria-hidden="true"
        />
        Pocketly will never ask for your MPIN or one-time code. Do not share them with anyone.
      </p>

      <form
        class="flex flex-1 flex-col"
        novalidate
        @submit.prevent="onSubmit"
      >
        <div class="mx-7.5 mt-4.5 flex flex-col gap-3.5">
          <fieldset>
            <legend :class="labelCls">
              What is it about?
            </legend>
            <div class="mt-1.5 flex flex-wrap gap-2">
              <label
                v-for="t in TOPICS"
                :key="t.id"
                class="cursor-pointer rounded-full border border-transparent bg-[#dde7f2] px-3 py-1.5 text-[10px] font-medium text-brand-900 has-checked:border-brand-900 has-checked:bg-white has-focus-visible:ring-2 has-focus-visible:ring-brand-700/40 lg:text-xs"
              >
                <input
                  ref="firstTopic"
                  v-model="topic"
                  type="radio"
                  name="topic"
                  :value="t.id"
                  class="sr-only"
                  :aria-describedby="show('topic') ? 'topic-error' : undefined"
                >
                {{ t.label }}
              </label>
            </div>
            <p
              id="topic-error"
              role="alert"
              :class="errorCls"
            >
              {{ show('topic') }}
            </p>
          </fieldset>

          <div>
            <label
              for="support-ref"
              :class="labelCls"
            >Reference (optional)</label>
            <input
              id="support-ref"
              ref="refInput"
              v-model="reference"
              type="text"
              autocomplete="off"
              maxlength="13"
              placeholder="e.g. PKT9X2K4M8P1"
              :class="[fieldCls, 'h-10.5 uppercase']"
              :aria-invalid="!!show('reference')"
              aria-describedby="ref-error"
            >
            <p
              id="ref-error"
              role="alert"
              :class="errorCls"
            >
              {{ show('reference') }}
            </p>
          </div>

          <div>
            <label
              for="support-message"
              :class="labelCls"
            >Your message</label>
            <textarea
              id="support-message"
              ref="messageInput"
              v-model="message"
              rows="5"
              :maxlength="MESSAGE_MAX"
              placeholder="Tell us what happened"
              :class="[fieldCls, 'resize-none py-2.5']"
              :aria-invalid="!!show('message')"
              aria-describedby="message-error message-count"
            />
            <div class="flex justify-between gap-3">
              <p
                id="message-error"
                role="alert"
                :class="errorCls"
              >
                {{ show('message') }}
              </p>
              <p
                id="message-count"
                class="mt-1 shrink-0 text-[10px] text-[#4a5b73] lg:text-xs"
              >
                {{ message.length }}/{{ MESSAGE_MAX }}
              </p>
            </div>
          </div>
        </div>

        <p
          v-if="sendError"
          role="alert"
          class="mx-7.5 mt-3 rounded-[10px] bg-[#fdecea] px-3.5 py-2.5 text-[11px] font-medium text-[#7a1a12] lg:text-xs"
        >
          {{ sendError }}
        </p>

        <div class="mt-auto px-14.5 pb-4.25 pt-8 lg:mt-10">
          <button
            type="submit"
            :class="[primaryCls, 'disabled:opacity-60']"
            :disabled="sending"
            :aria-busy="sending"
          >
            {{ sending ? 'Sending…' : 'Send message' }}
          </button>
        </div>
      </form>

      <!-- Earlier requests and their answers -->
      <section
        v-if="support.mine.length"
        class="mx-5.5 mt-4"
        aria-labelledby="mine-title"
      >
        <h2
          id="mine-title"
          class="pl-2 text-[11px] font-bold text-brand-900 lg:text-sm"
        >
          Your requests
        </h2>
        <ul class="mt-2 flex flex-col gap-2">
          <li
            v-for="r in support.mine"
            :key="r.id"
            class="rounded-[18px] bg-white px-4 py-3"
          >
            <div class="flex items-center gap-2">
              <span class="min-w-0 flex-1 truncate text-[11px] font-bold text-brand-900 lg:text-sm">
                {{ r.kind === 'close_account' ? 'Close my account' : TOPIC_LABEL[r.topic] }}
              </span>
              <span
                class="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold"
                :class="r.status === 'pending' ? 'bg-[#fff4db] text-[#6b4300]' : 'bg-[#e3f1ea] text-[#0f5132]'"
              >{{ r.status === 'pending' ? 'Pending' : 'Resolved' }}</span>
            </div>
            <p class="mt-0.5 text-[10px] text-[#4a5b73] lg:text-xs">
              {{ r.ticket }} · {{ formatDateTime(r.createdAt) }}
            </p>
            <p
              v-if="r.resolutionNote"
              class="mt-1 text-[10px] text-[#0f5132] lg:text-xs"
            >
              Support: {{ r.resolutionNote }}
            </p>
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>
