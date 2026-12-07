<script setup lang="ts">
const props = defineProps<{
  userName: string
  balance: number
  accountLast4: string
  capUsed: number
  capLimit: number
}>()

const capPercent = computed(() => (props.capUsed / props.capLimit) * 100)
const capLeft = computed(() => Math.max(0, props.capLimit - props.capUsed))
</script>

<template>
  <header class="pocketly-header flex flex-col gap-3.5 px-5 pb-6 pt-6 text-white">
    <div class="flex items-center gap-3">
      <div class="flex-1">
        <p class="text-[11px] text-white/85">
          Good morning,
        </p>
        <p class="text-lg font-semibold">
          {{ userName }}
        </p>
      </div>
      <button
        type="button"
        aria-label="Notifications"
        class="flex size-10 items-center justify-center rounded-full bg-white/15"
      >
        <UIcon
          name="i-lucide-bell"
          class="size-5"
        />
      </button>
    </div>

    <div>
      <p class="text-[11px] text-white/85">
        Main balance
      </p>
      <p class="text-[30px] font-bold">
        {{ formatPeso(balance, { space: true }) }}
      </p>
      <p class="text-[11px] text-white/85">
        Account ****{{ accountLast4 }}
      </p>
    </div>

    <div class="flex flex-col gap-2 rounded-[10px] bg-white/12 p-3.5">
      <div class="flex justify-between text-xs text-white">
        <p class="font-medium">
          Daily spending cap
        </p>
        <p class="font-semibold">
          {{ formatPeso(capUsed, { decimals: 0 }) }} of {{ formatPeso(capLimit, { decimals: 0 }) }} used
        </p>
      </div>
      <UiProgressBar
        :value="capPercent"
        label="Daily spending cap used"
        track-class="bg-white/25"
        fill-class="bg-cap-fill"
      />
      <p class="text-[11px] text-white/85">
        {{ formatPeso(capLeft, { decimals: 0 }) }} left today
      </p>
    </div>
  </header>
</template>
