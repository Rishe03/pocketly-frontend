<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import { useCashierStore } from '~/stores/cashier'

// The admin's home after logging in. Admins can do everything a cashier can; the admin-only tools
// the backend offers (freeze accounts, partner banks, audit logs) are listed as coming next.
definePageMeta({ layout: 'staff' })

const auth = useAuthStore()
const cashier = useCashierStore()
const queueError = ref('')

onMounted(async () => {
  const result = await cashier.loadQueue()
  if (!result.ok) queueError.value = result.message
})

const tools = computed(() => [
  {
    to: '/cashier',
    icon: 'i-lucide-scan-line',
    title: 'Counter',
    text: 'Look up a slip code and approve or reject a cash-in or cash-out.'
  },
  {
    to: '/cashier/queue',
    icon: 'i-lucide-list-checks',
    title: 'Pending slips',
    text: queueError.value
      ? 'See every slip waiting for a cashier.'
      : cashier.queueLoaded
        ? `${cashier.queue.length} ${cashier.queue.length === 1 ? 'slip is' : 'slips are'} waiting for a cashier.`
        : 'See every slip waiting for a cashier.'
  }
])

const later = [
  'Freeze, reactivate or close a customer account',
  'Add partner banks and change their transfer fees',
  'Read the audit log'
]
</script>

<template>
  <div>
    <h1 class="text-[18px] font-bold text-[#0a0a0a]">
      Hello, {{ auth.user?.name?.split(' ')[0] || 'Admin' }}
    </h1>
    <p class="mt-0.5 text-[11px] text-[#4a5b73]">
      You are logged in as an admin. You can use the cashier tools too.
    </p>

    <ul class="mt-4 grid gap-2.5 lg:grid-cols-2">
      <li
        v-for="tool in tools"
        :key="tool.to"
      >
        <NuxtLink
          :to="tool.to"
          class="flex h-full items-start gap-3 rounded-[20px] bg-white p-4 hover:bg-[#f7f9fc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
        >
          <span class="grid size-10 shrink-0 place-items-center rounded-full bg-[#dde7f2] text-brand-700">
            <UIcon
              :name="tool.icon"
              class="size-5"
              aria-hidden="true"
            />
          </span>
          <span class="min-w-0 flex-1">
            <span class="block text-[14px] font-bold text-[#0a0a0a]">{{ tool.title }}</span>
            <span class="mt-0.5 block text-[11px] text-[#4a5b73]">{{ tool.text }}</span>
          </span>
          <UIcon
            name="i-lucide-chevron-right"
            class="mt-2.5 size-4 shrink-0 text-[#8a97a8]"
            aria-hidden="true"
          />
        </NuxtLink>
      </li>
    </ul>

    <section
      class="mt-5 rounded-[20px] border border-dashed border-[#c9d6e8] p-4"
      aria-labelledby="later-title"
    >
      <h2
        id="later-title"
        class="text-[12px] font-bold text-brand-900"
      >
        Admin tools coming next
      </h2>
      <p class="mt-0.5 text-[11px] text-[#4a5b73]">
        The backend already supports these; their screens are not built yet.
      </p>
      <ul class="mt-2 list-disc pl-4.5 text-[11px] text-[#123a63]">
        <li
          v-for="item in later"
          :key="item"
        >
          {{ item }}
        </li>
      </ul>
    </section>
  </div>
</template>
