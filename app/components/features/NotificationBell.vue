<script setup lang="ts">
import { useAccountStore } from '~/stores/account'
import type { AppNotification } from '~/types/models'

// The bell on Home and Pockets: unread count, and a dropdown with the reminders and the newest
// notifications from the server. Tapping one marks it read and opens the slip, pocket or page it
// is about. "Mark all read" clears the reminders too, so the red count goes away.
const account = useAccountStore()
const reminders = useReminders()
const route = useRoute()

const LATEST = 5
const open = ref(false)
const root = ref<HTMLElement | null>(null)
const bell = ref<HTMLButtonElement | null>(null)
const panel = ref<HTMLElement | null>(null)

const latest = computed(() => account.notifications.slice(0, LATEST))
const count = computed(() => account.unreadCount + reminders.unread.value)
const bellLabel = computed(() => (count.value ? `Notifications, ${count.value} new` : 'Notifications'))
const links = useNotificationLinks()

async function toggle() {
  open.value = !open.value
  if (open.value) {
    await nextTick()
    panel.value?.querySelector<HTMLElement>('a, button')?.focus()
  }
}
function close(returnFocus = false) {
  open.value = false
  if (returnFocus) bell.value?.focus()
}

async function go(n: AppNotification) {
  close()
  if (!n.read) account.markNotificationRead(n.id) // not awaited: the page opens straight away
  await navigateTo(notificationTarget(n, links))
}
function openReminder(id: string) {
  reminders.markRead(id)
  close()
}
function markAll() {
  reminders.markAllRead()
  if (account.unreadCount) account.markAllNotificationsRead()
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape' && open.value) close(true)
}
function onPointer(e: PointerEvent) {
  if (open.value && root.value && !root.value.contains(e.target as Node)) close()
}
watch(() => route.fullPath, () => close())
onMounted(() => {
  document.addEventListener('keydown', onKey)
  document.addEventListener('pointerdown', onPointer)
})
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKey)
  document.removeEventListener('pointerdown', onPointer)
})

const rowCls = 'flex w-full items-start gap-3 px-4 py-2.5 text-left hover:bg-[#f4f7fb] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-700'
</script>

<template>
  <div
    ref="root"
    class="relative"
  >
    <button
      ref="bell"
      type="button"
      class="relative rounded-full p-2 text-brand-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
      :aria-label="bellLabel"
      :aria-expanded="open"
      aria-controls="notification-panel"
      aria-haspopup="true"
      data-testid="notification-bell"
      @click="toggle"
    >
      <UIcon
        name="i-lucide-bell"
        class="size-6 lg:size-7"
        aria-hidden="true"
      />
      <span
        v-if="count"
        class="absolute right-0.5 top-0.5 grid min-w-4.5 place-items-center rounded-full bg-[#b3261e] px-1 text-[9px] font-bold leading-4.5 text-white"
        aria-hidden="true"
      >{{ count > 9 ? '9+' : count }}</span>
    </button>

    <div
      v-if="open"
      id="notification-panel"
      ref="panel"
      role="region"
      aria-label="Latest notifications"
      class="absolute right-0 top-full z-40 mt-1.5 w-[min(340px,calc(100vw-32px))] overflow-hidden rounded-[20px] bg-white shadow-[0_12px_32px_rgba(11,21,59,0.18)]"
    >
      <div class="flex items-center justify-between px-4 pb-1.5 pt-3.5">
        <p class="text-[12px] font-bold text-brand-900 lg:text-sm">
          Notifications
        </p>
        <button
          type="button"
          :disabled="count === 0"
          class="text-[10px] font-semibold text-[#123a63] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:cursor-default disabled:opacity-40 lg:text-xs"
          @click="markAll"
        >
          Mark all read
        </button>
      </div>

      <ul class="max-h-[min(420px,60vh)] overflow-y-auto">
        <li
          v-for="r in reminders.list.value"
          :key="r.id"
          class="border-b border-[#e5e9ef]"
        >
          <NuxtLink
            :to="r.to"
            :class="rowCls"
            @click="openReminder(r.id)"
          >
            <span
              class="grid size-8 shrink-0 place-items-center"
              :class="NOTIFICATION_ICONS.reminder.cls"
            >
              <UIcon
                :name="NOTIFICATION_ICONS.reminder.icon"
                class="size-4"
                aria-hidden="true"
              />
            </span>
            <span class="min-w-0 flex-1 text-[10px] text-black/80 lg:text-xs">
              <span class="block font-bold">{{ r.title }}</span>
              <span class="line-clamp-2 block">{{ r.body }}</span>
              <span class="mt-0.5 block font-semibold text-[#6b4300]">Reminder</span>
            </span>
            <span
              class="mt-1 size-2 shrink-0 rounded-full"
              :class="r.read ? '' : 'bg-brand-700'"
              aria-hidden="true"
            />
            <span
              v-if="!r.read"
              class="sr-only"
            >Unread</span>
          </NuxtLink>
        </li>
        <li
          v-for="n in latest"
          :key="n.id"
          class="border-b border-[#e5e9ef] last:border-b-0"
        >
          <button
            type="button"
            :class="rowCls"
            @click="go(n)"
          >
            <span
              class="grid size-8 shrink-0 place-items-center"
              :class="NOTIFICATION_ICONS[n.icon].cls"
            >
              <UIcon
                :name="NOTIFICATION_ICONS[n.icon].icon"
                class="size-4"
                aria-hidden="true"
              />
            </span>
            <span class="min-w-0 flex-1 text-[10px] text-black/80 lg:text-xs">
              <span class="block font-bold">{{ n.title }}</span>
              <span class="line-clamp-2 block">{{ n.body }}</span>
            </span>
            <span class="flex shrink-0 items-center gap-1 text-[10px] text-black/70">
              {{ formatNotificationTime(n.at) }}
              <span
                class="size-2 rounded-full"
                :class="n.read ? '' : 'bg-brand-700'"
                aria-hidden="true"
              />
              <span
                v-if="!n.read"
                class="sr-only"
              >Unread</span>
            </span>
          </button>
        </li>
        <li
          v-if="!reminders.list.value.length && !latest.length"
          class="px-4 py-6 text-center text-[11px] text-[#4a5b73]"
        >
          No notifications yet.
        </li>
      </ul>

      <NuxtLink
        to="/notifications"
        class="flex h-10.5 items-center justify-center border-t border-[#e5e9ef] text-[11px] font-bold text-brand-900 hover:bg-[#f4f7fb] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-700 lg:text-xs"
      >
        See all notifications
      </NuxtLink>
    </div>
  </div>
</template>
