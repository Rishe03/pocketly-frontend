<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'

// Contact support (no Figma frame). Reached from Settings and from failed or rejected requests
// (?ref=PKT-…, PKO-…, PKB-…, PKS-…), which pre-fills the reference and the topic.
// There is no backend: sending shows a ticket number and nothing is stored.
definePageMeta({ layout: 'focus' })

const auth = useAuthStore()
const route = useRoute()

const TOPICS = [
  { id: 'cash-in', label: 'Cash-in' },
  { id: 'cash-out', label: 'Cash-out or bank' },
  { id: 'transfer', label: 'Transfer' },
  { id: 'pockets', label: 'Pockets' },
  { id: 'account', label: 'Account and MPIN' },
  { id: 'other', label: 'Something else' }
] as const
type TopicId = typeof TOPICS[number]['id']

const REF_PATTERN = /^PK[TOBS]-\d{4}-\d{4}$/
const MESSAGE_MIN = 10
const MESSAGE_MAX = 500

const queryRef = typeof route.query.ref === 'string' ? route.query.ref.toUpperCase() : ''
const topicFromRef = (r: string): TopicId | null =>
  r.startsWith('PKT') ? 'cash-in' : r.startsWith('PKO') || r.startsWith('PKB') ? 'cash-out' : r.startsWith('PKS') ? 'transfer' : null
const requestPage = (r: string) =>
  r.startsWith('PKT') ? `/cash-in/${r}` : r.startsWith('PKO') || r.startsWith('PKB') ? `/cash-out/${r}` : r.startsWith('PKS') ? `/transfer/${r}` : '/settings'

const backTo = REF_PATTERN.test(queryRef) ? requestPage(queryRef) : '/settings'

const topic = ref<TopicId | null>(topicFromRef(queryRef))
const reference = ref(REF_PATTERN.test(queryRef) ? queryRef : '')
const message = ref('')
const submitted = ref(false)
const ticket = ref('')

const errors = computed(() => ({
  topic: topic.value ? '' : 'Choose what your message is about.',
  reference: !reference.value.trim() || REF_PATTERN.test(reference.value.trim().toUpperCase())
    ? ''
    : 'Use the reference from your receipt, like PKO-1234-5678, or leave it empty.',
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
  const part = () => Math.floor(1000 + Math.random() * 9000)
  ticket.value = `PKH-${part()}-${part()}`
  message.value = '' // nothing is kept
}

const show = (key: 'topic' | 'reference' | 'message') => (submitted.value ? errors.value[key] : '')

const labelCls = 'block pl-[3px] text-[9px] font-semibold text-black/60 lg:text-xs'
const fieldCls
  = 'mt-[6px] w-full rounded-[10px] border-[0.6px] border-[#808080]/30 bg-white px-[13px] text-[11px] text-[#0b153b] outline-none placeholder:text-black/30 focus-visible:border-[#153a6e] focus-visible:ring-2 focus-visible:ring-[#153a6e]/30 aria-invalid:border-[#b3261e] lg:text-sm'
const errorCls = 'mt-[4px] pl-[3px] text-[9px] font-medium text-[#b3261e] lg:text-xs'
const primaryCls
  = 'flex h-[46px] w-full items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e] lg:h-12 lg:text-sm'
</script>

<template>
  <div class="flex flex-1 flex-col pb-10">
    <div class="pt-[12px]">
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
      <div class="mx-[22px] mt-[30px] flex flex-col items-center rounded-[25px] bg-white px-[24px] py-[28px] text-center">
        <span class="grid size-[56px] place-items-center rounded-full bg-[#e3f1ea] text-[#0f5132]">
          <UIcon
            name="i-lucide-check"
            class="size-7"
            aria-hidden="true"
          />
        </span>
        <h2
          id="sent-title"
          class="mt-[14px] text-[16px] font-bold text-[#0b153b] lg:text-lg"
          role="status"
        >
          Message sent
        </h2>
        <p class="mt-[6px] text-[11px] text-[#4a5b73] lg:text-sm">
          We will reply by SMS to {{ formatMobileFull(auth.user?.mobile ?? '') }} within 24 hours.
        </p>
        <p class="mt-[14px] rounded-[10px] bg-[#e4eaf2] px-[14px] py-[8px] text-[11px] text-[#0b153b] lg:text-sm">
          Ticket <strong>{{ ticket }}</strong>
        </p>
      </div>
      <div class="mt-auto px-[58px] pb-[17px] pt-8 lg:mt-10">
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
        class="mx-[22px] mt-[17px] grid grid-cols-2 gap-[10px]"
      >
        <div class="rounded-[20px] bg-white px-[16px] py-[12px]">
          <UIcon
            name="i-lucide-phone"
            class="size-4 text-[#153a6e]"
            aria-hidden="true"
          />
          <p class="mt-[4px] text-[9px] text-[#4a5b73] lg:text-xs">
            Hotline, 8 AM to 10 PM
          </p>
          <p class="text-[11px] font-bold text-[#0b153b] lg:text-sm">
            (02) 8888 7625
          </p>
        </div>
        <div class="rounded-[20px] bg-white px-[16px] py-[12px]">
          <UIcon
            name="i-lucide-mail"
            class="size-4 text-[#153a6e]"
            aria-hidden="true"
          />
          <p class="mt-[4px] text-[9px] text-[#4a5b73] lg:text-xs">
            Email, any time
          </p>
          <p class="truncate text-[11px] font-bold text-[#0b153b] lg:text-sm">
            help@pocketly.example
          </p>
        </div>
      </section>

      <p
        class="mx-[22px] mt-[12px] flex items-center gap-[10px] rounded-[15px] bg-[#fff4db] px-[16px] py-[10px] text-[9px] text-[#6b4300] lg:text-xs"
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
        <div class="mx-[30px] mt-[18px] flex flex-col gap-[14px]">
          <fieldset>
            <legend :class="labelCls">
              What is it about?
            </legend>
            <div class="mt-[6px] flex flex-wrap gap-[8px]">
              <label
                v-for="t in TOPICS"
                :key="t.id"
                class="cursor-pointer rounded-full border border-transparent bg-[#dde7f2] px-[12px] py-[6px] text-[10px] font-medium text-[#0b153b] has-checked:border-[#0b153b] has-checked:bg-white has-focus-visible:ring-2 has-focus-visible:ring-[#153a6e]/40 lg:text-xs"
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
              placeholder="PKO-1234-5678"
              :class="[fieldCls, 'h-[42px] uppercase']"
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
              :class="[fieldCls, 'resize-none py-[10px]']"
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
                class="mt-[4px] shrink-0 text-[9px] text-[#4a5b73] lg:text-xs"
              >
                {{ message.length }}/{{ MESSAGE_MAX }}
              </p>
            </div>
          </div>
        </div>

        <div class="mt-auto px-[58px] pb-[17px] pt-8 lg:mt-10">
          <button
            type="submit"
            :class="primaryCls"
          >
            Send message
          </button>
        </div>
      </form>
    </template>
  </div>
</template>
