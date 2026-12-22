<script setup lang="ts">
import { isSameFile, type FileNode, type FileTreeNode } from '~/types/fileSystem'

const props = defineProps<{
  node: FileTreeNode
  depth: number
}>()

const { busy, error, isExpanded, toggleDirectory, openFile, renameFile, deleteFile } = useWorkspace()
const { activeDocument } = useDocument()

const isActive = computed(() => {
  const open = activeDocument.value
  return props.node.kind === 'file' && open !== null && isSameFile(open.file, props.node)
})

const row = ref<HTMLButtonElement | null>(null)

const renaming = ref(false)
const confirmingDelete = ref(false)

/** Stays open on a name that could not be used, for another try. */
async function onRename(file: FileNode, name: string): Promise<void> {
  await renameFile(file, name)
  if (error.value === null) renaming.value = false
}

async function onRenameCancel(): Promise<void> {
  // Escape removes the field, which would drop the focus to the top of the page.
  const hadFocus = document.activeElement instanceof HTMLInputElement
  renaming.value = false
  await nextTick()
  if (hadFocus) row.value?.focus()
}

async function onDeleteAnswer(file: FileNode, confirmed: boolean): Promise<void> {
  confirmingDelete.value = false
  if (confirmed) await deleteFile(file)
}

// Indentation is a style, not a nesting of elements: a deep tree stays flat in the DOM.
const BASE = 6
const STEP = 16
const indent = computed(() => `${BASE + props.depth * STEP}px`)
</script>

<template>
  <li class="node">
    <button
      v-if="node.kind === 'directory'"
      class="node__row"
      :style="{ paddingLeft: indent }"
      :aria-expanded="isExpanded(node.path)"
      @click="toggleDirectory(node)"
    >
      <svg
        class="node__chevron"
        :class="{ 'node__chevron--open': isExpanded(node.path) }"
        viewBox="0 0 24 24"
        width="16"
        height="16"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="m9 6 6 6-6 6" />
      </svg>
      <span class="node__name">{{ node.name }}</span>
    </button>

    <FileNameField
      v-else-if="renaming"
      :initial="node.name"
      :label="`New name for ${node.name}`"
      :disabled="busy"
      @submit="onRename(node, $event)"
      @cancel="onRenameCancel"
    />

    <button
      v-else
      ref="row"
      class="node__row"
      :class="{ 'node__row--active': isActive }"
      :style="{ paddingLeft: indent }"
      :aria-current="isActive ? 'true' : undefined"
      @click="openFile(node)"
    >
      <!-- The Markdown mark: an "M" and a down arrow in a box. -->
      <svg
        class="node__icon"
        viewBox="0 0 24 24"
        width="16"
        height="16"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <rect x="2" y="5" width="20" height="14" rx="2" />
        <path d="M6 15V9l3 3 3-3v6M17 9v6m-2-2 2 2 2-2" />
      </svg>
      <span class="node__name">{{ node.name }}</span>
    </button>

    <span v-if="node.kind === 'file' && !renaming" class="node__actions">
      <button
        class="icon-button icon-button--small"
        type="button"
        :disabled="busy"
        aria-label="Rename"
        :title="`Rename ${node.name}`"
        @click="renaming = true"
      >
        <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M11 2.5 13.5 5 6 12.5H3.5V10Z" />
          <path d="M9.5 4 12 6.5" />
        </svg>
      </button>
      <button
        class="icon-button icon-button--small node__action--danger"
        type="button"
        :disabled="busy"
        aria-label="Delete"
        :title="`Delete ${node.name}`"
        @click="confirmingDelete = true"
      >
        <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M2.5 4h11M6 4V2.5h4V4M4 4l.7 9.5h6.6L12 4" />
          <path d="M6.75 6.5v4.5M9.25 6.5v4.5" />
        </svg>
      </button>
    </span>

    <ConfirmDialog
      v-if="node.kind === 'file' && confirmingDelete"
      :title="`Delete ${node.name}?`"
      text="The file is removed from your disk. This cannot be undone."
      action="Delete"
      @close="onDeleteAnswer(node, $event)"
    />

    <ul
      v-if="node.kind === 'directory' && isExpanded(node.path) && node.children"
      class="node__children"
      :style="{ '--guide': `${BASE + depth * STEP + 7.5}px` }"
    >
      <TreeNode
        v-for="child of node.children"
        :key="child.path"
        :node="child"
        :depth="depth + 1"
      />
      <li v-if="node.children.length === 0" class="node__empty" :style="{ paddingLeft: `${BASE + (depth + 1) * STEP}px` }">
        Empty
      </li>
    </ul>
  </li>
</template>
