<script setup lang="ts">
/**
 * Asks before something that cannot be undone.
 *
 * A native modal `<dialog>`: the browser keeps the focus inside it, closes it on
 * Escape and gives the focus back. Mount it to ask; it answers once, through `close`.
 */
defineProps<{ title: string; text: string; action: string }>()

const emit = defineEmits<{ close: [confirmed: boolean] }>()

const dialog = ref<HTMLDialogElement | null>(null)

onMounted(() => dialog.value?.showModal())
</script>

<template>
  <!-- On the body: the sidebar it is asked from can slide away under the pointer. -->
  <Teleport to="body">
    <dialog
      ref="dialog"
      class="dialog confirm"
      aria-labelledby="confirm-title"
      aria-describedby="confirm-text"
      @close="emit('close', dialog?.returnValue === 'confirm')"
    >
      <h2 id="confirm-title" class="dialog__title">{{ title }}</h2>
      <p id="confirm-text" class="confirm__text">{{ text }}</p>
      <div class="dialog__actions">
        <!-- First, so it is what the dialog focuses and a stray Enter does no harm. -->
        <button class="button" type="button" @click="dialog?.close()">Cancel</button>
        <button class="button button--danger" type="button" @click="dialog?.close('confirm')">{{ action }}</button>
      </div>
    </dialog>
  </Teleport>
</template>
