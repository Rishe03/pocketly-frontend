<script setup lang="ts">
defineProps<{
  rows: { label: string, value: string, tone?: 'danger' }[]
  large?: boolean
}>()
</script>

<template>
  <dl
    class="mx-[22px] rounded-[25px] bg-white"
    :class="large ? 'px-[18px]' : 'px-[16px]'"
  >
    <div
      v-for="row in rows"
      :key="row.label"
      class="flex items-center justify-between gap-4 border-b border-[#e5e9ef] last:border-b-0"
      :class="large ? 'h-[46px]' : 'h-[45px]'"
    >
      <dt :class="large ? 'text-[13px] text-[#4a5b73]' : 'text-[10px] text-[#123a63]'">
        {{ row.label }}
      </dt>
      <dd
        class="text-right font-bold"
        :class="[
          large ? 'text-[13px]' : 'text-[11px]',
          row.tone === 'danger' ? 'text-[#7a1a12]' : large ? 'text-[#0a0a0a]' : 'text-[#123a63]'
        ]"
      >
        {{ row.value }}
      </dd>
    </div>
  </dl>
</template>
