<script setup lang="ts">
const props = defineProps<{ open: boolean, label: string }>()
const emit = defineEmits<{ 'update:open': [value: boolean] }>()

const dialog = ref<HTMLDialogElement | null>(null)

watch(
  () => props.open,
  (isOpen) => {
    const el = dialog.value
    if (!el) return
    if (isOpen && !el.open) el.showModal()
    if (!isOpen && el.open) el.close()
  },
  { flush: 'post' }
)

onMounted(() => {
  if (props.open) dialog.value?.showModal()
})

function onClick(e: MouseEvent) {
  // A click on the dimmed area is a click on the dialog element itself
  if (e.target === dialog.value) emit('update:open', false)
}
</script>

<template>
  <dialog
    ref="dialog"
    :aria-label="label"
    class="mb-0 mt-auto max-h-[calc(100dvh-24px)] w-full max-w-[430px] overflow-y-auto rounded-t-[25px] bg-white p-0 text-left backdrop:bg-[#0b153b]/30 lg:my-auto lg:max-w-[440px] lg:rounded-[25px]"
    style="margin-inline: auto"
    @close="emit('update:open', false)"
    @click="onClick"
  >
    <slot v-if="open" />
  </dialog>
</template>
