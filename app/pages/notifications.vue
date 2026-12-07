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
    <div class="pt-[12px]">
      <FeaturesScreenHeader
        title="Notifications"
        back-to="/"
        back-label="Back to Home"
      >
        <button
          type="button"
          :disabled="account.unreadCount === 0"
          class="mr-[19px] -translate-y-[3px] text-[10px] font-semibold text-[#123a63] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e] disabled:cursor-default disabled:opacity-40"
          @click="account.markAllNotificationsRead()"
        >
          Mark all read
        </button>
      </FeaturesScreenHeader>
    </div>

    <div
      class="ml-[35px] mt-[21px] flex gap-[12px]"
      role="group"
      aria-label="Filter notifications"
    >
      <button
        v-for="f in filters"
        :key="f.id"
        type="button"
        :aria-pressed="filter === f.id"
        class="h-[30px] w-[100px] rounded-full text-[10px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e]"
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
      :class="i === 0 ? 'mt-[39px]' : 'mt-[15px]'"
    >
      <h2 class="mx-[22px] pl-[21px] text-[12px] font-bold text-[#123a63]">
        {{ section.label }}
      </h2>
      <ul class="mx-[22px] mt-[18px] rounded-[25px] bg-white pl-[22px] pr-[15px]">
        <li
          v-for="n in section.items"
          :key="n.id"
          class="border-b border-[#e5e9ef] last:border-b-0"
        >
          <button
            type="button"
            class="flex w-full items-start gap-[13px] py-[12px] text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153a6e]"
            @click="account.markNotificationRead(n.id)"
          >
            <span
              class="grid size-[36px] shrink-0 place-items-center"
              :class="iconStyle[n.icon].cls"
            >
              <UIcon
                :name="iconStyle[n.icon].icon"
                class="size-[17px]"
                aria-hidden="true"
              />
            </span>
            <span class="min-w-0 flex-1 text-[9px] text-black/80">
              <span class="block font-bold">{{ n.title }}</span>
              <span class="block">{{ n.body }}</span>
            </span>
            <span class="flex shrink-0 items-center gap-[4px] text-[9px] font-medium text-black/80">
              {{ formatNotificationTime(n.at) }}
              <span
                class="size-[8px] rounded-full"
                :class="n.read ? '' : 'bg-[#153a6e]'"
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
      class="mx-[22px] mt-[39px] rounded-[25px] bg-white px-6 py-10 text-center text-[11px] text-[#4a5b73]"
    >
      No notifications yet.
    </p>
  </div>
</template>
