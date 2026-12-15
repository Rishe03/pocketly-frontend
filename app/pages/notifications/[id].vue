<script setup lang="ts">
import { useAccountStore } from '~/stores/account'

// One notification in full, with what it is about: the slip or transfer (its row opens the
// receipt), or the pocket and its progress. Opened when a notification has no page of its own.
definePageMeta({ layout: 'focus' })

const route = useRoute()
const account = useAccountStore()
const links = useNotificationLinks()

const n = computed(() => account.notifications.find(x => x.id === String(route.params.id)))
useHead({ title: () => n.value?.title ?? 'Notification' })

// Opening it counts as reading it
watch(n, (value) => {
  if (value && !value.read) account.markNotificationRead(value.id)
}, { immediate: true })

const tx = computed(() => {
  const ref = n.value?.reference
  return ref ? account.transactions.find(t => t.reference === ref) : undefined
})
const pocket = computed(() => {
  if (!n.value) return undefined
  const id = n.value.pocketId ?? links.pocketFor?.(n.value)
  return id ? account.getPocket(id) : undefined
})
const pocketPct = computed(() => {
  const p = pocket.value
  return p && p.target > 0 ? Math.min(100, Math.floor((p.saved / p.target) * 100)) : 0
})
// A screen that fits the notification, when there is no slip or pocket to show
const more = computed(() => {
  switch (n.value?.kind) {
    case 'spending': return { to: '/stats', label: 'See your spending' }
    case 'account': return { to: '/account-status', label: 'See your account status' }
    case 'support': return { to: '/support', label: 'See your support requests' }
    case 'slip':
    case 'transfer': return { to: '/history', label: 'Open History' }
    default: return null
  }
})

const cardCls = 'mx-5.5 rounded-[25px] bg-white px-5.5 py-4.5 lg:mx-0'
</script>

<template>
  <div class="flex flex-1 flex-col pb-10">
    <div class="pt-3">
      <FeaturesScreenHeader
        title="Notification"
        back-to="/notifications"
        back-label="Back to Notifications"
      />
    </div>

    <div
      v-if="!n"
      :class="cardCls"
      class="mt-7.5 text-center"
    >
      <p class="text-[12px] font-bold text-brand-900">
        This notification is gone
      </p>
      <p class="mt-1 text-[11px] text-[#4a5b73]">
        Only your newest notifications are kept here.
      </p>
      <NuxtLink
        to="/notifications"
        class="mt-3 inline-block text-[11px] font-bold text-[#123a63] underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
      >
        See all notifications
      </NuxtLink>
    </div>

    <template v-else>
      <article
        :class="cardCls"
        class="mt-7.5 flex items-start gap-3.25"
        aria-labelledby="notification-title"
      >
        <span
          class="grid size-10 shrink-0 place-items-center"
          :class="NOTIFICATION_ICONS[n.icon].cls"
        >
          <UIcon
            :name="NOTIFICATION_ICONS[n.icon].icon"
            class="size-5"
            aria-hidden="true"
          />
        </span>
        <div class="min-w-0 flex-1">
          <h1
            id="notification-title"
            class="text-[14px] font-bold text-brand-900 lg:text-base"
          >
            {{ n.title }}
          </h1>
          <p class="mt-0.5 text-[10px] font-medium text-black/60 lg:text-xs">
            {{ formatDateTime(n.at) }}
          </p>
          <p
            v-if="n.body"
            class="mt-2.5 whitespace-pre-line text-[12px] text-black/80 lg:text-sm"
          >
            {{ n.body }}
          </p>
          <p
            v-if="n.reference"
            class="mt-2.5 text-[11px] text-black/70 lg:text-xs"
          >
            Reference <span class="font-mono font-semibold text-brand-900">{{ n.reference }}</span>
          </p>
        </div>
      </article>

      <section
        v-if="tx"
        class="mt-5"
        aria-labelledby="about-slip"
      >
        <h2
          id="about-slip"
          class="mx-5.5 pl-5.25 text-[12px] font-bold text-[#123a63] lg:mx-0"
        >
          {{ tx.slip ? 'The slip' : 'The transaction' }}
        </h2>
        <div
          :class="cardCls"
          class="mt-2.5 py-1"
        >
          <FeaturesTransactionRow :tx="tx" />
        </div>
      </section>

      <section
        v-else-if="pocket"
        class="mt-5"
        aria-labelledby="about-pocket"
      >
        <h2
          id="about-pocket"
          class="mx-5.5 pl-5.25 text-[12px] font-bold text-[#123a63] lg:mx-0"
        >
          The pocket
        </h2>
        <NuxtLink
          :to="`/pockets/${encodeURIComponent(pocket.id)}#timeline`"
          :class="cardCls"
          class="mt-2.5 block hover:bg-[#f7f9fc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
        >
          <span class="flex items-center justify-between gap-3 text-[12px] font-bold text-brand-900">
            {{ pocket.name }}
            <span class="text-[11px] font-semibold text-black/70">{{ pocketPct }}%</span>
          </span>
          <UiProgressBar
            :value="pocketPct"
            class="mt-2"
            :label="`${pocket.name}: ${pocketPct}% saved`"
          />
          <span class="mt-1.5 block text-[10px] text-black/70">
            {{ formatPesoTrim(pocket.saved) }} of {{ formatPesoTrim(pocket.target) }} · Open pocket
          </span>
        </NuxtLink>
      </section>

      <p
        v-else-if="n.reference && (n.kind === 'slip' || n.kind === 'transfer')"
        class="mx-5.5 mt-5 text-[11px] text-[#4a5b73] lg:mx-0"
      >
        This one is no longer in your recent activity.
      </p>

      <NuxtLink
        v-if="more && !tx && !pocket"
        :to="more.to"
        class="mx-auto mt-6 flex h-11.5 w-[min(280px,calc(100%-44px))] items-center justify-center rounded-[10px] bg-[linear-gradient(90deg,#0b153b_0%,#153a6e_66.346%)] text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
      >
        {{ more.label }}
      </NuxtLink>
    </template>
  </div>
</template>
