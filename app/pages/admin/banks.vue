<script setup lang="ts">
import { BANK_NAME_MAX, bankError, cleanBankCode, useAdminStore } from '~/stores/admin'
import type { Bank } from '~/types/models'

// Partner banks for Bank Transfer: add one, change its name or fee, or turn it off.
// A bank that is off stays in the list here but customers no longer see it.
definePageMeta({ layout: 'staff' })

const admin = useAdminStore()
const loading = ref(false)
const error = ref('')
const done = ref('')

async function load() {
  if (loading.value) return
  loading.value = true
  error.value = ''
  const result = await admin.loadBanks()
  loading.value = false
  if (!result.ok) error.value = result.message
}
onMounted(load)

// ---- On / off ----
const switching = ref<string | null>(null)
async function setActive(bank: Bank, active: boolean) {
  if (switching.value) return
  switching.value = bank.id
  error.value = ''
  done.value = ''
  const result = await admin.changeBank(bank.id, { active })
  switching.value = null
  if (!result.ok) error.value = result.message
  else done.value = `${bank.name} is ${active ? 'on: customers can send to it again' : 'off: customers no longer see it'}.`
}

// ---- Add / edit sheet ----
const sheetOpen = ref(false)
const editing = ref<Bank | null>(null) // null: adding a new bank
const name = ref('')
const code = ref('')
const feeText = ref('')
const active = ref(true)
const formError = ref('')
const saving = ref(false)

function openAdd() {
  editing.value = null
  name.value = ''
  code.value = ''
  feeText.value = ''
  active.value = true
  formError.value = ''
  sheetOpen.value = true
}
function openEdit(bank: Bank) {
  editing.value = bank
  name.value = bank.name
  code.value = bank.code
  feeText.value = String(bank.fee)
  formError.value = ''
  sheetOpen.value = true
}

const fee = computed(() => {
  const t = feeText.value.replace(/[₱,\s]/g, '')
  return t === '' || !/^\d+(\.\d{1,2})?$/.test(t) ? null : Number(t)
})

async function save() {
  if (saving.value) return
  const message = bankError({ name: name.value, code: editing.value ? undefined : code.value, fee: fee.value })
  if (message) {
    formError.value = message
    return
  }
  saving.value = true
  formError.value = ''
  const result = editing.value
    ? await admin.changeBank(editing.value.id, { name: name.value, fee: fee.value! })
    : await admin.addBank({ name: name.value, code: code.value, fee: fee.value!, active: active.value })
  saving.value = false
  if (!result.ok) {
    formError.value = result.message
    return
  }
  done.value = editing.value ? `${name.value.trim()} was saved.` : `${name.value.trim()} was added.`
  sheetOpen.value = false
}

const inputClass = 'mt-1.5 h-11.5 w-full rounded-[10px] border border-[#d5dde8] bg-[#f7f9fc] px-3.5 text-[13px] text-brand-900 placeholder:text-[#8a97a8] focus:outline-2 focus:outline-offset-1 focus:outline-brand-700 lg:text-sm lg:h-12'
</script>

