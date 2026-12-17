<script setup lang="ts">
import type { Reminder } from '~/utils/reminders'

// Slim banners for the unread reminders (useReminders), near the top of Home, Pockets and Cash-out.
// The X hides a banner by marking that reminder read: the same pocketly_seen_reminders cookie as the
// bell, so the bell's red count drops by one and the reminder stays in the bell and on Notifications
// as a read item. Following the banner's link marks it read too. A changed situation gets a new id,
// so it comes back as a fresh unread banner. Nothing here calls the server.
const reminders = useReminders()
const root = ref<HTMLElement | null>(null)

const linkLabel = (r: Reminder) => (r.kind === 'cap' ? 'See Insights' : 'View pocket')

async function hide(id: string) {
  reminders.markRead(id)
  await nextTick()
  // Focus moves to the next banner's X, or to the page heading when none is left
  const next = root.value?.querySelector<HTMLElement>('[data-hide-reminder]')
  if (next) {
    next.focus()
    return
  }
  const heading = document.querySelector<HTMLElement>('main h1, h1')
  if (heading) {
    heading.setAttribute('tabindex', '-1')
    heading.focus({ preventScroll: true })
  }
}
</script>

<template>
  <!-- Always in the page, so a screen reader announces a banner that appears later -->
  <div
    ref="root"
    aria-live="polite"
    data-testid="reminder-banners"
  >
    <ul
      v-if="reminders.banners.value.length"
      class="mx-5.5 mt-3 flex flex-col gap-2 lg:mx-0 lg:mt-5"
      aria-label="Reminders"
    >
      <li
        v-for="r in reminders.banners.value"
        :key="r.id"
        class="flex items-start gap-3 rounded-[15px] bg-[#fff4db] py-2.5 pl-3.5 pr-1.5 text-[#6b4300] lg:items-center lg:rounded-[20px] lg:py-3.5 lg:pl-5 lg:pr-3"
        data-testid="reminder-banner"
      >
        <UIcon
          :name="r.kind === 'cap' ? 'i-lucide-triangle-alert' : 'i-lucide-trending-up'"
          class="mt-0.5 size-4.5 shrink-0 lg:mt-0 lg:size-5"
          aria-hidden="true"
        />
        <div class="min-w-0 flex-1 text-[10px] lg:text-sm">
          <p class="font-bold">
            {{ r.title }}
          </p>
          <p class="line-clamp-2 lg:line-clamp-none">
            {{ r.body }}
          </p>
          <NuxtLink
            :to="r.to"
            class="mt-0.5 inline-block rounded font-bold underline underline-offset-2 hover:text-brand-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
            @click="reminders.markRead(r.id)"
          >
            {{ linkLabel(r) }}
          </NuxtLink>
        </div>
        <button
          type="button"
          aria-label="Hide reminder"
          data-hide-reminder
          class="grid size-9 shrink-0 place-items-center rounded-full hover:bg-[#6b4300]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
          @click="hide(r.id)"
        >
          <UIcon
            name="i-lucide-x"
            class="size-4"
            aria-hidden="true"
          />
        </button>
      </li>
    </ul>
  </div>
</template>
