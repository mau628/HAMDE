<script setup lang="ts">
const { activeDocument, saveState, saveNow } = useDocument()

const label = computed(() => {
  // Nothing has been typed into a read-only document, so there is nothing to save.
  if (activeDocument.value?.readOnly) return 'Read-only'
  switch (saveState.value.status) {
    case 'clean':
      return 'Saved'
    case 'dirty':
      return 'Unsaved changes'
    case 'saving':
      return 'Saving...'
    case 'conflict':
      return 'Changed outside the editor'
    case 'error':
      return 'Save failed: ' + saveState.value.message
  }
})

/**
 * When the file was last modified, in the user's own date format.
 *
 * There is no creation date beside it because the browser does not expose one: a
 * `File` carries `lastModified` and nothing else about its history.
 */
const modified = computed(() => {
  const open = activeDocument.value
  if (open === null) return null
  const date = new Date(open.stamp.lastModified)
  return {
    iso: date.toISOString(),
    short: date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }),
    full: date.toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'medium' }),
  }
})

// A conflict is resolved in ConflictBar, not by retrying the same failing write.
const canRetry = computed(() => saveState.value.status === 'error')
</script>

<template>
  <p v-if="activeDocument" class="status" :class="'status--' + saveState.status">
    <span class="status__path">
      {{ activeDocument.file.path }}<template v-if="activeDocument.file.externalId !== undefined"> (dropped file)</template>
    </span>
    <span class="status__separator" aria-hidden="true">&middot;</span>
    <template v-if="modified">
      <time class="status__modified" :datetime="modified.iso" :title="modified.full">Modified {{ modified.short }}</time>
      <span class="status__separator status__separator--modified" aria-hidden="true">&middot;</span>
    </template>
    <!-- aria-live so a save failure is announced, not just coloured. -->
    <span class="status__state" role="status" aria-live="polite">{{ label }}</span>
    <button v-if="canRetry" class="status__retry" @click="saveNow()">Retry</button>
  </p>
</template>
