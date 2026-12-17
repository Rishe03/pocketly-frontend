<script setup lang="ts">
import { useAccountStore } from '~/stores/account'
import type { AppNotification } from '~/types/models'
import type { PocketEvent } from '~/utils/pocketActivity'

// Every notification from the server, newest first, with the app's own reminders on top.
// Tapping one marks it read and opens the slip, pocket or page it is about, or its detail page
// (utils/notifications.ts).
definePageMeta({ layout: 'focus' })

const account = useAccountStore()
const reminders = useReminders()
const links = useNotificationLinks()

async function go(n: AppNotification) {
  if (!n.read) account.markNotificationRead(n.id)
  await navigateTo(notificationTarget(n, links))
}
const unread = computed(() => account.unreadCount + reminders.unread.value)
function markAll() {
  reminders.markAllRead()
  if (account.unreadCount) account.markAllNotificationsRead()
}

type Filter = 'all' | 'money' | 'pockets'
const filter = ref<Filter>('all')
const filters: { id: Filter, label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'money', label: 'Money' },
  { id: 'pockets', label: 'Pockets' }
]

// Pocket history rows and the per-device notes (created, edited, locked, deleted) sit with the
// server's notifications in All and Pockets (utils/pocketActivity.ts)
const { notes } = usePocketNotes()
const pocketEvents = computed(() => pocketActivity(account.transactions, notes.value))
const shown = computed(() => notificationFeed(filter.value, account.notifications, pocketEvents.value))

async function openEvent(e: PocketEvent) {
  const exists = e.pocketId && account.getPocket(e.pocketId)
  await navigateTo(exists ? `/pockets/${encodeURIComponent(e.pocketId!)}` : '/pockets')
}

const sections = computed(() => {
  const today = todayISO()
  return [
    { label: 'TODAY', items: shown.value.filter(item => item.at.slice(0, 10) === today) },
    { label: 'Earlier', items: shown.value.filter(item => item.at.slice(0, 10) !== today) }
  ].filter(section => section.items.length > 0)
})

const iconStyle = NOTIFICATION_ICONS
const shownReminders = computed(() => (filter.value === 'money' ? [] : reminders.list.value))
// Unread reminders keep the amber card; once read (tapped, hidden from a banner, Mark all read) they
// move to a white card like the other read notifications
const unreadReminders = computed(() => shownReminders.value.filter(r => reminderTone(r) === 'unread'))
const readReminders = computed(() => shownReminders.value.filter(r => reminderTone(r) === 'read'))
</script>

