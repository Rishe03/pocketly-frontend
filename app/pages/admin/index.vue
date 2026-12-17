<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import { useCashierStore } from '~/stores/cashier'
import { useAdminStore } from '~/stores/admin'

// The admin's home after logging in: the admin tools, then the cashier tools admins can use too.
definePageMeta({ layout: 'staff' })

const auth = useAuthStore()
const cashier = useCashierStore()
const admin = useAdminStore()
const queueError = ref('')
const supportError = ref('')

onMounted(async () => {
  const [queue, support] = await Promise.all([cashier.loadQueue(), admin.loadSupport()])
  if (!queue.ok) queueError.value = queue.message
  if (!support.ok) supportError.value = support.message
})

const adminTools = computed(() => [
  {
    to: '/admin/support',
    icon: 'i-lucide-life-buoy',
    title: 'Support requests',
    text: !supportError.value && admin.supportLoaded
      ? admin.pendingSupport
        ? `${admin.pendingSupport} ${admin.pendingSupport === 1 ? 'request is' : 'requests are'} waiting, including account closures.`
        : 'No requests are waiting.'
      : 'Customer messages and requests to close an account.'
  },
  {
    to: '/admin/accounts',
    icon: 'i-lucide-users',
    title: 'Customer accounts',
    text: 'Freeze, reactivate or close a customer account.'
  },
  {
    to: '/admin/banks',
    icon: 'i-lucide-landmark',
    title: 'Partner banks',
    text: 'Add a partner bank, change its transfer fee, or turn it off.'
  },
  {
    to: '/admin/audit',
    icon: 'i-lucide-scroll-text',
    title: 'Audit log',
    text: 'Logins, lockouts, account changes and other security events.'
  }
])

const cashierTools = computed(() => [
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
    text: !queueError.value && cashier.queueLoaded
      ? `${cashier.queue.length} ${cashier.queue.length === 1 ? 'slip is' : 'slips are'} waiting for a cashier.`
      : 'See every slip waiting for a cashier.'
  }
])

const sections = computed(() => [
  { id: 'admin-tools', title: 'Admin tools', tools: adminTools.value },
  { id: 'cashier-tools', title: 'Cashier tools', tools: cashierTools.value }
])
</script>

<template>
  <div>
    <h1 class="text-[18px] font-bold text-[#0a0a0a] lg:text-[32px] lg:font-semibold lg:text-brand-900">
      Hello, {{ auth.user?.name?.split(' ')[0] || 'Admin' }}
    </h1>
    <p class="mt-0.5 text-[11px] text-[#4a5b73] lg:text-sm">
      You are logged in as an admin. You can use the cashier tools too.
    </p>

    <section
      v-for="section in sections"
      :key="section.id"
      class="mt-5"
      :aria-labelledby="section.id"
    >
      <h2
        :id="section.id"
        class="text-[12px] font-bold uppercase tracking-[0.5px] text-[#4a5b73] lg:text-sm"
      >
        {{ section.title }}
      </h2>
      <ul class="mt-2 grid gap-2.5 lg:grid-cols-2">
        <li
          v-for="tool in section.tools"
          :key="tool.to"
        >
          <NuxtLink
            :to="tool.to"
            class="tap-card flex h-full items-start gap-3 rounded-[20px] bg-white p-4 hover:bg-[#f7f9fc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 lg:p-6"
          >
            <span class="grid size-10 shrink-0 place-items-center rounded-full bg-[#dde7f2] text-brand-700 lg:size-12">
              <UIcon
                :name="tool.icon"
                class="size-5"
                aria-hidden="true"
              />
            </span>
            <span class="min-w-0 flex-1">
              <span class="block text-[14px] font-bold text-[#0a0a0a] lg:text-base">{{ tool.title }}</span>
              <span class="mt-0.5 block text-[11px] text-[#4a5b73] lg:text-sm">{{ tool.text }}</span>
            </span>
            <UIcon
              name="i-lucide-chevron-right"
              class="mt-2.5 size-4 shrink-0 text-[#8a97a8]"
              aria-hidden="true"
            />
          </NuxtLink>
        </li>
      </ul>
    </section>
  </div>
</template>
