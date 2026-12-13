<script setup lang="ts">
import { useAccountStore } from '~/stores/account'

definePageMeta({ layout: 'focus' })

const account = useAccountStore()

type Filter = 'all' | 'money' | 'pockets'
const filter = ref<Filter>('all')
const filters: { id: Filter, label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'money', label: 'Money' },
  { id: 'pockets', label: 'Pockets' }
]

const shown = computed(() =>
  filter.value === 'all'
    ? account.notifications
    : account.notifications.filter(n => n.group === filter.value)
)

const sections = computed(() => {
  const today = todayISO()
  return [
    { label: 'TODAY', items: shown.value.filter(n => n.at.slice(0, 10) === today) },
    { label: 'Earlier', items: shown.value.filter(n => n.at.slice(0, 10) !== today) }
  ].filter(section => section.items.length > 0)
})

const iconStyle = {
  received: { icon: 'i-lucide-arrow-left', cls: 'rounded-[10px] bg-[#e3f1ea] text-[#0f5132]' },
  blocked: { icon: 'i-lucide-ban', cls: 'rounded-full bg-[#fff4db] text-[#6b4300]' },
  goal: { icon: 'i-lucide-container', cls: 'rounded-[10px] bg-[#e3f1ea] text-[#0f5132]' }
} as const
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
          :disabled="account.unreadCount === 0"
          class="mr-4.75 -translate-y-0.75 text-[10px] font-semibold text-[#123a63] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:cursor-default disabled:opacity-40"
          @click="account.markAllNotificationsRead()"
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
      v-for="(section, i) in sections"
      :key="section.label"
      :class="i === 0 ? 'mt-9.75' : 'mt-3.75'"
    >
      <h2 class="mx-5.5 pl-5.25 text-[12px] font-bold text-[#123a63]">
        {{ section.label }}
      </h2>
      <ul class="mx-5.5 mt-4.5 rounded-[25px] bg-white pl-5.5 pr-3.75">
        <li
          v-for="n in section.items"
          :key="n.id"
          class="border-b border-[#e5e9ef] last:border-b-0"
        >
          <button
            type="button"
            class="flex w-full items-start gap-3.25 py-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
            @click="account.markNotificationRead(n.id)"
          >
            <span
              class="grid size-9 shrink-0 place-items-center"
              :class="iconStyle[n.icon].cls"
            >
              <UIcon
                :name="iconStyle[n.icon].icon"
                class="size-4.25"
                aria-hidden="true"
              />
            </span>
            <span class="min-w-0 flex-1 text-[10px] text-black/80">
              <span class="block font-bold">{{ n.title }}</span>
              <span class="block">{{ n.body }}</span>
            </span>
            <span class="flex shrink-0 items-center gap-1 text-[10px] font-medium text-black/80">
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
      </ul>
    </section>

    <p
      v-if="sections.length === 0"
      class="mx-5.5 mt-9.75 rounded-[25px] bg-white px-6 py-10 text-center text-[11px] text-[#4a5b73]"
    >
      No notifications yet.
    </p>
  </div>
</template>
