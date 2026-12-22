<script setup lang="ts">
/**
 * Names a file in its place in the tree. Enter accepts; Escape, or leaving the
 * field, cancels, so a name never reaches the disk without the user saying so.
 */
const props = defineProps<{ initial: string; label: string; disabled?: boolean }>()

const emit = defineEmits<{ submit: [name: string]; cancel: [] }>()

const input = ref<HTMLInputElement | null>(null)
const name = ref(props.initial)

onMounted(() => {
  input.value?.focus()
  // The extension stays unselected: it is rarely what is being changed.
  const dot = props.initial.lastIndexOf('.')
  input.value?.setSelectionRange(0, dot > 0 ? dot : props.initial.length)
})

function onBlur(): void {
  // Switching to another window blurs the field too, but leaves it the active element.
  if (document.activeElement !== input.value) emit('cancel')
}
</script>

<template>
  <input
    ref="input"
    v-model="name"
    class="name-field"
    type="text"
    spellcheck="false"
    autocomplete="off"
    :aria-label="label"
    :readonly="disabled"
    @keydown.enter.prevent="!disabled && !$event.isComposing && emit('submit', name)"
    @keydown.esc.stop.prevent="emit('cancel')"
    @blur="onBlur"
  />
</template>
