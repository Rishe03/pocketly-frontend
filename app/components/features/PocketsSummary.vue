<script setup lang="ts">
defineProps<{
  totalSaved: number
  pocketCount: number
  mainBalance: number
}>()

const emit = defineEmits<{ allocate: [] }>()
</script>

<template>
  <section class="balance-card mx-[22px] mt-7 flex min-h-[140px] flex-col justify-between gap-3 rounded-[25px] py-[18px] pl-[30px] pr-[23px] text-brand-50">
    <div>
      <p class="text-[10px] font-semibold text-brand-50/80">
        Total saved in pockets
      </p>
      <UiHideableAmount
        :amount="totalSaved"
        whole
      />
    </div>

    <div class="flex items-end justify-between">
      <div class="text-[9px] font-medium text-brand-50/80">
        <p>{{ pocketCount }} {{ pocketCount === 1 ? 'pocket' : 'pockets' }}</p>
        <p>Main Balance <span class="font-bold">{{ formatPeso(mainBalance) }}</span></p>
      </div>

      <button
        type="button"
        class="flex items-center gap-1.5 rounded-[10px] bg-brand-50 px-3.5 py-2 text-[10px] font-semibold text-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        @click="emit('allocate')"
      >
        <UIcon
          name="i-lucide-arrow-left-right"
          class="size-3.5"
        />
        Allocate funds
      </button>
    </div>
  </section>
</template>
