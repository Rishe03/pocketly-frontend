<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    rows: { label: string, value: string, tone?: 'danger' }[]
    large?: boolean
    md?: boolean
    rowHeight?: number
  }>(),
  { large: false, md: false, rowHeight: undefined }
)

const height = computed(() => props.rowHeight ?? (props.large ? 46 : 45))
</script>

<template>
  <dl
    class="mx-5.5 rounded-[25px] bg-white"
    :class="large ? 'px-4.5' : 'px-4'"
  >
    <div
      v-for="row in rows"
      :key="row.label"
      class="flex items-center justify-between gap-4 border-b border-[#e5e9ef] last:border-b-0"
      :style="{ height: `${height}px` }"
    >
      <dt
        :class="
          large ? 'text-[13px] text-[#4a5b73]' : md ? 'text-[11px] text-[#4a5b73]' : 'text-[10px] text-[#123a63]'
        "
      >
        {{ row.label }}
      </dt>
      <dd
        class="text-right font-bold"
        :class="[
          large ? 'text-[13px]' : 'text-[11px]',
          row.tone === 'danger' ? 'text-[#7a1a12]' : large || md ? 'text-[#0a0a0a]' : 'text-[#123a63]'
        ]"
      >
        {{ row.value }}
      </dd>
    </div>
  </dl>
</template>