<template>
  <div>
    <FeaturesAdminHeader
      title="Partner banks"
      text="The banks customers can send to with Bank Transfer, and the fee for each."
    >
      <FeaturesRefreshButton
        :loading="loading"
        @click="load"
      />
    </FeaturesAdminHeader>

    <button
      type="button"
      class="mt-4 flex h-11.5 w-full items-center justify-center gap-1.5 rounded-[10px] bg-brand-700 text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 lg:w-auto lg:px-5 lg:text-sm lg:h-12"
      @click="openAdd"
    >
      <UIcon
        name="i-lucide-plus"
        class="size-4"
        aria-hidden="true"
      />
      Add partner bank
    </button>

    <p
      v-if="done"
      role="status"
      class="mt-3.5 flex items-center gap-2 rounded-[10px] bg-[#e2f3ea] px-3.5 py-2.5 text-[11px] font-medium text-[#1d6b45] lg:text-sm"
    >
      <UIcon
        name="i-lucide-check"
        class="size-4 shrink-0"
        aria-hidden="true"
      />
      {{ done }}
    </p>
    <p
      v-if="error"
      role="alert"
      class="mt-3.5 rounded-[10px] bg-[#fdecea] px-3.5 py-2.5 text-[11px] font-medium text-[#7a1a12] lg:text-sm"
    >
      {{ error }}
    </p>

    <p
      v-if="loading && !admin.banksLoaded"
      role="status"
      class="mt-6 text-center text-[11px] text-[#4a5b73] lg:text-sm"
    >
      Loading banks…
    </p>
    <div
      v-else-if="admin.banksLoaded && !admin.banks.length"
      class="mt-4 rounded-[20px] bg-white px-4.5 py-6 text-center"
    >
      <p class="text-[13px] font-bold text-[#0a0a0a] lg:text-sm">
        No partner banks yet
      </p>
      <p class="mt-0.5 text-[11px] text-[#4a5b73] lg:text-sm">
        Add one so customers can use Bank Transfer.
      </p>
    </div>
    <ul
      v-else-if="admin.banks.length"
      class="mt-3.5 flex flex-col gap-2 lg:grid lg:grid-cols-2"
      aria-label="Partner banks"
    >
      <li
        v-for="bank in admin.banks"
        :key="bank.id"
        class="flex items-center gap-3 rounded-[16px] bg-white px-3.5 py-3"
      >
        <span
          class="grid size-9 shrink-0 place-items-center rounded-full"
          :class="bank.online ? 'bg-[#dde7f2] text-brand-700' : 'bg-[#eef1f5] text-[#8a97a8]'"
        >
          <UIcon
            name="i-lucide-landmark"
            class="size-4.5"
            aria-hidden="true"
          />
        </span>
        <span class="min-w-0 flex-1">
          <span
            class="block truncate text-[12px] font-semibold lg:text-sm"
            :class="bank.online ? 'text-[#0a0a0a]' : 'text-[#4a5b73]'"
          >{{ bank.name }}</span>
          <span class="block truncate text-[10px] text-[#4a5b73] lg:text-xs">
            <span class="font-mono">{{ bank.code }}</span> · Fee {{ formatPeso(bank.fee) }} · {{ bank.online ? 'On' : 'Off' }}
          </span>
        </span>
        <button
          type="button"
          class="grid size-8.5 shrink-0 place-items-center rounded-full bg-[#e3e9f4] text-brand-900 hover:bg-[#d6dfee] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
          :aria-label="`Edit ${bank.name}`"
          @click="openEdit(bank)"
        >
          <UIcon
            name="i-lucide-pencil"
            class="size-3.5"
            aria-hidden="true"
          />
        </button>
        <UiToggleSwitch
          :model-value="bank.online"
          :label="`${bank.name} available to customers`"
          :class="switching === bank.id ? 'opacity-60' : ''"
          :aria-busy="switching === bank.id"
          @update:model-value="setActive(bank, $event)"
        />
      </li>
    </ul>

    <UiBottomSheet
      v-model:open="sheetOpen"
      :label="editing ? 'Edit partner bank' : 'Add partner bank'"
    >
      <form
        class="px-7 pb-7 pt-7"
        novalidate
        @submit.prevent="save"
      >
        <h2 class="text-[15px] font-semibold text-brand-900 lg:text-base">
          {{ editing ? `Edit ${editing.name}` : 'Add partner bank' }}
        </h2>

        <label
          for="bank-name"
          class="mt-4 block text-[11px] font-semibold text-[#123a63] lg:text-sm"
        >Bank name</label>
        <input
          id="bank-name"
          v-model="name"
          type="text"
          autocomplete="off"
          :maxlength="BANK_NAME_MAX"
          placeholder="e.g. Land Bank of the Philippines"
          :class="inputClass"
          @input="formError = ''"
        >

        <label
          for="bank-code"
          class="mt-3 block text-[11px] font-semibold text-[#123a63] lg:text-sm"
        >Routing code</label>
        <input
          id="bank-code"
          :value="code"
          type="text"
          autocomplete="off"
          autocapitalize="characters"
          spellcheck="false"
          maxlength="10"
          placeholder="e.g. LBP"
          :disabled="!!editing"
          :class="[inputClass, 'font-mono uppercase disabled:opacity-60']"
          aria-describedby="bank-code-hint"
          @input="code = cleanBankCode(($event.target as HTMLInputElement).value); formError = ''"
        >
        <p
          id="bank-code-hint"
          class="mt-1 text-[10px] text-[#4a5b73] lg:text-xs"
        >
          {{ editing ? 'The code cannot be changed.' : '2 to 10 letters or digits. It cannot be changed later.' }}
        </p>

        <label
          for="bank-fee"
          class="mt-3 block text-[11px] font-semibold text-[#123a63] lg:text-sm"
        >Transfer fee (₱)</label>
        <input
          id="bank-fee"
          v-model="feeText"
          type="text"
          inputmode="decimal"
          autocomplete="off"
          placeholder="e.g. 15"
          :class="inputClass"
          @input="formError = ''"
        >

        <div
          v-if="!editing"
          class="mt-4 flex items-center justify-between gap-3"
        >
          <span class="text-[11px] font-semibold text-[#123a63] lg:text-sm">Customers can use it now</span>
          <UiToggleSwitch
            v-model="active"
            label="Customers can use it now"
          />
        </div>

        <p
          v-if="formError"
          role="alert"
          class="mt-4 rounded-[10px] bg-[#fdecea] px-3 py-2 text-[11px] font-medium text-[#7a1a12] lg:text-sm"
        >
          {{ formError }}
        </p>

        <div class="mt-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            :disabled="saving"
            class="flex h-11.5 items-center justify-center rounded-[10px] bg-[#e3e9f4] text-[12px] font-bold text-brand-900 hover:bg-[#d6dfee] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:opacity-60 lg:text-sm lg:h-12"
            @click="sheetOpen = false"
          >
            Cancel
          </button>
          <button
            type="submit"
            :disabled="saving"
            :aria-busy="saving"
            class="flex h-11.5 items-center justify-center rounded-[10px] bg-brand-700 text-[12px] font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:opacity-60 lg:text-sm lg:h-12"
          >
            {{ saving ? 'Saving…' : editing ? 'Save' : 'Add bank' }}
          </button>
        </div>
      </form>
    </UiBottomSheet>
  </div>
</template>
