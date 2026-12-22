<script setup lang="ts">
const { root, busy, error, openFolder, closeFolder, refresh, createFile } = useWorkspace()

const creating = ref(false)

/** Stays open on a name that could not be used, for another try. */
async function onCreate(name: string): Promise<void> {
  await createFile(name)
  if (error.value === null) creating.value = false
}
</script>

<template>
  <div v-if="root" class="explorer">
    <div class="explorer__header">
      <span class="explorer__folder" :title="root.name">{{ root.name }}</span>
      <span class="explorer__actions">
        <button
          class="icon-button icon-button--small"
          :disabled="busy"
          title="New file"
          aria-label="New file"
          @click="creating = true"
        >
          <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M9 1.75H4.5a1 1 0 0 0-1 1v10.5a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1V5.25z" />
            <path d="M9 1.75v3.5h3.5" />
            <path d="M8 8v4M6 10h4" />
          </svg>
        </button>
        <button
          class="icon-button icon-button--small"
          :disabled="busy"
          title="Refresh"
          aria-label="Refresh"
          @click="refresh()"
        >
          <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9" />
            <path d="M13.5 2.5v3h-3" />
          </svg>
        </button>
        <button
          class="icon-button icon-button--small"
          type="button"
          data-open-folder
          :disabled="busy"
          title="Open another folder"
          aria-label="Open another folder"
          @click="openFolder()"
        >
          <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M2 4.7a1.2 1.2 0 0 1 1.2-1.2H6l1.4 1.4h5.4A1.2 1.2 0 0 1 14 6.1v5.2a1.2 1.2 0 0 1-1.2 1.2H3.2A1.2 1.2 0 0 1 2 11.3Z" />
          </svg>
        </button>
        <button
          class="icon-button icon-button--small"
          type="button"
          :disabled="busy"
          title="Close folder"
          aria-label="Close folder"
          @click="closeFolder()"
        >
          <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 4 4 12M4 4l8 8" />
          </svg>
        </button>
      </span>
    </div>

    <ul class="explorer__tree">
      <li v-if="creating">
        <FileNameField
          initial="untitled.md"
          label="New file name"
          :disabled="busy"
          @submit="onCreate"
          @cancel="creating = false"
        />
      </li>
      <TreeNode v-for="child of root.children ?? []" :key="child.path" :node="child" :depth="0" />
      <li v-if="(root.children ?? []).length === 0" class="node__empty">No Markdown files</li>
    </ul>
  </div>
</template>