<template>
  <div class="flex flex-1 flex-col pb-10">
    <div class="pt-3">
      <FeaturesScreenHeader
        title="Notifications"
        back-to="/"
        back-label="Back to Home"
      >
        <button
          type="button"
          :disabled="unread === 0"
          class="mr-4.75 -translate-y-0.75 text-[10px] font-semibold text-[#123a63] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:cursor-default disabled:opacity-40"
          @click="markAll"
        >
          Mark all read
        </button>
      </FeaturesScreenHeader>
    </div>

    <div
      class="ml-8.75 mt-5.25 flex gap-3"
      role="group"
      aria-label="Filter notifications"
    >
      <button
        v-for="f in filters"
        :key="f.id"
        type="button"
        :aria-pressed="filter === f.id"
        class="h-7.5 w-25 rounded-full text-[10px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
        :class="
          filter === f.id
            ? 'bg-[linear-gradient(90deg,#0b153b,#153a6e)] text-white'
            : 'bg-[#dfe6ef] text-black'
        "
        @click="filter = f.id"
      >
        {{ f.label }}
      </button>
    </div>

    <section
      v-if="shownReminders.length"
      class="mt-9.75"
      aria-labelledby="reminders-title"
    >
      <h2
        id="reminders-title"
        class="mx-5.5 pl-5.25 text-[12px] font-bold text-[#123a63]"
      >
        Reminders
      </h2>
      <!-- Unread: amber -->
      <ul
        v-if="unreadReminders.length"
        class="mx-5.5 mt-4.5 rounded-[25px] bg-[#fff4db] pl-5.5 pr-3.75"
        data-testid="reminders-unread"
      >
        <li
          v-for="r in unreadReminders"
          :key="r.id"
        >
          <NuxtLink
            :to="r.to"
            class="flex w-full items-start gap-3.25 py-3 text-left text-[#6b4300] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
            @click="reminders.markRead(r.id)"
          >
            <span
              class="grid size-9 shrink-0 place-items-center bg-white/70"
              :class="iconStyle.reminder.cls"
            >
              <UIcon
                :name="iconStyle.reminder.icon"
                class="size-4.25"
                aria-hidden="true"
              />
            </span>
            <span class="min-w-0 flex-1 text-[10px]">
              <span class="block font-bold">{{ r.title }}</span>
              <span class="block">{{ r.body }}</span>
            </span>
            <span class="flex shrink-0 items-center gap-1 self-center text-[10px] font-bold">
              <span class="underline">View</span>
              <span
                class="size-2 rounded-full bg-brand-700"
                aria-hidden="true"
              />
              <span class="sr-only">Unread</span>
            </span>
          </NuxtLink>
        </li>
      </ul>

      <!-- Read: white, like the other read notifications -->
      <ul
        v-if="readReminders.length"
        class="mx-5.5 rounded-[25px] bg-white pl-5.5 pr-3.75"
        :class="unreadReminders.length ? 'mt-3' : 'mt-4.5'"
        data-testid="reminders-read"
      >
        <li
          v-for="r in readReminders"
          :key="r.id"
          class="border-b border-[#e5e9ef] last:border-b-0"
        >
          <NuxtLink
            :to="r.to"
            class="flex w-full items-start gap-3.25 py-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
          >
            <span
              class="grid size-9 shrink-0 place-items-center"
              :class="iconStyle.reminder.cls"
            >
              <UIcon
                :name="iconStyle.reminder.icon"
                class="size-4.25"
                aria-hidden="true"
              />
            </span>
            <span class="min-w-0 flex-1 text-[10px] text-black/80">
              <span class="block font-bold">{{ r.title }}</span>
              <span class="block">{{ r.body }}</span>
            </span>
            <span class="flex shrink-0 items-center gap-1 self-center text-[10px] font-bold text-black/80">
              <span class="underline">View</span>
            </span>
          </NuxtLink>
        </li>
      </ul>
    </section>

    <section
      v-for="(section, i) in sections"
      :key="section.label"
      :class="i === 0 && !shownReminders.length ? 'mt-9.75' : 'mt-3.75'"
    >
      <h2 class="mx-5.5 pl-5.25 text-[12px] font-bold text-[#123a63]">
        {{ section.label }}
      </h2>
      <ul class="mx-5.5 mt-4.5 rounded-[25px] bg-white pl-5.5 pr-3.75">
        <li
          v-for="item in section.items"
          :key="item.type === 'notification' ? item.n.id : item.e.key"
          class="border-b border-[#e5e9ef] last:border-b-0"
        >
          <button
            type="button"
            class="flex w-full items-start gap-3.25 py-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
            :data-testid="item.type === 'event' ? 'pocket-event' : undefined"
            @click="item.type === 'notification' ? go(item.n) : openEvent(item.e)"
          >
            <span
              class="grid size-9 shrink-0 place-items-center"
              :class="iconStyle[item.type === 'notification' ? item.n.icon : item.e.icon].cls"
            >
              <UIcon
                :name="iconStyle[item.type === 'notification' ? item.n.icon : item.e.icon].icon"
                class="size-4.25"
                aria-hidden="true"
              />
            </span>
            <span class="min-w-0 flex-1 text-[10px] text-black/80">
              <span class="block font-bold">{{ item.type === 'notification' ? item.n.title : item.e.title }}</span>
              <span class="block">{{ item.type === 'notification' ? item.n.body : item.e.body }}</span>
            </span>
            <span class="flex shrink-0 items-center gap-1 text-[10px] font-medium text-black/80">
              {{ formatNotificationTime(item.at) }}
              <span
                class="size-2 rounded-full"
                :class="item.type === 'notification' && !item.n.read ? 'bg-brand-700' : ''"
                aria-hidden="true"
              />
              <span
                v-if="item.type === 'notification' && !item.n.read"
                class="sr-only"
              >Unread</span>
            </span>
          </button>
        </li>
      </ul>
    </section>

    <p
      v-if="sections.length === 0 && !shownReminders.length"
      class="mx-5.5 mt-9.75 rounded-[25px] bg-white px-6 py-10 text-center text-[11px] text-[#4a5b73]"
    >
      No notifications yet.
    </p>
  </div>
</template>
